const { PDFDocument } = require('pdf-lib');

// Un seul navigateur Puppeteer est réutilisé pour générer plusieurs bulletins d'une même
// classe (confirmAndStoreBulletins), afin d'éviter le coût de démarrage de Chromium à
// chaque élève.
//
// Utilise `puppeteer-core` + `@sparticuz/chromium` (binaire Chromium empaqueté pour
// environnements serverless) plutôt que `puppeteer` (qui télécharge son propre Chromium à
// l'installation) : sur Cloud Functions 2nd Gen, ce téléchargement a lieu pendant le build
// distant (Cloud Build) mais ne survit pas dans l'image du conteneur final (le cache où il est
// stocké n'est pas repris), ce qui provoquait en production l'erreur "Could not find Chrome"
// (HTTP 500 sur generateBulletinPDF/confirmAndStoreBulletins - jamais reproduit en local car le
// Chromium téléchargé localement, lui, restait bien présent). @sparticuz/chromium fournit son
// binaire comme dépendance npm normale, donc correctement inclus par le build.
//
// Requis PARESSEUSEMENT (à l'intérieur de la fonction, pas en haut du fichier) : `index.js`
// importe tous les modules de toutes les fonctions de façon "eager" pour construire la liste
// des Cloud Functions exportées, donc un `require(...)` en haut de fichier alourdirait le
// démarrage à froid de TOUTES les fonctions (même celles qui ne génèrent jamais de PDF), et peut
// même faire échouer le déploiement (la CLI a 10s pour analyser le code et abandonne au-delà -
// déjà observé avec l'ajout de `jimp`, voir CHANGELOG-BACKEND.md).
async function withBrowser(fn) {
  const puppeteer = require('puppeteer-core');
  const chromium = require('@sparticuz/chromium');
  const browser = await puppeteer.launch({
    args: await puppeteer.defaultArgs({ args: chromium.args, headless: 'shell' }),
    executablePath: await chromium.executablePath(),
    headless: 'shell',
  });
  try {
    return await fn(browser);
  } finally {
    await browser.close();
  }
}

async function htmlToPdfBuffer(browser, html) {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const buffer = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' } });
    return Buffer.from(buffer);
  } finally {
    await page.close();
  }
}

async function renderSingleHtmlToPdf(html) {
  return withBrowser((browser) => htmlToPdfBuffer(browser, html));
}

async function mergePdfBuffers(buffers) {
  const merged = await PDFDocument.create();
  for (const buf of buffers) {
    const doc = await PDFDocument.load(buf);
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  }
  const bytes = await merged.save();
  return Buffer.from(bytes);
}

module.exports = { withBrowser, htmlToPdfBuffer, renderSingleHtmlToPdf, mergePdfBuffers };
