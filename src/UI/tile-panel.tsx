import { useAppDispatch, useAppSelector } from '../store';
import { clearInspectedHex } from '../store/gameSlice';
import { hexKey } from '../map/hex-utils';
import { travelTurns } from '../map/travel';
import { HEX_TYPE_INFO, isPassable } from '../map/terrain-map';
import { visibleHexKeys } from '../map/visibility';
import type { AnimalKind, Faction } from '../types';
import './tile-panel.css';

const ANIMAL_NAMES: Record<AnimalKind, string> = {
  wolf: 'Wolf',
  bear: 'Bear',
};

const FACTION_NAMES: Record<Faction, string> = {
  player: 'yours',
  outlaw: 'outlaw',
  neutral: 'neutral',
  wild: 'wild',
};

// Shows the terrain, what is on the tile, and how many turns your chieftain
// needs to reach it. Opened by clicking a tile or a unit or village.
export function TilePanel() {
  const dispatch = useAppDispatch();
  const game = useAppSelector((s) => s.game);
  const coord = game.inspectedHex;
  if (!coord) return null;

  const key = hexKey(coord);
  const explored = !!game.exploredHexes[key];
  const visible = !game.fogOfWarEnabled || visibleHexKeys(game).has(key);
  // With fog on, unexplored tiles show nothing. Explored tiles show terrain only.
  const known = !game.fogOfWarEnabled || explored || visible;

  const terrainLabel = known ? HEX_TYPE_INFO[game.terrain[key]].label : 'Unexplored';

  const settlementsHere = game.settlements.filter(
    (s) => s.coord.col === coord.col && s.coord.row === coord.row,
  );
  const generalsHere = game.generals.filter(
    (g) => g.coord.col === coord.col && g.coord.row === coord.row,
  );
  const animalsHere = game.animals.filter(
    (a) => a.coord.col === coord.col && a.coord.row === coord.row,
  );
  const contents: string[] = [
    ...settlementsHere.map((s) => `${s.name} (${FACTION_NAMES[s.faction]} village)`),
    ...generalsHere.map((g) => `${g.name} (${FACTION_NAMES[g.faction]})`),
    ...animalsHere.map((a) => ANIMAL_NAMES[a.kind]),
  ];

  let contentsText: string;
  if (!known) contentsText = 'Unknown';
  else if (!visible) contentsText = 'Not in sight';
  else if (contents.length === 0) contentsText = 'Nothing';
  else contentsText = contents.join(', ');

  // Your chieftain moves one hex per turn and cannot enter water.
  const chieftain = game.generals.find((g) => g.faction === 'player');
  let travelText: string;
  if (!chieftain) {
    travelText = 'No chieftain';
  } else if (!known) {
    travelText = 'Unknown';
  } else {
    const turns = travelTurns(game.terrain, game.mapWidth, game.mapHeight, chieftain.coord, coord);
    if (turns === null) {
      travelText = isPassable(game.terrain[key]) ? 'No land route' : 'Cannot enter water';
    } else if (turns === 0) travelText = 'Your chieftain is here';
    else travelText = `${turns} ${turns === 1 ? 'turn' : 'turns'} from your chieftain`;
  }

  return (
    <aside className="tile-panel" aria-label="Tile info">
      <header className="tile-panel__header">
        <h2 className="tile-panel__title">Tile {coord.col}, {coord.row}</h2>
        <button
          type="button"
          className="tile-panel__close"
          onClick={() => dispatch(clearInspectedHex())}
          aria-label="Close tile info"
        >
          ×
        </button>
      </header>
      <dl className="tile-panel__list">
        <div className="tile-panel__row">
          <dt>Terrain</dt>
          <dd>{terrainLabel}</dd>
        </div>
        <div className="tile-panel__row">
          <dt>On tile</dt>
          <dd>{contentsText}</dd>
        </div>
        <div className="tile-panel__row">
          <dt>Travel time</dt>
          <dd>{travelText}</dd>
        </div>
      </dl>
    </aside>
  );
}
