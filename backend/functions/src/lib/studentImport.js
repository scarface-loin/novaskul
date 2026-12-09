const { HttpsError } = require('firebase-functions/v2/https');

// Import d'une liste d'élèves (spec 2026-12-09-import-liste-eleves-design.md, §5.2) :
// préparation du fichier pour Gemini et normalisation de ce que Gemini renvoie. Fonctions pures,
// sans Firestore ni Storage, pour être testées seules.

const MAX_IMPORT_ROWS = 200;
const MAX_TEXT_CHARS = 200000;
const DOC_REFUSED_MESSAGE = "Ce format Word ancien n'est pas lu. Enregistrez le fichier en .docx ou en PDF.";

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const SHEET_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
]);

function extensionOf(fileName) {
  const match = String(fileName || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : '';
}

function detectKind(mimeType, fileName) {
  const ext = extensionOf(fileName);
  const mime = String(mimeType || '').toLowerCase();
  if (ext === 'doc' || mime === 'application/msword') return 'doc';
  if (ext === 'docx' || mime === DOCX_MIME) return 'docx';
  if (['xlsx', 'xls', 'csv'].includes(ext) || SHEET_MIMES.has(mime)) return 'sheet';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime.startsWith('image/')) return 'image';
  return 'unknown';
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// mammoth.extractRawText met chaque cellule sur sa propre ligne et perd la structure du
// tableau ; on passe par son HTML pour garder une ligne par ligne de tableau, cellules
// séparées par « | ».
async function docxToText(buffer) {
  const mammoth = require('mammoth');
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const text = html
    .replace(/<\/p>\s*<\/t[dh]>/g, '</td>')
    .replace(/<\/t[dh]>/g, ' | ')
    .replace(/<\/tr>/g, '\n')
    .replace(/<\/p>|<br\s*\/?>|<\/h[1-6]>|<\/li>/g, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeEntities(text)
    .split('\n')
    .map((line) => line.replace(/(\s*\|\s*)+$/, '').trim())
    .filter(Boolean)
    .join('\n');
}

function sheetToText(buffer) {
  const XLSX = require('xlsx');
  const workbook = XLSX.read(buffer, { type: 'buffer', codepage: 65001 });
  return workbook.SheetNames
    .map((name) => `# Feuille : ${name}\n${XLSX.utils.sheet_to_csv(workbook.Sheets[name], { blankrows: false })}`)
    .join('\n\n');
}

async function fileToGeminiInput(buffer, mimeType, fileName) {
  const kind = detectKind(mimeType, fileName);
  if (kind === 'doc') throw new HttpsError('invalid-argument', DOC_REFUSED_MESSAGE);
  if (kind === 'image' || kind === 'pdf') {
    return { kind: 'file', mimeType: kind === 'pdf' ? 'application/pdf' : mimeType };
  }
  if (kind === 'docx' || kind === 'sheet') {
    const text = kind === 'docx' ? await docxToText(buffer) : sheetToText(buffer);
    return { kind: 'text', text: text.slice(0, MAX_TEXT_CHARS) };
  }
  throw new HttpsError(
    'invalid-argument',
    'Format non pris en charge. Utilisez une photo, un PDF, un fichier Word (.docx) ou Excel (.xlsx, .xls, .csv).'
  );
}

function cleanSpaces(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function capitalizeWords(value) {
  return value
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu,(_, sep, letter) => sep + letter.toUpperCase());
}

function normalizeStudentRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((row) => row && typeof row === 'object')
    .map((row) => {
      const sexe = cleanSpaces(row.sexe).toUpperCase();
      const date = cleanSpaces(row.dateNaissance);
      const score = Number(row.confidenceScore);
      return {
        nom: cleanSpaces(row.nom).toUpperCase(),
        prenom: capitalizeWords(cleanSpaces(row.prenom)),
        sexe: sexe === 'M' || sexe === 'F' ? sexe : null,
        dateNaissance: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
        isRepeater: !!row.isRepeater,
        confidenceScore: Number.isFinite(score) ? Math.min(1, Math.max(0, score)) : 0,
      };
    })
    .filter((row) => row.nom || row.prenom)
    .slice(0, MAX_IMPORT_ROWS);
}

module.exports = {
  fileToGeminiInput, normalizeStudentRows, DOC_REFUSED_MESSAGE, MAX_IMPORT_ROWS, MAX_TEXT_CHARS,
};
