import { useEffect, useState } from "react";
import PhaserMap from "./map/PhaserMap";
import { getOrCreateMap, terrainPalette, terrainTypes } from "./map/generator";

const BASE_MOVES_PER_TURN = 5;
const MOVEMENT_TEST_MULTIPLIER = 10;
const MOVES_PER_TURN = BASE_MOVES_PER_TURN * MOVEMENT_TEST_MULTIPLIER;
const HAS_BOAT = false;
const GRID_SIZE = 100;
const RESOURCE_DRAIN_PER_TURN = 1;
const STARVATION_POP_DRAIN = 10;

const STARTING_RESOURCES = {
  food: 2,
  population: 42,
  knowledge: 12,
};

const BUILD_GRID_SIZE = 5;
const CAMPFIRE_CELL = Math.floor(BUILD_GRID_SIZE / 2);

const DEFAULT_ALLOCATION = {
  foodGathering: 34,
  building: 33,
  maintenance: 33,
};

const ALLOCATION_CATEGORIES = [
  {
    id: "foodGathering",
    name: "Food Gathering",
    icon: "🌾",
    description: "Each gatherer produces 2 food/turn. Every pop eats 1 food/turn.",
  },
  {
    id: "building",
    name: "Building",
    icon: "🔨",
    description: "Higher % = structures build faster.",
  },
  {
    id: "maintenance",
    name: "Maintenance",
    icon: "🛠️",
    description:
      "Keeps the tribe healthy. 25%+ prevents normal population loss.",
  },
];

const FOOD_PER_GATHERER = 2;
const FOOD_PER_POP = 1;

function buildSpeedFromAllocation(buildingPercent) {
  return buildingPercent / 33;
}

function gatherersFromAllocation(foodGatheringPercent, population) {
  return Math.floor((population * foodGatheringPercent) / 100);
}

function foodGainFromAllocation(foodGatheringPercent, population) {
  return gatherersFromAllocation(foodGatheringPercent, population) *
    FOOD_PER_GATHERER;
}

function foodDrainFromPopulation(population) {
  return population * FOOD_PER_POP;
}

const MAINTENANCE_STABILITY_THRESHOLD = 25;

function normalPopDrainFromAllocation(maintenancePercent) {
  return maintenancePercent >= MAINTENANCE_STABILITY_THRESHOLD
    ? 0
    : RESOURCE_DRAIN_PER_TURN;
}

const RESEARCH_ITEMS = [
  {
    id: "farming",
    name: "Farming",
    icon: "🌾",
    cost: 6,
    duration: 2,
    description: "Cultivate crops. Slows food decline and unlocks the Farm.",
  },
  {
    id: "boatbuilding",
    name: "Boatbuilding",
    icon: "⛵",
    cost: 10,
    duration: 4,
    description: "Shape wood into hulls so your tribe can cross water tiles.",
  },
  {
    id: "masonry",
    name: "Masonry",
    icon: "🧱",
    cost: 8,
    duration: 3,
    description: "Stack stone into walls. Unlocks stone buildings.",
  },
  {
    id: "hunting",
    name: "Hunting",
    icon: "🏹",
    cost: 4,
    duration: 1,
    description: "Track and kill game in forests for a one-time food boost.",
  },
  {
    id: "writing",
    name: "Writing",
    icon: "✒️",
    cost: 12,
    duration: 5,
    description: "Record knowledge on tablets. Libraries become far more potent.",
  },
  {
    id: "astronomy",
    name: "Astronomy",
    icon: "🌙",
    cost: 14,
    duration: 6,
    description: "Chart the stars. Reveals the shape of the world around you.",
  },
];

const BUILDING_ITEMS = [
  {
    id: "farm",
    name: "Farm",
    icon: "🏡",
    foodCost: 0,
    populationCost: 2,
    duration: 2,
    description: "Steady trickle of food every turn. Requires grassland nearby.",
  },
  {
    id: "house",
    name: "Longhouse",
    icon: "🛖",
    foodCost: 20,
    populationCost: 0,
    duration: 3,
    description: "Shelters settlers. Grows population slowly each turn.",
  },
  {
    id: "library",
    name: "Library",
    icon: "🏛️",
    foodCost: 10,
    populationCost: 2,
    duration: 4,
    description: "Produces knowledge. Essential for later research.",
  },
  {
    id: "watchtower",
    name: "Watchtower",
    icon: "🗼",
    foodCost: 5,
    populationCost: 1,
    duration: 2,
    description: "Extends your vision across several tiles in all directions.",
  },
  {
    id: "granary",
    name: "Granary",
    icon: "🏺",
    foodCost: 0,
    populationCost: 3,
    duration: 3,
    description: "Stores food to buffer against bad harvests and starvation.",
  },
  {
    id: "wall",
    name: "Stone Wall",
    icon: "🧱",
    foodCost: 15,
    populationCost: 4,
    duration: 5,
    description: "Fortifies a tile. Slows enemies and defends your tribe.",
  },
];
const terrainMoveCost = {
  water: Infinity,
  mountain: 4,
  forest: 3,
  desert: 2,
  grassland: 1,
};

