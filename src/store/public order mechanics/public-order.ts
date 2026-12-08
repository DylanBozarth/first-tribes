// Public order per settlement, on a 1 (rebellious) to 10 (ecstatic) scale.
export const PUBLIC_ORDER_MIN = 1;
export const PUBLIC_ORDER_MAX = 10;
export const PUBLIC_ORDER_START = 5;

export function clampPublicOrder(value: number): number {
  return Math.min(PUBLIC_ORDER_MAX, Math.max(PUBLIC_ORDER_MIN, value));
}
