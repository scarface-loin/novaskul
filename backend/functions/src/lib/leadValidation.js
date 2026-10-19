// Validation des demandes de démo envoyées par le site vitrine Novaskul (spec §7.1) et des
// mises à jour de prospects faites par le super-admin (spec §7.4).
//
// Module volontairement pur : aucune dépendance externe (ni firebase-functions, ni
// node_modules), uniquement `config/constants.js`. Il se teste avec `node --test` sans
// `npm install`. Le serveur fait foi : la vitrine applique les mêmes règles côté navigateur
// pour afficher les erreurs à côté des champs, mais ne remplace jamais cette validation.
const { SCHOOL_TYPES } = require('../config/constants');

const LEAD_ROLES = ['fondateur', 'directeur', 'censeur', 'econome', 'autre'];
const STUDENT_RANGES = ['0-50', '51-300', '301-800', '801-2000', '2000+'];
const ESPACES = ['pedagogie', 'finances', 'pilotage'];
const LEAD_STATUSES = ['nouveau', 'contacte', 'demo_planifiee', 'converti', 'perdu'];

const LOCALES = ['fr', 'en'];
const QUOTE_PERIODS = ['trimestre', 'annee'];

// Limites de longueur (en caractères) de la spec §7.1.
const LIMITS = {
  fullName: { min: 2, max: 80 },
  schoolName: { min: 2, max: 120 },
  city: { min: 2, max: 80 },
  email: { max: 120 },
  message: { max: 1000 },
  note: { max: 1000 },
};
const MAX_SOURCE_PAGE = 200;
const MAX_QUOTE_STUDENTS = 100000;
const MAX_ID_LENGTH = 128;

// Anti-spam : un humain met plus de 3 s à remplir le formulaire, et une page restée ouverte
// plus de 24 h n'est plus une saisie réelle. Le délai est mesuré par le navigateur (horloge
// monotone, `elapsedMs`) : une horloge d'appareil déréglée ne fait donc jamais écarter un vrai
// visiteur.
const SPAM_MIN_DELAY_MS = 3000;
const SPAM_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Mobile (6…) ou fixe (2…) camerounais : 9 chiffres, avec ou sans l'indicatif 237.
const CAMEROON_NATIONAL = /^[62]\d{8}$/;
const CAMEROON_INTERNATIONAL = /^237[62]\d{8}$/;
const INTERNATIONAL_DIGITS = /^\d{8,15}$/;

// ---------------------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------------------

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Texte d'une ligne : trim, toute suite d'espaces blancs réduite à une espace.
// Les accents ne sont jamais modifiés.
function cleanLine(value) {
  return value.replace(/\s+/g, ' ').trim();
}

// Texte multi-lignes (message, note) : mêmes règles, mais les retours à la ligne sont
// conservés (normalisés en \n) pour ne pas aplatir un message écrit sur plusieurs paragraphes.
function cleanText(value) {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .trim();
}

// Lit une chaîne nettoyée. `missing` : champ absent, null ou vide après nettoyage ;
// `invalid` : valeur présente mais qui n'est pas une chaîne.
function readString(raw, clean) {
  if (raw === undefined || raw === null) return { missing: true };
  if (typeof raw !== 'string') return { invalid: true };
  const value = clean(raw);
  return value === '' ? { missing: true } : { value };
}

// ---------------------------------------------------------------------------------------
// Téléphone
// ---------------------------------------------------------------------------------------

// Normalise un numéro en E.164 (spec §7.1) ou renvoie `null` s'il est invalide.
//  - espaces, points, tirets et parenthèses sont supprimés ; un `00` initial devient `+` ;
//  - Cameroun : `+237`, `237` ou 9 chiffres commençant par 6 ou 2 → `+237XXXXXXXXX`
//    (un numéro en `+237` qui ne respecte pas ce format est refusé, pas traité comme
//    international) ;
//  - international : `+` suivi de 8 à 15 chiffres.
// La vitrine (Tâche 12) porte ces mêmes règles ; le tableau de tests est identique.
function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  let s = raw.replace(/[\s.\-()]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;

  if (s.startsWith('+')) {
    const digits = s.slice(1);
    if (digits.startsWith('237')) return CAMEROON_INTERNATIONAL.test(digits) ? `+${digits}` : null;
    return INTERNATIONAL_DIGITS.test(digits) ? `+${digits}` : null;
  }
  if (CAMEROON_INTERNATIONAL.test(s)) return `+${s}`;
  if (CAMEROON_NATIONAL.test(s)) return `+237${s}`;
  return null;
}

