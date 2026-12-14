const { escapeHtml } = require('../htmlEscape');

// Gabarits de bulletin propres au Lycée de Kerawa. Ils reprennent le contenu des bulletins
// officiels de l'établissement (deux modèles distincts) avec la charte sobre de l'application :
//   - premier cycle (6e, 5e, 4e, 3e) : bulletin par compétences (APC) - cote, [Min - Max] de
//                 classe, compétence acquise ;
//   - second cycle (2nde, 1ère, Tle) : bulletin par disciplines - mention, rang par matière, visa,
//                 discipline et décisions du conseil de classe, matières regroupées en 1er groupe / 2e groupe / Autres
//                 avec un sous-total par groupe (arrêté n° 92/22/MINESEC du 17 mars 2022).
// Dans les deux modèles : ligne des totaux sous le tableau des notes, puis le bas de page est
// réparti en deux colonnes (discipline et décisions d'un côté, performance pédagogique et
// appréciations de l'autre).

// ---------- Reconnaissance de l'établissement et du niveau ----------

// Le gabarit s'active par `bulletinTemplateConfig.modele: 'kerawa'`, ou à défaut parce que le nom
// de l'établissement (ou sa ligne d'en-tête personnalisée) contient « Kerawa ».
function usesKerawaModel(school, config) {
  if (config?.modele) return config.modele === 'kerawa';
  return /kerawa/i.test(`${school?.name || ''} ${school?.bulletinHeader?.etablissement || ''}`);
}

const SECOND_CYCLE_RE = /^\s*(?:2\s*(?:nde|de|nd)|seconde|1\s*(?:ère|ere|re)|premi[èe]re|tle|terminale)(?![a-zà-ÿ])/i;

// 'apc' pour la 6e et la 5e (compétences), 'disciplines' pour la 4e et la 3e (mention, rang, visa),
// 'groupes' pour le second cycle (2nde, 1ère, Tle),
// null pour le reste.
function kerawaLayoutFor(classDoc) {
  for (const text of [classDoc?.level, classDoc?.name]) {
    const m = /^\s*(6|5|4|3)\s*(?:ème|eme|ième|ieme|è|e)(?![a-zà-ÿ])/i.exec(String(text || ''));
    if (m) return Number(m[1]) >= 5 ? 'apc' : 'disciplines';
    if (SECOND_CYCLE_RE.test(String(text || ''))) return 'groupes';
  }
  return null;
}

// ---------- 2nde / 1ère / Tle : groupes de matières de l'arrêté 92/22 ----------

const stripAccents = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Matière du bulletin -> discipline de l'arrêté. L'ordre compte : « Éducation physique » avant
// « physique », « citoyenneté » avant « littérature »...
const DISCIPLINE_PATTERNS = [
  ['eps', /sport|\beps\b|education physique/],
  ['ecm', /citoyennet|\becm\b|morale|citizenship/],
  ['dtsm', /dessin et tech|systemes mecaniques/],
  ['fem', /fabrication/],
  ['svt', /\bsvt|vie et de la terre|biolog/],
  ['litterature', /litterature|literature/],
  ['langue_fr', /langue francaise|^francais|^french/],
  ['philo', /philo/],
  ['anglais', /anglais|english/],
  ['latin', /latin/],
  ['grec', /\bgrec/],
  ['lv', /langue vivante|allemand|espagnol|italien|chinois|arabe/],
  ['maths', /math/],
  ['physique', /phys/],
  ['chimie', /chim/],
  ['info', /informatique|\btic\b|computer/],
  ['histoire', /histoire|history/],
  ['geo', /geograph/],
  ['sciences', /^sciences?$/],
  ['ln', /langues? nationales?/],
  ['cn', /cultures? nationales?/],
  ['art', /artistique|dessin/],
  ['tm', /travail manuel|\btm\b|manual/],
  ['algo', /algorithm|programmation/],
  ['si', /systemes? d.information/],
  ['maint', /maintenance|multimedia/],
  ['reseau', /reseau/],
  ['cinema', /cinema|filmique|film\b/],
];
function disciplineOf(subjectName) {
  const n = stripAccents(subjectName).replace(/\s+/g, ' ').trim();
  const hit = DISCIPLINE_PATTERNS.find(([, re]) => re.test(n));
  return hit ? hit[0] : null;
}

