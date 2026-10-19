import { ESPACES, type EspaceId, type Period } from "@nova-school/pricing";
import type { Locale } from "../i18n/routes";
import { fillTemplate, parseStudents } from "./calculator";

/**
 * Logique pure du formulaire de démo (spec §7.1 et §7.6) : validation, nettoyage, corps de la
 * requête. Aucun accès au DOM, pour rester testable ; le `<script>` de `DemoForm.astro` se
 * contente de brancher les événements.
 *
 * Le serveur fait foi : ce module reprend à l'identique les règles de
 * `backend/functions/src/lib/leadValidation.js` (mêmes limites, mêmes codes d'erreur, mêmes
 * nettoyages, même normalisation du téléphone) pour afficher les erreurs à côté des champs.
 * Toute modification de l'un doit être reportée dans l'autre.
 */

export const LEAD_ROLES = ["fondateur", "directeur", "censeur", "econome", "autre"] as const;
export const SCHOOL_TYPES = ["primaire", "secondaire", "superieur"] as const;
export const STUDENT_RANGES = ["0-50", "51-300", "301-800", "801-2000", "2000+"] as const;

export type LeadRole = (typeof LEAD_ROLES)[number];
export type SchoolType = (typeof SCHOOL_TYPES)[number];
export type StudentRange = (typeof STUDENT_RANGES)[number];

export type FieldErrorCode = "required" | "too_short" | "too_long" | "invalid";

/** Champs du formulaire qui portent une erreur, dans l'ordre d'affichage (donc de focus). */
export const LEAD_FIELDS = [
  "fullName",
  "role",
  "schoolName",
  "city",
  "schoolType",
  "studentRange",
  "interests",
  "phone",
  "email",
  "message",
  "consent",
] as const;

export type LeadField = (typeof LEAD_FIELDS)[number];
export type LeadFormErrors = Partial<Record<LeadField, FieldErrorCode>>;

/** Valeurs saisies. Les listes fermées sont des chaînes : `''` tant que rien n'est choisi. */
export interface LeadFormValues {
  fullName: string;
  role: string;
  schoolName: string;
  city: string;
  schoolType: string;
  studentRange: string;
  interests: EspaceId[];
  phone: string;
  email: string;
  message: string;
  consent: boolean;
  /** Champ piège, masqué : toujours vide pour un humain. */
  website: string;
}

/** Limites de longueur (en caractères) de la spec §7.1, identiques à celles du serveur. */
export const LEAD_LIMITS = {
  fullName: { min: 2, max: 80 },
  schoolName: { min: 2, max: 120 },
  city: { min: 2, max: 80 },
  email: { max: 120 },
  message: { max: 1000 },
} as const;

/** Anti-spam du serveur : une demande reçue moins de 3 s après l'affichage est écartée sans bruit. */
export const MIN_SUBMIT_DELAY_MS = 3000;
/** Le serveur écarte aussi une page affichée depuis plus de 24 h : on repart de zéro bien avant. */
const RENDERED_AT_REFRESH_MS = 20 * 60 * 60 * 1000;

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Mobile (6…) ou fixe (2…) camerounais : 9 chiffres, avec ou sans l'indicatif 237.
const CAMEROON_NATIONAL = /^[62]\d{8}$/;
const CAMEROON_INTERNATIONAL = /^237[62]\d{8}$/;
const INTERNATIONAL_DIGITS = /^\d{8,15}$/;

// ---------------------------------------------------------------------------------------
// Nettoyage
// ---------------------------------------------------------------------------------------

/** Texte d'une ligne : trim, toute suite d'espaces blancs réduite à une espace. */
function cleanLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Texte multi-lignes (message) : mêmes règles, mais les retours à la ligne sont conservés. */
function cleanText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .trim();
}

type Read = { missing: true } | { invalid: true } | { value: string };

/** `missing` : absent, `null` ou vide après nettoyage ; `invalid` : présent mais pas une chaîne. */
function readString(raw: unknown, clean: (value: string) => string): Read {
  if (raw === undefined || raw === null) return { missing: true };
  if (typeof raw !== "string") return { invalid: true };
  const value = clean(raw);
  return value === "" ? { missing: true } : { value };
}

// ---------------------------------------------------------------------------------------
// Téléphone
// ---------------------------------------------------------------------------------------

