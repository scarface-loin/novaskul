const { REPUBLIC_HEADER } = require('../../config/constants');
const { escapeHtml } = require('../htmlEscape');
const { buildKerawaBulletinHtml, usesKerawaModel } = require('./bulletinKerawa');

// Gabarit HTML -> PDF (via Puppeteer), construit pour reproduire d'assez près la structure des
// deux modèles fournis par le client :
//   - "secondaire" (Lycée Bilingue de Deido) : bulletin ANNUEL, matières à plat, 6 séquences
//     réparties en 3 trimestres, récapitulatif Moyenne/Total/Rang par trimestre puis annuel,
//     section Discipline, décision du conseil de classe.
//   - "primaire" (École publique de Biyem-assi) : bulletin TRIMESTRIEL, matières regroupées
//     par domaine avec sous-totaux, appréciation qualitative par matière, 4 encarts de
//     synthèse (résultat de l'élève / profil de classe / travail / conduite).
// Le choix du gabarit suit `config.regroupementParDomaine` (déjà la donnée structurante du
// modèle de données - section 10.2), pas le type d'établissement en dur, pour rester
// personnalisable établissement par établissement comme demandé.
function fmt(n, decimals = 2) {
  return n != null ? Number(n).toFixed(decimals) : '-';
}

// Charte sobre : une seule couleur d'accent (bleu marine), en-têtes de tableaux gris-bleu très
// clair, filets fins. Pensé pour rester propre à l'impression noir et blanc.
function baseStyles() {
  return `
    * { box-sizing: border-box; }
    body { font-family: 'Helvetica', Arial, sans-serif; font-size: 10.5px; color: #1a1a1a; margin: 0; padding: 18px 22px; }
    table { width: 100%; border-collapse: collapse; }
    .header-table td { vertical-align: top; padding: 0 4px; }
    .header-col { width: 40%; font-size: 7px; line-height: 1.2; text-align: center; color: #1a1a1a; }
    .header-col .bold { font-weight: bold; text-transform: uppercase; }
    .header-col .motto { font-style: italic; }
    .header-col .stars { letter-spacing: 1px; line-height: 1; color: #1f3a5f; }
    .header-logo { width: 20%; text-align: center; vertical-align: middle; }
    .header-logo img { max-width: 68px; max-height: 68px; }
    .school-name { text-align: center; font-size: 15px; font-weight: bold; color: #1f3a5f; margin-top: 6px; letter-spacing: 0.3px; }
    .school-contact { text-align: center; font-size: 8.5px; color: #4a5563; margin-top: 1px; }
    hr { border: none; border-top: 1.5px solid #1f3a5f; border-bottom: 0.5px solid #1f3a5f; height: 2px; margin: 6px 0 8px; }
    .title-main { text-align: center; font-size: 13px; font-weight: bold; text-transform: uppercase; color: #1f3a5f; margin: 6px 0 2px; letter-spacing: 0.4px; }
    .title-sub { text-align: center; font-size: 11px; font-weight: bold; color: #1f3a5f; margin-bottom: 8px; }
    .info-table td { border: 0.6px solid #9aa5b1; padding: 3px 6px; font-size: 9.5px; }
    .info-table .label { font-weight: bold; width: 22%; background: #f3f5f8; color: #1f3a5f; }
    .grades-table { margin-top: 8px; }
    .grades-table th, .grades-table td { border: 0.6px solid #9aa5b1; padding: 3px 4px; font-size: 9px; text-align: center; }
    .grades-table th { background: #e9eef5; color: #1f3a5f; font-weight: bold; }
    .grades-table td.subject-name { text-align: left; }
    .grades-table .teacher { display: block; font-size: 7.5pt; color: #555; font-style: italic; }
    .grades-table tbody tr:nth-child(even) td { background: #fafbfc; }
    .grades-table tr.domaine-row td { background: #eef2f7; font-weight: bold; color: #1f3a5f; }
    .section-title { font-weight: bold; font-size: 10px; margin: 10px 0 3px; text-transform: uppercase; color: #1f3a5f; }
    .boxes-row { display: flex; gap: 6px; margin-top: 8px; }
    .box { border: 0.6px solid #9aa5b1; flex: 1; padding: 4px 6px; font-size: 8.8px; }
    .box .box-title { font-weight: bold; background: #e9eef5; color: #1f3a5f; margin: -4px -6px 4px; padding: 3px 6px; text-align: center; text-transform: uppercase; font-size: 8.5px; }
    .box table td { padding: 1px 0; font-size: 8.8px; border: none; }
    .box table td.val { text-align: right; font-weight: bold; }
    .recap-table { margin-top: 8px; }
    .recap-table td, .recap-table th { border: 0.6px solid #9aa5b1; padding: 3px 6px; font-size: 9px; text-align: center; }
    .recap-table th { background: #e9eef5; color: #1f3a5f; }
    .highlight-row td { font-weight: bold; }
    .bigboxes-row { display: flex; gap: 10px; margin-top: 10px; }
    .bigbox { flex: 1; border: 1px solid #1f3a5f; text-align: center; padding: 6px; }
    .bigbox .bigbox-label { font-size: 8.5px; font-weight: bold; color: #1f3a5f; }
    .bigbox .bigbox-value { font-size: 17px; font-weight: bold; margin-top: 2px; }
    .decision-box { margin-top: 10px; border: 1px solid #1f3a5f; background: #f3f5f8; text-align: center; padding: 6px; font-weight: bold; font-size: 11.5px; text-transform: uppercase; color: #1f3a5f; }
    .footer-row { display: flex; justify-content: space-between; margin-top: 16px; }
    .footer-row .signature { flex: 1; text-align: center; font-size: 9px; }
    /* Espace réservé à la signature et au cachet (le cachet du chef d'établissement est large). */
    .footer-row .signature .space { height: 100px; }
    .footer-row .signature .line { margin-top: 0; border-top: 0.6px solid #4a5563; width: 80%; margin-left: auto; margin-right: auto; }
    .verification { display: flex; align-items: center; gap: 8px; margin-top: 14px; border-top: 0.6px solid #d5dbe3; padding-top: 6px; }
    .verification img { width: 55px; height: 55px; }
    .verification .verif-text { font-size: 7.5px; color: #4a5563; line-height: 1.3; }
  `;
}

