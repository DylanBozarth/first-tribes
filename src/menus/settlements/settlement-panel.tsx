import { useAppDispatch, useAppSelector } from '../../store';
import {
  clearSelection,
  queueBuilding,
  queueRecruit,
} from '../../store/gameSlice';
import { sameHex } from '../../map/hex-utils';
import type { BuildingKind } from '../../types';
import './settlement-panel.css';

const BUILDINGS: Array<{ kind: BuildingKind; label: string; description: string }> = [
  { kind: 'farm', label: 'Farm', description: '+1 food per turn.' },
  { kind: 'barracks', label: 'Barracks', description: 'Unlocks spearman recruitment.' },
];

export function SettlementPanel() {
  const dispatch = useAppDispatch();
  const settlement = useAppSelector((s) =>
    s.game.selectedSettlementId
      ? s.game.settlements.find((set) => set.id === s.game.selectedSettlementId)
      : null,
  );
  const generalOnHex = useAppSelector((s) =>
    settlement
      ? s.game.generals.find(
          (g) => g.faction === 'player' && sameHex(g.coord, settlement.coord),
        )
      : null,
  );

  if (!settlement) return null;

  const hasBarracks = settlement.buildings.some((b) => b.kind === 'barracks');
  const canRecruitSpearman = hasBarracks && !!generalOnHex && settlement.population.spare > 0;

  return (
    <aside className="settlement-panel">
      <header className="settlement-panel__header">
        <h2>{settlement.name}</h2>
        <button
          type="button"
          className="settlement-panel__close"
          onClick={() => dispatch(clearSelection())}
          aria-label="Close"
        >
          ×
        </button>
      </header>

      <section className="settlement-panel__section">
        <h3>Population</h3>
        <div className="settlement-panel__population">
          <div className="settlement-panel__pop-stat">
            <WorkforceIcon />
            <div className="settlement-panel__pop-info">
              <div className="settlement-panel__pop-value">{settlement.population.workforce}</div>
              <div className="settlement-panel__pop-label">Workforce</div>
            </div>
          </div>
          <div className="settlement-panel__pop-stat">
            <SpareIcon />
            <div className="settlement-panel__pop-info">
              <div className="settlement-panel__pop-value">{settlement.population.spare}</div>
              <div className="settlement-panel__pop-label">Spare</div>
            </div>
          </div>
        </div>
      </section>

      <section className="settlement-panel__section">
        <h3>Buildings</h3>
        <ul className="settlement-panel__list">
          {BUILDINGS.map(({ kind, label, description }) => {
            const built = settlement.buildings.some((b) => b.kind === kind);
            const queued = settlement.buildQueue.find((b) => b.kind === kind);
            return (
              <li key={kind} className="settlement-panel__row">
                <div className="settlement-panel__row-main">
                  <div className="settlement-panel__row-title">{label}</div>
                  <div className="settlement-panel__row-desc">{description}</div>
                </div>
                <div className="settlement-panel__row-action">
                  {built && <span className="settlement-panel__tag">Built</span>}
                  {!built && queued && (
                    <span className="settlement-panel__tag settlement-panel__tag--pending">
                      {queued.turnsRemaining} turn
                    </span>
                  )}
                  {!built && !queued && (
                    <button
                      type="button"
                      className="settlement-panel__button"
                      onClick={() =>
                        dispatch(queueBuilding({ settlementId: settlement.id, kind }))
                      }
                    >
                      Build (1 turn)
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="settlement-panel__section">
        <h3>Recruitment</h3>
        <ul className="settlement-panel__list">
          <li className="settlement-panel__row">
            <div className="settlement-panel__row-main">
              <div className="settlement-panel__row-title">Spearman</div>
              <div className="settlement-panel__row-desc">
                Requires Barracks, your chieftain on the hex, and spare population (−1 spare).
              </div>
            </div>
            <div className="settlement-panel__row-action">
              <button
                type="button"
                className="settlement-panel__button"
                disabled={!canRecruitSpearman}
                onClick={() =>
                  dispatch(queueRecruit({ settlementId: settlement.id, kind: 'spearman' }))
                }
              >
                Recruit (1 turn)
              </button>
            </div>
          </li>
          {settlement.recruitQueue.length > 0 && (
            <li className="settlement-panel__row settlement-panel__row--note">
              <div className="settlement-panel__row-desc">
                In training: {settlement.recruitQueue.length} spearman
                {settlement.recruitQueue.length === 1 ? '' : 's'}
              </div>
            </li>
          )}
        </ul>
      </section>
    </aside>
  );
}

function WorkforceIcon() {
  return (
    <svg viewBox="0 0 40 40" width="28" height="28" aria-hidden="true">
      {/* 3 small figures representing workforce */}
      <circle cx="13" cy="12" r="3" fill="#5a9a6a" />
      <rect x="10.5" y="16" width="5" height="8" rx="1.5" fill="#5a9a6a" />
      <circle cx="20" cy="10" r="3" fill="#5a9a6a" />
      <rect x="17.5" y="14" width="5" height="10" rx="1.5" fill="#5a9a6a" />
      <circle cx="27" cy="12" r="3" fill="#5a9a6a" />
      <rect x="24.5" y="16" width="5" height="8" rx="1.5" fill="#5a9a6a" />
    </svg>
  );
}

function SpareIcon() {
  return (
    <svg viewBox="0 0 40 40" width="28" height="28" aria-hidden="true">
      {/* Single figure representing spare pop */}
      <circle cx="20" cy="11" r="4" fill="#c7a44e" />
      <rect x="16" y="16" width="8" height="11" rx="2" fill="#c7a44e" />
    </svg>
  );
}
