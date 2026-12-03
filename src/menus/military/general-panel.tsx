import { useAppDispatch, useAppSelector } from '../../store';
import { clearSelection } from '../../store/gameSlice';
import './general-panel.css';

export function GeneralPanel() {
  const dispatch = useAppDispatch();
  const general = useAppSelector((s) =>
    s.game.selectedGeneralId
      ? s.game.generals.find((g) => g.id === s.game.selectedGeneralId)
      : null,
  );

  if (!general || general.faction !== 'player') return null;

  const totalSize = 1 + general.subUnits.length;

  return (
    <aside className="general-panel">
      <header className="general-panel__header">
        <h2>{general.name}</h2>
        <button
          type="button"
          className="general-panel__close"
          onClick={() => dispatch(clearSelection())}
          aria-label="Close"
        >
          ×
        </button>
      </header>

      <div className="general-panel__meta">
        <div>
          <div className="general-panel__meta-label">Army size</div>
          <div className="general-panel__meta-value">{totalSize}</div>
        </div>
        <div>
          <div className="general-panel__meta-label">Movement</div>
          <div className="general-panel__meta-value">
            {general.hasMovedThisTurn ? 'Spent' : '1 hex'}
          </div>
        </div>
      </div>

      <section className="general-panel__section">
        <h3>Subdivision</h3>
        <ul className="general-panel__list">
          <li className="general-panel__row general-panel__row--general">
            <span className="general-panel__dot" />
            Chieftain
          </li>
          {general.subUnits.map((u) => (
            <li key={u.id} className="general-panel__row">
              <span className="general-panel__dot general-panel__dot--unit" />
              {u.kind.charAt(0).toUpperCase() + u.kind.slice(1)}
            </li>
          ))}
          {general.subUnits.length === 0 && (
            <li className="general-panel__row general-panel__row--empty">
              No sub-units yet. Recruit from a settlement with a barracks while your chieftain stands on its hex.
            </li>
          )}
        </ul>
      </section>

      <div className="general-panel__hint">
        Click an adjacent hex to move. Click an enemy on an adjacent hex to attack.
      </div>
    </aside>
  );
}
