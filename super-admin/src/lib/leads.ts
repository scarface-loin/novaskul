import {
  collection,
  getCountFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  Timestamp,
  type DocumentData,
} from "firebase/firestore";
import { computeQuote, type EspaceId, type Period, type TierId } from "@nova-school/pricing";
import { db } from "./firebase";
import type { SchoolType } from "./callables";

/**
 * Demandes de démo du site vitrine (`/leads/{leadId}`, spec §7.3). Lecture directe en
 * Firestore (règles : superadmin uniquement) ; les écritures passent par le callable `updateLead`.
 */

export type LeadStatus = "nouveau" | "contacte" | "demo_planifiee" | "converti" | "perdu";
export type LeadRole = "fondateur" | "directeur" | "censeur" | "econome" | "autre";
export type StudentRange = "0-50" | "51-300" | "301-800" | "801-2000" | "2000+";

/** Ordre d'affichage des statuts (puces de filtre, liste déroulante). */
export const LEAD_STATUSES: LeadStatus[] = ["nouveau", "contacte", "demo_planifiee", "converti", "perdu"];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  nouveau: "Nouveau",
  contacte: "Contacté",
  demo_planifiee: "Démo planifiée",
  converti: "Converti",
  perdu: "Perdu",
};

export const LEAD_STATUS_TONES: Record<LeadStatus, "neutral" | "success" | "warning" | "danger" | "info"> = {
  nouveau: "info",
  contacte: "neutral",
  demo_planifiee: "warning",
  converti: "success",
  perdu: "danger",
};

export const ROLE_LABELS: Record<LeadRole, string> = {
  fondateur: "Fondateur",
  directeur: "Directeur",
  censeur: "Censeur",
  econome: "Économe",
  autre: "Autre",
};

export const STUDENT_RANGE_LABELS: Record<StudentRange, string> = {
  "0-50": "0 à 50 élèves",
  "51-300": "51 à 300 élèves",
  "301-800": "301 à 800 élèves",
  "801-2000": "801 à 2 000 élèves",
  "2000+": "Plus de 2 000 élèves",
};

export const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  primaire: "Primaire",
  secondaire: "Secondaire",
  superieur: "Supérieur",
};

export const ESPACE_LABELS: Record<EspaceId, string> = {
  pedagogie: "Pédagogie",
  finances: "Finances",
  pilotage: "Pilotage",
};

export const TIER_LABELS: Record<TierId, string> = {
  decouverte: "Découverte",
  essentiel: "Essentiel",
  etablissement: "Établissement",
  grand: "Grand établissement",
  sur_devis: "Sur devis",
};

export interface LeadQuote {
  students: number;
  espaces: EspaceId[];
  period: Period;
}

export interface LeadNote {
  text: string;
  at: Date;
  by: string;
}

export interface Lead {
  id: string;
  fullName: string;
  role: LeadRole;
  schoolName: string;
  city: string;
  schoolType: SchoolType;
  studentRange: StudentRange;
  interests: EspaceId[];
  /** Format E.164 (ex. `+237699123456`). */
  phone: string;
  email: string | null;
  message: string | null;
  locale: "fr" | "en";
  sourcePage: string;
  /** Estimation indicative saisie sur le site ; le montant affiché est recalculé (`leadQuoteSummary`). */
  quote: LeadQuote | null;
  status: LeadStatus;
  notes: LeadNote[];
  createdAt: Date;
  updatedAt: Date;
  notifiedAt: Date | null;
  notifyError: string | null;
  convertedSchoolId: string | null;
}

function toDate(value: unknown): Date | null {
  return value instanceof Timestamp ? value.toDate() : null;
}

function toLead(id: string, data: DocumentData): Lead {
  const notes = Array.isArray(data.notes) ? data.notes : [];
  return {
    id,
    fullName: data.fullName ?? "",
    role: data.role,
    schoolName: data.schoolName ?? "",
    city: data.city ?? "",
    schoolType: data.schoolType,
    studentRange: data.studentRange,
    interests: Array.isArray(data.interests) ? data.interests : [],
    phone: data.phone ?? "",
    email: data.email ?? null,
    message: data.message ?? null,
    locale: data.locale === "en" ? "en" : "fr",
    sourcePage: data.sourcePage ?? "/",
    quote: data.quote ?? null,
    status: data.status,
    notes: notes.map((n: DocumentData) => ({ text: n.text ?? "", at: toDate(n.at) ?? new Date(0), by: n.by ?? "" })),
    createdAt: toDate(data.createdAt) ?? new Date(0),
    updatedAt: toDate(data.updatedAt) ?? new Date(0),
    notifiedAt: toDate(data.notifiedAt),
    notifyError: data.notifyError ?? null,
    convertedSchoolId: data.convertedSchoolId ?? null,
  };
}

/**
 * Écoute temps réel des 200 demandes les plus récentes, éventuellement filtrées par statut
 * (index composite `status ASC, createdAt DESC`). Renvoie la fonction de désabonnement.
 */
export function subscribeLeads(
  status: LeadStatus | "tous",
  onData: (leads: Lead[]) => void,
  onError: (e: Error) => void
): () => void {
  const leads = collection(db, "leads");
  const q =
    status === "tous"
      ? query(leads, orderBy("createdAt", "desc"), limit(200))
      : query(leads, where("status", "==", status), orderBy("createdAt", "desc"), limit(200));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => toLead(d.id, d.data()))),
    (err) => onError(err)
  );
}

/** Nombre de demandes au statut « nouveau » (pastille de la navigation). */
export async function countNewLeads(): Promise<number> {
  const snap = await getCountFromServer(query(collection(db, "leads"), where("status", "==", "nouveau")));
  return snap.data().count;
}

const fcfa = new Intl.NumberFormat("fr-FR");

export function formatFcfa(amount: number): string {
  return `${fcfa.format(amount)} FCFA`;
}

/**
 * Résumé lisible de l'estimation recalculée : « Établissement · 2 espaces · année : 114 800 FCFA »,
 * « Gratuit » ou « Sur devis ». `null` sans estimation ou si elle n'est plus calculable.
 */
export function leadQuoteSummary(lead: Lead): string | null {
  if (!lead.quote) return null;
  try {
    const quote = computeQuote({
      students: lead.quote.students,
      espaces: lead.quote.espaces,
      period: lead.quote.period,
    });
    if (quote.kind === "free") return "Gratuit";
    if (quote.kind === "devis") return "Sur devis";
    const espaces = quote.lines.length === 1 ? "1 espace" : `${quote.lines.length} espaces`;
    const period = quote.period === "annee" ? "année" : "trimestre";
    return `${TIER_LABELS[quote.tierId]} · ${espaces} · ${period} : ${formatFcfa(quote.total)}`;
  } catch {
    return null;
  }
}
