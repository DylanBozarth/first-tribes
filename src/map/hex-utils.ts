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

export type HexDirection = 'E' | 'W' | 'NE' | 'NW' | 'SE' | 'SW';

// Same offsets as above, with compass names. Rows are offset, so the names differ by row.
const EVEN_ROW_DIRECTIONS: Array<[HexDirection, number, number]> = [
  ['E', 1, 0],
  ['W', -1, 0],
  ['NE', 0, -1],
  ['NW', -1, -1],
  ['SE', 0, 1],
  ['SW', -1, 1],
];

const ODD_ROW_DIRECTIONS: Array<[HexDirection, number, number]> = [
  ['E', 1, 0],
  ['W', -1, 0],
  ['NE', 1, -1],
  ['NW', 0, -1],
  ['SE', 1, 1],
  ['SW', 0, 1],
];

// The six hexes around a coord, labelled by compass direction. Coords may be off the map.
export function neighborsByDirection(coord: HexCoord): Array<{ direction: HexDirection; coord: HexCoord }> {
  const directions = (coord.row & 1) === 0 ? EVEN_ROW_DIRECTIONS : ODD_ROW_DIRECTIONS;
  return directions.map(([direction, dc, dr]) => ({
    direction,
    coord: { col: coord.col + dc, row: coord.row + dr },
  }));
}

export function inBounds(coord: HexCoord, width: number, height: number): boolean {
  return coord.col >= 0 && coord.col < width && coord.row >= 0 && coord.row < height;
}

export function neighborsInBounds(coord: HexCoord, width: number, height: number): HexCoord[] {
  return neighbors(coord).filter((n) => inBounds(n, width, height));
}

// Number of hex steps between two coords (the shortest path, ignoring terrain).
// Converts odd-row offset coords to cube coords first.
export function hexDistance(a: HexCoord, b: HexCoord): number {
  const aq = a.col - (a.row - (a.row & 1)) / 2;
  const bq = b.col - (b.row - (b.row & 1)) / 2;
  const dq = aq - bq;
  const dr = a.row - b.row;
  const ds = -dq - dr;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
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
