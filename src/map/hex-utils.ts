import type { HexCoord, HexKey } from '../types';

export const HEX_SIZE = 34;
export const HEX_WIDTH = Math.sqrt(3) * HEX_SIZE;
export const HEX_HEIGHT = 2 * HEX_SIZE;
export const HEX_V_SPACING = 1.5 * HEX_SIZE;

export function hexKey(coord: HexCoord): HexKey {
  return `${coord.col},${coord.row}`;
}

export function sameHex(a: HexCoord, b: HexCoord): boolean {
  return a.col === b.col && a.row === b.row;
}

export function hexToPixel(coord: HexCoord): { x: number; y: number } {
  const x = HEX_WIDTH * (coord.col + 0.5 * (coord.row & 1));
  const y = HEX_V_SPACING * coord.row;
  return { x, y };
}

const EVEN_ROW_OFFSETS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [0, 1],
  [-1, 1],
];

const ODD_ROW_OFFSETS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [1, -1],
  [0, -1],
  [1, 1],
  [0, 1],
];

export function neighbors(coord: HexCoord): HexCoord[] {
  const offsets = (coord.row & 1) === 0 ? EVEN_ROW_OFFSETS : ODD_ROW_OFFSETS;
  return offsets.map(([dc, dr]) => ({ col: coord.col + dc, row: coord.row + dr }));
}

export function inBounds(coord: HexCoord, width: number, height: number): boolean {
  return coord.col >= 0 && coord.col < width && coord.row >= 0 && coord.row < height;
}

export function neighborsInBounds(coord: HexCoord, width: number, height: number): HexCoord[] {
  return neighbors(coord).filter((n) => inBounds(n, width, height));
}

export function isAdjacent(a: HexCoord, b: HexCoord): boolean {
  return neighbors(a).some((n) => sameHex(n, b));
}

export function hexCorners(cx: number, cy: number, size = HEX_SIZE): string {
  const points: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const px = cx + size * Math.cos(angle);
    const py = cy + size * Math.sin(angle);
    points.push(`${px.toFixed(2)},${py.toFixed(2)}`);
  }
  return points.join(' ');
}
