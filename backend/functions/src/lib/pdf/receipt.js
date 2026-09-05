const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { REPUBLIC_HEADER } = require('../../config/constants');

// Reçus générés à la volée, jamais persistés dans Storage (sections 5.4, 6, 15) : la donnée
// structurée (Firestore) fait foi et permet de régénérer le PDF à tout moment.
async function buildReceiptPdf({ school, title, lines, footerNote }) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([420, 595]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let y = 560;
  const drawCentered = (text, size, useFont) => {
    const width = useFont.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (420 - width) / 2, y, size, font: useFont });
    y -= size + 6;
  };

  drawCentered(REPUBLIC_HEADER.republique_fr, 9, bold);
  drawCentered(REPUBLIC_HEADER.republique_en, 8, font);
  drawCentered(REPUBLIC_HEADER.devise_fr, 8, font);
  drawCentered(REPUBLIC_HEADER.devise_en, 8, font);
  y -= 8;
  drawCentered(school.name || '', 12, bold);
  if (school.ministryHeader) {
    drawCentered(school.ministryHeader.sigle || '', 8, font);
  }
  y -= 12;
  page.drawLine({ start: { x: 30, y }, end: { x: 390, y }, thickness: 1, color: rgb(0, 0, 0) });
  y -= 24;

  drawCentered(title, 13, bold);
  y -= 16;

  for (const line of lines) {
    page.drawText(`${line.label} :`, { x: 30, y, size: 10, font: bold });
    page.drawText(String(line.value ?? ''), { x: 170, y, size: 10, font });
    y -= 20;
  }

  y -= 20;
  page.drawLine({ start: { x: 30, y }, end: { x: 390, y }, thickness: 0.5, color: rgb(0.6, 0.6, 0.6) });
  y -= 20;

  if (footerNote) {
    page.drawText(footerNote, { x: 30, y, size: 8, font });
    y -= 20;
  }

  page.drawText(`Émis le ${new Date().toLocaleDateString('fr-FR')}`, { x: 30, y: 40, size: 8, font });
  page.drawText('Signature / Cachet :', { x: 250, y: 40, size: 8, font });

  const bytes = await doc.save();
  return Buffer.from(bytes);
}

module.exports = { buildReceiptPdf };
