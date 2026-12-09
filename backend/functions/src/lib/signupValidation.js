// Inscription en ligne d'un établissement au palier gratuit Découverte (50 élèves au plus,
// les 3 espaces) : validation des champs, code de l'établissement et année scolaire.
// Module pur (aucune dépendance Firebase) : testé avec `node --test`.
const { normalizePhone, isSpam } = require('./leadValidation');
const { SCHOOL_TYPES } = require('../config/constants');
const { validateSchoolProfile } = require('./schoolProfile');

const FREE_TIER_MAX_STUDENTS = 50;

const LIMITS = {
  schoolName: { min: 2, max: 120 },
  city: { min: 2, max: 80 },
  adminName: { min: 2, max: 80 },
  email: { max: 120 },
  password: { min: 8, max: 128 },
};

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanLine(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function text(raw, { min, max }) {
  if (typeof raw !== 'string' || cleanLine(raw) === '') return { error: 'required' };
  const value = cleanLine(raw);
  if (value.length < min) return { error: 'too_short' };
  if (value.length > max) return { error: 'too_long' };
  return { value };
}

/**
 * Valide une demande d'inscription.
 *   → { ok: true, value }                  champs nettoyés
 *   → { ok: false, spam: true }            robot probable (champ piège, délai)
 *   → { ok: false, fields: { champ: code } }
 */
function validateSignup(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return { ok: false, fields: { _body: 'invalid' } };
  if (isSpam(input)) return { ok: false, spam: true };

  const fields = {};
  const value = {};
  const take = (key, result) => {
    if (result.error) fields[key] = result.error;
    else value[key] = result.value;
  };

  take('schoolName', text(input.schoolName, LIMITS.schoolName));
  take('city', text(input.city, LIMITS.city));
  take('adminName', text(input.adminName, LIMITS.adminName));
  take('type', SCHOOL_TYPES.includes(input.type) ? { value: input.type } : { error: input.type ? 'invalid' : 'required' });

  const phone = typeof input.phone === 'string' ? normalizePhone(input.phone) : null;
  take('phone', phone ? { value: phone } : { error: input.phone ? 'invalid' : 'required' });

  if (typeof input.email !== 'string' || input.email.trim() === '') fields.email = 'required';
  else {
    const email = input.email.trim().toLowerCase();
    if (email.length > LIMITS.email.max) fields.email = 'too_long';
    else if (!EMAIL_FORMAT.test(email)) fields.email = 'invalid';
    else value.email = email;
  }

  // Le mot de passe n'est jamais nettoyé : une espace voulue en fait partie.
  if (typeof input.password !== 'string' || input.password === '') fields.password = 'required';
  else if (input.password.length < LIMITS.password.min) fields.password = 'too_short';
  else if (input.password.length > LIMITS.password.max) fields.password = 'too_long';
  else value.password = input.password;

  if (input.consent !== true) fields.consent = 'required';

  // Profil pédagogique (sections, enseignements) : seulement si le type est connu.
  if (value.type) {
    const profile = validateSchoolProfile(value.type, input);
    if (profile.ok) Object.assign(value, profile.value);
    else Object.assign(fields, profile.fields);
  }

  return Object.keys(fields).length > 0 ? { ok: false, fields } : { ok: true, value };
}

/**
 * Code de l'établissement, préfixe des matricules (ex. « Collège bilingue Les Étoiles » → CBE) :
 * initiales des mots significatifs, ou à défaut les premières lettres du nom. 2 à 4 lettres.
 */
function schoolCodeFromName(name) {
  const SMALL_WORDS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'd', 'l', 'of', 'the', 'and']);
  const plain = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]+/g, ' ');
  const words = plain.split(/\s+/).filter((w) => w && !SMALL_WORDS.has(w.toLowerCase()));
  let code = words.map((w) => w[0]).join('').slice(0, 4);
  if (code.length < 2) code = words.join('').slice(0, 3);
  code = code.toUpperCase();
  return code.length >= 2 ? code : 'ECO';
}

/** Année scolaire en cours : elle commence en août (ex. octobre 2026 → « 2026-2027 »). */
function currentAcademicYear(nowMs) {
  const d = new Date(nowMs);
  const year = d.getUTCFullYear();
  const start = d.getUTCMonth() >= 7 ? year : year - 1;
  return `${start}-${start + 1}`;
}

module.exports = { validateSignup, schoolCodeFromName, currentAcademicYear, FREE_TIER_MAX_STUDENTS, LIMITS };
