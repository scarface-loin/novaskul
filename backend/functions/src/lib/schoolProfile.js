// Profil pédagogique d'un établissement : sections (francophone, anglophone, ou les deux pour une
// école bilingue) et, au secondaire, enseignements (général, technique, ou les deux).
// Il sert à proposer les classes et matières par défaut. Module pur, testé avec `node --test`.
const SECTIONS = ['francophone', 'anglophone'];
const ENSEIGNEMENTS = ['general', 'technique'];

function pick(raw, allowed) {
  if (!Array.isArray(raw) || raw.length === 0) return { error: 'required' };
  if (raw.some((v) => !allowed.includes(v))) return { error: 'invalid' };
  return { value: allowed.filter((v) => raw.includes(v)) };
}

/**
 * → { ok: true, value: { sections, enseignements? } }   (value vide pour le supérieur)
 * → { ok: false, fields: { sections?, enseignements? } } codes 'required' | 'invalid'
 */
function validateSchoolProfile(type, input) {
  if (type !== 'primaire' && type !== 'secondaire') return { ok: true, value: {} };
  const src = input && typeof input === 'object' ? input : {};
  const fields = {};
  const value = {};
  const sections = pick(src.sections, SECTIONS);
  if (sections.error) fields.sections = sections.error;
  else value.sections = sections.value;
  if (type === 'secondaire') {
    const ens = pick(src.enseignements, ENSEIGNEMENTS);
    if (ens.error) fields.enseignements = ens.error;
    else value.enseignements = ens.value;
  }
  return Object.keys(fields).length > 0 ? { ok: false, fields } : { ok: true, value };
}

module.exports = { validateSchoolProfile, SECTIONS, ENSEIGNEMENTS };
