// Validation des créations de classes et de matières en lot (listes proposées par défaut).
// Le serveur ne connaît pas le catalogue : il vérifie seulement ce qu'il va écrire.
// Module pur, testé avec `node --test`.
const LIMITS = { maxSubjectsPerClass: 30, maxWrites: 450, maxName: 60, minCoef: 0.5, maxCoef: 20 };

function cleanLine(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

/** Clé de comparaison des noms : sans casse, accents ni espaces superflues. */
function normalizeName(value) {
  return cleanLine(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const fail = (error) => ({ ok: false, error });

/** → { ok: true, value: [{ name, coefficient, category }] } | { ok: false, error } */
function validateSubjects(list) {
  if (!Array.isArray(list)) return fail('Liste de matières invalide.');
  if (list.length > LIMITS.maxSubjectsPerClass) {
    return fail(`Au plus ${LIMITS.maxSubjectsPerClass} matières par classe.`);
  }
  const seen = new Set();
  const value = [];
  for (const raw of list) {
    const name = cleanLine(raw?.name);
    if (!name) return fail('Chaque matière doit avoir un nom.');
    if (name.length > LIMITS.maxName) return fail(`Nom de matière trop long : « ${name.slice(0, 20)}… ».`);
    const key = normalizeName(name);
    if (seen.has(key)) return fail(`La matière « ${name} » apparaît deux fois.`);
    seen.add(key);
    const coefficient = typeof raw.coefficient === 'string' ? Number(raw.coefficient.replace(',', '.')) : raw.coefficient;
    if (typeof coefficient !== 'number' || !Number.isFinite(coefficient)
      || coefficient < LIMITS.minCoef || coefficient > LIMITS.maxCoef) {
      return fail(`Coefficient invalide pour « ${name} » (de ${LIMITS.minCoef} à ${LIMITS.maxCoef}).`);
    }
    const category = cleanLine(raw.category).slice(0, LIMITS.maxName) || 'autres';
    value.push({ name, coefficient, category });
  }
  return { ok: true, value };
}

/**
 * classes : [{ name, level, levelId?, section?, tuitionAmount?, subjects }]
 * → { ok: true, value, writes } | { ok: false, error }
 */
function validateClassesBatch(classes, existingClassNames) {
  if (!Array.isArray(classes) || classes.length === 0) return fail('Aucune classe à créer.');
  const taken = new Map((existingClassNames || []).map((n) => [normalizeName(n), cleanLine(n)]));
  const value = [];
  let writes = 0;
  for (const raw of classes) {
    const name = cleanLine(raw?.name);
    if (!name) return fail('Chaque classe doit avoir un nom.');
    if (name.length > LIMITS.maxName) return fail(`Nom de classe trop long : « ${name.slice(0, 20)}… ».`);
    const key = normalizeName(name);
    if (taken.has(key)) return fail(`La classe « ${taken.get(key)} » existe déjà : renommez-la.`);
    taken.set(key, name);
    const subjects = validateSubjects(raw.subjects ?? []);
    if (!subjects.ok) return fail(`${name} : ${subjects.error}`);
    const tuition = Number(raw.tuitionAmount);
    value.push({
      name,
      level: cleanLine(raw.level).slice(0, LIMITS.maxName),
      levelId: typeof raw.levelId === 'string' && raw.levelId ? raw.levelId.slice(0, 80) : null,
      section: raw.section === 'francophone' || raw.section === 'anglophone' ? raw.section : null,
      tuitionAmount: Number.isFinite(tuition) && tuition > 0 ? Math.round(tuition) : 0,
      subjects: subjects.value,
    });
    writes += 1 + subjects.value.length;
  }
  if (writes > LIMITS.maxWrites) {
    return fail('Trop de classes et de matières d’un coup : créez-les en plusieurs fois.');
  }
  return { ok: true, value, writes };
}

/** Garde les matières dont le nom (normalisé) n'existe pas encore dans la classe. */
function subjectsToAdd(existingSubjectNames, subjects) {
  const existing = new Set((existingSubjectNames || []).map(normalizeName));
  return subjects.filter((s) => !existing.has(normalizeName(s.name)));
}

module.exports = { normalizeName, validateSubjects, validateClassesBatch, subjectsToAdd, LIMITS };
