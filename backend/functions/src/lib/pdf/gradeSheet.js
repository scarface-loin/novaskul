const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

// Fiche de notes vierge à imprimer (generateEmptyGradeSheet - section 9.2 / repris de CENAJES).
// Une fiche = UNE séquence (seq1, seq2, comp...), car le pipeline de scan IA
// (processScannedGradeSheet/submitValidatedGrades) traite les notes séquence par séquence, pas
// plusieurs colonnes à la fois. Le QR imprimé en haut à droite encode un jeton signé
// identifiant école/classe/matière/période/séquence - une sauvegarde papier pour retrouver à
// quoi correspond une fiche si les feuilles physiques sont mélangées (le décodage automatique
// depuis la photo scannée n'est pas encore implémenté - voir CHANGELOG-BACKEND.md).
async function buildEmptyGradeSheetPdf({ school, className, subjectName, periodLabel, sequenceLabel, students, qrPngBytes }) {
  const doc = await PDFDocument.create();
  let page = doc.addPage([595, 842]); // A4 portrait
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const margin = 40;
  let y = 800;

  if (qrPngBytes) {
    const qrImage = await doc.embedPng(qrPngBytes);
    const qrSize = 70;
    page.drawImage(qrImage, { x: 555 - qrSize, y: 842 - margin - qrSize + 20, width: qrSize, height: qrSize });
  }

  page.drawText(school.name || '', { x: margin, y, size: 12, font: bold });
  y -= 18;
  page.drawText(`Classe : ${className}   Matière : ${subjectName}`, { x: margin, y, size: 10, font });
  y -= 14;
  page.drawText(`Période : ${periodLabel}   Séquence : ${sequenceLabel.toUpperCase()}`, { x: margin, y, size: 10, font });
  y -= 24;

  const nameColWidth = 340;
  const gradeColWidth = 595 - 2 * margin - nameColWidth;

  const drawHeaderRow = () => {
    page.drawText('N°', { x: margin, y, size: 9, font: bold });
    page.drawText('Nom et prénom', { x: margin + 25, y, size: 9, font: bold });
    page.drawText(sequenceLabel.toUpperCase(), { x: margin + nameColWidth, y, size: 9, font: bold });
    y -= 4;
    page.drawLine({ start: { x: margin, y }, end: { x: 555, y }, thickness: 0.5, color: rgb(0, 0, 0) });
    y -= 16;
  };

  drawHeaderRow();

  students.forEach((student, index) => {
    if (y < 60) {
      page = doc.addPage([595, 842]);
      y = 800;
      drawHeaderRow();
    }
    page.drawText(String(index + 1), { x: margin, y, size: 9, font });
    page.drawText(student.fullName, { x: margin + 25, y, size: 9, font });
    page.drawLine({
      start: { x: margin + nameColWidth, y: y - 3 },
      end: { x: margin + nameColWidth + gradeColWidth - 10, y: y - 3 },
      thickness: 0.5,
      color: rgb(0.7, 0.7, 0.7),
    });
    y -= 22;
  });

  const bytes = await doc.save();
  return Buffer.from(bytes);
}

// Nom affiché sur la fiche de notes : « (R) » signale un redoublant, comme le badge de l'app.
function gradeSheetStudentName(student) {
  return `${student.nom} ${student.prenom}${student.isRepeater ? ' (R)' : ''}`;
}

module.exports = { buildEmptyGradeSheetPdf, gradeSheetStudentName };
