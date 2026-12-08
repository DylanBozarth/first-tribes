import { useAppDispatch, useAppSelector } from '../store';
import { endTurn, toggleFogOfWar } from '../store/gameSlice';
import { yearForTurn } from '../store/population mechanics/population';
import './hud.css';

export function Hud() {
  const dispatch = useAppDispatch();
  const turn = useAppSelector((s) => s.game.turn);
  const fogOfWarEnabled = useAppSelector((s) => s.game.fogOfWarEnabled);
  const resources = useAppSelector((s) => s.game.resources);
  const gravitas = useAppSelector((s) => s.game.gravitas);
  // Food is stored per settlement; the HUD shows the total across your settlements.
  const totalFood = useAppSelector((s) =>
    s.game.settlements
      .filter((settlement) => settlement.faction === 'player')
      .reduce((sum, settlement) => sum + settlement.food, 0),
  );

  return (
    <header className="hud">
      <div className="hud__title">First Tribes</div>
      <div className="hud__resources">
        <ResourceChip label="Food" value={totalFood} tone="food" />
        <ResourceChip label="Wood" value={resources.wood} tone="wood" />
        <ResourceChip label="Leather" value={resources.leather} tone="leather" />
        <ResourceChip label="Stone" value={resources.stone} tone="stone" />
        <ResourceChip label="Gravitas" value={gravitas} tone="gravitas" />
      </div>
      <div className="hud__turn">Year {yearForTurn(turn)} · Turn {turn}</div>
      {/* Testing aid. Turns fog of war on or off for the whole map. */}
      <button
        type="button"
        className={`hud__fog-toggle${fogOfWarEnabled ? '' : ' hud__fog-toggle--off'}`}
        onClick={() => dispatch(toggleFogOfWar())}
        aria-pressed={fogOfWarEnabled}
      >
        Fog of war: {fogOfWarEnabled ? 'On' : 'Off'}
      </button>
      <button
        type="button"
        className="hud__end-turn"
        onClick={() => dispatch(endTurn())}
      >
        End Turn
      </button>
    </header>
  );
}

interface ResourceChipProps {
  label: string;
  value: number;
  tone: 'food' | 'wood' | 'leather' | 'stone' | 'gravitas';
}

function ResourceChip({ label, value, tone }: ResourceChipProps) {
  return (
    <div className={`resource-chip resource-chip--${tone}`}>
      <span className="resource-chip__label">{label}</span>
      <span className="resource-chip__value">{value}</span>
    </div>
  );
}
