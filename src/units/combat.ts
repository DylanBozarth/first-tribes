import type { BattleResult, General } from '../types';

export function armySize(general: General): number {
  return 1 + general.subUnits.length;
}

export function resolveBattle(attacker: General, defender: General): BattleResult {
  const attackerSize = armySize(attacker);
  const defenderSize = armySize(defender);

  let winnerFaction: General['faction'];
  let wasTie = false;

  if (attackerSize > defenderSize) {
    winnerFaction = attacker.faction;
  } else if (defenderSize > attackerSize) {
    winnerFaction = defender.faction;
  } else {
    wasTie = true;
    winnerFaction = Math.random() < 0.5 ? attacker.faction : defender.faction;
  }

  return {
    attackerName: attacker.name,
    defenderName: defender.name,
    attackerFaction: attacker.faction,
    defenderFaction: defender.faction,
    attackerSize,
    defenderSize,
    winnerFaction,
    wasTie,
  };
}
