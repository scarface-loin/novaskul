import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

/** Lecture directe ponctuelle des champs `/schools/{schoolId}` non exposés par `listSchools`
 * (section 4 de FRONTEND-INTEGRATION-GUIDE.md) — ici uniquement le logo, `listSchools` restant la
 * source pour le résumé agrégé (quotaUsagePercent, totals). */
export async function getSchoolLogo(
  schoolId: string
): Promise<{ logoUrl: string | null; logoStoragePath: string | null }> {
  const snap = await getDoc(doc(db, "schools", schoolId));
  if (!snap.exists()) return { logoUrl: null, logoStoragePath: null };
  const data = snap.data();
  return { logoUrl: (data.logoUrl as string) ?? null, logoStoragePath: (data.logoStoragePath as string) ?? null };
}