function MenuOverlay({ eyebrow, title, subtitle, resources, onClose, children }) {
  return (
    <div className="menu-overlay" role="dialog" aria-modal="true">
      <header className="menu-header">
        <div className="menu-heading">
          <span className="menu-eyebrow">{eyebrow}</span>
          <h2 className="menu-title">{title}</h2>
          {subtitle ? <p className="menu-subtitle">{subtitle}</p> : null}
        </div>
        <div className="menu-header-side">
          <div className="menu-resources">
            <span className="menu-resource">
              <span className="menu-resource-icon">🌾</span>
              {resources.food}
            </span>
            <span className="menu-resource">
              <span className="menu-resource-icon">👥</span>
              {resources.population}
            </span>
            <span className="menu-resource">
              <span className="menu-resource-icon">📜</span>
              {resources.knowledge}
            </span>
          </div>
          <button
            type="button"
            className="menu-close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <span className="menu-close-icon">✕</span>
            <span className="menu-close-hint">Esc</span>
          </button>
        </div>
      </header>
      <div className="menu-body">{children}</div>
    </div>
  );
}

function getLineTiles(start, end, map) {
  const tiles = [];
  let x = start.x;
  let y = start.y;
  const visited = new Set();

  while (x !== end.x || y !== end.y) {
    const dx = end.x - x;
    const dy = end.y - y;

    if (dx !== 0) {
      x += Math.sign(dx);
      const horizontalTile = map[y]?.[x];
      const horizontalKey = `${x},${y}`;

      if (horizontalTile && !visited.has(horizontalKey)) {
        tiles.push(horizontalTile);
        visited.add(horizontalKey);
      }
    }

    if (dy !== 0) {
      y += Math.sign(dy);
      const verticalTile = map[y]?.[x];
      const verticalKey = `${x},${y}`;

      if (verticalTile && !visited.has(verticalKey)) {
        tiles.push(verticalTile);
        visited.add(verticalKey);
      }
    }
  }

  return tiles;
}