// ---------------------------------------------------------------------------------------
// Anti-spam
// ---------------------------------------------------------------------------------------

// `true` si la demande est un robot probable : champ piège `website` rempli, `elapsedMs`
// (temps écoulé entre l'affichage du formulaire et l'envoi, en ms, mesuré par le navigateur)
// absent ou qui n'est pas un nombre, ou formulaire rempli en moins de 3 s / affiché depuis
// plus de 24 h. Le handler répond alors 201 sans rien enregistrer. Ne lève jamais d'erreur.
function isSpam(input) {
  if (!isPlainObject(input)) return true;
  if (typeof input.website === 'string' && input.website.length > 0) return true;
  const elapsed = input.elapsedMs;
  if (typeof elapsed !== 'number' || !Number.isFinite(elapsed)) return true;
  return elapsed < SPAM_MIN_DELAY_MS || elapsed > SPAM_MAX_AGE_MS;
}

// ---------------------------------------------------------------------------------------
// Validateurs de champs : chacun renvoie `{ value }` ou `{ error }` (code d'erreur)
// ---------------------------------------------------------------------------------------

function requestIdField(raw) {
  const r = readString(raw, (s) => s.trim());
  if (r.missing) return { error: 'required' };
  if (r.invalid || !UUID_V4.test(r.value)) return { error: 'invalid' };
  return { value: r.value.toLowerCase() };
}

function textField(raw, { min, max }) {
  const r = readString(raw, cleanLine);
  if (r.missing) return { error: 'required' };
  if (r.invalid) return { error: 'invalid' };
  if (r.value.length < min) return { error: 'too_short' };
  if (r.value.length > max) return { error: 'too_long' };
  return { value: r.value };
}

function enumField(raw, allowed) {
  const r = readString(raw, (s) => s.trim());
  if (r.missing) return { error: 'required' };
  if (r.invalid || !allowed.includes(r.value)) return { error: 'invalid' };
  return { value: r.value };
}

function phoneField(raw) {
  const r = readString(raw, cleanLine);
  if (r.missing) return { error: 'required' };
  const phone = r.invalid ? null : normalizePhone(r.value);
  return phone === null ? { error: 'invalid' } : { value: phone };
}

function emailField(raw) {
  const r = readString(raw, cleanLine);
  if (r.missing) return { value: null };
  if (r.invalid) return { error: 'invalid' };
  const email = r.value.toLowerCase();
  // La longueur est contrôlée avant le format : le motif n'est jamais appliqué à une chaîne
  // de plusieurs milliers de caractères.
  if (email.length > LIMITS.email.max) return { error: 'too_long' };
  return EMAIL_FORMAT.test(email) ? { value: email } : { error: 'invalid' };
}

function messageField(raw) {
  const r = readString(raw, cleanText);
  if (r.missing) return { value: null };
  if (r.invalid) return { error: 'invalid' };
  if (r.value.length > LIMITS.message.max) return { error: 'too_long' };
  return { value: r.value };
}

// 0 à 3 centres d'intérêt parmi les espaces ; les doublons sont supprimés.
function interestsField(raw) {
  if (raw === undefined || raw === null) return { value: [] };
  if (!Array.isArray(raw)) return { error: 'invalid' };
  if (!raw.every((item) => typeof item === 'string' && ESPACES.includes(item))) return { error: 'invalid' };
  return { value: [...new Set(raw)] };
}

// Devis indicatif transmis par le calculateur. Aucun montant n'est stocké : seuls les
// paramètres sont conservés (le devis est recalculé à l'affichage). Un devis invalide est
// simplement ignoré (`null`) : il ne doit jamais faire échouer la demande.
function quoteField(raw) {
  if (!isPlainObject(raw)) return null;
  const { students, espaces, period } = raw;
  if (!Number.isInteger(students) || students < 1 || students > MAX_QUOTE_STUDENTS) return null;
  if (!Array.isArray(espaces) || espaces.length === 0) return null;
  if (!espaces.every((e) => typeof e === 'string' && ESPACES.includes(e))) return null;
  if (new Set(espaces).size !== espaces.length) return null;
  if (!QUOTE_PERIODS.includes(period)) return null;
  return { students, espaces: [...espaces], period };
}

