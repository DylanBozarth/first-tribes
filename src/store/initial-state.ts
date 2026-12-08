import type { AnimalKind, GameState } from '../types';
import { hexKey, neighborsInBounds } from '../map/hex-utils';
import { FOOD_PER_ARMY_UNIT } from './food';

const MAP_WIDTH = 15;
const MAP_HEIGHT = 12;

// Garrison = Math.floor(totalPopulation * 0.3)
// The garrison IS the spare population.
// 10 total → 3 garrison, 25 total → 7 garrison

const playerSettlement = {
  id: 'settlement-player-1',
  name: 'Home',
  coord: { col: 7, row: 6 },
  faction: 'player' as const,
  buildings: [],
  buildQueue: [],
  recruitQueue: [],
  population: { workforce: 10, spare: 2 },
  food: 0,
  // Output matches the 12 residents; this adjustment covers the starting chieftain
  // (1 army unit), so Home is self-sufficient at the start.
  foodAdjustment: 1 * FOOD_PER_ARMY_UNIT,
  lastStarved: 0,
};

const initialAnimals: Array<{ id: string; kind: AnimalKind; coord: { col: number; row: number } }> = [
  { id: 'animal-wolf-1', kind: 'wolf', coord: { col: 4, row: 3 } },
  { id: 'animal-wolf-2', kind: 'wolf', coord: { col: 11, row: 4 } },
  { id: 'animal-wolf-3', kind: 'wolf', coord: { col: 6, row: 10 } },
  { id: 'animal-bear-1', kind: 'bear', coord: { col: 3, row: 8 } },
  { id: 'animal-bear-2', kind: 'bear', coord: { col: 13, row: 7 } },
];

// Neutral settlements: workforce + spare(garrison)
// Stonebrook: 7 workforce + 3 spare = 10 total, garrison = 3
// Ashvale: 11 workforce + 4 spare = 15 total, garrison = 4
// Willowford: 9 workforce + 3 spare = 12 total, garrison = 3
// Ironfen: 14 workforce + 6 spare = 20 total, garrison = 6
const neutralSettlements = [
  { id: 'settlement-neutral-nw', name: 'Stonebrook', coord: { col: 2, row: 2 }, population: { workforce: 7, spare: 3 } },
  { id: 'settlement-neutral-ne', name: 'Ashvale', coord: { col: 12, row: 2 }, population: { workforce: 11, spare: 4 } },
  { id: 'settlement-neutral-sw', name: 'Willowford', coord: { col: 2, row: 9 }, population: { workforce: 9, spare: 3 } },
  { id: 'settlement-neutral-se', name: 'Ironfen', coord: { col: 12, row: 9 }, population: { workforce: 14, spare: 6 } },
].map((s) => ({
  ...s,
  faction: 'neutral' as const,
  buildings: [],
  buildQueue: [],
  recruitQueue: [],
  food: 0,
  foodAdjustment: 0,
  lastStarved: 0,
}));

const playerGeneral = {
  id: 'general-player-1',
  name: 'Your Chieftain',
  faction: 'player' as const,
  coord: { col: 7, row: 6 },
  subUnits: [],
  hasMovedThisTurn: false,
};

const outlawGeneral = {
  id: 'general-outlaw-1',
  name: 'Outlaw Chieftain',
  faction: 'outlaw' as const,
  coord: { col: 10, row: 6 },
  subUnits: [
    { id: 'outlaw-spearman-1', kind: 'spearman' as const },
  ],
  hasMovedThisTurn: false,
};

function computeInitialExplored(): Record<string, true> {
  const explored: Record<string, true> = {};
  const seeds = [
    playerSettlement.coord,
    playerGeneral.coord,
  ];
  for (const seed of seeds) {
    explored[hexKey(seed)] = true;
    for (const n of neighborsInBounds(seed, MAP_WIDTH, MAP_HEIGHT)) {
      explored[hexKey(n)] = true;
    }
  }
  return explored;
}

export function createInitialState(): GameState {
  return {
    mapWidth: MAP_WIDTH,
    mapHeight: MAP_HEIGHT,
    turn: 1,
    resources: { materials: 0, gold: 0 },
    settlements: [playerSettlement, ...neutralSettlements],
    generals: [playerGeneral, outlawGeneral],
    animals: initialAnimals,
    selectedGeneralId: null,
    selectedSettlementId: null,
    exploredHexes: computeInitialExplored(),
    lastBattle: null,
  };
}
