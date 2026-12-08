import type { BuildingKind, HexCoord, HexKey, HexType } from '../types';
import { hexKey, neighborsInBounds } from './hex-utils';

// Fertility per hex, on a 1 (barren) to 10 (rich) scale.
export const FERTILITY_MIN = 1;
export const FERTILITY_MAX = 10;

export interface HexTypeInfo {
  label: string;
  // Fertility range for this terrain. Each hex lands somewhere inside it.
  fertilityRange: [number, number];
}

// Terrain rules. Tune these to rebalance.
export const HEX_TYPE_INFO: Record<HexType, HexTypeInfo> = {
  grassland: { label: 'Grassland', fertilityRange: [5, 10] },
  hills: { label: 'Hills', fertilityRange: [3, 7] },
  forest: { label: 'Forest', fertilityRange: [3, 8] },
  mountain: { label: 'Mountain', fertilityRange: [1, 2] },
  tundra: { label: 'Tundra', fertilityRange: [1, 2] },
  // Water cannot be crossed or built on. Fertility is not used here.
  seawater: { label: 'Seawater', fertilityRange: [1, 1] },
  freshwater: { label: 'Freshwater', fertilityRange: [1, 1] },
};

// Water cannot be crossed or built on.
export const WATER_TYPES: HexType[] = ['seawater', 'freshwater'];

export function isPassable(type: HexType): boolean {
  return !WATER_TYPES.includes(type);
}

// Farms can only be built on these terrain types. Other buildings have no
// terrain rule except water.
export const FARM_TERRAIN: HexType[] = ['grassland', 'hills'];

// Why a building cannot go on this terrain, or null if it can.
export function buildBlockReason(type: HexType, kind: BuildingKind): string | null {
  if (!isPassable(type)) return 'Cannot build on water';
  if (kind === 'farm' && !FARM_TERRAIN.includes(type)) return 'Farms need grassland or hills';
  return null;
}

// Share of all hexes for each terrain. Grassland takes whatever is left.
const MOUNTAIN_SHARE = 0.1;
const HILLS_SHARE = 0.14;
const TUNDRA_SHARE = 0.12;
const FOREST_SHARE = 0.24;
// Water shares. Sea sits along the left and right edges. Lakes are inland blobs.
const SEA_SHARE = 0.08;
const LAKE_SHARE = 0.05;

// More passes make bigger, smoother clusters.
const SMOOTHING_PASSES = 4;

// Small seeded random generator, so the same seed always gives the same map.
function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Random noise averaged with its neighbours, then scaled to 0-1.
// Neighbouring hexes end up similar, which forms clusters.
function smoothedField(
  width: number,
  height: number,
  random: () => number,
): Map<HexKey, number> {
  const coords: HexCoord[] = [];
  let values = new Map<HexKey, number>();
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const coord = { col, row };
      coords.push(coord);
      values.set(hexKey(coord), random());
    }
  }
  for (let pass = 0; pass < SMOOTHING_PASSES; pass++) {
    const next = new Map<HexKey, number>();
    for (const coord of coords) {
      let total = values.get(hexKey(coord)) ?? 0;
      let count = 1;
      for (const n of neighborsInBounds(coord, width, height)) {
        total += values.get(hexKey(n)) ?? 0;
        count++;
      }
      next.set(hexKey(coord), total / count);
    }
    values = next;
  }
  let min = Infinity;
  let max = -Infinity;
  for (const v of values.values()) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = max - min || 1;
  const scaled = new Map<HexKey, number>();
  for (const [key, v] of values) scaled.set(key, (v - min) / span);
  return scaled;
}

// Takes the `count` keys with the highest score from the candidates.
function takeTop(candidates: HexKey[], score: Map<HexKey, number>, count: number): HexKey[] {
  return [...candidates]
    .sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0))
    .slice(0, Math.max(0, count));
}

export interface GeneratedTerrain {
  types: Record<HexKey, HexType>;
  fertility: Record<HexKey, number>;
}

