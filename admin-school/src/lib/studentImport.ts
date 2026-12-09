// Logique de la page « Importer une liste » (spec 2026-12-09-import-liste-eleves-design.md, §4),
// séparée de l'affichage pour être testée seule.

export interface ExtractedStudent {
  nom: string;
  prenom: string;
  sexe: "M" | "F" | null;
  dateNaissance: string | null;
  isRepeater: boolean;
  confidenceScore: number;
}

export interface ImportRow {
  key: string;
  included: boolean;
  nom: string;
  prenom: string;
  sexe: "M" | "F" | null;
  dateNaissance: string | null;
  isRepeater: boolean;
  lowConfidence: boolean;
}

export const LOW_CONFIDENCE = 0.7;

let keySeq = 0;
export function newRowKey(): string {
  keySeq += 1;
  return `ligne-${keySeq}`;
}

export function toImportRows(students: ExtractedStudent[]): ImportRow[] {
  return students.map((s) => {
    const lowConfidence = s.confidenceScore < LOW_CONFIDENCE || !s.nom.trim() || !s.prenom.trim();
    return {
      key: newRowKey(),
      included: !lowConfidence,
      nom: s.nom,
      prenom: s.prenom,
      sexe: s.sexe,
      dateNaissance: s.dateNaissance,
      isRepeater: s.isRepeater,
      lowConfidence,
    };
  });
}

export interface ImportSummary {
  found: number;
  selected: number;
  overQuota: boolean;
  canSubmit: boolean;
  message: string | null;
}

export function summarizeImport(rows: ImportRow[], placesRestantes: number): ImportSummary {
  const selectedRows = rows.filter((r) => r.included);
  const selected = selectedRows.length;
  const overQuota = selected > placesRestantes;
  const incomplete = selectedRows.some((r) => !r.nom.trim() || !r.prenom.trim());
  let message: string | null = null;
  if (rows.length === 0) message = "Aucun élève trouvé dans ce fichier.";
  else if (overQuota) {
    message = `Il reste ${placesRestantes} places, vous en avez coché ${selected}. Décochez des lignes ou demandez une hausse de quota.`;
  }
  return {
    found: rows.length,
    selected,
    overQuota,
    canSubmit: selected > 0 && !overQuota && !incomplete,
    message,
  };
}

function nameKey(nom: string, prenom: string): string {
  return `${nom} ${prenom}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function findDuplicates(rows: ImportRow[], existing: { nom: string; prenom: string }[]): Set<string> {
  const known = new Set(existing.map((s) => nameKey(s.nom, s.prenom)));
  return new Set(rows.filter((r) => known.has(nameKey(r.nom, r.prenom))).map((r) => r.key));
}