/**
 * Normalise un numéro en E.164 ou renvoie `null` s'il est invalide (mêmes règles que le serveur).
 *  - espaces, points, tirets et parenthèses sont supprimés ; un `00` initial devient `+` ;
 *  - Cameroun : `+237`, `237` ou 9 chiffres commençant par 6 ou 2 → `+237XXXXXXXXX` (un numéro en
 *    `+237` qui ne respecte pas ce format est refusé, jamais traité comme international) ;
 *  - international : `+` suivi de 8 à 15 chiffres.
 */
export function normalizePhone(raw: string): string | null {
  if (typeof raw !== "string") return null;
  let s = raw.replace(/[\s.\-()]/g, "");
  if (s.startsWith("00")) s = `+${s.slice(2)}`;

  if (s.startsWith("+")) {
    const digits = s.slice(1);
    if (digits.startsWith("237")) return CAMEROON_INTERNATIONAL.test(digits) ? `+${digits}` : null;
    return INTERNATIONAL_DIGITS.test(digits) ? `+${digits}` : null;
  }
  if (CAMEROON_INTERNATIONAL.test(s)) return `+${s}`;
  if (CAMEROON_NATIONAL.test(s)) return `+237${s}`;
  return null;
}

// ---------------------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------------------

type Checked<T> = { value: T } | { error: FieldErrorCode };

function textField(raw: unknown, { min, max }: { min: number; max: number }): Checked<string> {
  const r = readString(raw, cleanLine);
  if ("missing" in r) return { error: "required" };
  if ("invalid" in r) return { error: "invalid" };
  if (r.value.length < min) return { error: "too_short" };
  if (r.value.length > max) return { error: "too_long" };
  return { value: r.value };
}

function enumField(raw: unknown, allowed: readonly string[]): Checked<string> {
  const r = readString(raw, (s) => s.trim());
  if ("missing" in r) return { error: "required" };
  if ("invalid" in r || !allowed.includes(r.value)) return { error: "invalid" };
  return { value: r.value };
}

function phoneField(raw: unknown): Checked<string> {
  const r = readString(raw, cleanLine);
  if ("missing" in r) return { error: "required" };
  const phone = "invalid" in r ? null : normalizePhone(r.value);
  return phone === null ? { error: "invalid" } : { value: phone };
}

function emailField(raw: unknown): Checked<string | null> {
  const r = readString(raw, cleanLine);
  if ("missing" in r) return { value: null };
  if ("invalid" in r) return { error: "invalid" };
  const email = r.value.toLowerCase();
  // La longueur est contrôlée avant le format, comme sur le serveur.
  if (email.length > LEAD_LIMITS.email.max) return { error: "too_long" };
  return EMAIL_FORMAT.test(email) ? { value: email } : { error: "invalid" };
}

function messageField(raw: unknown): Checked<string | null> {
  const r = readString(raw, cleanText);
  if ("missing" in r) return { value: null };
  if ("invalid" in r) return { error: "invalid" };
  if (r.value.length > LEAD_LIMITS.message.max) return { error: "too_long" };
  return { value: r.value };
}

/** 0 à 3 centres d'intérêt parmi les espaces ; les doublons sont supprimés. */
function interestsField(raw: unknown): Checked<EspaceId[]> {
  if (raw === undefined || raw === null) return { value: [] };
  if (!Array.isArray(raw)) return { error: "invalid" };
  if (!raw.every((item) => typeof item === "string" && (ESPACES as readonly string[]).includes(item))) {
    return { error: "invalid" };
  }
  // Ordre canonique des espaces, sans doublon.
  return { value: ESPACES.filter((id) => raw.includes(id)) };
}

interface CheckedValues {
  errors: LeadFormErrors;
  fullName: string;
  role: string;
  schoolName: string;
  city: string;
  schoolType: string;
  studentRange: string;
  interests: EspaceId[];
  phone: string;
  email: string | null;
  message: string | null;
}

/** Nettoie et contrôle toutes les saisies : les valeurs nettoyées et les erreurs, en une passe. */
function check(v: LeadFormValues): CheckedValues {
  const errors: LeadFormErrors = {};
  const take = <T>(field: LeadField, result: Checked<T>, fallback: T): T => {
    if ("error" in result) {
      errors[field] = result.error;
      return fallback;
    }
    return result.value;
  };

  const fullName = take("fullName", textField(v.fullName, LEAD_LIMITS.fullName), "");
  const role = take("role", enumField(v.role, LEAD_ROLES), "");
  const schoolName = take("schoolName", textField(v.schoolName, LEAD_LIMITS.schoolName), "");
  const city = take("city", textField(v.city, LEAD_LIMITS.city), "");
  const schoolType = take("schoolType", enumField(v.schoolType, SCHOOL_TYPES), "");
  const studentRange = take("studentRange", enumField(v.studentRange, STUDENT_RANGES), "");
  const interests = take("interests", interestsField(v.interests), []);
  const phone = take("phone", phoneField(v.phone), "");
  const email = take("email", emailField(v.email), null);
  const message = take("message", messageField(v.message), null);
  if (v.consent !== true) errors.consent = "required";

  return { errors, fullName, role, schoolName, city, schoolType, studentRange, interests, phone, email, message };
}

