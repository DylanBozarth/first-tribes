import type { AnimalKind, GameState, Person } from '../types';
import { hexKey, neighborsInBounds } from '../map/hex-utils';
import { generateTerrain } from '../map/terrain-map';
import { FOOD_PER_ARMY_UNIT } from './food mechanics/food';
import { PUBLIC_ORDER_START } from './public order mechanics/public-order';
import { GRAVITAS_START } from './resources/gravitas';

const MAP_WIDTH = 15;
const MAP_HEIGHT = 12;
// Change the seed to get a different fertility layout.
const MAP_SEED = 7;

// Starting people are listed by age. Men aged 16-45 are the military-age pool
// (only they can join armies).
function makePeople(settlementId: string, males: number[], females: number[]): Person[] {
  return [
    ...males.map((age, i) => ({ id: `${settlementId}-m${i}`, sex: 'male' as const, age })),
    ...females.map((age, i) => ({ id: `${settlementId}-f${i}`, sex: 'female' as const, age })),
  ];
}

const playerSettlement = {
  id: 'settlement-player-1',
  name: 'Home',
  coord: { col: 7, row: 6 },
  faction: 'player' as const,
  buildings: [],
  buildQueue: [],
  recruitQueue: [],
  // 12 people, 2 of them military-age men (about 17%).
  people: makePeople('settlement-player-1', [4, 9, 19, 27, 52], [6, 11, 18, 24, 33, 48, 61]),
  publicOrder: PUBLIC_ORDER_START,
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

// Neutral settlements. Military-age men are roughly 20% of each population.
const neutralSettlements = [
  {
    id: 'settlement-neutral-nw',
    name: 'Stonebrook',
    coord: { col: 2, row: 2 },
    males: [5, 12, 18, 44, 58],
    females: [3, 9, 21, 30, 36],
  },
  {
    id: 'settlement-neutral-ne',
    name: 'Ashvale',
    coord: { col: 12, row: 2 },
    males: [2, 7, 11, 19, 23, 38, 55],
    females: [4, 8, 14, 21, 27, 33, 46, 70],
  },
  {
    id: 'settlement-neutral-sw',
    name: 'Willowford',
    coord: { col: 2, row: 9 },
    males: [6, 10, 20, 30, 49, 62],
    females: [3, 8, 15, 26, 35, 58],
  },
  {
    id: 'settlement-neutral-se',
    name: 'Ironfen',
    coord: { col: 12, row: 9 },
    males: [1, 5, 9, 14, 20, 25, 33, 42, 57, 68],
    females: [2, 6, 10, 16, 22, 27, 35, 44, 53, 63],
  },
].map(({ males, females, ...s }) => ({
  ...s,
  faction: 'neutral' as const,
  buildings: [],
  buildQueue: [],
  recruitQueue: [],
  people: makePeople(s.id, males, females),
  publicOrder: PUBLIC_ORDER_START,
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
  // Villages and units start on land, so keep their hexes out of the water.
  const startingHexes = [
    playerSettlement.coord,
    ...neutralSettlements.map((s) => s.coord),
    playerGeneral.coord,
    outlawGeneral.coord,
    ...initialAnimals.map((a) => a.coord),
  ];
  const generatedTerrain = generateTerrain(MAP_WIDTH, MAP_HEIGHT, MAP_SEED, startingHexes);
  return {
    mapWidth: MAP_WIDTH,
    mapHeight: MAP_HEIGHT,
    turn: 1,
    resources: { wood: 0, leather: 0, stone: 0 },
    gravitas: GRAVITAS_START,
    settlements: [playerSettlement, ...neutralSettlements],
    generals: [playerGeneral, outlawGeneral],
    animals: initialAnimals,
    selectedGeneralId: null,
    selectedSettlementId: null,
    buildingMenuSettlementId: null,
    exploredHexes: computeInitialExplored(),
    terrain: generatedTerrain.types,
    fertility: generatedTerrain.fertility,
    fogOfWarEnabled: true,
    inspectedHex: null,
    lastBattle: null,
  };
}
