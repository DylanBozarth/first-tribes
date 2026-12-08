import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import { closeBuildingMenu, queueBuilding } from '../../../store/gameSlice';
import type { BuildingKind, Settlement } from '../../../types';
import {
  FARM_FOOD_PER_WORKER,
  FOOD_PER_PERSON,
  projectFood,
  type FoodBalance,
} from '../../../store/food mechanics/food';
import {
  POPULATION_CAP,
  WORKING_AGE_MAX,
  WORKING_AGE_MIN,
  countMilitaryMen,
  countWorkers,
} from '../../../store/population mechanics/population';
import {
  PUBLIC_ORDER_MAX,
  PUBLIC_ORDER_MIN,
} from '../../../store/public order mechanics/public-order';
import {
  FERTILITY_MAX,
  FERTILITY_MIN,
  HEX_TYPE_INFO,
  canBuildFarmOn,
} from '../../../map/terrain-map';
import { hexKey, neighborsByDirection } from '../../../map/hex-utils';
import './building-menu.css';

// Shade band for a fertility value, used for CSS colouring only.
function fertilityTone(value: number): 'poor' | 'middling' | 'rich' {
  if (value >= 8) return 'rich';
  if (value >= 4) return 'middling';
  return 'poor';
}

const BUILDINGS: Array<{ kind: BuildingKind; label: string; icon: string; description: string }> = [
  {
    kind: 'farm',
    label: 'Farm',
    icon: '🌾',
    description: 'Produces food from this settlement’s workers each turn.',
  },
  {
    kind: 'barracks',
    label: 'Barracks',
    icon: '⚔️',
    description: 'Unlocks spearman recruitment.',
  },
];

// A positive or negative effect currently acting on the settlement.
interface Effect {
  key: string;
  label: string;
  detail: string;
  value: string;
  tone: 'positive' | 'negative';
}

// Lists every effect currently changing this settlement's food or people.
function settlementEffects(settlement: Settlement, balance: FoodBalance): Effect[] {
  const effects: Effect[] = [];
  const farms = settlement.buildings.filter((b) => b.kind === 'farm').length;
  const farmFood = farms * countWorkers(settlement.people) * FARM_FOOD_PER_WORKER;

  if (farmFood > 0) {
    effects.push({
      key: 'farms',
      label: 'Farms',
      detail: `${farms} ${farms === 1 ? 'farm' : 'farms'} worked by farmers.`,
      value: `+${farmFood} food`,
      tone: 'positive',
    });
  }
  if (settlement.foodAdjustment !== 0) {
    const positive = settlement.foodAdjustment > 0;
    effects.push({
      key: 'food-adjustment',
      label: 'Food adjustment',
      detail: 'Extra food per turn on top of what residents eat.',
      value: `${positive ? '+' : '−'}${Math.abs(settlement.foodAdjustment)} food`,
      tone: positive ? 'positive' : 'negative',
    });
  }
  // Armies are charged on top of residents, so the extra eaten is the army share.
  const armyFood = balance.consumption - settlement.people.length * FOOD_PER_PERSON;
  if (armyFood > 0) {
    effects.push({
      key: 'armies',
      label: 'Armies fed',
      detail: 'Food eaten by armies this settlement feeds.',
      value: `−${armyFood} food`,
      tone: 'negative',
    });
  }
  if (settlement.lastStarved > 0) {
    effects.push({
      key: 'starvation',
      label: 'Starvation',
      detail: 'People who died of hunger last turn.',
      value: `−${settlement.lastStarved} ${settlement.lastStarved === 1 ? 'person' : 'people'}`,
      tone: 'negative',
    });
  }
  return effects;
}

