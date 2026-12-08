import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {
  AnimalKind,
  BattleResult,
  BuildingKind,
  HexCoord,
  SubUnitKind,
} from '../types';
import { createInitialState } from './initial-state';
import { hexKey, isAdjacent, neighborsInBounds, sameHex } from '../map/hex-utils';
import { buildBlockReason, isPassable } from '../map/terrain-map';
import { resolveBattle } from '../units/combat';
import { FOOD_PER_PERSON, projectFood } from './food mechanics/food';
import {
  TURNS_PER_YEAR,
  advancePopulationOneYear,
  countMilitaryMen,
  removeMilitaryMen,
  removeRandomPeople,
  takeMilitaryMan,
} from './population mechanics/population';
import type { GameState } from '../types';

let idCounter = 1;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

const ARMY_SUBUNIT_CAP = 20;

const ANIMAL_KILL_THRESHOLDS: Record<AnimalKind, number> = {
  wolf: 3,
  bear: 6,
};

const ANIMAL_LABELS: Record<AnimalKind, string> = {
  wolf: 'Wolves',
  bear: 'Bear',
};

function markPlayerVisibilityExplored(state: GameState): void {
  const addHexAndNeighbors = (coord: { col: number; row: number }) => {
    state.exploredHexes[hexKey(coord)] = true;
    for (const n of neighborsInBounds(coord, state.mapWidth, state.mapHeight)) {
      state.exploredHexes[hexKey(n)] = true;
    }
  };
  for (const settlement of state.settlements) {
    if (settlement.faction !== 'player') continue;
    addHexAndNeighbors(settlement.coord);
  }
  for (const general of state.generals) {
    if (general.faction !== 'player') continue;
    addHexAndNeighbors(general.coord);
  }
}