// Libellés imprimés des champs de discipline et de travail (clés de bulletinTemplateConfig).
const FIELD_LABELS = {
  absencesJustifiees: 'Absences justifiées (h)',
  absencesNonJustifiees: 'Absences non justifiées (h)',
  absencesTotales: 'Absences totales',
  absencesNJ: 'Absences non justifiées',
  consignes: 'Consignes (h)',
  exclusions: 'Exclusions (jours)',
  avertissementTravail: 'Avertissement de travail',
  blameTravail: 'Blâme de travail',
  avertissementConduite: 'Avertissement de conduite',
  blameConduite: 'Blâme de conduite',
  tableauHonneur: "Tableau d'honneur",
  encouragement: 'Encouragements',
  felicitation: 'Félicitations',
};
const fieldLabel = (key) => FIELD_LABELS[key] || key;

// Libellés des colonnes de notes et titre : ceux du bulletin (séquence ou trimestre), sinon
// l'ancien comportement fondé sur `sequencesParPeriode` pour les bulletins déjà calculés.
function columnLabels(meta, config) {
  if (meta?.sequenceLabels?.length) return meta.sequenceLabels;
  return (config.sequencesParPeriode || []).map((s) => s.toUpperCase());
}

// Entête officielle, sur le modèle des bulletins des établissements publics : colonnes
// française et anglaise centrées, logo au milieu (espace laissé vide sans logo), nom de
// l'établissement puis son adresse (pas de téléphone).
// Une école peut fournir son propre texte (`school.bulletinHeader` : lignes `fr` et `en`, et la
// ligne `etablissement` sous le logo) quand l'en-tête standard ne reflète pas sa tutelle.
function customColumn(lines) {
  return lines
    .map((line, i) => {
      if (/^\*+$/.test(line.trim())) return '<div class="stars">***</div>';
      return `<div class="${i === 0 ? 'bold' : i === 1 ? 'motto' : ''}">${escapeHtml(line)}</div>`;
    })
    .join('');
}