// Disciplines du 1er groupe par série (le reste des disciplines de l'arrêté va au 2e groupe).
const LETTRES = ['litterature', 'langue_fr', 'philo', 'anglais'];
const GROUP1_BY_SERIE = {
  A1: ['latin', 'grec', 'litterature'],
  A2: ['latin', 'lv', ...LETTRES],
  A3: ['latin', ...LETTRES],
  A4: [...LETTRES, 'lv'],
  A5: [...LETTRES, 'lv'],
  ABI: [...LETTRES, 'lv'],
  C: ['maths', 'physique', 'chimie', 'info'],
  D: ['svt', 'maths', 'chimie', 'info'],
  E: ['maths', 'physique', 'chimie', 'dtsm', 'fem'],
  TI: ['algo', 'si', 'maint', 'reseau', 'maths', 'physique', 'chimie'],
  SH: ['geo', 'histoire', 'litterature', 'langue_fr', 'philo', 'anglais', 'ecm'],
  AC: ['cinema'],
};

// Série lue dans le nom de la classe : « 2nde C1 » -> C, « Tle A4 Esp » -> A4, « 1ère TI » -> TI.
function serieOf(classDoc) {
  for (const text of [classDoc?.name, classDoc?.level]) {
    const rest = String(text || '').replace(SECOND_CYCLE_RE, '').trim();
    const m = /^(a\s*bi|abi|a\s*[1-5]|ac|sh|ti|c|d|e)(?![a-z])/i.exec(rest);
    if (m) return m[1].replace(/\s+/g, '').toUpperCase();
  }
  return null;
}

// '1' | '2' | 'autres'. Un champ `groupe` posé sur la matière l'emporte ; sinon on suit l'arrêté
// pour la série de la classe ; une matière hors arrêté, ou une série inconnue, va dans « Autres ».
function groupOf(subject, classDoc) {
  const explicit = String(subject.groupe ?? '').toLowerCase();
  if (/^(1|1er|1e|premier)/.test(explicit)) return '1';
  if (/^(2|2e|2eme|second|deuxieme)/.test(stripAccents(explicit))) return '2';
  if (/^autre/.test(explicit)) return 'autres';
  const serie = serieOf(classDoc);
  const discipline = disciplineOf(subject.name);
  if (!serie || !GROUP1_BY_SERIE[serie] || !discipline) return 'autres';
  const secondeSvtC = serie === 'C' && discipline === 'svt' && /^\s*(2|seconde)/i.test(`${classDoc?.level || ''} ${classDoc?.name || ''}`);
  return GROUP1_BY_SERIE[serie].includes(discipline) || secondeSvtC ? '1' : '2';
}

// ---------- Barèmes relevés sur les bulletins officiels ----------

// 6e / 5e : la cote et la compétence se lisent sur la partie entière de la moyenne sur 20.
const APC_SCALE = [
  { min: 17, cote: 'A', comp: 'CTBA' },
  { min: 16, cote: 'A', comp: 'CBA' },
  { min: 15, cote: 'B+', comp: 'CBA' },
  { min: 14, cote: 'B', comp: 'CA' },
  { min: 13, cote: 'C+', comp: 'CA' },
  { min: 12, cote: 'C+', comp: 'CMA' },
  { min: 11, cote: 'C', comp: 'CMA' },
  { min: 10, cote: 'C', comp: 'CNA' },
  { min: 0, cote: 'D', comp: 'CNA' },
];
const COMPETENCE_LABELS = {
  CTBA: 'Compétences très bien acquises (CTBA)',
  CBA: 'Compétences bien acquises (CBA)',
  CA: 'Compétences acquises (CA)',
  CMA: 'Compétences moyennement acquises (CMA)',
  CNA: 'Compétences non acquises (CNA)',
};

function apcGrade(value) {
  if (value == null) return null;
  const whole = Math.floor(value + 1e-9);
  return APC_SCALE.find((t) => whole >= t.min) || null;
}

// 4e / 3e : mention de la matière.
const MENTION_SCALE = [
  { min: 17, label: 'A' },
  { min: 16, label: 'B+' },
  { min: 15, label: 'B' },
  { min: 13, label: 'C+' },
  { min: 11, label: 'C' },
  { min: 0, label: 'D' },
];

// Une matière dont toutes les séquences notées sont des absences non justifiées est « NA ».
function mentionFor(subject) {
  if (subject.moyenne == null) return null;
  const absences = subject.sequenceAbsences || [];
  const noted = (subject.sequenceValues || []).map((v, i) => ({ v, a: absences[i] })).filter((x) => x.v != null);
  if (noted.length > 0 && noted.every((x) => x.a === 'non_justifiee')) return 'NA';
  return MENTION_SCALE.find((t) => subject.moyenne >= t.min).label;
}