// Full-screen buildings menu for the settlement that was clicked on the map.
export function BuildingMenu() {
  const dispatch = useAppDispatch();
  const settlement = useAppSelector((s) =>
    s.game.buildingMenuSettlementId
      ? s.game.settlements.find((set) => set.id === s.game.buildingMenuSettlementId)
      : undefined,
  );
  const game = useAppSelector((s) => s.game);
  const isOpen = !!settlement && settlement.faction === 'player';

  // Escape also closes the menu.
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dispatch(closeBuildingMenu());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, dispatch]);

  if (!settlement || !isOpen) return null;

  const people = settlement.people;
  const balance = projectFood(game)[settlement.id] ?? { production: 0, consumption: 0, net: 0 };
  const effects = settlementEffects(settlement, balance);
  const women = people.filter((p) => p.sex === 'female').length;
  const men = people.length - women;
  const workers = countWorkers(people);
  const militaryMen = countMilitaryMen(people);
  const children = people.filter((p) => p.age < WORKING_AGE_MIN).length;
  const elders = people.filter((p) => p.age > WORKING_AGE_MAX).length;
  const publicOrderSegments = Array.from({ length: PUBLIC_ORDER_MAX }, (_, i) => i + 1);
  const centerFertility = game.fertility[hexKey(settlement.coord)];
  const centerTerrain = game.terrain[hexKey(settlement.coord)];
  const centerInfo = HEX_TYPE_INFO[centerTerrain];
  // Off-map neighbours have no entry, so they show as "–".
  const surroundingFertility = neighborsByDirection(settlement.coord).map(({ direction, coord }) => {
    const key = hexKey(coord);
    const terrain = game.terrain[key] as typeof centerTerrain | undefined;
    return {
      direction,
      value: game.fertility[key] as number | undefined,
      terrainLabel: terrain ? HEX_TYPE_INFO[terrain].label : '',
    };
  });

  return (
    <div className="building-menu" role="dialog" aria-modal="true" aria-labelledby="building-menu-title">
      <header className="building-menu__header">
        <div>
          <h2 id="building-menu-title" className="building-menu__title">Buildings</h2>
          <div className="building-menu__subtitle">
            {settlement.name} · {people.length} people · Food {settlement.food}
          </div>
        </div>
        <button
          type="button"
          className="building-menu__close"
          onClick={() => dispatch(closeBuildingMenu())}
          aria-label="Close buildings menu"
        >
          ×
        </button>
      </header>

      <div className="building-menu__body">
        <div className="building-menu__panels">
          <section className="building-menu__panel" aria-labelledby="bm-food">
            <h3 id="bm-food" className="building-menu__panel-title">Food</h3>
            <ul className="building-menu__list">
              <li className="building-menu__row">
                <span>Stock</span>
                <span className="building-menu__value">{settlement.food}</span>
              </li>
              <li className="building-menu__row">
                <span>Produced per turn</span>
                <span className="building-menu__value">+{balance.production}</span>
              </li>
              <li className="building-menu__row">
                <span>Eaten per turn</span>
                <span className="building-menu__value">−{balance.consumption}</span>
              </li>
              <li className="building-menu__row building-menu__row--total">
                <span>Net per turn</span>
                <span className="building-menu__value">
                  {balance.net >= 0 ? `+${balance.net}` : balance.net}
                </span>
              </li>
            </ul>
          </section>

          <section className="building-menu__panel" aria-labelledby="bm-population">
            <h3 id="bm-population" className="building-menu__panel-title">Population</h3>
            <ul className="building-menu__list">
              <li className="building-menu__row">
                <span>Total</span>
                <span className="building-menu__value">{people.length} / {POPULATION_CAP}</span>
              </li>
              <li className="building-menu__row">
                <span>Women</span>
                <span className="building-menu__value">{women}</span>
              </li>
              <li className="building-menu__row">
                <span>Men</span>
                <span className="building-menu__value">{men}</span>
              </li>
              <li className="building-menu__row">
                <span>Children (under {WORKING_AGE_MIN})</span>
                <span className="building-menu__value">{children}</span>
              </li>
              <li className="building-menu__row">
                <span>Workers ({WORKING_AGE_MIN}–{WORKING_AGE_MAX})</span>
                <span className="building-menu__value">{workers}</span>
              </li>
              <li className="building-menu__row">
                <span>Elders (over {WORKING_AGE_MAX})</span>
                <span className="building-menu__value">{elders}</span>
              </li>
              <li className="building-menu__row">
                <span>Military-age men</span>
                <span className="building-menu__value">{militaryMen}</span>
              </li>
            </ul>
          </section>

          <section className="building-menu__panel" aria-labelledby="bm-order">
            <h3 id="bm-order" className="building-menu__panel-title">Public order</h3>
            <div
              className="building-menu__meter"
              role="meter"
              aria-label="Public order"
              aria-valuemin={PUBLIC_ORDER_MIN}
              aria-valuemax={PUBLIC_ORDER_MAX}
              aria-valuenow={settlement.publicOrder}
            >
              {publicOrderSegments.map((n) => (
                <span
                  key={n}
                  className={`building-menu__meter-seg${n <= settlement.publicOrder ? ' building-menu__meter-seg--on' : ''}`}
                />
              ))}
            </div>
            <div className="building-menu__meter-caption">
              <span>{settlement.publicOrder} / {PUBLIC_ORDER_MAX}</span>
              <span>1 rebellious · 10 ecstatic</span>
            </div>
            <p className="building-menu__note">No effects from public order yet.</p>
          </section>

          <section className="building-menu__panel" aria-labelledby="bm-land">
            <h3 id="bm-land" className="building-menu__panel-title">Land</h3>
            <div className="building-menu__land">
              <div className="building-menu__land-center">
                <span
                  className={`building-menu__fertility building-menu__fertility--${fertilityTone(centerFertility)}`}
                >
                  {centerFertility}
                </span>
                <span className="building-menu__land-label">{centerInfo.label}</span>
              </div>
              <ul className="building-menu__land-ring">
                {surroundingFertility.map(({ direction, value, terrainLabel }) => (
                  <li key={direction} className="building-menu__land-tile">
                    <span className="building-menu__land-dir">{direction}</span>
                    <span className="building-menu__land-type">{terrainLabel || '–'}</span>
                    {value === undefined ? (
                      <span className="building-menu__fertility building-menu__fertility--off">–</span>
                    ) : (
                      <span
                        className={`building-menu__fertility building-menu__fertility--${fertilityTone(value)}`}
                      >
                        {value}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <p className="building-menu__note">
              Fertility {FERTILITY_MIN} (barren) to {FERTILITY_MAX} (rich). Farm yields do not use it yet.
            </p>
          </section>

          <section className="building-menu__panel" aria-labelledby="bm-effects">
            <h3 id="bm-effects" className="building-menu__panel-title">Effects</h3>
            {effects.length === 0 ? (
              <p className="building-menu__note">No positive or negative effects right now.</p>
            ) : (
              <ul className="building-menu__list">
                {effects.map((effect) => (
                  <li key={effect.key} className="building-menu__row building-menu__row--effect">
                    <div>
                      <div className="building-menu__effect-label">{effect.label}</div>
                      <div className="building-menu__effect-detail">{effect.detail}</div>
                    </div>
                    <span
                      className={`building-menu__value building-menu__value--${effect.tone}`}
                    >
                      {effect.value}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="building-menu__buildings" aria-labelledby="bm-buildings">
          <h3 id="bm-buildings" className="building-menu__panel-title">Build</h3>
          <div className="building-menu__grid">
            {BUILDINGS.map(({ kind, label, icon, description }) => {
              const built = settlement.buildings.some((b) => b.kind === kind);
              const queued = settlement.buildQueue.find((b) => b.kind === kind);
              // Only farms check the terrain for now.
              const terrainBlocked = kind === 'farm' && !canBuildFarmOn(centerTerrain);
              return (
                <article key={kind} className="building-menu__card">
                  <div className="building-menu__icon" aria-hidden="true">{icon}</div>
                  <div className="building-menu__name">{label}</div>
                  <div className="building-menu__desc">{description}</div>
                  <div className="building-menu__action">
                    {built && <span className="building-menu__tag building-menu__tag--built">Built</span>}
                    {!built && queued && (
                      <span className="building-menu__tag">
                        Under construction · {queued.turnsRemaining} turn
                      </span>
                    )}
                    {!built && !queued && terrainBlocked && (
                      <span className="building-menu__tag building-menu__tag--blocked">
                        Farms need grassland or hills
                      </span>
                    )}
                    {!built && !queued && !terrainBlocked && (
                      <button
                        type="button"
                        className="building-menu__button"
                        onClick={() => dispatch(queueBuilding({ settlementId: settlement.id, kind }))}
                      >
                        Build (1 turn)
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