function renderOfficialHeader(school, logoDataUri) {
  const mh = school.ministryHeader || {};
  const custom = school.bulletinHeader;
  const hasCustom = Array.isArray(custom?.fr) && Array.isArray(custom?.en);
  const column = (lang) => hasCustom ? `
        <td class="header-col">${customColumn(custom[lang])}</td>` : `
        <td class="header-col">
          <div class="bold">${escapeHtml(REPUBLIC_HEADER[`republique_${lang}`])}</div>
          <div class="motto">${escapeHtml(REPUBLIC_HEADER[`devise_${lang}`])}</div>
          <div class="stars">***</div>
          ${mh[`ministere_${lang}`] ? `<div class="bold">${escapeHtml(mh[`ministere_${lang}`])}</div>` : ''}
          ${mh[`delegationRegionale_${lang}`] ? `<div>${escapeHtml(mh[`delegationRegionale_${lang}`])}</div>` : ''}
          ${mh[`delegationDepartementale_${lang}`] ? `<div>${escapeHtml(mh[`delegationDepartementale_${lang}`])}</div>` : ''}
        </td>`;

  return `
    <table class="header-table">
      <tr>
        ${column('fr')}
        <td class="header-logo">${logoDataUri ? `<img src="${logoDataUri}" alt="logo" />` : ''}</td>
        ${column('en')}
      </tr>
    </table>
    ${hasCustom && custom.etablissement
      ? `<div class="school-name">${escapeHtml(custom.etablissement)}</div>`
      : `<div class="school-name">${escapeHtml(school.name)}</div>
    ${school.address ? `<div class="school-contact">${escapeHtml(school.address)}</div>` : ''}`}
    <hr/>
  `;
}

function renderVerificationBlock(qrDataUri) {
  if (!qrDataUri) return '';
  return `
    <div class="verification">
      <img src="${qrDataUri}" alt="QR de vérification" />
      <div class="verif-text">Document authentifiable par scan du code QR.<br/>Scan to verify the authenticity of this document.</div>
    </div>
  `;
}

// ---------- Modèle "primaire" (regroupement par domaine, trimestriel) ----------

// Nom de la matière, avec l'enseignant en dessous.
function subjectCell(s) {
  return `<td class="subject-name">${escapeHtml(s.name)}${s.teacherName ? `<span class="teacher">${escapeHtml(s.teacherName)}</span>` : ''}</td>`;
}

// Note d'une séquence : « Abs. NJ » (compté 0) ou « Abs. J » (non compté) pour une absence.
function sequenceCell(s, i) {
  const absence = s.sequenceAbsences?.[i];
  if (absence === 'non_justifiee') return '<td>Abs. NJ</td>';
  if (absence === 'justifiee') return '<td>Abs. J</td>';
  const v = s.sequenceValues[i];
  return `<td>${v != null ? fmt(v) : '-'}</td>`;
}

function renderPrimaireSubjectRows(domaines) {
  return domaines.map((d) => `
    ${d.subjects.map((s) => `
      <tr>
        ${subjectCell(s)}
        ${s.sequenceValues.map((_, i) => sequenceCell(s, i)).join('')}
        <td>${fmt(s.moyenne)}</td>
        <td>${s.coefficient}</td>
        <td>${fmt(s.total)}</td>
        <td>${s.rang ?? '-'}</td>
        <td>${escapeHtml(s.appreciation || '-')}</td>
      </tr>
    `).join('')}
    <tr class="domaine-row">
      <td class="subject-name" colspan="${1 + (d.subjects[0]?.sequenceValues.length || 0)}">TOTAL ${escapeHtml(d.label.toUpperCase())}</td>
      <td>${fmt(d.moyenne)}</td>
      <td>${d.subjects.reduce((a, s) => a + s.coefficient, 0)}</td>
      <td>${fmt(d.subjects.reduce((a, s) => a + (s.total ?? 0), 0))}</td>
      <td>-</td>
      <td>${escapeHtml(appreciationForValue(d.moyenne, d.seuilsAppreciation))}</td>
    </tr>
  `).join('');
}