// Appréciation de la moyenne générale (« Passable », « Bien »...) : barème de l'établissement,
// sinon celui par défaut de l'application.
const DEFAULT_APPRECIATIONS = [
  { min: 18, label: 'Excellent' },
  { min: 16, label: 'Très bien' },
  { min: 14, label: 'Bien' },
  { min: 12, label: 'Assez bien' },
  { min: 10, label: 'Passable' },
  { min: 7, label: 'Insuffisant' },
  { min: 0, label: 'Faible' },
];
function appreciationOf(value, config) {
  if (value == null) return '-';
  const scale = config?.seuilsAppreciation?.length ? config.seuilsAppreciation : DEFAULT_APPRECIATIONS;
  const t = [...scale].sort((a, b) => b.min - a.min).find((th) => value >= th.min);
  return t ? t.label : '-';
}

// ---------- Petits utilitaires ----------

const isOn = (v) => v === true || v === 'Oui' || Number(v) > 0;
const fmtCoef = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const rankLabel = (rang, effectif) => (rang == null ? 'N.C.' : `${rang === 1 ? '1er' : `${rang}e`}${effectif ? ` / ${effectif}` : ''}`);
const shortSequence = (label) => String(label).replace(/^s[ée]quence\s*(\d+)/i, 'Séq. $1');

function subjectTotals(subjects) {
  const counted = subjects.filter((s) => s.moyenne != null);
  const coef = counted.reduce((a, s) => a + s.coefficient, 0);
  const prod = counted.reduce((a, s) => a + (s.total ?? s.moyenne * s.coefficient), 0);
  return { coef, prod, moyenne: coef > 0 ? prod / coef : null };
}

// Valeur d'un champ de discipline : la première clé renseignée parmi ses variantes.
function disciplineValue(discipline, keys) {
  for (const k of keys) if (discipline?.[k] != null) return discipline[k];
  return 0;
}
// Un champ est imprimé s'il est suivi par l'établissement ou déjà renseigné.
function isTracked(config, discipline, keys) {
  return keys.some((k) => (config.champsDiscipline || []).includes(k) || (config.mentionsTravail || []).includes(k) || discipline?.[k] != null);
}

// ---------- Styles propres à ces gabarits (en plus de la charte commune) ----------

