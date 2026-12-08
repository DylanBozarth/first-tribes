import type { HexCoord, HexKey, HexType } from '../types';
import { hexKey, neighborsInBounds } from './hex-utils';
import { isPassable } from './terrain-map';

// Turns for a chieftain to walk from one hex to another, moving one hex per turn
// and never entering water. Returns null if the target cannot be entered or
// no land route exists.
export function travelTurns(
  terrain: Record<HexKey, HexType>,
  mapWidth: number,
  mapHeight: number,
  from: HexCoord,
  to: HexCoord,
): number | null {
  const target = hexKey(to);
  if (!isPassable(terrain[target])) return null;

  const start = hexKey(from);
  const distance = new Map<HexKey, number>([[start, 0]]);
  const queue: HexCoord[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i];
    const hereKey = hexKey(here);
    if (hereKey === target) return distance.get(hereKey) ?? null;
    for (const next of neighborsInBounds(here, mapWidth, mapHeight)) {
      const nextKey = hexKey(next);
      if (distance.has(nextKey)) continue;
      if (!isPassable(terrain[nextKey])) continue;
      distance.set(nextKey, (distance.get(hereKey) ?? 0) + 1);
      queue.push(next);
    }
  }
  return null;
}