function appreciationForValue(value, thresholds) {
  if (value == null || !thresholds || thresholds.length === 0) return '-';
  const sorted = [...thresholds].sort((a, b) => b.min - a.min);
  const t = sorted.find((th) => value >= th.min);
  return t ? t.label : '-';
}

function renderPrimaireBulletin({ school, student, classDoc, period, computedResults, classProfileSnapshot, config, meta, discipline, travail, decision, classTeacherName, logoDataUri, qrDataUri }) {
  const sequenceLabels = columnLabels(meta, config);
  const domaines = (computedResults.domaines || []).map((d) => ({ ...d, seuilsAppreciation: config.seuilsAppreciation }));
  const cp = classProfileSnapshot || {};

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>${baseStyles()}</style></head>
  <body>
    ${renderOfficialHeader(school, logoDataUri)}
    <div class="title-main">${escapeHtml(meta?.title || `Bulletin Scolaire - ${period.label}`)}</div>
    <div class="title-sub">Année scolaire : ${escapeHtml(school.academicYear)}</div>

    <table class="info-table">
      <tr><td class="label">Nom et prénom</td><td>${escapeHtml(student.nom)} ${escapeHtml(student.prenom)}</td>
          <td class="label">Matricule</td><td>${escapeHtml(student.matricule)}</td></tr>
      <tr><td class="label">Né(e) le</td><td>${escapeHtml(student.dateNaissance)} à ${escapeHtml(student.lieuNaissance)}</td>
          <td class="label">Classe</td><td>${escapeHtml(classDoc.name)}</td></tr>
      <tr><td class="label">Enseignant(e) principal(e)</td><td>${escapeHtml(classTeacherName || '-')}</td>
          <td class="label">Effectif</td><td>${computedResults.effectifClasse}</td></tr>
    </table>

    <table class="grades-table">
      <thead>
        <tr>
          <th rowspan="2">Matières</th>
          ${sequenceLabels.map((s) => `<th>${escapeHtml(s)}</th>`).join('')}
          <th rowspan="2">Moy</th>
          <th rowspan="2">Coef</th>
          <th rowspan="2">Total</th>
          <th rowspan="2">Rang</th>
          <th rowspan="2">Appréciation</th>
        </tr>
      </thead>
      <tbody>${renderPrimaireSubjectRows(domaines)}</tbody>
    </table>

    ${computedResults.annual ? renderRecapTable(computedResults, classProfileSnapshot, meta) : ''}

    <div class="boxes-row">
      <div class="box">
        <div class="box-title">${meta ? 'Résultat' : config.bulletinScope === 'annuel' ? 'Résultat annuel' : 'Résultat du trimestre'}</div>
        <table>
          <tr><td>Moyenne de l'élève</td><td class="val">${fmt(computedResults.moyenneGenerale)} / 20</td></tr>
          <tr><td>Rang de l'élève</td><td class="val">${computedResults.rang ?? '-'} / ${computedResults.effectifClasse}</td></tr>
          <tr><td colspan="2" style="text-align:center; font-weight:bold; padding-top:4px;">${escapeHtml(appreciationForValue(computedResults.moyenneGenerale, config.seuilsAppreciation))}</td></tr>
        </table>
      </div>
      <div class="box">
        <div class="box-title">Profil de la classe</div>
        <table>
          <tr><td>Moyenne classe</td><td class="val">${fmt(cp.moyenneClasse)}</td></tr>
          <tr><td>% Réussite</td><td class="val">${cp.tauxReussite != null ? fmt(cp.tauxReussite, 1) + '%' : '-'}</td></tr>
          <tr><td>Moyenne max</td><td class="val">${fmt(cp.moyenneMax)}</td></tr>
          <tr><td>Moyenne min</td><td class="val">${fmt(cp.moyenneMin)}</td></tr>
        </table>
      </div>
      <div class="box">
        <div class="box-title">Travail de l'élève</div>
        <table>
          ${(config.mentionsTravail || []).map((key) => `<tr><td>${escapeHtml(fieldLabel(key))}</td><td class="val">${escapeHtml(travail?.[key] ?? 'Non')}</td></tr>`).join('')}
        </table>
      </div>
      <div class="box">
        <div class="box-title">Conduite de l'élève</div>
        <table>
          ${(config.champsDiscipline || []).map((key) => `<tr><td>${escapeHtml(fieldLabel(key))}</td><td class="val">${escapeHtml(discipline?.[key] ?? 0)}</td></tr>`).join('')}
        </table>
      </div>
    </div>

    <div class="footer-row">
      <div class="signature">Visa du parent<div class="space"></div><div class="line"></div></div>
      <div class="signature">Décision du conseil de classe<br/><strong>${escapeHtml(decision || '-')}</strong><div class="space"></div><div class="line"></div></div>
      <div class="signature">Visa du chef d'établissement<div class="space"></div><div class="line"></div></div>
    </div>

    ${renderVerificationBlock(qrDataUri)}
  </body></html>`;
}

// ---------- Modèle "secondaire" (matières à plat, annuel, 6 séquences / 3 trimestres) ----------

function renderSecondaireSubjectRows(subjects, sequenceLabels) {
  return subjects.map((s) => `
    <tr>
      ${subjectCell(s)}
      ${sequenceLabels.map((_, i) => sequenceCell(s, i)).join('')}
      <td>${fmt(s.moyenne)}</td>
      <td>${s.coefficient}</td>
      <td>${fmt(s.total)}</td>
      <td>${s.rang ?? '-'}</td>
      <td>${escapeHtml(s.appreciation || '-')}</td>
    </tr>
  `).join('');
}

function renderRecapTable(computedResults, classProfileSnapshot, meta) {
  const own = { moyenneGenerale: computedResults.moyenneGenerale, rang: computedResults.rang, classProfileSnapshot };
  let columns;
  if (computedResults.annual) {
    columns = [...computedResults.trimesterBreakdown, { label: 'Annuel', ...computedResults.annual }];
  } else if (meta) {
    columns = [{ label: 'Résultat', ...own }];
  } else {
    columns = [...(computedResults.trimesterBreakdown || []), { label: 'Annuel', ...own }];
  }
  return `
    <table class="recap-table">
      <thead><tr><th>Récapitulatif</th>${columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join('')}</tr></thead>
      <tbody>
        <tr><td>Moyenne</td>${columns.map((c) => `<td>${fmt(c.moyenneGenerale)}</td>`).join('')}</tr>
        <tr><td>Rang</td>${columns.map((c) => `<td>${c.rang ?? '-'} / ${c.classProfileSnapshot?.effectif ?? '-'}</td>`).join('')}</tr>
        <tr><td>Moyenne classe</td>${columns.map((c) => `<td>${fmt(c.classProfileSnapshot?.moyenneClasse)}</td>`).join('')}</tr>
        <tr><td>Moyenne la + forte</td>${columns.map((c) => `<td>${fmt(c.classProfileSnapshot?.moyenneMax)}</td>`).join('')}</tr>
        <tr><td>Moyenne la + faible</td>${columns.map((c) => `<td>${fmt(c.classProfileSnapshot?.moyenneMin)}</td>`).join('')}</tr>
      </tbody>
    </table>
  `;
}

function renderSecondaireBulletin({ school, student, classDoc, period, computedResults, classProfileSnapshot, config, meta, discipline, decision, classTeacherName, logoDataUri, qrDataUri }) {
  const sequenceLabels = columnLabels(meta, config);
  const legacyAnnual = !meta && config.bulletinScope === 'annuel';
  const annual = computedResults.annual || (legacyAnnual ? computedResults : null);
  const subjects = [...(computedResults.subjects || [])].sort((a, b) => a.order - b.order);

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>${baseStyles()}</style></head>
  <body>
    ${renderOfficialHeader(school, logoDataUri)}
    <div class="title-main">Bulletin de notes / Report Card</div>
    <div class="title-sub">${escapeHtml(meta?.title || `Bulletin ${legacyAnnual ? 'Annuel' : ''}`)} ${escapeHtml(school.academicYear)}</div>

    <table class="info-table">
      <tr><td class="label">Classe</td><td>${escapeHtml(classDoc.name)}</td>
          <td class="label">Effectif</td><td>${computedResults.effectifClasse}</td></tr>
      <tr><td class="label">Nom</td><td>${escapeHtml(student.nom)}</td>
          <td class="label">Matricule</td><td>${escapeHtml(student.matricule)}</td></tr>
      <tr><td class="label">Prénom</td><td>${escapeHtml(student.prenom)}</td>
          <td class="label">Redoublant(e)</td><td>${student.isRepeater ? 'Oui' : 'Non'}</td></tr>
      <tr><td class="label">Professeur principal</td><td colspan="3">${escapeHtml(classTeacherName || '-')}</td></tr>
    </table>

    <table class="grades-table">
      <thead>
        ${meta ? `
        <tr>
          <th>Matières</th>
          ${sequenceLabels.map((s) => `<th>${escapeHtml(s)}</th>`).join('')}
          <th>Moy</th><th>Coef</th><th>Total</th><th>Rang</th><th>Appréciation</th>
        </tr>` : `
        <tr>
          <th rowspan="2">Matières</th>
          ${['Trim. 1', 'Trim. 2', 'Trim. 3'].map((t, i) => sequenceLabels[i * 2] ? `<th colspan="2">${t}</th>` : '').join('')}
          <th rowspan="2">Moy</th>
          <th rowspan="2">Coef</th>
          <th rowspan="2">Total</th>
          <th rowspan="2">Rang</th>
          <th rowspan="2">Appréciation</th>
        </tr>
        <tr>${sequenceLabels.map((s) => `<th>${escapeHtml(s)}</th>`).join('')}</tr>`}
      </thead>
      <tbody>${renderSecondaireSubjectRows(subjects, sequenceLabels)}</tbody>
    </table>

    ${renderRecapTable(computedResults, classProfileSnapshot, meta)}

    <div class="section-title">Discipline</div>
    <table class="recap-table">
      <tbody>
        <tr>${(config.champsDiscipline || []).map((key) => `<th>${escapeHtml(fieldLabel(key))}</th>`).join('')}</tr>
        <tr>${(config.champsDiscipline || []).map((key) => `<td>${escapeHtml(discipline?.[key] ?? 0)}</td>`).join('')}</tr>
      </tbody>
    </table>

    <div class="bigboxes-row">
      <div class="bigbox">
        <div class="bigbox-label">${annual ? 'MOYENNE ANNUELLE / ANNUAL AVERAGE' : 'MOYENNE / AVERAGE'}</div>
        <div class="bigbox-value">${fmt((annual || computedResults).moyenneGenerale)} / 20</div>
      </div>
      <div class="bigbox">
        <div class="bigbox-label">${annual ? 'RANG ANNUEL / ANNUAL RANK' : 'RANG / RANK'}</div>
        <div class="bigbox-value">${(annual || computedResults).rang ?? '-'} / ${computedResults.effectifClasse}</div>
      </div>
    </div>

    ${annual || decision ? `<div class="decision-box">${escapeHtml(decision || 'Décision en attente')}</div>` : ''}

    <div class="footer-row">
      <div class="signature">Fait à ${escapeHtml(school.address || '')}, le ${new Date().toLocaleDateString('fr-FR')}</div>
      <div class="signature">Visa du parent<div class="space"></div><div class="line"></div></div>
      <div class="signature">Le Proviseur / The Principal<div class="space"></div><div class="line"></div></div>
    </div>

    ${renderVerificationBlock(qrDataUri)}
  </body></html>`;
}

function buildBulletinHtml(args) {
  // Lycée de Kerawa : deux gabarits propres à l'établissement (6e/5e et 4e/3e), voir bulletinKerawa.js.
  // Les autres niveaux de Kerawa (2nde et au-delà) retombent sur le gabarit général ci-dessous.
  if (usesKerawaModel(args.school, args.config)) {
    const html = buildKerawaBulletinHtml(args, { fmt, baseStyles, renderOfficialHeader, subjectCell, sequenceCell, columnLabels });
    if (html) return html;
  }
  return args.config.regroupementParDomaine
    ? renderPrimaireBulletin(args)
    : renderSecondaireBulletin(args);
}

module.exports = { buildBulletinHtml };