function kerawaStyles() {
  return `
    body { padding: 12px 18px; min-height: 100vh; display: flex; flex-direction: column; }
    body > table { flex: none; }
    .k-title { text-align: center; font-size: 13px; font-weight: bold; color: #1f3a5f; margin: 4px 0 1px; letter-spacing: 0.4px; }
    .k-subtitle { text-align: center; font-size: 10.5px; font-style: italic; color: #1f3a5f; margin-bottom: 6px; }
    .k-info td { border: 0.6px solid #9aa5b1; padding: 2.5px 6px; font-size: 9px; }
    .k-info td.label { font-weight: bold; background: #f3f5f8; color: #1f3a5f; white-space: nowrap; }
    .k-info td.value { font-weight: bold; }
    .k-grades { margin-top: 6px; }
    .k-grades th, .k-grades td { border: 0.6px solid #9aa5b1; padding: 2px 3px; font-size: 8.6px; text-align: center; }
    .k-grades th { background: #e9eef5; color: #1f3a5f; font-weight: bold; }
    .k-grades td.subject-name { text-align: left; line-height: 1.15; }
    .dense .k-grades td, .dense .k-grades th { padding: 1px 3px; font-size: 8.2px; }
    .dense .k-grades .teacher { display: inline; margin-left: 5px; font-size: 6.6pt; }
    .dense .k-sign .space { height: 46px; }
    .k-grades .teacher { display: block; font-size: 7pt; color: #555; font-style: italic; }
    .k-grades td.comp { text-align: left; font-size: 7.4px; line-height: 1.15; }
    .k-grades td.range { white-space: nowrap; font-size: 8px; }
    .k-grades td.appr { font-size: 7.6px; line-height: 1.15; }
    .k-grades td.strong { font-weight: bold; }
    .k-grades tbody tr:nth-child(even) td { background: #fafbfc; }
    .k-grades tr.totals-row td { background: #e9eef5; color: #1f3a5f; font-weight: bold; font-size: 9px; border-top: 1.2px solid #1f3a5f; }
    .k-grades tr.totals-row td.subject-name { text-transform: uppercase; letter-spacing: 0.3px; }
    .k-grades tr.group-row td { background: #1f3a5f !important; color: #fff; font-weight: bold; text-align: left; font-size: 8.6px; letter-spacing: 0.4px; text-transform: uppercase; padding: 1.5px 6px; }
    .k-grades tr.subtotal-row td { background: #f3f5f8 !important; color: #1f3a5f; font-weight: bold; }
    .k-grades tr.subtotal-row td.subject-name { text-align: right; text-transform: uppercase; font-size: 8px; }
    .k-grades tr.average-row td { background: #f3f5f8; color: #1f3a5f; font-weight: bold; font-size: 9.2px; }
    .k-grades tr.average-row td.subject-name { text-transform: uppercase; letter-spacing: 0.3px; }
    .k-bottom { display: flex; gap: 8px; margin-top: 8px; align-items: stretch; flex: 1 1 auto; }
    .k-col { flex: 1; display: flex; flex-direction: column; gap: 6px; }
    .k-card { border: 0.6px solid #9aa5b1; }
    .k-card { display: flex; flex-direction: column; }
    .k-card.grow { flex: 1; }
    .k-card-body { flex: 1; display: flex; flex-direction: column; }
    .k-card-title { background: #e9eef5; color: #1f3a5f; font-weight: bold; text-transform: uppercase; text-align: center; font-size: 8.4px; padding: 3px 6px; letter-spacing: 0.3px; }
    .k-card-body { padding: 4px 8px; }
    .k-kv { width: 100%; }
    .k-kv td { border: none; padding: 1.6px 0; font-size: 8.8px; }
    .k-kv td.val { text-align: right; font-weight: bold; }
    .k-kv tr.sep td { border-top: 0.6px dashed #c3ccd6; }
    .k-disc { width: 100%; }
    .k-disc th, .k-disc td { border: 0.6px solid #c3ccd6; padding: 2px 4px; font-size: 8.6px; text-align: center; }
    .k-disc th { background: #f3f5f8; color: #1f3a5f; }
    .k-disc td.lab { text-align: left; }
    .k-checks { display: flex; flex-wrap: wrap; }
    .k-checks div { width: 50%; font-size: 8.8px; padding: 2.5px 0; }
    .cb { display: inline-block; width: 8px; height: 8px; border: 0.9px solid #1f3a5f; margin-right: 5px; vertical-align: -1px; }
    .cb.on { background: #1f3a5f; }
    .k-rules { flex: 1; display: flex; flex-direction: column; }
    .k-rules .rule { flex: 1; min-height: 16px; border-bottom: 0.6px solid #9aa5b1; }
    .k-decision { font-weight: bold; text-transform: uppercase; color: #1f3a5f; font-size: 9.5px; padding-bottom: 2px; }
    .k-sign-row { display: flex; gap: 10px; margin-top: 8px; align-items: flex-end; }
    .k-sign { flex: 1; text-align: center; font-size: 8.8px; }
    .k-sign .lbl { min-height: 2.5em; }
    .k-sign .space { height: 62px; }
    .k-sign .space.tall { height: 62px; }
    .k-sign .line { border-top: 0.6px solid #4a5563; width: 80%; margin: 0 auto; }
    .k-qr { display: flex; align-items: center; gap: 6px; width: 20%; }
    .k-qr img { width: 52px; height: 52px; }
    .k-qr .verif-text { font-size: 6.5px; color: #4a5563; line-height: 1.25; }
    .k-right-sign { flex: none; padding-top: 2px; }
  `;
}

// ---------- Blocs communs ----------

function renderInfoTable({ student, classDoc, computedResults, classTeacherName }) {
  const parent = student.parent || {};
  const parentLine = [parent.nom, parent.telephone ? `Tél : ${parent.telephone}` : ''].filter(Boolean).join(' - ') || '-';
  return `
    <table class="k-info">
      <tr><td class="label">Nom et prénoms de l'élève</td><td class="value" colspan="3">${escapeHtml(student.nom)} ${escapeHtml(student.prenom)}</td>
          <td class="label">Classe</td><td class="value">${escapeHtml(classDoc.name)}</td></tr>
      <tr><td class="label">Date et lieu de naissance</td><td class="value">${escapeHtml(student.dateNaissance || '-')}${student.lieuNaissance ? ` à ${escapeHtml(student.lieuNaissance)}` : ''}</td>
          <td class="label">Genre</td><td class="value">${escapeHtml(student.sexe || '-')}</td>
          <td class="label">Effectif</td><td class="value">${computedResults.effectifClasse ?? '-'}</td></tr>
      <tr><td class="label">Identifiant unique</td><td class="value">${escapeHtml(student.matricule || '-')}</td>
          <td class="label">Redoublant(e)</td><td class="value">${student.isRepeater ? 'Oui' : 'Non'}</td>
          <td class="label">Professeur principal</td><td class="value">${escapeHtml(classTeacherName || '-')}</td></tr>
      <tr><td class="label">Parents / Tuteurs</td><td colspan="5">${escapeHtml(parentLine)}</td></tr>
    </table>`;
}

