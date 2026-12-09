// Périodes scolaires et séquences (système camerounais : 3 trimestres de 2 séquences).
// Chaque document `academicPeriods` porte ses propres séquences ; les notes restent rangées par
// `periodId` + `sequenceKey` (seq1…seq6 uniques dans l'année), elles ne bougent donc jamais.

const TRIMESTERS = [
  { id: 't1', label: '1er trimestre', start: [0, '09-07'], end: [0, '12-18'], keys: ['seq1', 'seq2'] },
  { id: 't2', label: '2e trimestre', start: [1, '01-04'], end: [1, '03-26'], keys: ['seq3', 'seq4'] },
  { id: 't3', label: '3e trimestre', start: [1, '04-12'], end: [1, '06-25'], keys: ['seq5', 'seq6'] },
];

const SEQUENCE_KEY = /^[a-z0-9]{1,12}$/;
const MAX_SEQUENCES = 6;
const MAX_LABEL = 40;

function sequenceLabel(key) {
  const n = /^seq(\d+)$/.exec(key);
  return n ? `Séquence ${n[1]}` : key;
}

function defaultSequencesForOrder(order) {
  const t = TRIMESTERS[order - 1];
  return t ? t.keys.map((key) => ({ key, label: sequenceLabel(key) })) : null;
}

function firstYear(academicYear) {
  const m = /^(\d{4})\s*[-/]\s*\d{4}$/.exec(String(academicYear || '').trim());
  return m ? Number(m[1]) : null;
}

/** Les 3 trimestres par défaut (primaire et secondaire) ; aucun pour le supérieur. */
function defaultPeriods(schoolType, academicYear) {
  if (schoolType === 'superieur') return [];
  const year = firstYear(academicYear);
  const date = ([offset, mmdd]) => (year == null ? null : `${year + offset}-${mmdd}`);
  return TRIMESTERS.map((t, i) => ({
    id: t.id,
    label: t.label,
    type: 'trimestre',
    order: i + 1,
    startDate: date(t.start),
    endDate: date(t.end),
    sequences: defaultSequencesForOrder(i + 1),
  }));
}

/** Séquences d'une période ; repli sur l'ancienne liste globale pour les écoles déjà configurées. */
function periodSequences(period, config) {
  if (Array.isArray(period?.sequences) && period.sequences.length > 0) {
    return period.sequences.map((s) => ({ key: s.key, label: s.label || s.key }));
  }
  return (config?.sequencesParPeriode || []).map((key) => ({ key, label: key }));
}

/** Séquences par défaut à ajouter aux périodes d'ordre 1 à 3 qui n'en ont pas. */
function missingSequenceUpdates(periods) {
  return periods
    .filter((p) => !(Array.isArray(p.sequences) && p.sequences.length > 0))
    .map((p) => ({ id: p.id, sequences: defaultSequencesForOrder(p.order) }))
    .filter((u) => u.sequences);
}

function validateSequences(list) {
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_SEQUENCES) {
    return { ok: false, message: `Une période compte de 1 à ${MAX_SEQUENCES} séquences.` };
  }
  const seen = new Set();
  const value = [];
  for (const s of list) {
    const key = typeof s?.key === 'string' ? s.key.trim() : '';
    const label = typeof s?.label === 'string' ? s.label.trim() : '';
    if (!SEQUENCE_KEY.test(key)) return { ok: false, message: `Clé de séquence invalide : « ${key} ».` };
    if (!label || label.length > MAX_LABEL) {
      return { ok: false, message: `Chaque séquence a un nom de 1 à ${MAX_LABEL} caractères.` };
    }
    if (seen.has(key)) return { ok: false, message: `Séquence en double : « ${key} ».` };
    seen.add(key);
    value.push({ key, label });
  }
  return { ok: true, value };
}

/** Ajoute à un batch l'écriture des périodes par défaut d'une école. */
function writeDefaultPeriods(batch, schoolRef, schoolType, academicYear) {
  defaultPeriods(schoolType, academicYear).forEach(({ id, ...data }) => {
    batch.set(schoolRef.collection('academicPeriods').doc(id), data);
  });
}

/*
 * Ce qu'un bulletin contient : séquences utilisées, libellés des colonnes, titre, suffixe du
 * document et, pour le dernier de 3 trimestres, les groupes du bilan annuel.
 * Renvoie { error } si la période ou la séquence ne convient pas.
 */
function bulletinPlan(periods, periodId, scope, sequenceKey, config) {
  const sorted = [...periods].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const period = sorted.find((p) => p.id === periodId);
  if (!period) return { error: 'Période introuvable.' };
  const sequences = periodSequences(period, config);

  if (scope === 'sequence') {
    const seq = sequences.find((s) => s.key === sequenceKey);
    if (!seq) return { error: `La séquence « ${sequenceKey} » n'appartient pas à cette période.` };
    return {
      sequenceKeys: [seq.key],
      sequenceLabels: [seq.label],
      title: `Bulletin de la ${seq.label}`,
      docSuffix: `_${seq.key}`,
      annual: null,
    };
  }

  if (sequences.length === 0) return { error: "Cette période n'a aucune séquence." };
  const isLast = sorted.length === 3 && sorted[2].id === period.id;
  const annual = isLast
    ? sorted.map((p) => ({ label: p.label, sequenceKeys: periodSequences(p, config).map((s) => s.key) }))
    : null;
  return {
    sequenceKeys: sequences.map((s) => s.key),
    sequenceLabels: sequences.map((s) => s.label),
    title: `Bulletin du ${period.label}${isLast ? ' et bilan annuel' : ''}`,
    docSuffix: '',
    annual,
  };
}

module.exports = {
  bulletinPlan,
  defaultPeriods,
  periodSequences,
  missingSequenceUpdates,
  validateSequences,
  writeDefaultPeriods,
  sequenceLabel,
};
