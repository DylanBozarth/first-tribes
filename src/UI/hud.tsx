import { useAppDispatch, useAppSelector } from '../store';
import { endTurn } from '../store/gameSlice';
import './hud.css';

export function Hud() {
  const dispatch = useAppDispatch();
  const turn = useAppSelector((s) => s.game.turn);
  const resources = useAppSelector((s) => s.game.resources);

  return (
    <header className="hud">
      <div className="hud__title">First Tribes</div>
      <div className="hud__resources">
        <ResourceChip label="Food" value={resources.food} tone="food" />
        <ResourceChip label="Materials" value={resources.materials} tone="materials" />
        <ResourceChip label="Gold" value={resources.gold} tone="gold" />
      </div>
      <div className="hud__turn">Turn {turn}</div>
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
  tone: 'food' | 'materials' | 'gold';
}

function ResourceChip({ label, value, tone }: ResourceChipProps) {
  return (
    <div className={`resource-chip resource-chip--${tone}`}>
      <span className="resource-chip__label">{label}</span>
      <span className="resource-chip__value">{value}</span>
    </div>
  );
}