export default function App() {
  const [mapVersion, setMapVersion] = useState(0);
  const [selectedTile, setSelectedTile] = useState(null);
  const [playerTile, setPlayerTile] = useState({ x: 50, y: 50 });
  const [turn, setTurn] = useState(1);
  const [movesLeft, setMovesLeft] = useState(MOVES_PER_TURN);
  const [mapTiles, setMapTiles] = useState(() => getOrCreateMap(GRID_SIZE, GRID_SIZE));
  const [legendOpen, setLegendOpen] = useState(false);
  const [resources, setResources] = useState(STARTING_RESOURCES);
  const [gameOver, setGameOver] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const [researched, setResearched] = useState(() => new Set());
  const [researchProgress, setResearchProgress] = useState(() => ({}));
  const [placedBuildings, setPlacedBuildings] = useState(() => ({}));
  const [activeBuildTool, setActiveBuildTool] = useState(null);
  const [populationAllocation, setPopulationAllocation] = useState(
    DEFAULT_ALLOCATION,
  );

  useEffect(() => {
    if (!openMenu) {
      return;
    }
    const handleKey = (event) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [openMenu]);

  useEffect(() => {
    setMapTiles(getOrCreateMap(GRID_SIZE, GRID_SIZE, mapVersion > 0));
  }, [mapVersion]);

  const selectedDistance = selectedTile
    ? Math.abs(selectedTile.x - playerTile.x) +
      Math.abs(selectedTile.y - playerTile.y)
    : null;
  const traversedTiles = selectedTile
    ? getLineTiles(playerTile, selectedTile, mapTiles)
    : [];
  const crossesWater =
    !HAS_BOAT &&
    (selectedTile?.terrain === "water" ||
      traversedTiles.some((tile) => tile.terrain === "water"));
  const selectedMoveCost = selectedTile
    ? traversedTiles.reduce(
        (total, tile) => total + terrainMoveCost[tile.terrain],
        0,
      )
    : null;
  const canMove =
    !gameOver &&
    selectedTile &&
    selectedDistance > 0 &&
    !crossesWater &&
    selectedMoveCost <= movesLeft;

  const isStarving = resources.food <= 0;
  const populationDrain = isStarving
    ? STARVATION_POP_DRAIN
    : normalPopDrainFromAllocation(populationAllocation.maintenance);
  const buildMultiplier = buildSpeedFromAllocation(populationAllocation.building);
  const gatherers = gatherersFromAllocation(
    populationAllocation.foodGathering,
    resources.population,
  );
  const foodGain = gatherers * FOOD_PER_GATHERER;
  const foodDrain = foodDrainFromPopulation(resources.population);
  const netFood = foodGain - foodDrain;

  const resetGame = () => {
    setSelectedTile(null);
    setPlayerTile({ x: 50, y: 50 });
    setTurn(1);
    setMovesLeft(MOVES_PER_TURN);
    setResources(STARTING_RESOURCES);
    setGameOver(false);
    setResearched(new Set());
    setResearchProgress({});
    setPlacedBuildings({});
    setActiveBuildTool(null);
    setPopulationAllocation(DEFAULT_ALLOCATION);
    setOpenMenu(null);
  };

  const updateAllocation = (category, rawValue) => {
    const value = Math.max(0, Math.min(100, Math.round(rawValue)));
    setPopulationAllocation((current) => {
      const others = ALLOCATION_CATEGORIES
        .map((c) => c.id)
        .filter((id) => id !== category);
      const remaining = 100 - value;
      const othersTotal = current[others[0]] + current[others[1]];
      if (othersTotal === 0) {
        const half = Math.floor(remaining / 2);
        return {
          [category]: value,
          [others[0]]: half,
          [others[1]]: remaining - half,
        };
      }
      const share = Math.round((current[others[0]] / othersTotal) * remaining);
      return {
        [category]: value,
        [others[0]]: share,
        [others[1]]: remaining - share,
      };
    });
  };

  const researchItem = (item) => {
    if (
      gameOver ||
      researched.has(item.id) ||
      researchProgress[item.id] !== undefined ||
      resources.knowledge < item.cost
    ) {
      return;
    }
    setResources((current) => ({
      ...current,
      knowledge: current.knowledge - item.cost,
    }));
    setResearchProgress((current) => ({
      ...current,
      [item.id]: item.duration,
    }));
  };

  const placeBuildingAt = (cellX, cellY) => {
    if (gameOver || cellX === CAMPFIRE_CELL && cellY === CAMPFIRE_CELL) {
      return;
    }
    const key = `${cellX},${cellY}`;
    if (placedBuildings[key]) {
      return;
    }
    const item = BUILDING_ITEMS.find((b) => b.id === activeBuildTool);
    if (!item) {
      return;
    }
    if (
      resources.food < item.foodCost ||
      resources.population < item.populationCost
    ) {
      return;
    }
    setResources((current) => ({
      ...current,
      food: current.food - item.foodCost,
      population: current.population - item.populationCost,
    }));
    setPlacedBuildings((current) => ({
      ...current,
      [key]: { id: item.id, progress: 0 },
    }));
  };

  const regenerateMap = () => {
    setMapVersion((current) => current + 1);
    resetGame();
  };

  const endTurn = () => {
    if (gameOver) {
      return;
    }

    const drainPop = resources.food <= 0
      ? STARVATION_POP_DRAIN
      : normalPopDrainFromAllocation(populationAllocation.maintenance);
    const nextPopulation = Math.max(0, resources.population - drainPop);
    const turnFoodGain = foodGainFromAllocation(
      populationAllocation.foodGathering,
      resources.population,
    );
    const turnFoodDrain = foodDrainFromPopulation(resources.population);

    setResources({
      food: Math.max(0, resources.food - turnFoodDrain + turnFoodGain),
      population: nextPopulation,
      knowledge: Math.max(0, resources.knowledge - RESOURCE_DRAIN_PER_TURN),
    });

    if (nextPopulation <= 0) {
      setGameOver(true);
      return;
    }

    setResearchProgress((current) => {
      const next = {};
      const finished = [];
      for (const [id, turns] of Object.entries(current)) {
        const remaining = turns - 1;
        if (remaining <= 0) {
          finished.push(id);
        } else {
          next[id] = remaining;
        }
      }
      if (finished.length > 0) {
        setResearched((prev) => {
          const merged = new Set(prev);
          for (const id of finished) {
            merged.add(id);
          }
          return merged;
        });
      }
      return next;
    });

    const turnBuildMultiplier = buildSpeedFromAllocation(
      populationAllocation.building,
    );
    setPlacedBuildings((current) => {
      const next = {};
      for (const [key, entry] of Object.entries(current)) {
        const item = BUILDING_ITEMS.find((b) => b.id === entry.id);
        const duration = item?.duration ?? 1;
        if (entry.progress < duration) {
          next[key] = {
            ...entry,
            progress: Math.min(duration, entry.progress + turnBuildMultiplier),
          };
        } else {
          next[key] = entry;
        }
      }
      return next;
    });

    setTurn((current) => current + 1);
    setMovesLeft(MOVES_PER_TURN);
  };

  const moveToSelectedTile = () => {
    if (!canMove) {
      return;
    }

    setPlayerTile({ x: selectedTile.x, y: selectedTile.y });
    setMovesLeft((current) => current - selectedMoveCost);
  };

  return (
    <main className="game-shell">
      <div className="map-stage">
        <PhaserMap
          mapVersion={mapVersion}
          onTileSelect={setSelectedTile}
          playerTile={playerTile}
        />
      </div>

      <div className="hud hud-top">
        <div className="hud-brand">
          <span className="brand-mark">◆</span>
          <div className="brand-text">
            <span className="brand-title">First Tribes</span>
            <span className="brand-sub">Turn {turn}</span>
          </div>
        </div>

        <div className="resource-bar">
          <div className="resource-card">
            <span className="resource-icon resource-icon-food">🌾</span>
            <div className="resource-body">
              <span className="resource-label">Food</span>
              <strong className="resource-value">{resources.food}</strong>
            </div>
            <span
              className={`resource-rate${netFood >= 0 ? " positive" : ""}`}
              title={`+${foodGain} gathered · -${foodDrain} eaten`}
            >
              {netFood >= 0 ? "+" : ""}
              {netFood}
            </span>
          </div>
          <div className={`resource-card${isStarving ? " resource-card-alert" : ""}`}>
            <span className="resource-icon resource-icon-pop">👥</span>
            <div className="resource-body">
              <span className="resource-label">
                Population
                {isStarving ? (
                  <span className="resource-tag">Starving</span>
                ) : null}
              </span>
              <strong className="resource-value">{resources.population}</strong>
            </div>
            <span className="resource-rate">-{populationDrain}</span>
          </div>
          <div className="resource-card">
            <span className="resource-icon resource-icon-know">📜</span>
            <div className="resource-body">
              <span className="resource-label">Knowledge</span>
              <strong className="resource-value">{resources.knowledge}</strong>
            </div>
            <span className="resource-rate">-{RESOURCE_DRAIN_PER_TURN}</span>
          </div>
        </div>

        <div className="hud-actions">
          <button
            className="hud-menu-button"
            type="button"
            onClick={() => setOpenMenu("research")}
            title="Open research"
          >
            <span className="hud-menu-icon">📜</span>
            <span className="hud-menu-label">Research</span>
          </button>
          <button
            className="hud-menu-button"
            type="button"
            onClick={() => setOpenMenu("buildings")}
            title="Open buildings"
          >
            <span className="hud-menu-icon">🏛️</span>
            <span className="hud-menu-label">Build</span>
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={regenerateMap}
            title="Generate new map"
          >
            ⟳
          </button>
        </div>
      </div>

      <aside className="hud tile-panel">
        <div className="tile-panel-header">
          <h2>Selected Tile</h2>
          {selectedTile ? (
            <span className="tile-coords">
              {selectedTile.x}, {selectedTile.y}
            </span>
          ) : null}
        </div>

        {selectedTile ? (
          <>
            <div className="selected-terrain">
              <span
                className="legend-swatch"
                style={{
                  backgroundColor: terrainPalette[selectedTile.terrain].css,
                }}
              />
              <strong>{selectedTile.terrain}</strong>
            </div>
            {selectedTile.traits?.length ? (
              <div className="traits-list">
                {selectedTile.traits.map((trait) => (
                  <span className="trait-chip" key={trait}>
                    {trait}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="event-row">
              <span className="event-label">Event</span>
              <span className="event-value">
                {selectedTile.event ? selectedTile.event.name : "None"}
              </span>
            </div>
            <div className="event-row">
              <span className="event-label">Distance</span>
              <span className="event-value">
                {selectedDistance} tile{selectedDistance === 1 ? "" : "s"}
              </span>
            </div>
            <div className="event-row">
              <span className="event-label">Move Cost</span>
              <span className="event-value">
                {crossesWater
                  ? "Requires boat"
                  : `${selectedMoveCost} pt${selectedMoveCost === 1 ? "" : "s"}`}
              </span>
            </div>
            <button
              className="move-button"
              type="button"
              onClick={moveToSelectedTile}
              disabled={!canMove}
            >
              Move Unit
            </button>
            {!canMove ? (
              <p className="move-note">
                {crossesWater
                  ? "Route crosses water — no boat available."
                  : selectedDistance === 0
                    ? "Already here."
                    : `Needs ${selectedMoveCost} pts, you have ${movesLeft}.`}
              </p>
            ) : null}
          </>
        ) : (
          <p className="tile-empty">
            Click a tile to inspect its terrain and plan a move.
          </p>
        )}
      </aside>

      <div className="hud hud-bottom">
        <div className={`legend-panel${legendOpen ? " open" : ""}`}>
          <button
            type="button"
            className="legend-toggle"
            onClick={() => setLegendOpen((open) => !open)}
          >
            <span>Legend</span>
            <span className="legend-toggle-caret">{legendOpen ? "▾" : "▴"}</span>
          </button>
          {legendOpen ? (
            <div className="legend">
              {terrainTypes.map((terrain) => (
                <div className="legend-item" key={terrain}>
                  <span
                    className="legend-swatch"
                    style={{ backgroundColor: terrainPalette[terrain].css }}
                  />
                  <span className="legend-label">{terrain}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="turn-panel">
          <div className="turn-stats">
            <div className="turn-stat">
              <span className="turn-stat-label">Turn</span>
              <span className="turn-stat-value">{turn}</span>
            </div>
            <div className="turn-stat">
              <span className="turn-stat-label">Moves</span>
              <span className="turn-stat-value">
                {movesLeft}
                <small>/{MOVES_PER_TURN}</small>
              </span>
            </div>
            <div className="turn-stat">
              <span className="turn-stat-label">Position</span>
              <span className="turn-stat-value">
                {playerTile.x},{playerTile.y}
              </span>
            </div>
          </div>
          <button
            className="end-turn-button"
            type="button"
            onClick={endTurn}
            disabled={gameOver}
          >
            End Turn
            <span className="end-turn-hint">⏎</span>
          </button>
        </div>
      </div>

      {openMenu === "research" ? (
        <MenuOverlay
          eyebrow="Knowledge Tree"
          title="Research"
          subtitle="Spend knowledge to unlock new capabilities for your tribe."
          resources={resources}
          onClose={() => setOpenMenu(null)}
        >
          <div className="menu-grid">
            {RESEARCH_ITEMS.map((item) => {
              const isDone = researched.has(item.id);
              const turnsLeft = researchProgress[item.id];
              const isInProgress = turnsLeft !== undefined;
              const affordable = resources.knowledge >= item.cost;
              const progress = isInProgress
                ? 1 - turnsLeft / item.duration
                : isDone
                  ? 1
                  : 0;
              return (
                <article
                  key={item.id}
                  className={`menu-card${isDone ? " menu-card-done" : ""}${
                    isInProgress ? " menu-card-progress" : ""
                  }${
                    !isDone && !isInProgress && !affordable
                      ? " menu-card-locked"
                      : ""
                  }`}
                >
                  <div className="menu-card-header">
                    <span className="menu-card-icon">{item.icon}</span>
                    <div>
                      <h3 className="menu-card-title">{item.name}</h3>
                      <div className="menu-card-costs">
                        <span className="menu-card-cost">
                          <span className="menu-card-cost-icon">📜</span>
                          {item.cost}
                        </span>
                        <span className="menu-card-cost">
                          <span className="menu-card-cost-icon">⏳</span>
                          {item.duration} turn{item.duration === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="menu-card-body">{item.description}</p>
                  {(isInProgress || isDone) ? (
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.round(progress * 100)}%` }}
                      />
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="menu-card-action"
                    onClick={() => researchItem(item)}
                    disabled={
                      isDone || isInProgress || !affordable || gameOver
                    }
                  >
                    {isDone
                      ? "Researched"
                      : isInProgress
                        ? `Researching — ${turnsLeft} turn${turnsLeft === 1 ? "" : "s"} left`
                        : affordable
                          ? "Research"
                          : "Insufficient knowledge"}
                  </button>
                </article>
              );
            })}
          </div>
        </MenuOverlay>
      ) : null}

      {openMenu === "buildings" ? (
        <MenuOverlay
          eyebrow="Construction"
          title="Buildings"
          subtitle="Choose a structure, then place it on a slot around the campfire."
          resources={resources}
          onClose={() => setOpenMenu(null)}
        >
          <div className="build-layout">
            <aside className="build-palette">
              <h3 className="build-palette-title">Blueprints</h3>
              <p className="build-palette-hint">
                {activeBuildTool
                  ? "Click an empty slot to place."
                  : "Click a blueprint to arm it."}
              </p>
              <div className="build-palette-list">
                {BUILDING_ITEMS.map((item) => {
                  const affordable =
                    resources.food >= item.foodCost &&
                    resources.population >= item.populationCost;
                  const active = activeBuildTool === item.id;
                  const placementsOfType = Object.values(placedBuildings).filter(
                    (entry) => entry.id === item.id,
                  );
                  const doneCount = placementsOfType.filter(
                    (entry) => entry.progress >= item.duration,
                  ).length;
                  const progressCount = placementsOfType.length - doneCount;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`build-blueprint${active ? " active" : ""}${
                        !affordable ? " locked" : ""
                      }`}
                      onClick={() =>
                        setActiveBuildTool(active ? null : item.id)
                      }
                      disabled={gameOver}
                    >
                      <span className="build-blueprint-icon">{item.icon}</span>
                      <span className="build-blueprint-body">
                        <span className="build-blueprint-name">
                          {item.name}
                          {doneCount > 0 ? (
                            <span className="build-blueprint-count">
                              ×{doneCount}
                            </span>
                          ) : null}
                          {progressCount > 0 ? (
                            <span className="build-blueprint-count progress">
                              🔨{progressCount}
                            </span>
                          ) : null}
                        </span>
                        <span className="build-blueprint-costs">
                          {item.foodCost > 0 ? (
                            <span>🌾 {item.foodCost}</span>
                          ) : null}
                          {item.populationCost > 0 ? (
                            <span>👥 {item.populationCost}</span>
                          ) : null}
                          {item.foodCost === 0 && item.populationCost === 0 ? (
                            <span>Free</span>
                          ) : null}
                          <span>⏳ {item.duration}t</span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="build-stage">
              <div className="allocation-panel">
                <div className="allocation-header">
                  <div>
                    <span className="allocation-eyebrow">Labor</span>
                    <h3 className="allocation-title">Population Distribution</h3>
                  </div>
                  <div className="allocation-summary">
                    <span>🔨 build ×{buildMultiplier.toFixed(2)}</span>
                    <span
                      className={netFood >= 0 ? "summary-positive" : "summary-negative"}
                    >
                      🌾 +{foodGain} / -{foodDrain} ({netFood >= 0 ? "+" : ""}
                      {netFood})
                    </span>
                    <span>
                      🛠️{" "}
                      {populationAllocation.maintenance >=
                      MAINTENANCE_STABILITY_THRESHOLD
                        ? "stable pop"
                        : `-${RESOURCE_DRAIN_PER_TURN} pop/turn`}
                    </span>
                  </div>
                </div>
                <div className="allocation-rows">
                  {ALLOCATION_CATEGORIES.map((category) => {
                    const value = populationAllocation[category.id];
                    return (
                      <div className="allocation-row" key={category.id}>
                        <label className="allocation-label">
                          <span className="allocation-icon">
                            {category.icon}
                          </span>
                          <span className="allocation-name">
                            {category.name}
                          </span>
                          <span className="allocation-value">{value}%</span>
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={value}
                          onChange={(e) =>
                            updateAllocation(
                              category.id,
                              Number(e.target.value),
                            )
                          }
                          disabled={gameOver}
                          className="allocation-slider"
                        />
                        <p className="allocation-hint">{category.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div
                className="build-grid"
                style={{
                  gridTemplateColumns: `repeat(${BUILD_GRID_SIZE}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: BUILD_GRID_SIZE * BUILD_GRID_SIZE }).map(
                  (_, index) => {
                    const cellX = index % BUILD_GRID_SIZE;
                    const cellY = Math.floor(index / BUILD_GRID_SIZE);
                    const isCampfire =
                      cellX === CAMPFIRE_CELL && cellY === CAMPFIRE_CELL;
                    if (isCampfire) {
                      return (
                        <div className="build-cell build-campfire" key={index}>
                          <span className="build-campfire-flame">🔥</span>
                          <span className="build-campfire-glow" />
                          <span className="build-campfire-label">Hearth</span>
                        </div>
                      );
                    }
                    const key = `${cellX},${cellY}`;
                    const entry = placedBuildings[key];
                    const placed = entry
                      ? BUILDING_ITEMS.find((b) => b.id === entry.id)
                      : null;
                    const underConstruction =
                      placed && entry.progress < placed.duration;
                    const buildFraction = placed
                      ? Math.min(1, entry.progress / placed.duration)
                      : 0;
                    const turnsRemaining =
                      placed && underConstruction
                        ? buildMultiplier > 0
                          ? Math.ceil(
                              (placed.duration - entry.progress) /
                                buildMultiplier,
                            )
                          : null
                        : 0;
                    const activeItem = activeBuildTool
                      ? BUILDING_ITEMS.find((b) => b.id === activeBuildTool)
                      : null;
                    const canPlace =
                      !!activeItem &&
                      !placed &&
                      !gameOver &&
                      resources.food >= activeItem.foodCost &&
                      resources.population >= activeItem.populationCost;
                    return (
                      <button
                        type="button"
                        key={index}
                        className={`build-cell build-slot${
                          placed ? " filled" : ""
                        }${underConstruction ? " under-construction" : ""}${
                          canPlace ? " placeable" : ""
                        }`}
                        onClick={() => placeBuildingAt(cellX, cellY)}
                        disabled={!!placed || !canPlace}
                        title={
                          placed
                            ? underConstruction
                              ? `${placed.name} — ${
                                  turnsRemaining === null
                                    ? "stalled (no builders)"
                                    : `${turnsRemaining} turn${turnsRemaining === 1 ? "" : "s"} left`
                                }`
                              : placed.name
                            : "Empty slot"
                        }
                      >
                        {placed ? (
                          <>
                            <span className="build-slot-icon">
                              {underConstruction ? "🔨" : placed.icon}
                            </span>
                            <span className="build-slot-name">
                              {underConstruction
                                ? turnsRemaining === null
                                  ? "…"
                                  : `${turnsRemaining}t`
                                : placed.name}
                            </span>
                            {underConstruction ? (
                              <span
                                className="build-slot-progress"
                                style={{
                                  width: `${Math.round(buildFraction * 100)}%`,
                                }}
                              />
                            ) : null}
                          </>
                        ) : (
                          <span className="build-slot-plus">+</span>
                        )}
                      </button>
                    );
                  },
                )}
              </div>
              {activeBuildTool ? (
                <p className="build-stage-hint">
                  Placing{" "}
                  <strong>
                    {
                      BUILDING_ITEMS.find((b) => b.id === activeBuildTool)
                        ?.name
                    }
                  </strong>
                  . Click an empty slot or{" "}
                  <button
                    type="button"
                    className="build-cancel"
                    onClick={() => setActiveBuildTool(null)}
                  >
                    cancel
                  </button>
                  .
                </p>
              ) : (
                <p className="build-stage-hint muted">
                  Warm your people at the hearth. Select a blueprint to begin.
                </p>
              )}
            </div>
          </div>
        </MenuOverlay>
      ) : null}

      {gameOver ? (
        <div className="game-over-overlay" role="dialog" aria-modal="true">
          <div className="game-over-panel">
            <span className="game-over-eyebrow">Extinction</span>
            <h2 className="game-over-title">Your tribe has fallen</h2>
            <p className="game-over-body">
              The people starved. Without food, population collapsed to zero on
              turn {turn}.
            </p>
            <div className="game-over-actions">
              <button
                type="button"
                className="end-turn-button"
                onClick={resetGame}
              >
                Try Again
              </button>
              <button
                type="button"
                className="icon-button game-over-regen"
                onClick={regenerateMap}
                title="New map"
              >
                ⟳ New Map
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
