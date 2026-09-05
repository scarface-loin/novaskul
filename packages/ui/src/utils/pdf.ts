/**
 * PDF éphémères renvoyés en base64 par les Cloud Functions (section 9 de
 * FRONTEND-INTEGRATION-GUIDE.md) : jamais de mise en page côté client, seulement
 * affichage/téléchargement/partage du résultat déjà généré.
 */

export function base64PdfToBlob(base64: string): Blob {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: "application/pdf" });
}

/** Ouvre le PDF dans un nouvel onglet pour prévisualisation intégrée (section 10 UX). */
export function previewBase64Pdf(base64: string): string {
  const url = URL.createObjectURL(base64PdfToBlob(base64));
  window.open(url, "_blank", "noopener,noreferrer");
  return url;
}

export function downloadBase64Pdf(base64: string, fileName: string): void {
  const blob = base64PdfToBlob(base64);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Partage via l'API Web Share quand disponible sur mobile (section 10 UX) — sinon, l'appelant
 * doit se rabattre sur `downloadBase64Pdf`.
 */
export async function shareBase64Pdf(base64: string, fileName: string): Promise<boolean> {
  const blob = base64PdfToBlob(base64);
  const file = new File([blob], fileName, { type: "application/pdf" });
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title?: string }) => Promise<void>;
  };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    await nav.share({ files: [file], title: fileName });
    return true;
  }
  return false;
}
