import { useAppDispatch, useAppSelector } from '../../store';
import {
  clearSelection,
  queueBuilding,
  queueRecruit,
} from '../../store/gameSlice';
import { sameHex } from '../../map/hex-utils';
import { projectFood } from '../../store/food mechanics/food';
import { POPULATION_CAP, countMilitaryMen, countWorkers } from '../../store/population mechanics/population';
import type { BuildingKind } from '../../types';
import './settlement-panel.css';

const BUILDINGS: Array<{ kind: BuildingKind; label: string; description: string }> = [
  { kind: 'farm', label: 'Farm', description: 'Produces food from this settlement’s workers each turn.' },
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
  const game = useAppSelector((s) => s.game);

  if (!settlement) return null;

  const hasBarracks = settlement.buildings.some((b) => b.kind === 'barracks');
  const men = countMilitaryMen(settlement.people);
  const workers = countWorkers(settlement.people);
  const canRecruitSpearman = hasBarracks && !!generalOnHex && men > 0;
  const balance = projectFood(game)[settlement.id];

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
        <ul className="settlement-panel__list">
          <li className="settlement-panel__row">
            <div className="settlement-panel__row-main">
              <div className="settlement-panel__row-title">Total</div>
              <div className="settlement-panel__row-desc">Everyone living here. Cap {POPULATION_CAP}.</div>
            </div>
            <div className="settlement-panel__row-value">
              {settlement.people.length} / {POPULATION_CAP}
            </div>
          </li>
          <li className="settlement-panel__row">
            <div className="settlement-panel__row-main">
              <div className="settlement-panel__row-title">
                <span className="pop-badge__icon">👷</span> Workers
              </div>
              <div className="settlement-panel__row-desc">Aged 15–64. Work the farms.</div>
            </div>
            <div className="settlement-panel__row-value">{workers}</div>
          </li>
          <li className="settlement-panel__row">
            <div className="settlement-panel__row-main">
              <div className="settlement-panel__row-title">
                <span className="pop-badge__icon">⚔️</span> Military-age men
              </div>
              <div className="settlement-panel__row-desc">Aged 16–45. Available for recruitment.</div>
            </div>
            <div className="settlement-panel__row-value">{men}</div>
          </li>
          <li className="settlement-panel__row">
            <div className="settlement-panel__row-main">
              <div className="settlement-panel__row-title">Public order</div>
              <div className="settlement-panel__row-desc">1 rebellious, 10 ecstatic.</div>
            </div>
            <div className="settlement-panel__row-value">{settlement.publicOrder} / 10</div>
          </li>
        </ul>
      </section>

      {balance && (
        <section className="settlement-panel__section">
          <h3>Food</h3>
          <ul className="settlement-panel__list">
            <li className="settlement-panel__row">
              <div className="settlement-panel__row-main">
                <div className="settlement-panel__row-title">Stock</div>
                <div className="settlement-panel__row-desc">Food held by this settlement.</div>
              </div>
              <div className="settlement-panel__row-value">{settlement.food}</div>
            </li>
            <li className="settlement-panel__row">
              <div className="settlement-panel__row-main">
                <div className="settlement-panel__row-title">Produced per turn</div>
                <div className="settlement-panel__row-desc">Matches residents, plus farms.</div>
              </div>
              <div className="settlement-panel__row-value">+{balance.production}</div>
            </li>
            <li className="settlement-panel__row">
              <div className="settlement-panel__row-main">
                <div className="settlement-panel__row-title">Eaten per turn</div>
                <div className="settlement-panel__row-desc">
                  Residents and any armies this settlement feeds.
                </div>
              </div>
              <div className="settlement-panel__row-value">−{balance.consumption}</div>
            </li>
            <li className="settlement-panel__row">
              <div className="settlement-panel__row-main">
                <div className="settlement-panel__row-title">Net per turn</div>
              </div>
              <div className="settlement-panel__row-value">
                {balance.net >= 0 ? `+${balance.net}` : balance.net}
              </div>
            </li>
            {settlement.lastStarved > 0 && (
              <li className="settlement-panel__row settlement-panel__row--note">
                <div className="settlement-panel__row-desc">
                  Starvation: {settlement.lastStarved} {settlement.lastStarved === 1 ? 'person' : 'people'} died last turn.
                </div>
              </li>
            )}
          </ul>
        </section>
      )}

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
                Requires Barracks, your chieftain on the hex, and a military-age man (−1 man).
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