/** Erreurs de validation, par champ (un objet vide = formulaire valide). */
export function validateLeadForm(v: LeadFormValues): LeadFormErrors {
  return check(v).errors;
}

// ---------------------------------------------------------------------------------------
// Corps de la requête
// ---------------------------------------------------------------------------------------

/** Devis indicatif du calculateur, transmis avec la demande. */
export interface LeadQuote {
  students: number;
  espaces: EspaceId[];
  period: Period;
}

export interface LeadContext {
  locale: Locale;
  /** Chemin de la page d'où part la demande (jamais de requête ni d'ancre : aucune donnée personnelle). */
  sourcePage: string;
  /** Instant d'affichage du formulaire (ms) : le serveur écarte les envois de moins de 3 s. */
  renderedAt: number;
  /** Identifiant (UUID v4) de la demande : un nouvel essai le réutilise, le serveur dédoublonne. */
  requestId: string;
  quote: LeadQuote | null;
}

export interface LeadPayload {
  requestId: string;
  fullName: string;
  role: string;
  schoolName: string;
  city: string;
  schoolType: string;
  studentRange: string;
  interests: EspaceId[];
  phone: string;
  email: string | null;
  message: string | null;
  consent: boolean;
  locale: Locale;
  sourcePage: string;
  quote: LeadQuote | null;
  website: string;
  renderedAt: number;
}

/**
 * Corps JSON envoyé à `submitDemoRequest`, avec les valeurs nettoyées comme le serveur le fera
 * (téléphone en E.164, e-mail en minuscules, e-mail et message vides à `null`). À appeler une
 * fois la saisie validée.
 */
export function buildLeadPayload(v: LeadFormValues, ctx: LeadContext): LeadPayload {
  const c = check(v);
  return {
    requestId: ctx.requestId,
    fullName: c.fullName,
    role: c.role,
    schoolName: c.schoolName,
    city: c.city,
    schoolType: c.schoolType,
    studentRange: c.studentRange,
    interests: c.interests,
    phone: c.phone,
    email: c.email,
    message: c.message,
    consent: v.consent === true,
    locale: ctx.locale,
    sourcePage: ctx.sourcePage,
    quote: ctx.quote === null ? null : { ...ctx.quote, espaces: [...ctx.quote.espaces] },
    website: v.website,
    renderedAt: ctx.renderedAt,
  };
}

// ---------------------------------------------------------------------------------------
// Paramètres du calculateur
// ---------------------------------------------------------------------------------------

const PERIODS: readonly Period[] = ["trimestre", "annee"];

/**
 * Lit les paramètres `eleves`, `espaces` et `periode` (ceux de `demoUrlFromQuote`). Chaque
 * paramètre valide est conservé séparément, les autres sont ignorés : des paramètres modifiés à
 * la main ne font jamais échouer le formulaire.
 */
export function parseQuoteParams(
  search: string,
): Partial<{ students: number; espaces: EspaceId[]; period: Period }> {
  const params = new URLSearchParams(search);
  const result: Partial<{ students: number; espaces: EspaceId[]; period: Period }> = {};

  // `parseStudents` borne déjà l'effectif à 1…100 000, comme le serveur.
  const students = parseStudents(params.get("eleves") ?? "");
  if (students !== null) result.students = students;

  const wanted = (params.get("espaces") ?? "").split(",").map((id) => id.trim());
  const espaces = ESPACES.filter((id) => wanted.includes(id));
  if (espaces.length > 0) result.espaces = espaces;

  const period = params.get("periode");
  const found = PERIODS.find((p) => p === period);
  if (found !== undefined) result.period = found;

  return result;
}

/** Le devis à transmettre : seulement si le calculateur a fourni les trois paramètres. */
export function completeQuote(
  params: Partial<{ students: number; espaces: EspaceId[]; period: Period }>,
): LeadQuote | null {
  const { students, espaces, period } = params;
  if (students === undefined || espaces === undefined || period === undefined) return null;
  return { students, espaces: [...espaces], period };
}

