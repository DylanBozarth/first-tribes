import { useAppSelector } from '../store';
import type { SubUnitKind } from '../types';
import './army-bar.css';

export function ArmyBar() {
  const general = useAppSelector((s) =>
    s.game.selectedGeneralId
      ? s.game.generals.find((g) => g.id === s.game.selectedGeneralId)
      : null,
  );
  if (!general || general.faction !== 'player') return null;

  return (
    <div className="army-bar">
      <div className="army-bar__card army-bar__card--general">
        <div className="army-bar__icon">
          <CrownIcon />
        </div>
        <div className="army-bar__label">Chieftain</div>
      </div>
      {general.subUnits.map((u) => (
        <div key={u.id} className="army-bar__card">
          <div className="army-bar__icon">
            <UnitIcon kind={u.kind} />
          </div>
          <div className="army-bar__label">{labelFor(u.kind)}</div>
        </div>
      ))}
    </div>
  );
}

function labelFor(kind: SubUnitKind): string {
  switch (kind) {
    case 'spearman':
      return 'Spearman';
  }
}

function UnitIcon({ kind }: { kind: SubUnitKind }) {
  switch (kind) {
    case 'spearman':
      return <SpearIcon />;
  }
}

function CrownIcon() {
  return (
    <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
      <path
        d="M6 36 L10 16 L18 24 L24 12 L30 24 L38 16 L42 36 Z"
        fill="#f2c94c"
        stroke="#7a5a1a"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="6" y="36" width="36" height="5" fill="#d9a834" stroke="#7a5a1a" strokeWidth="1.5" />
      <circle cx="10" cy="15" r="2.4" fill="#e8f0ff" stroke="#7a5a1a" strokeWidth="1" />
      <circle cx="24" cy="11" r="2.4" fill="#e8f0ff" stroke="#7a5a1a" strokeWidth="1" />
      <circle cx="38" cy="15" r="2.4" fill="#e8f0ff" stroke="#7a5a1a" strokeWidth="1" />
    </svg>
  );
}

function SpearIcon() {
  return (
    <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
      <line
        x1="24"
        y1="10"
        x2="24"
        y2="42"
        stroke="#8b6a3d"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <polygon
        points="24,4 20,14 24,12 28,14"
        fill="#c7d3dc"
        stroke="#2f3a44"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect
        x="20"
        y="30"
        width="8"
        height="2.5"
        fill="#5a4320"
        stroke="#2a1f10"
        strokeWidth="0.8"
      />
    </svg>
  );
}
