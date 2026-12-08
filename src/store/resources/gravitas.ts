// Gravitas is a single empire-wide value. Its sources (battles, starvation,
// piety) are not wired up yet.
export const GRAVITAS_MIN = -100;
export const GRAVITAS_MAX = 100;
export const GRAVITAS_START = 0;

export function clampGravitas(value: number): number {
  return Math.min(GRAVITAS_MAX, Math.max(GRAVITAS_MIN, value));
}
