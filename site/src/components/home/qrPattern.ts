/**
 * Motif de QR code décoratif (21 × 21 modules, non lisible) : trois repères d'angle et des
 * modules pseudo-aléatoires à graine fixe, regroupés en segments horizontaux pour un SVG léger.
 * Partagé par l'illustration du scanner (héros) et celle des bulletins (Fonctionnalités).
 */
export function qrPatternPath(size = 21, seed = 7): string {
  // mulberry32 : générateur 32 bits déterministe (le motif est identique à chaque build).
  let state = seed;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const finderOrigin = (x: number, y: number): [number, number] | null => {
    const fx = x < 8 ? 0 : x >= size - 8 ? size - 7 : -1;
    const fy = y < 8 ? 0 : y >= size - 8 ? size - 7 : -1;
    if (fx === -1 || fy === -1 || (fx > 0 && fy > 0)) return null;
    return [fx, fy];
  };
  const isDark = (x: number, y: number): boolean => {
    const origin = finderOrigin(x, y);
    if (origin === null) return random() > 0.5;
    const dx = x - origin[0];
    const dy = y - origin[1];
    if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return false; // séparateur clair
    const ring = dx === 0 || dx === 6 || dy === 0 || dy === 6;
    const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
    return ring || core;
  };
  let path = "";
  for (let y = 0; y < size; y++) {
    let run = 0;
    for (let x = 0; x <= size; x++) {
      if (x < size && isDark(x, y)) {
        run++;
      } else if (run > 0) {
        path += `M${x - run} ${y}h${run}v1h-${run}z`;
        run = 0;
      }
    }
  }
  return path;
}
