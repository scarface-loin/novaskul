// Heures d'absence par élève et par séquence (justifiées / non justifiées). Elles remplissent
// automatiquement les cases d'absence du bulletin ; une valeur saisie à la main l'emporte.

const MAX_HOURS = 200;
const MAX_ENTRIES = 200;

function toHours(v) {
  if (v === '' || v == null) return 0;
  const n = typeof v === 'string' ? Number(v.trim()) : v;
  return Number.isInteger(n) && n >= 0 && n <= MAX_HOURS ? n : null;
}

function validateAbsenceEntries(entries, classStudentIds) {
  if (!Array.isArray(entries) || entries.length === 0 || entries.length > MAX_ENTRIES) {
    return { ok: false, message: `Envoyez de 1 à ${MAX_ENTRIES} élèves.` };
  }
  const value = [];
  for (const e of entries) {
    const studentId = typeof e?.studentId === 'string' ? e.studentId : '';
    if (!classStudentIds.has(studentId)) return { ok: false, message: `Élève absent de cette classe : ${studentId}` };
    const justifiees = toHours(e.justifiees);
    const nonJustifiees = toHours(e.nonJustifiees);
    if (justifiees == null || nonJustifiees == null) {
      return { ok: false, message: `Les heures d'absence sont des nombres entiers de 0 à ${MAX_HOURS}.` };
    }
    value.push({ studentId, justifiees, nonJustifiees });
  }
  return { ok: true, value };
}

/** Somme des heures de chaque élève sur les séquences données. */
function sumAbsenceHours(docs, sequenceKeys) {
  const keys = new Set(sequenceKeys);
  const sums = new Map();
  for (const d of docs) {
    if (!keys.has(d.sequenceKey)) continue;
    const cur = sums.get(d.studentId) || { justifiees: 0, nonJustifiees: 0 };
    cur.justifiees += d.justifiees || 0;
    cur.nonJustifiees += d.nonJustifiees || 0;
    sums.set(d.studentId, cur);
  }
  return sums;
}

const FROM_HOURS = {
  absencesJustifiees: (h) => h.justifiees,
  absencesNonJustifiees: (h) => h.nonJustifiees,
  absencesTotales: (h) => h.justifiees + h.nonJustifiees,
  absencesNJ: (h) => h.nonJustifiees,
};

/** Champs « discipline » du bulletin : heures calculées, puis saisie manuelle non vide par-dessus. */
function disciplineFromHours(hours, champsDiscipline, manual) {
  const result = {};
  if (hours) {
    for (const key of champsDiscipline || []) {
      if (FROM_HOURS[key]) result[key] = FROM_HOURS[key](hours);
    }
  }
  for (const [key, v] of Object.entries(manual || {})) {
    if (v !== '' && v != null) result[key] = v;
  }
  return result;
}

module.exports = { validateAbsenceEntries, sumAbsenceHours, disciplineFromHours, MAX_HOURS };
