/** Lien `wa.me` : seuls les chiffres du numéro sont conservés, le message est encodé. */
export function whatsappUrl(number: string, text: string): string {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
