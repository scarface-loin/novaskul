/**
 * Compression côté client avant upload Storage (section 7/14 de
 * FRONTEND-UX-RESPONSIVE-GUIDE.md) : accélère l'envoi sur réseau faible et reste sous la
 * limite de 10 Mo (section 6 de FRONTEND-INTEGRATION-GUIDE.md).
 */
export interface CompressImageOptions {
  maxDimension?: number;
  quality?: number;
}

export async function compressImage(
  file: File,
  { maxDimension = 2000, quality = 0.82 }: CompressImageOptions = {}
): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
    return file;
  }

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, width, height);

  const blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality)
  );
  if (!blob || blob.size >= file.size) return file;

  const newName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], newName, { type: "image/jpeg", lastModified: Date.now() });
}
