import { useMediaQuery } from "./useMediaQuery";

/** Section 11/13 : toujours respecter prefers-reduced-motion pour les animations non essentielles. */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
