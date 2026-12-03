import { useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { hexClicked } from '../store/gameSlice';
import type { HexCoord, HexKey } from '../types';
import {
  HEX_HEIGHT,
  HEX_SIZE,
  HEX_WIDTH,
  hexCorners,
  hexKey,
  hexToPixel,
  neighborsInBounds,
  sameHex,
} from './hex-utils';
import './campaign-map.css';

type HexVisibility = 'visible' | 'explored' | 'unseen';

export function CampaignMap() {
  const dispatch = useAppDispatch();
  const game = useAppSelector((s) => s.game);

  const visibleHexes = useMemo<Set<HexKey>>(() => {
    const set = new Set<HexKey>();
    const addVision = (coord: HexCoord) => {
      set.add(hexKey(coord));
      for (const n of neighborsInBounds(coord, game.mapWidth, game.mapHeight)) {
        set.add(hexKey(n));
      }
    };
    for (const settlement of game.settlements) {
      if (settlement.faction !== 'player') continue;
      addVision(settlement.coord);
    }
    for (const general of game.generals) {
      if (general.faction !== 'player') continue;
      addVision(general.coord);
    }
    return set;
  }, [game.settlements, game.generals, game.mapWidth, game.mapHeight]);

  const selectedGeneral = game.selectedGeneralId
    ? game.generals.find((g) => g.id === game.selectedGeneralId)
    : null;

  const moveTargets = useMemo<Set<HexKey>>(() => {
    const set = new Set<HexKey>();
    if (
      selectedGeneral &&
      selectedGeneral.faction === 'player' &&
      !selectedGeneral.hasMovedThisTurn
    ) {
      for (const n of neighborsInBounds(selectedGeneral.coord, game.mapWidth, game.mapHeight)) {
        set.add(hexKey(n));
      }
    }
    return set;
  }, [selectedGeneral, game.mapWidth, game.mapHeight]);

  function visibilityFor(coord: HexCoord): HexVisibility {
    const key = hexKey(coord);
    if (visibleHexes.has(key)) return 'visible';
    if (game.exploredHexes[key]) return 'explored';
    return 'unseen';
  }

  const hexes: HexCoord[] = [];
  for (let row = 0; row < game.mapHeight; row++) {
    for (let col = 0; col < game.mapWidth; col++) {
      hexes.push({ col, row });
    }
  }

  const totalWidth = HEX_WIDTH * (game.mapWidth + 0.5) + HEX_WIDTH;
  const totalHeight = HEX_HEIGHT + (game.mapHeight - 1) * (HEX_SIZE * 1.5) + HEX_SIZE;
  const xOffset = HEX_WIDTH / 2;
  const yOffset = HEX_SIZE + 2;

  return (
    <div className="campaign-map">
      <svg
        className="campaign-map__svg"
        viewBox={`0 0 ${totalWidth} ${totalHeight}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <g transform={`translate(${xOffset}, ${yOffset})`}>
          {hexes.map((coord) => {
            const { x, y } = hexToPixel(coord);
            const vis = visibilityFor(coord);
            const key = hexKey(coord);
            const isSelectedGeneralHex =
              selectedGeneral && sameHex(selectedGeneral.coord, coord);
            const isMoveTarget = moveTargets.has(key);
            const enemyHere = game.generals.find(
              (g) => g.faction !== 'player' && sameHex(g.coord, coord),
            );
            const isAttackTarget =
              isMoveTarget && enemyHere && vis === 'visible';
            const classNames = [
              'hex',
              `hex--${vis}`,
              isSelectedGeneralHex ? 'hex--selected' : '',
              isMoveTarget && !isAttackTarget ? 'hex--move-target' : '',
              isAttackTarget ? 'hex--attack-target' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <polygon
                key={key}
                className={classNames}
                points={hexCorners(x, y)}
                onClick={() => dispatch(hexClicked(coord))}
              />
            );
          })}

          {game.settlements.map((settlement) => {
            const vis = visibilityFor(settlement.coord);
            if (vis === 'unseen') return null;
            const { x, y } = hexToPixel(settlement.coord);
            const isSelected = game.selectedSettlementId === settlement.id;
            return (
              <g
                key={settlement.id}
                className={`settlement settlement--${settlement.faction} settlement--${vis}${
                  isSelected ? ' settlement--selected' : ''
                }`}
                transform={`translate(${x}, ${y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  dispatch(hexClicked(settlement.coord));
                }}
              >
                <rect
                  x={-HEX_SIZE * 0.5}
                  y={-HEX_SIZE * 0.35}
                  width={HEX_SIZE}
                  height={HEX_SIZE * 0.7}
                  rx={3}
                  className="settlement__body"
                />
                <polygon
                  className="settlement__roof"
                  points={`${-HEX_SIZE * 0.55},${-HEX_SIZE * 0.35} 0,${-HEX_SIZE * 0.75} ${HEX_SIZE * 0.55},${-HEX_SIZE * 0.35}`}
                />
                <text className="settlement__label" x={0} y={HEX_SIZE * 0.9} textAnchor="middle">
                  {settlement.name}
                </text>
              </g>
            );
          })}

          {game.generals.map((general) => {
            const vis = visibilityFor(general.coord);
            const isPlayer = general.faction === 'player';
            if (!isPlayer && vis !== 'visible') return null;
            const { x, y } = hexToPixel(general.coord);
            const isSelected = game.selectedGeneralId === general.id;
            return (
              <g
                key={general.id}
                className={`general general--${general.faction}${
                  isSelected ? ' general--selected' : ''
                }${general.hasMovedThisTurn ? ' general--spent' : ''}`}
                transform={`translate(${x}, ${y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  dispatch(hexClicked(general.coord));
                }}
              >
                <circle r={HEX_SIZE * 0.4} className="general__body" />
                <text
                  className="general__count"
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {1 + general.subUnits.length}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