function renderQr(qrDataUri) {
  if (!qrDataUri) return '<div class="k-qr"></div>';
  return `<div class="k-qr"><img src="${qrDataUri}" alt="QR de vérification" /><div class="verif-text">Document authentifiable par scan du code QR.<br/>Scan to verify the authenticity of this document.</div></div>`;
}

function card(title, body, extraClass = '') {
  return `<div class="k-card ${extraClass}"><div class="k-card-title">${escapeHtml(title)}</div><div class="k-card-body">${body}</div></div>`;
}

function kvTable(rows) {
  return `<table class="k-kv">${rows.map(([k, v, cls]) => `<tr${cls ? ` class="${cls}"` : ''}><td>${escapeHtml(k)}</td><td class="val">${v}</td></tr>`).join('')}</table>`;
}

// Lignes d'écriture : n traits qui se partagent la hauteur disponible dans le cadre.
function ruledLines(n) {
  return `<div class="k-rules">${'<div class="rule"></div>'.repeat(n)}</div>`;
}

function upperTitle(text) {
  return String(text).toUpperCase().replace(/(\d)(ER|ÈME|EME|E)(?![A-ZÀ-Ý])/g, (_, d, suffix) => d + suffix.toLowerCase());
}

function titleBlock({ school, period, meta }) {
  return `
    <div class="k-title">${escapeHtml(upperTitle(meta?.title || `Bulletin scolaire - ${period.label}`))}</div>
    <div class="k-subtitle">Année scolaire ${escapeHtml(school.academicYear)}</div>`;
}

// ---------- 6e / 5e : bulletin par compétences (APC) ----------

// Lignes de discipline du bulletin APC : [libellé, variantes de clé, indicateur Oui/Non].
const APC_DISCIPLINE_ROWS = [
  ['Absences non justifiées (h)', ['absencesNonJustifiees', 'absencesNJ'], false],
  ['Absences justifiées (h)', ['absencesJustifiees'], false],
  ['Retards (h)', ['retards'], false],
  ['Consignes (h)', ['consignes'], false],
  ['Exclusion (jours)', ['exclusions'], false],
  ['Avertissement de travail', ['avertissementTravail'], true],
  ['Blâme de travail', ['blameTravail'], true],
  ['Avertissement de conduite', ['avertissementConduite'], true],
  ['Blâme de conduite', ['blameConduite'], true],
  ['Exclusion définitive', ['exclusionDefinitive'], true],
];

