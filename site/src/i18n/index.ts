import { en } from "./en";
import { fr, type Dict } from "./fr";
import type { Locale } from "./routes";

const dictionaries: Record<Locale, Dict> = { fr, en };

/** Dictionnaire de la langue demandée. */
export function t(locale: Locale): Dict {
  return dictionaries[locale];
}

export type { Dict, Locale };
