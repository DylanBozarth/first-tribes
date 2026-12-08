export type Faction = 'player' | 'outlaw' | 'neutral' | 'wild';

export type AnimalKind = 'wolf' | 'bear';

export interface Animal {
  id: string;
  kind: AnimalKind;
  coord: HexCoord;
}

export type BuildingKind = 'farm' | 'barracks';

export type SubUnitKind = 'spearman';

export interface HexCoord {
  col: number;
  row: number;
}

export type HexKey = string;

export type HexType = 'grassland' | 'forest' | 'hills' | 'mountain' | 'tundra' | 'seawater' | 'freshwater';

export interface Building {
  kind: BuildingKind;
}

export interface BuildOrder {
  kind: BuildingKind;
  turnsRemaining: number;
}

export interface RecruitOrder {
  id: string;
  kind: SubUnitKind;
  turnsRemaining: number;
}

export interface SubUnit {
  id: string;
  kind: SubUnitKind;
}

export type Sex = 'male' | 'female';

export interface Person {
  id: string;
  sex: Sex;
  // Age in years. One turn is one year.
  age: number;
}

export interface Settlement {
  id: string;
  name: string;
  coord: HexCoord;
  faction: Faction;
  buildings: Building[];
  buildQueue: BuildOrder[];
  recruitQueue: RecruitOrder[];
  people: Person[];
  // Public order on a 1 (rebellious) to 10 (ecstatic) scale.
  publicOrder: number;
  food: number;
  // Extra food per turn on top of the food that matches the settlement's residents.
  // 0 means the settlement exactly feeds its people. Negative values create a deficit.
  foodAdjustment: number;
  // People lost to starvation during the most recent turn change.
  lastStarved: number;
}

export interface General {
  id: string;
  name: string;
  faction: Faction;
  coord: HexCoord;
  subUnits: SubUnit[];
  hasMovedThisTurn: boolean;
}

export interface BattleResult {
  attackerName: string;
  defenderName: string;
  attackerFaction: Faction;
  defenderFaction: Faction;
  attackerSize: number;
  defenderSize: number;
  winnerFaction: Faction;
  wasTie: boolean;
  capturedSettlementId?: string;
}

// Shared empire-wide pool.
export interface Resources {
  wood: number;
  leather: number;
  stone: number;
}

export interface GameState {
  mapWidth: number;
  mapHeight: number;
  turn: number;
  resources: Resources;
  // One value for the whole empire, clamped to -100..100.
  gravitas: number;
  settlements: Settlement[];
  generals: General[];
  animals: Animal[];
  selectedGeneralId: string | null;
  selectedSettlementId: string | null;
  // Settlement whose building bubble menu is open, if any.
  buildingMenuSettlementId: string | null;
  exploredHexes: Record<HexKey, true>;
  // Terrain type for every hex. Clustered, not random.
  terrain: Record<HexKey, HexType>;
  // Land fertility for every hex, on a 1-10 scale. Clustered, not random.
  fertility: Record<HexKey, number>;
  // Testing aid: when false, the whole map is shown as visible.
  fogOfWarEnabled: boolean;
  // Tile shown in the tile info panel, if any.
  inspectedHex: HexCoord | null;
  lastBattle: BattleResult | null;
}
