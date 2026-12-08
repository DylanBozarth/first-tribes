import type { GameState, General, Settlement } from '../../types';
import { sameHex } from '../../map/hex-utils';
import { countWorkers } from '../population mechanics/population';

// Food balance rules. Tune these to rebalance.
// Farms produce per worker (aged 15-64), per farm, every turn.
export const FARM_FOOD_PER_WORKER = 2;
// Every person living in a settlement eats this per turn.
export const FOOD_PER_PERSON = 1;
// Every unit in an army (chieftain included) eats this per turn.
export const FOOD_PER_ARMY_UNIT = 1;

export interface FoodBalance {
  production: number;
  consumption: number;
  net: number;
}

type FoodState = Pick<GameState, 'settlements' | 'generals'>;

// An army eats from the player settlement its chieftain stands on.
// In the field it eats from the player settlement holding the most food.
function feederFor(general: General, playerSettlements: Settlement[]): Settlement | undefined {
  const onHex = playerSettlements.find((s) => sameHex(s.coord, general.coord));
  if (onHex) return onHex;
  let best: Settlement | undefined;
  for (const s of playerSettlements) {
    if (!best || s.food > best.food) best = s;
  }
  return best;
}

// Per-settlement food projection for the coming turn (player settlements only).
export function projectFood(state: FoodState): Record<string, FoodBalance> {
  const playerSettlements = state.settlements.filter((s) => s.faction === 'player');
  const balances: Record<string, FoodBalance> = {};

  for (const settlement of playerSettlements) {
    const farms = settlement.buildings.filter((b) => b.kind === 'farm').length;
    // Base output matches the residents; armies are charged separately below.
    const residentFood = settlement.people.length * FOOD_PER_PERSON;
    const production =
      residentFood +
      settlement.foodAdjustment +
      farms * countWorkers(settlement.people) * FARM_FOOD_PER_WORKER;
    const consumption = residentFood;
    balances[settlement.id] = { production, consumption, net: production - consumption };
  }

  for (const general of state.generals) {
    if (general.faction !== 'player') continue;
    const feeder = feederFor(general, playerSettlements);
    if (!feeder) continue;
    const armyCost = (1 + general.subUnits.length) * FOOD_PER_ARMY_UNIT;
    const balance = balances[feeder.id];
    balance.consumption += armyCost;
    balance.net -= armyCost;
  }

  return balances;
}
