import type { GameState, HexCoord, HexKey } from '../types';
import { hexKey, neighborsInBounds } from './hex-utils';

// Hexes the player can see right now: each player settlement and chieftain
// sees its own hex and the hexes next to it.
export function visibleHexKeys(
  state: Pick<GameState, 'settlements' | 'generals' | 'mapWidth' | 'mapHeight'>,
): Set<HexKey> {
  const set = new Set<HexKey>();
  const addVision = (coord: HexCoord) => {
    set.add(hexKey(coord));
    for (const n of neighborsInBounds(coord, state.mapWidth, state.mapHeight)) {
      set.add(hexKey(n));
    }
  };
  for (const settlement of state.settlements) {
    if (settlement.faction !== 'player') continue;
    addVision(settlement.coord);
  }
  for (const general of state.generals) {
    if (general.faction !== 'player') continue;
    addVision(general.coord);
  }
  return set;
}