function renderApc(args, h) {
  const { school, classDoc, computedResults, classProfileSnapshot, config, meta, discipline, decision, logoDataUri, qrDataUri } = args;
  const { fmt } = h;
  const subjects = [...(computedResults.subjects || [])].sort((a, b) => a.order - b.order);
  const sequenceLabels = h.columnLabels(meta, config);
  const seqCount = sequenceLabels.length;
  const showComp = subjects.some((s) => s.competences);
  const totals = subjectTotals(subjects);
  const grade = apcGrade(totals.moyenne);
  const cp = classProfileSnapshot || {};

  const head = `<tr>
      <th>Matières et nom de l'enseignant</th>
      ${showComp ? '<th>Compétences évaluées</th>' : ''}
      ${sequenceLabels.map((l) => `<th>${escapeHtml(seqCount === 1 ? 'N/20' : shortSequence(l))}</th>`).join('')}
      <th>M/20</th><th>Coef.</th><th>Prod</th><th>Cote</th><th>[Min - Max]</th><th>Appréciations</th>
    </tr>`;

  const rows = subjects.map((s) => {
    const g = apcGrade(s.moyenne);
    const range = s.classMin != null && s.classMax != null ? `[${fmt(s.classMin, 1)} - ${fmt(s.classMax, 1)}]` : '-';
    return `<tr>
      ${h.subjectCell(s)}
      ${showComp ? `<td class="comp">${escapeHtml(s.competences || '')}</td>` : ''}
      ${sequenceLabels.map((_, i) => h.sequenceCell(s, i)).join('')}
      <td class="strong">${fmt(s.moyenne)}</td>
      <td>${s.coefficient}</td>
      <td>${fmt(s.total)}</td>
      <td class="strong">${g ? g.cote : '-'}</td>
      <td class="range">${range}</td>
      <td class="appr">${g ? escapeHtml(COMPETENCE_LABELS[g.comp]) : '-'}</td>
    </tr>`;
  }).join('');

  const totalsRow = `<tr class="totals-row">
      <td class="subject-name" colspan="${1 + (showComp ? 1 : 0) + seqCount}">Totaux</td>
      <td>${fmt(totals.moyenne)}</td><td>${fmtCoef(totals.coef)}</td><td>${fmt(totals.prod)}</td>
      <td>${grade ? grade.cote : '-'}</td>
      <td colspan="2">${grade ? escapeHtml(COMPETENCE_LABELS[grade.comp]) : '-'}</td>
    </tr>`;

  const disciplineRows = APC_DISCIPLINE_ROWS
    .filter(([, keys]) => isTracked(config, discipline, keys))
    .map(([label, keys, flag]) => {
      const v = disciplineValue(discipline, keys);
      return [label, flag ? (isOn(v) ? 'Oui' : 'Non') : escapeHtml(v)];
    });
  if (decision) disciplineRows.push(['Décision du conseil', escapeHtml(decision)]);

  const taux = cp.tauxReussite != null ? `${fmt(cp.tauxReussite, 2)}%` : '-';
  const nbMoyennes = cp.nombreMoyennes ?? (cp.tauxReussite != null && cp.effectif != null ? Math.round((cp.tauxReussite / 100) * cp.effectif) : '-');

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>${h.baseStyles()}${kerawaStyles()}</style></head>
  <body${subjects.length > 15 ? ' class="dense"' : ''}>
    ${h.renderOfficialHeader(school, logoDataUri)}
    ${titleBlock(args)}
    ${renderInfoTable(args)}

    <table class="k-grades">
      <thead>${head}</thead>
      <tbody>${rows}${totalsRow}</tbody>
    </table>

    <div class="k-bottom">
      <div class="k-col">
        ${card('Discipline', kvTable(disciplineRows.length ? disciplineRows : [['Aucune donnée de discipline', '-']]), 'grow')}
      </div>
      <div class="k-col">
        ${card('Travail de l\'élève', kvTable([
          ['Total général', fmt(totals.prod)],
          ['Coefficients', fmtCoef(totals.coef)],
          ['Moyenne', fmt(totals.moyenne)],
          ['Cote', grade ? grade.cote : '-'],
          ['Appréciation', grade ? escapeHtml(COMPETENCE_LABELS[grade.comp]) : '-'],
        ]))}
        ${card('Profil de la classe', kvTable([
          ['Moyenne générale', fmt(cp.moyenneClasse, 3)],
          ['Rang', escapeHtml(rankLabel(computedResults.rang, computedResults.effectifClasse))],
          ['Nombre de moyennes', escapeHtml(nbMoyennes)],
          ['Taux de réussite', taux],
        ]), 'grow')}
      </div>
    </div>

    <div class="k-card grow" style="margin-top:6px; min-height:70px;">
      <div class="k-card-title">Appréciation du travail de l'élève (points forts et points à améliorer)</div>
      <div class="k-card-body">${ruledLines(4)}</div>
    </div>

    <div class="k-sign-row">
      ${renderQr(qrDataUri)}
      <div class="k-sign"><div class="lbl">Visa du parent / Tuteur</div><div class="space"></div><div class="line"></div></div>
      <div class="k-sign"><div class="lbl">Nom et visa du professeur</div><div class="space"></div><div class="line"></div></div>
      <div class="k-sign"><div class="lbl">Fait à ${escapeHtml(school.address || 'KERAWA')}, le ${new Date().toLocaleDateString('fr-FR')}<br/>Le Chef d'établissement</div><div class="space"></div><div class="line"></div></div>
    </div>
  </body></html>`;
}

// ---------- 4e / 3e : bulletin par disciplines ----------

function renderDisciplines(args, h, grouped = false) {
  const { school, classDoc, computedResults, classProfileSnapshot, config, meta, discipline, travail, decision, logoDataUri, qrDataUri } = args;
  const { fmt } = h;
  const subjects = [...(computedResults.subjects || [])].sort((a, b) => a.order - b.order);
  const sequenceLabels = h.columnLabels(meta, config);
  const seqCount = sequenceLabels.length;
  const totals = subjectTotals(subjects);
  const cp = classProfileSnapshot || {};
  const annual = computedResults.annual;
  const moyenne = computedResults.moyenneGenerale ?? totals.moyenne;

  const head = `<tr>
      <th>Disciplines / Enseignants</th>
      ${sequenceLabels.map((l) => `<th>${escapeHtml(shortSequence(l))}</th>`).join('')}
      <th>M/20</th><th>Coef</th><th>Prod.</th><th>Mention</th><th>Rang</th><th>Visa</th>
    </tr>`;

  const subjectRow = (s) => `<tr>
      ${h.subjectCell(s)}
      ${sequenceLabels.map((_, i) => h.sequenceCell(s, i)).join('')}
      <td class="strong">${fmt(s.moyenne)}</td>
      <td>${s.coefficient}</td>
      <td>${fmt(s.total)}</td>
      <td>${mentionFor(s) ?? ''}</td>
      <td>${s.rang ?? ''}</td>
      <td></td>
    </tr>`;
  const labelSpan = 1 + seqCount;
  const columnCount = labelSpan + 6;

  let rows;
  let totalsLabel = 'Totaux';
  if (grouped) {
    const groups = [['1', '1er groupe'], ['2', '2e groupe'], ['autres', 'Autres matières']]
      .map(([key, label]) => ({ key, label, list: subjects.filter((s) => groupOf(s, classDoc) === key) }))
      .filter((g) => g.list.length > 0);
    rows = groups.map((g) => {
      const t = subjectTotals(g.list);
      const title = g.key === 'autres' ? 'Total autres' : `Total groupe ${g.key}`;
      return `<tr class="group-row"><td colspan="${columnCount}">${escapeHtml(g.label)}</td></tr>
        ${g.list.map(subjectRow).join('')}
        <tr class="subtotal-row"><td class="subject-name" colspan="${labelSpan}">${title}</td>
          <td>${fmt(t.moyenne)}</td><td>${fmtCoef(t.coef)}</td><td>${fmt(t.prod)}</td><td colspan="3"></td></tr>`;
    }).join('');
    const keys = groups.map((g) => g.key);
    totalsLabel = keys.includes('autres') ? 'Total général' : 'Total (groupes 1 + 2)';
  } else {
    rows = subjects.map(subjectRow).join('');
  }

  const totalsRow = `<tr class="totals-row">
      <td class="subject-name" colspan="${labelSpan}">${totalsLabel}</td>
      <td></td><td>${fmtCoef(totals.coef)}</td><td>${fmt(totals.prod)}</td><td colspan="3"></td>
    </tr>`;
  const averageRow = `<tr class="average-row">
      <td class="subject-name" colspan="${labelSpan}">Moyenne</td>
      <td>${fmt(moyenne)}</td>
      <td colspan="2">${escapeHtml(appreciationOf(moyenne, config).toUpperCase())}</td>
      <td colspan="3">Rang : ${escapeHtml(rankLabel(computedResults.rang, computedResults.effectifClasse))}</td>
    </tr>`;

  // Discipline : total / justifié / non justifié pour les absences, total seul pour le reste.
  const just = Number(disciplineValue(discipline, ['absencesJustifiees'])) || 0;
  const nj = Number(disciplineValue(discipline, ['absencesNonJustifiees', 'absencesNJ'])) || 0;
  const absTotal = discipline?.absencesTotales != null ? Number(discipline.absencesTotales) : just + nj;
  const countRows = [
    ['Consignes (h)', ['consignes']],
    ['Exclusion (jours)', ['exclusions']],
  ].filter(([, keys]) => isTracked(config, discipline, keys));
  const retards = isTracked(config, discipline, ['retards']);
  const disciplineTable = `<table class="k-disc">
      <thead><tr><th></th><th>Nbr</th><th>Justif.</th><th>N.J.</th></tr></thead>
      <tbody>
        <tr><td class="lab">Absences (h)</td><td>${absTotal}</td><td>${just}</td><td>${nj}</td></tr>
        ${retards ? `<tr><td class="lab">Retards (h)</td><td>${escapeHtml(disciplineValue(discipline, ['retards']))}</td><td>-</td><td>-</td></tr>` : ''}
        ${countRows.map(([label, keys]) => `<tr><td class="lab">${label}</td><td>${escapeHtml(disciplineValue(discipline, keys))}</td><td>-</td><td>-</td></tr>`).join('')}
      </tbody>
    </table>`;

  const checks = [
    ["Tableau d'honneur", isOn(travail?.tableauHonneur) || isOn(discipline?.tableauHonneur)],
    ['Avertissement travail', isOn(discipline?.avertissementTravail) || isOn(travail?.avertissementTravail)],
    ['Blâme travail', isOn(discipline?.blameTravail) || isOn(travail?.blameTravail)],
    ['Avertissement conduite', isOn(discipline?.avertissementConduite)],
    ['Blâme conduite', isOn(discipline?.blameConduite)],
    ['Exclusion', isOn(discipline?.exclusions) || isOn(discipline?.exclusionDefinitive)],
  ];

  const synthese = [];
  (computedResults.trimesterBreakdown || []).forEach((t) => synthese.push([`Moyenne ${t.label}`, fmt(t.moyenneGenerale)]));
  if (annual) synthese.push(['Moyenne annuelle', `${fmt(annual.moyenneGenerale)} (${escapeHtml(rankLabel(annual.rang, computedResults.effectifClasse))})`]);

  const taux = cp.tauxReussite != null ? `${fmt(cp.tauxReussite, 2)}%` : '-';
  const decisionLabel = decision ? String(decision).charAt(0).toUpperCase() + String(decision).slice(1) : '';

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>${h.baseStyles()}${kerawaStyles()}</style></head>
  <body${subjects.length + (grouped ? 6 : 0) > 15 ? ' class="dense"' : ''}>
    ${h.renderOfficialHeader(school, logoDataUri)}
    ${titleBlock(args)}
    ${renderInfoTable(args)}

    <table class="k-grades">
      <thead>${head}</thead>
      <tbody>${rows}${totalsRow}${averageRow}</tbody>
    </table>

    <div class="k-bottom">
      <div class="k-col">
        ${card('Discipline', disciplineTable)}
        ${card('Décisions du conseil de classe', `<div class="k-checks">${checks.map(([label, on]) => `<div><span class="cb${on ? ' on' : ''}"></span>${escapeHtml(label)}</div>`).join('')}</div>`)}
        <div class="k-card grow" style="min-height:60px;">
          <div class="k-card-title">Visa du parent ou tuteur</div>
        </div>
        ${renderQr(qrDataUri).replace('class="k-qr"', 'class="k-qr" style="width:auto; flex:none;"')}
      </div>
      <div class="k-col">
        ${card('Performance pédagogique', kvTable([
          ['Moyenne', `${fmt(moyenne)} / 20`],
          ['Rang', escapeHtml(rankLabel(computedResults.rang, computedResults.effectifClasse))],
          ['Mention', escapeHtml(appreciationOf(moyenne, config))],
          ['Moyenne de la classe', fmt(cp.moyenneClasse)],
          ['Moyenne la + forte', fmt(cp.moyenneMax)],
          ['Moyenne la + faible', fmt(cp.moyenneMin)],
          ['Taux de réussite', taux],
          ...synthese.map(([k, v], i) => [k, v, i === 0 ? 'sep' : '']),
        ]))}
        ${card('Appréciation du conseil de classe', `${decisionLabel ? `<div class="k-decision">${escapeHtml(decisionLabel)}</div>` : ''}${ruledLines(3)}`, 'grow')}
        <div class="k-sign k-right-sign"><div class="lbl">Fait à ${escapeHtml(school.address || 'KERAWA')}, le ${new Date().toLocaleDateString('fr-FR')}<br/>Le Proviseur</div><div class="space"></div><div class="line"></div></div>
      </div>
    </div>

  </body></html>`;
}

function buildKerawaBulletinHtml(args, helpers) {
  const layout = kerawaLayoutFor(args.classDoc);
  if (layout === 'apc') return renderApc(args, helpers);
  if (layout === 'disciplines') return renderDisciplines(args, helpers);
  if (layout === 'groupes') return renderDisciplines(args, helpers, true);
  return null;
}

module.exports = { buildKerawaBulletinHtml, usesKerawaModel, kerawaLayoutFor, apcGrade, mentionFor, groupOf, serieOf, disciplineOf };