// Builds terrain and fertility for every hex. Each terrain type is a cluster:
// - Mountains are the highest ground. Hills take the band just below them,
//   so mountains always sit inside hills.
// - Tundra is the coldest ground, mostly near the top and bottom edges.
// - Forest follows a wet-ground field, so it forms patches.
// - Grassland is everything else.
// `keepClear` lists hexes that must stay land (villages and units start there).
export function generateTerrain(
  width: number,
  height: number,
  seed: number,
  keepClear: HexCoord[] = [],
): GeneratedTerrain {
  const random = makeRandom(seed);
  const elevation = smoothedField(width, height, random);
  const coldNoise = smoothedField(width, height, random);
  const moisture = smoothedField(width, height, random);
  const fertilityNoise = smoothedField(width, height, random);
  const lakeNoise = smoothedField(width, height, random);
  const seaNoise = smoothedField(width, height, random);

  const keys: HexKey[] = [];
  const edgeness = new Map<HexKey, number>();
  const sideness = new Map<HexKey, number>();
  const midRow = (height - 1) / 2;
  const midCol = (width - 1) / 2;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const key = hexKey({ col, row });
      keys.push(key);
      // 1 on the top and bottom rows, 0 in the middle.
      edgeness.set(key, midRow > 0 ? Math.abs(row - midRow) / midRow : 0);
      // 1 on the left and right columns, 0 in the middle.
      sideness.set(key, midCol > 0 ? Math.abs(col - midCol) / midCol : 0);
    }
  }
  const coldScore = new Map<HexKey, number>();
  for (const key of keys) {
    coldScore.set(key, 0.6 * (edgeness.get(key) ?? 0) + 0.4 * (coldNoise.get(key) ?? 0));
  }
  const seaScore = new Map<HexKey, number>();
  for (const key of keys) {
    seaScore.set(key, 0.6 * (sideness.get(key) ?? 0) + 0.4 * (seaNoise.get(key) ?? 0));
  }

  const total = keys.length;
  const types = new Map<HexKey, HexType>();
  const assign = (picked: HexKey[], type: HexType) => {
    for (const key of picked) types.set(key, type);
  };
  const unassigned = () => keys.filter((key) => !types.has(key));
  const clearKeys = new Set(keepClear.map((c) => hexKey(c)));
  const waterCandidates = () => unassigned().filter((key) => !clearKeys.has(key));

  // Water first, so land types never take the water's place.
  assign(takeTop(waterCandidates(), seaScore, Math.round(total * SEA_SHARE)), 'seawater');
  // Lakes never touch the sea: a lake next to salt water would turn fresh water salty.
  const touchesSea = (key: HexKey): boolean => {
    const [col, row] = key.split(',').map(Number);
    return neighborsInBounds({ col, row }, width, height).some(
      (n) => types.get(hexKey(n)) === 'seawater',
    );
  };
  const lakeCandidates = () => waterCandidates().filter((key) => !touchesSea(key));
  assign(takeTop(lakeCandidates(), lakeNoise, Math.round(total * LAKE_SHARE)), 'freshwater');

  assign(takeTop(unassigned(), elevation, Math.round(total * MOUNTAIN_SHARE)), 'mountain');
  assign(takeTop(unassigned(), elevation, Math.round(total * HILLS_SHARE)), 'hills');
  assign(takeTop(unassigned(), coldScore, Math.round(total * TUNDRA_SHARE)), 'tundra');
  assign(takeTop(unassigned(), moisture, Math.round(total * FOREST_SHARE)), 'forest');
  assign(unassigned(), 'grassland');

  // Mountains must lead to hills. A mountain with no hill or mountain neighbour
  // becomes hills, so no lone peaks appear.
  for (const key of keys) {
    if (types.get(key) !== 'mountain') continue;
    const [col, row] = key.split(',').map(Number);
    const touchesHighGround = neighborsInBounds({ col, row }, width, height).some((n) => {
      const t = types.get(hexKey(n));
      return t === 'hills' || t === 'mountain';
    });
    if (!touchesHighGround) types.set(key, 'hills');
  }

  const fertility: Record<HexKey, number> = {};
  const resultTypes: Record<HexKey, HexType> = {};
  for (const key of keys) {
    const type = types.get(key) ?? 'grassland';
    resultTypes[key] = type;
    const [min, max] = HEX_TYPE_INFO[type].fertilityRange;
    const f = fertilityNoise.get(key) ?? 0;
    fertility[key] = Math.round(min + f * (max - min));
  }
  return { types: resultTypes, fertility };
}
