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

export interface Population {
  workforce: number;
  spare: number;
}

export interface Settlement {
  id: string;
  name: string;
  coord: HexCoord;
  faction: Faction;
  buildings: Building[];
  buildQueue: BuildOrder[];
  recruitQueue: RecruitOrder[];
  population: Population;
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

export interface Resources {
  materials: number;
  gold: number;
}

export interface GameState {
  mapWidth: number;
  mapHeight: number;
  turn: number;
  resources: Resources;
  settlements: Settlement[];
  generals: General[];
  animals: Animal[];
  selectedGeneralId: string | null;
  selectedSettlementId: string | null;
  exploredHexes: Record<HexKey, true>;
  lastBattle: BattleResult | null;
}
