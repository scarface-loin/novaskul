const { GoogleGenAI } = require('@google/genai');
const { defineSecret } = require('firebase-functions/params');
const { HttpsError } = require('firebase-functions/v2/https');
const { runWithFallback } = require('../lib/geminiRetry');

const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
// Modèles choisis le 2026-12-09 (https://ai.google.dev/gemini-api/docs/models) en les appelant
// avec la clé de production, qui est sur l'offre gratuite : gemini-3.6-flash répondait (≈13 s),
// gemini-4-hydrogen et gemini-3.8-flash étaient saturés (503), gemini-4-neon hors quota (429).
// gemini-3.5-flash-lite (≈1 s) sert de dernier recours. GEMINI_MODEL remplace le premier.
const MODELS = [process.env.GEMINI_MODEL || 'gemini-3.6-flash', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'].filter(
  (m, i, all) => all.indexOf(m) === i
);

function getClient() {
  return new GoogleGenAI({ apiKey: GEMINI_API_KEY.value() });
}

function filePart(buffer, mimeType) {
  return { inlineData: { data: buffer.toString('base64'), mimeType } };
}

async function generateJson(parts, extraConfig = {}) {
  // Sans clé (serveur autonome où l'IA est volontairement coupée, voir backend/README.md) :
  // message clair plutôt qu'une erreur interne. La saisie manuelle reste toujours possible.
  if (!GEMINI_API_KEY.value()) {
    throw new HttpsError(
      'failed-precondition',
      "La lecture automatique par IA n'est pas activée pour cet établissement. Saisissez les informations à la main."
    );
  }
  const ai = getClient();
  return runWithFallback(MODELS, async (model) => {
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts }],
      config: { responseMimeType: 'application/json', ...extraConfig },
    });
    return JSON.parse(response.text);
  });
}

function callGemini(prompt, buffer, mimeType) {
  return generateJson([{ text: prompt }, filePart(buffer, mimeType)]);
}

const STUDENT_LIST_SCHEMA = {
  type: 'OBJECT',
  properties: {
    students: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          nom: { type: 'STRING' },
          prenom: { type: 'STRING' },
          sexe: { type: 'STRING', enum: ['M', 'F'], nullable: true },
          dateNaissance: { type: 'STRING', nullable: true },
          isRepeater: { type: 'BOOLEAN' },
          confidenceScore: { type: 'NUMBER' },
        },
        required: ['nom', 'prenom', 'isRepeater', 'confidenceScore'],
      },
    },
  },
  required: ['students'],
};

const STUDENT_LIST_PROMPT = `Tu lis la liste des élèves d'une classe d'un établissement scolaire
camerounais, pour les inscrire. Le document peut être une photo, un PDF, ou le texte extrait d'un
fichier Word (cellules séparées par « | ») ou Excel (CSV, une section « # Feuille : » par feuille).
Règles :
- une entrée par élève, dans l'ordre de la liste ;
- ignore les titres, en-têtes de colonnes, totaux, signatures, cachets et lignes vides ;
- "nom" = nom de famille (souvent écrit en MAJUSCULES), "prenom" = le ou les prénoms ; si le nom
  complet est dans une seule case, sépare-le ainsi ;
- "isRepeater" = true seulement si la ligne porte « R », « Red. », « Redoublant », « Redoublante »
  ou une colonne équivalente cochée ; sinon false ;
- "sexe" = "M" ou "F" seulement s'il est écrit (colonne Sexe, « M/F », « G » pour garçon), sinon
  null ; ne le devine JAMAIS d'après le prénom ;
- "dateNaissance" au format YYYY-MM-DD si elle est écrite, sinon null ;
- "confidenceScore" entre 0 et 1 : ta certitude sur la lecture du nom et du prénom de cette ligne.
Si aucun élève n'est lisible, renvoie "students": [].`;

// Lecture d'une liste d'élèves (import d'une classe). `input` vient de
// lib/studentImport.fileToGeminiInput : soit le fichier lui-même (image, PDF), soit son texte.
async function extractStudentList(input) {
  const documentPart = input.kind === 'file'
    ? filePart(input.buffer, input.mimeType)
    : { text: `--- Document ---\n${input.text}` };
  const parsed = await generateJson(
    [{ text: STUDENT_LIST_PROMPT }, documentPart],
    { responseSchema: STUDENT_LIST_SCHEMA }
  );
  return { students: Array.isArray(parsed && parsed.students) ? parsed.students : [] };
}

// Extraction d'un acte de naissance / pièce d'inscription (section 5.1)
async function extractRegistrationDocument(buffer, mimeType) {
  const prompt = `Tu analyses une photo d'un acte de naissance ou d'une pièce d'état civil
camerounaise pour une inscription scolaire. Extrais les informations suivantes et réponds
UNIQUEMENT avec un objet JSON de cette forme, sans texte additionnel :
{
  "nom": string ou null,
  "prenom": string ou null,
  "dateNaissance": string ou null (format YYYY-MM-DD si déductible),
  "lieuNaissance": string ou null,
  "sexe": "M" ou "F" ou null,
  "nomPere": string ou null,
  "nomMere": string ou null,
  "confidenceScore": number entre 0 et 1
}`;
  return callGemini(prompt, buffer, mimeType);
}

// Extraction d'une fiche de notes manuscrite scannée (section 9.2)
async function extractGradeSheet(buffer, mimeType) {
  const prompt = `Tu analyses la photo d'une fiche de notes scolaire remplie à la main.
Chaque ligne contient un nom d'élève et une note sur 20. Extrais chaque ligne lisible et
réponds UNIQUEMENT avec un objet JSON de cette forme, sans texte additionnel :
{
  "rows": [
    { "rawName": string, "value": number ou null si illisible/absent, "confidenceScore": number entre 0 et 1 }
  ]
}
Si une case indique explicitement "absent" ou "ABS", mets "value": null et précise-le dans rawName tel quel.`;
  const parsed = await callGemini(prompt, buffer, mimeType);
  return Array.isArray(parsed.rows) ? parsed.rows : [];
}

// Extraction d'une fiche d'appel (présences) remplie à la main par le surveillant général.
async function extractAttendanceSheet(buffer, mimeType) {
  const prompt = `Tu analyses la photo d'une fiche d'appel scolaire remplie à la main. Chaque
ligne contient un nom d'élève et une marque de présence. Extrais chaque ligne lisible et réponds
UNIQUEMENT avec un objet JSON de cette forme, sans texte additionnel :
{
  "rows": [
    { "rawName": string, "value": "present" ou "absent" ou null si illisible, "confidenceScore": number entre 0 et 1 }
  ]
}
Une case cochée, "P" ou "présent" signifie "present". Une case cochée "A", "ABS" ou "absent"
signifie "absent". Une ligne sans marque lisible a "value": null.`;
  const parsed = await callGemini(prompt, buffer, mimeType);
  return Array.isArray(parsed.rows) ? parsed.rows : [];
}

module.exports = {
  extractRegistrationDocument, extractGradeSheet, extractAttendanceSheet, extractStudentList, GEMINI_API_KEY,
};