/** Tranche d'effectif qui contient `n` élèves (mêmes bornes que les paliers de tarifs). */
export function studentRangeFromCount(n: number): StudentRange {
  if (!(n > 50)) return "0-50";
  if (n <= 300) return "51-300";
  if (n <= 800) return "301-800";
  if (n <= 2000) return "801-2000";
  return "2000+";
}

// ---------------------------------------------------------------------------------------
// Messages d'erreur
// ---------------------------------------------------------------------------------------

/** Réponse `400` : `fields` du serveur, ramenés aux champs du formulaire. */
export function fieldErrorsFromServer(raw: unknown): { errors: LeadFormErrors; unknown: boolean } {
  const errors: LeadFormErrors = {};
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return { errors, unknown: true };

  const codes: readonly string[] = ["required", "too_short", "too_long", "invalid"];
  let unknown = false;
  for (const [key, code] of Object.entries(raw)) {
    if ((LEAD_FIELDS as readonly string[]).includes(key) && typeof code === "string" && codes.includes(code)) {
      errors[key as LeadField] = code as FieldErrorCode;
    } else {
      // `_body`, `requestId`… : rien à montrer à côté d'un champ.
      unknown = true;
    }
  }
  return { errors, unknown };
}

type LimitedField = keyof typeof LEAD_LIMITS;

/**
 * Message d'un code d'erreur : celui propre au champ s'il existe (`overrides`), sinon le message
 * générique du code, dont les jetons `{min}` et `{max}` reçoivent les limites du champ.
 */
export function fieldErrorMessage(
  field: LeadField,
  code: FieldErrorCode,
  errors: Record<FieldErrorCode, string>,
  overrides: Partial<Record<LeadField, Partial<Record<FieldErrorCode, string>>>>,
): string {
  const own = overrides[field]?.[code];
  if (own !== undefined) return own;
  const limits: { min?: number; max?: number } = field in LEAD_LIMITS ? LEAD_LIMITS[field as LimitedField] : {};
  return fillTemplate(errors[code], { min: String(limits.min ?? ""), max: String(limits.max ?? "") });
}

/**
 * Configuration que `DemoForm.astro` calcule au build (textes, adresse du service, numéro WhatsApp)
 * et transmet au script par l'attribut `data-config`.
 */
export interface DemoFormConfig {
  locale: Locale;
  /** Adresse de `submitDemoRequest`. */
  endpoint: string;
  /** Page de remerciement, sans paramètre : aucune donnée personnelle dans l'adresse. */
  thanksPath: string;
  whatsappNumber: string;
  /** Message WhatsApp par défaut du site. */
  whatsappMessage: string;
  /** Texte qui reprend le nom de l'école saisi (jeton `{school}`). */
  whatsappSchoolTemplate: string;
  copy: {
    submit: string;
    sending: string;
    errors: Record<FieldErrorCode, string>;
    fieldErrors: Partial<Record<LeadField, Partial<Record<FieldErrorCode, string>>>>;
    status: { rateLimited: string; failed: string; rejected: string };
  };
}

// ---------------------------------------------------------------------------------------
// WhatsApp, délais, identifiant
// ---------------------------------------------------------------------------------------

/**
 * Message du bouton WhatsApp proposé quand l'envoi échoue : le message par défaut du site, suivi
 * du nom de l'école saisi (`template` contient le jeton `{school}`) quand il y en a un.
 */
export function buildWhatsappMessage(base: string, template: string, schoolName: string): string {
  const school = cleanLine(schoolName).slice(0, LEAD_LIMITS.schoolName.max);
  return school === "" ? base : `${base} ${fillTemplate(template, { school })}`;
}

/**
 * Attente avant l'envoi. Le serveur écarte sans bruit une demande reçue moins de 3 s après
 * `renderedAt` (ou plus de 24 h après) : on attend le reste des 3 s, et on repart d'un
 * `renderedAt` neuf si la page est restée ouverte presque 24 h ou si l'horloge a reculé.
 */
export function submitDelay(renderedAt: number, now: number): { renderedAt: number; waitMs: number } {
  const elapsed = now - renderedAt;
  if (elapsed < 0 || elapsed > RENDERED_AT_REFRESH_MS) {
    return { renderedAt: now, waitMs: MIN_SUBMIT_DELAY_MS };
  }
  return { renderedAt, waitMs: Math.max(0, MIN_SUBMIT_DELAY_MS - elapsed) };
}

/**
 * Identifiant de demande (UUID v4). `crypto.randomUUID` n'existe que sur HTTPS ou localhost :
 * sur une page servie en HTTP simple, on le fabrique avec `getRandomValues`.
 */
export function newRequestId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