// Chemin de la page d'où vient la demande : doit être un chemin du site (`/…`), sans espace
// ni contrôle, ni `//` ou `/\` (qui désigneraient un autre domaine), et ≤ 200 caractères.
function sourcePageField(raw) {
  if (typeof raw !== 'string') return '/';
  const value = raw.trim();
  if (value.length > MAX_SOURCE_PAGE) return '/';
  return /^\/(?![/\\])[^\s\x00-\x1f\x7f]*$/.test(value) ? value : '/';
}

// ---------------------------------------------------------------------------------------
// validateLead
// ---------------------------------------------------------------------------------------

// Valide et nettoie une demande de démo.
//   → { ok: true, lead }            lead prêt à être enregistré (sans website / elapsedMs)
//   → { ok: false, fields }         fields = { champ: 'required' | 'too_short' | 'too_long' | 'invalid' }
// Toutes les erreurs sont remontées en une fois. `nowMs` est accepté mais n'est pas utilisé
// ici : le délai de remplissage relève de l'anti-spam (`isSpam`).
function validateLead(input, nowMs) {
  if (!isPlainObject(input)) return { ok: false, fields: { _body: 'invalid' } };

  const fields = {};
  const lead = {};
  const take = (key, result) => {
    if (result.error) fields[key] = result.error;
    else lead[key] = result.value;
  };

  take('requestId', requestIdField(input.requestId));
  take('fullName', textField(input.fullName, LIMITS.fullName));
  take('role', enumField(input.role, LEAD_ROLES));
  take('schoolName', textField(input.schoolName, LIMITS.schoolName));
  take('city', textField(input.city, LIMITS.city));
  take('schoolType', enumField(input.schoolType, SCHOOL_TYPES));
  take('studentRange', enumField(input.studentRange, STUDENT_RANGES));
  take('interests', interestsField(input.interests));
  take('phone', phoneField(input.phone));
  take('email', emailField(input.email));
  take('message', messageField(input.message));
  take('consent', input.consent === true ? { value: true } : { error: 'required' });
  lead.locale = LOCALES.includes(input.locale) ? input.locale : 'fr';
  lead.sourcePage = sourcePageField(input.sourcePage);
  lead.quote = quoteField(input.quote);

  return Object.keys(fields).length > 0 ? { ok: false, fields } : { ok: true, lead };
}

// ---------------------------------------------------------------------------------------
// parseUpdateLeadInput
// ---------------------------------------------------------------------------------------

// Identifiant de document Firestore : chaîne non vide, sans `/`, de longueur raisonnable.
function readId(raw) {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  return value.length >= 1 && value.length <= MAX_ID_LENGTH && !value.includes('/') ? value : null;
}

// Valide l'entrée du callable `updateLead` : { leadId, status?, note?, convertedSchoolId? }.
// `null` équivaut à « non fourni ». Au moins une modification est requise.
//   → { ok: true, value: { leadId, status?, note?, convertedSchoolId? } }
//   → { ok: false, message }   message en français, destiné à `invalidArgument`
function parseUpdateLeadInput(data) {
  if (!isPlainObject(data)) return { ok: false, message: 'Données invalides.' };

  const leadId = readId(data.leadId);
  if (leadId === null) return { ok: false, message: 'Identifiant de demande invalide.' };
  const value = { leadId };

  if (data.status !== undefined && data.status !== null) {
    if (typeof data.status !== 'string' || !LEAD_STATUSES.includes(data.status)) {
      return { ok: false, message: 'Statut invalide.' };
    }
    value.status = data.status;
  }

  if (data.note !== undefined && data.note !== null) {
    if (typeof data.note !== 'string') return { ok: false, message: 'Note invalide.' };
    const note = cleanText(data.note);
    if (note === '') return { ok: false, message: 'La note ne peut pas être vide.' };
    if (note.length > LIMITS.note.max) {
      return { ok: false, message: `La note est trop longue (${LIMITS.note.max} caractères maximum).` };
    }
    value.note = note;
  }

  if (data.convertedSchoolId !== undefined && data.convertedSchoolId !== null) {
    const schoolId = readId(data.convertedSchoolId);
    if (schoolId === null) return { ok: false, message: "Identifiant d'établissement invalide." };
    value.convertedSchoolId = schoolId;
  }

  if (Object.keys(value).length === 1) return { ok: false, message: 'Aucune modification à enregistrer.' };
  return { ok: true, value };
}

module.exports = {
  LEAD_ROLES,
  STUDENT_RANGES,
  ESPACES,
  LEAD_STATUSES,
  normalizePhone,
  isSpam,
  validateLead,
  parseUpdateLeadInput,
};