const gameSlice = createSlice({
  name: 'game',
  initialState: createInitialState(),
  reducers: {
    selectGeneral(state, action: PayloadAction<string>) {
      state.selectedGeneralId = action.payload;
      state.selectedSettlementId = null;
      state.buildingMenuSettlementId = null;
    },
    // Selecting a settlement also opens its building bubble menu.
    selectSettlement(state, action: PayloadAction<string>) {
      state.selectedSettlementId = action.payload;
      state.selectedGeneralId = null;
      state.buildingMenuSettlementId = action.payload;
    },
    closeBuildingMenu(state) {
      state.buildingMenuSettlementId = null;
    },
    // Testing aid: switches fog of war on or off for the whole map.
    toggleFogOfWar(state) {
      state.fogOfWarEnabled = !state.fogOfWarEnabled;
    },
    clearSelection(state) {
      state.selectedGeneralId = null;
      state.selectedSettlementId = null;
      state.buildingMenuSettlementId = null;
    },
    closeBattleModal(state) {
      state.lastBattle = null;
    },
    // Shows a tile in the tile info panel.
    inspectHex(state, action: PayloadAction<HexCoord>) {
      state.inspectedHex = action.payload;
    },
    clearInspectedHex(state) {
      state.inspectedHex = null;
    },
    hexClicked(state, action: PayloadAction<HexCoord>) {
      const target = action.payload;
      // Clicking the map closes any open building bubble menu.
      state.buildingMenuSettlementId = null;
      state.inspectedHex = target;

      const selectedGeneral = state.selectedGeneralId
        ? state.generals.find((g) => g.id === state.selectedGeneralId)
        : null;

      if (
        selectedGeneral &&
        selectedGeneral.faction === 'player' &&
        !selectedGeneral.hasMovedThisTurn &&
        isAdjacent(selectedGeneral.coord, target) &&
        isPassable(state.terrain[hexKey(target)])
      ) {
        const enemyOnTarget = state.generals.find(
          (g) => g.faction !== selectedGeneral.faction && sameHex(g.coord, target),
        );

        if (enemyOnTarget) {
          const result = resolveBattle(selectedGeneral, enemyOnTarget);
          state.lastBattle = result;
          if (result.winnerFaction === selectedGeneral.faction) {
            state.generals = state.generals.filter((g) => g.id !== enemyOnTarget.id);
            selectedGeneral.coord = target;
            selectedGeneral.hasMovedThisTurn = true;
          } else {
            state.generals = state.generals.filter((g) => g.id !== selectedGeneral.id);
            state.selectedGeneralId = null;
          }
          markPlayerVisibilityExplored(state);
          return;
        }

        const animalOnTarget = state.animals.find((a) => sameHex(a.coord, target));
        if (animalOnTarget) {
          const threshold = ANIMAL_KILL_THRESHOLDS[animalOnTarget.kind];
          const armySize = 1 + selectedGeneral.subUnits.length;
          const playerWins = armySize >= threshold;
          const result: BattleResult = {
            attackerName: selectedGeneral.name,
            defenderName: ANIMAL_LABELS[animalOnTarget.kind],
            attackerFaction: 'player',
            defenderFaction: 'wild',
            attackerSize: armySize,
            defenderSize: threshold,
            winnerFaction: playerWins ? 'player' : 'wild',
            wasTie: false,
          };
          state.lastBattle = result;
          if (playerWins) {
            state.animals = state.animals.filter((a) => a.id !== animalOnTarget.id);
            selectedGeneral.coord = target;
            selectedGeneral.hasMovedThisTurn = true;
          } else {
            state.generals = state.generals.filter((g) => g.id !== selectedGeneral.id);
            state.selectedGeneralId = null;
          }
          markPlayerVisibilityExplored(state);
          return;
        }

        // Check for enemy/neutral settlement — triggers capture battle
        const enemySettlementOnTarget = state.settlements.find(
          (s) => s.faction !== 'player' && sameHex(s.coord, target),
        );
        if (enemySettlementOnTarget) {
          const armySize = 1 + selectedGeneral.subUnits.length;
          const garrisonSize = countMilitaryMen(enemySettlementOnTarget.people);
          const playerWins = armySize > garrisonSize;
          const isTie = armySize === garrisonSize;

          const result: BattleResult = {
            attackerName: selectedGeneral.name,
            defenderName: `${enemySettlementOnTarget.name} Garrison`,
            attackerFaction: 'player',
            defenderFaction: enemySettlementOnTarget.faction,
            attackerSize: armySize,
            defenderSize: garrisonSize,
            winnerFaction: playerWins
              ? 'player'
              : isTie
                ? (Math.random() < 0.5 ? 'player' : enemySettlementOnTarget.faction)
                : enemySettlementOnTarget.faction,
            wasTie: isTie,
          };

          // If it was a tie and the roll went for the defender
          if (isTie && result.winnerFaction !== 'player') {
            // defender wins
          }

          state.lastBattle = result;

          if (result.winnerFaction === 'player') {
            // Capture the settlement
            result.capturedSettlementId = enemySettlementOnTarget.id;
            enemySettlementOnTarget.faction = 'player';
            removeMilitaryMen(enemySettlementOnTarget.people); // Garrison destroyed
            enemySettlementOnTarget.buildQueue = [];
            enemySettlementOnTarget.recruitQueue = [];
            selectedGeneral.coord = target;
            selectedGeneral.hasMovedThisTurn = true;
          } else {
            state.generals = state.generals.filter((g) => g.id !== selectedGeneral.id);
            state.selectedGeneralId = null;
          }
          markPlayerVisibilityExplored(state);
          return;
        }

        selectedGeneral.coord = target;
        selectedGeneral.hasMovedThisTurn = true;
        markPlayerVisibilityExplored(state);
        return;
      }

      const generalOnTarget = state.generals.find(
        (g) => g.faction === 'player' && sameHex(g.coord, target),
      );
      if (generalOnTarget) {
        state.selectedGeneralId = generalOnTarget.id;
        state.selectedSettlementId = null;
        return;
      }

      const settlementOnTarget = state.settlements.find(
        (s) => s.faction === 'player' && sameHex(s.coord, target),
      );
      if (settlementOnTarget) {
        state.selectedSettlementId = settlementOnTarget.id;
        state.selectedGeneralId = null;
        state.buildingMenuSettlementId = settlementOnTarget.id;
        return;
      }

      state.selectedGeneralId = null;
      state.selectedSettlementId = null;
    },
    queueBuilding(
      state,
      action: PayloadAction<{ settlementId: string; kind: BuildingKind }>,
    ) {
      const { settlementId, kind } = action.payload;
      const settlement = state.settlements.find((s) => s.id === settlementId);
      if (!settlement) return;
      // Terrain can block a building (for example, farms need grassland or hills).
      if (buildBlockReason(state.terrain[hexKey(settlement.coord)], kind)) return;
      const alreadyBuilt = settlement.buildings.some((b) => b.kind === kind);
      const alreadyQueued = settlement.buildQueue.some((b) => b.kind === kind);
      if (alreadyBuilt || alreadyQueued) return;
      settlement.buildQueue.push({ kind, turnsRemaining: 1 });
    },
    queueRecruit(
      state,
      action: PayloadAction<{ settlementId: string; kind: SubUnitKind }>,
    ) {
      const { settlementId, kind } = action.payload;
      const settlement = state.settlements.find((s) => s.id === settlementId);
      if (!settlement) return;
      if (countMilitaryMen(settlement.people) <= 0) return;
      if (kind === 'spearman') {
        const hasBarracks = settlement.buildings.some((b) => b.kind === 'barracks');
        if (!hasBarracks) return;
      }
      const generalOnHex = state.generals.find(
        (g) => g.faction === 'player' && sameHex(g.coord, settlement.coord),
      );
      if (!generalOnHex) return;
      const projectedSize =
        generalOnHex.subUnits.length + settlement.recruitQueue.length;
      if (projectedSize >= ARMY_SUBUNIT_CAP) return;
      takeMilitaryMan(settlement.people);
      settlement.recruitQueue.push({
        id: nextId('recruit'),
        kind,
        turnsRemaining: 1,
      });
    },
    endTurn(state) {
      for (const settlement of state.settlements) {
        const stillBuilding: typeof settlement.buildQueue = [];
        for (const order of settlement.buildQueue) {
          const remaining = order.turnsRemaining - 1;
          if (remaining <= 0) {
            settlement.buildings.push({ kind: order.kind });
          } else {
            stillBuilding.push({ ...order, turnsRemaining: remaining });
          }
        }
        settlement.buildQueue = stillBuilding;

        if (settlement.recruitQueue.length > 0) {
          const head = settlement.recruitQueue[0];
          const remaining = head.turnsRemaining - 1;
          if (remaining <= 0) {
            const general = state.generals.find(
              (g) => g.faction === 'player' && sameHex(g.coord, settlement.coord),
            );
            if (general) {
              general.subUnits.push({ id: nextId('unit'), kind: head.kind });
              settlement.recruitQueue.shift();
            } else {
              head.turnsRemaining = 1;
            }
          } else {
            head.turnsRemaining = remaining;
          }
        }
      }

      // Food: each settlement produces, then feeds its people and the armies it
      // supports. A settlement that runs out of food loses population.
      const balances = projectFood(state);
      for (const settlement of state.settlements) {
        if (settlement.faction !== 'player') continue;
        const balance = balances[settlement.id];
        settlement.lastStarved = 0;
        settlement.food += balance.production - balance.consumption;
        if (settlement.food < 0) {
          const deficit = -settlement.food;
          settlement.food = 0;
          const toLose = Math.ceil(deficit / FOOD_PER_PERSON);
          settlement.lastStarved = removeRandomPeople(settlement.people, toLose);
        }
      }

      for (const general of state.generals) {
        general.hasMovedThisTurn = false;
      }

      for (const animal of state.animals) {
        const options = neighborsInBounds(animal.coord, state.mapWidth, state.mapHeight);
        const valid = options.filter((h) => {
          if (!isPassable(state.terrain[hexKey(h)])) return false;
          if (state.settlements.some((s) => sameHex(s.coord, h))) return false;
          if (state.generals.some((g) => sameHex(g.coord, h))) return false;
          if (state.animals.some((a) => a.id !== animal.id && sameHex(a.coord, h))) return false;
          return true;
        });
        if (valid.length === 0) continue;
        const next = valid[Math.floor(Math.random() * valid.length)];
        animal.coord = next;
      }

      // Population advances once per year (every TURNS_PER_YEAR turns):
      // everyone ages, some die, and women have children.
      if (state.turn % TURNS_PER_YEAR === 0) {
        for (const settlement of state.settlements) {
          if (settlement.faction !== 'player') continue;
          advancePopulationOneYear(settlement.people, () => nextId('person'));
        }
      }

      markPlayerVisibilityExplored(state);

      state.turn += 1;
    },
  },
});

export const {
  selectGeneral,
  selectSettlement,
  closeBuildingMenu,
  toggleFogOfWar,
  clearSelection,
  closeBattleModal,
  hexClicked,
  inspectHex,
  clearInspectedHex,
  queueBuilding,
  queueRecruit,
  endTurn,
} = gameSlice.actions;

export default gameSlice.reducer;
