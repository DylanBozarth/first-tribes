import { useState } from "react";
import PhaserMap from "./map/PhaserMap";
import Landscape from "./views/Landscape";
import {
  getOrCreateMap,
  saveMap,
  terrainPalette,
  terrainTypes,
} from "./map/generator";
import {
  NEED_DEFS,
  NEED_MAX,
  STAT_DEFS,
  STAT_MIN,
  STAT_MAX,
  STAT_POINT_POOL,
  adjustNeeds,
  createCharacter,
  defaultStats,
  getNeed,
  getStat,
  totalSpent,
} from "./character/character";

const GRID_SIZE = 100;
const HAS_BOAT = false;
const VISION_RADIUS = 6;
const MAP_CENTER = { x: 50, y: 50 };

const VILLAGE_EVENT_HINTS = ["camp", "wagon", "grove", "herd"];

function isVillageTile(tile) {
  const name = tile?.event?.name?.toLowerCase?.();
  if (!name) {
    return false;
  }
  return VILLAGE_EVENT_HINTS.some((hint) => name.includes(hint));
}

// Build a map with a planted home village and persist it so every re-read
// (PhaserMap mount, Landscape lookup, next session) sees the same home.
function prepareHomeMap(forceNew = false) {
  const map = getOrCreateMap(GRID_SIZE, GRID_SIZE, forceNew);
  const home = findOrPlantHomeVillage(map);
  saveMap(map);
  return {
    map,
    home: home ? { x: home.x, y: home.y } : { ...MAP_CENTER },
  };
}

// Find a nearby village tile the player can call home. Falls back to planting
// one at the closest grassland tile when the map didn't roll a suitable village.
function findOrPlantHomeVillage(map) {
  let nearest = null;
  let nearestDist = Infinity;
  let fallback = null;
  let fallbackDist = Infinity;
  for (const row of map) {
    for (const tile of row) {
      const dist =
        Math.abs(tile.x - MAP_CENTER.x) + Math.abs(tile.y - MAP_CENTER.y);
      if (isVillageTile(tile) && dist < nearestDist) {
        nearest = tile;
        nearestDist = dist;
      }
      if (tile.terrain === "grassland" && dist < fallbackDist) {
        fallback = tile;
        fallbackDist = dist;
      }
    }
  }
  if (nearest) {
    nearest.isHomeVillage = true;
    return nearest;
  }
  if (fallback) {
    fallback.event = {
      name: "home camp",
      marker: "·",
      color: "#f8fafc",
    };
    fallback.isHomeVillage = true;
    return fallback;
  }
  return null;
}

const HOME_VILLAGERS = [
  {
    id: "elder",
    name: "Mira the Elder",
    role: "Elder",
    icon: "🧓",
    color: "#fcd34d",
    x: 200,
    y: 395,
    blurb: "She knew your parents. She'll answer what she can.",
  },
  {
    id: "smith",
    name: "Dros the Smith",
    role: "Smith",
    icon: "🔨",
    color: "#f97316",
    x: 400,
    y: 400,
    blurb: "His hammer is the only clock the village keeps.",
  },
  {
    id: "healer",
    name: "Lin the Healer",
    role: "Healer",
    icon: "🌿",
    color: "#86efac",
    x: 600,
    y: 395,
    blurb: "She mends wounds and quiets fevers with equal patience.",
  },
];


function tilesInRadius(center, radius) {
  const set = new Set();
  const radiusSq = radius * radius;
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (dx * dx + dy * dy > radiusSq) {
        continue;
      }
      const nx = center.x + dx;
      const ny = center.y + dy;
      if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) {
        continue;
      }
      set.add(`${nx},${ny}`);
    }
  }
  return set;
}

const terrainMoveCost = {
  water: Infinity,
  mountain: 4,
  forest: 3,
  desert: 2,
  grassland: 1,
};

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
  const [screen, setScreen] = useState("menu");
  const [mapVersion, setMapVersion] = useState(0);
  const [selectedTile, setSelectedTile] = useState(null);
  const [initialPrep] = useState(() => prepareHomeMap(false));
  const [playerTile, setPlayerTile] = useState(initialPrep.home);
  const [mapTiles, setMapTiles] = useState(initialPrep.map);
  const [exploredTiles, setExploredTiles] = useState(() =>
    tilesInRadius(initialPrep.home, VISION_RADIUS),
  );
  const [character, setCharacter] = useState(null);
  const [draftSex, setDraftSex] = useState("male");
  const [draftStats, setDraftStats] = useState(defaultStats);
  const [playView, setPlayView] = useState("default");
  const [selectedVillager, setSelectedVillager] = useState(null);

  const openCharacterCreator = () => {
    setDraftSex("male");
    setDraftStats(defaultStats());
    setScreen("create");
  };

  const confirmCharacter = () => {
    const { map, home } = prepareHomeMap(true);
    setMapTiles(map);
    setMapVersion((current) => current + 1);
    setCharacter(createCharacter(draftSex, draftStats));
    setSelectedTile(null);
    setSelectedVillager(null);
    setPlayerTile(home);
    setExploredTiles(tilesInRadius(home, VISION_RADIUS));
    setPlayView("default");
    setScreen("play");
  };

  const adjustStat = (id, delta) => {
    setDraftStats((current) => {
      const nextValue = current[id] + delta;
      if (nextValue < STAT_MIN || nextValue > STAT_MAX) {
        return current;
      }
      const projected = { ...current, [id]: nextValue };
      if (totalSpent(projected) > STAT_POINT_POOL) {
        return current;
      }
      return projected;
    });
  };

  const resetDraftStats = () => {
    setDraftStats(defaultStats());
  };

  const returnToMenu = () => {
    setScreen("menu");
  };

  if (screen === "create") {
    const spent = totalSpent(draftStats);
    const remaining = STAT_POINT_POOL - spent;
    return (
      <main className="menu-shell">
        <div className="creator">
          <header className="creator-header">
            <span className="menu-eyebrow">Character</span>
            <h1 className="main-menu-title">Who are you?</h1>
            <p className="creator-lede">
              Choose your form and shape your talents. {remaining} point
              {remaining === 1 ? "" : "s"} remain.
            </p>
          </header>

          <section className="creator-section">
            <h2 className="creator-section-title">Sex</h2>
            <div className="creator-sex-row">
              {[
                { id: "male", label: "Male", icon: "♂" },
                { id: "female", label: "Female", icon: "♀" },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`creator-sex-button${
                    draftSex === option.id ? " active" : ""
                  }`}
                  onClick={() => setDraftSex(option.id)}
                >
                  <span className="creator-sex-icon">{option.icon}</span>
                  <span className="creator-sex-label">{option.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="creator-section">
            <div className="creator-section-head">
              <h2 className="creator-section-title">Attributes</h2>
              <div className="creator-pool">
                <span className="creator-pool-label">Points left</span>
                <span className="creator-pool-value">{remaining}</span>
              </div>
            </div>
            <ul className="creator-stat-list">
              {STAT_DEFS.map((def) => {
                const value = draftStats[def.id];
                const canIncrease = value < STAT_MAX && remaining > 0;
                const canDecrease = value > STAT_MIN;
                return (
                  <li key={def.id} className="creator-stat-row">
                    <div className="creator-stat-head">
                      <span className="creator-stat-icon">{def.icon}</span>
                      <div className="creator-stat-text">
                        <span className="creator-stat-name">{def.name}</span>
                        <span className="creator-stat-description">
                          {def.description}
                        </span>
                      </div>
                    </div>
                    <div className="creator-stat-controls">
                      <button
                        type="button"
                        className="creator-stat-button"
                        onClick={() => adjustStat(def.id, -1)}
                        disabled={!canDecrease}
                        aria-label={`Decrease ${def.name}`}
                      >
                        −
                      </button>
                      <span className="creator-stat-value">{value}</span>
                      <button
                        type="button"
                        className="creator-stat-button"
                        onClick={() => adjustStat(def.id, 1)}
                        disabled={!canIncrease}
                        aria-label={`Increase ${def.name}`}
                      >
                        +
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <footer className="creator-footer">
            <button
              type="button"
              className="main-menu-button"
              onClick={returnToMenu}
            >
              Back
            </button>
            <button
              type="button"
              className="main-menu-button"
              onClick={resetDraftStats}
            >
              Reset
            </button>
            <button
              type="button"
              className="main-menu-button primary"
              onClick={confirmCharacter}
            >
              Begin Journey
            </button>
          </footer>
        </div>
      </main>
    );
  }

  if (screen === "menu") {
    return (
      <main className="menu-shell">
        <div className="main-menu">
          <div className="main-menu-brand">
            <span className="brand-mark">◆</span>
            <h1 className="main-menu-title">First Tribes</h1>
            <p className="main-menu-subtitle">A wanderer's world</p>
          </div>
          <div className="main-menu-buttons">
            <button
              type="button"
              className="main-menu-button primary"
              onClick={openCharacterCreator}
            >
              New Game
            </button>
            <button
              type="button"
              className="main-menu-button"
              disabled
              title="Not implemented yet"
            >
              Load Game
            </button>
          </div>
        </div>
      </main>
    );
  }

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
  const canMove = selectedTile && selectedDistance > 0 && !crossesWater;

  const regenerateMap = () => {
    const { map, home } = prepareHomeMap(true);
    setMapTiles(map);
    setMapVersion((current) => current + 1);
    setSelectedTile(null);
    setSelectedVillager(null);
    setPlayerTile(home);
    setExploredTiles(tilesInRadius(home, VISION_RADIUS));
  };

  const moveToSelectedTile = () => {
    if (!canMove) {
      return;
    }
    const next = { x: selectedTile.x, y: selectedTile.y };
    setPlayerTile(next);
    setExploredTiles((current) => {
      const merged = new Set(current);
      for (const key of tilesInRadius(next, VISION_RADIUS)) {
        merged.add(key);
      }
      return merged;
    });
    // Drain needs in proportion to how hard the journey was.
    setCharacter((current) =>
      current
        ? adjustNeeds(current, {
            hunger: -Math.ceil(selectedMoveCost * 0.6),
            thirst: -Math.ceil(selectedMoveCost * 0.8),
            fatigue: -Math.ceil(selectedMoveCost * 1.0),
          })
        : current,
    );
  };

  const mapOpen = playView === "map";
  const toggleMap = () => {
    setPlayView((current) => (current === "map" ? "default" : "map"));
  };

  return (
    <main className="game-shell">
      {playView === "default" ? (
        <div className="default-view">
          <Landscape
            tile={mapTiles[playerTile.y]?.[playerTile.x]}
            villagers={
              mapTiles[playerTile.y]?.[playerTile.x]?.isHomeVillage
                ? HOME_VILLAGERS
                : null
            }
            onVillagerClick={setSelectedVillager}
            selectedVillagerId={selectedVillager?.id ?? null}
          />
          {selectedVillager ? (
            <aside className="hud villager-panel">
              <header className="villager-panel-head">
                <span
                  className="villager-panel-icon"
                  style={{ color: selectedVillager.color }}
                >
                  {selectedVillager.icon}
                </span>
                <div>
                  <h2 className="villager-panel-name">
                    {selectedVillager.name}
                  </h2>
                  <span className="villager-panel-role">
                    {selectedVillager.role}
                  </span>
                </div>
                <button
                  type="button"
                  className="villager-panel-close"
                  onClick={() => setSelectedVillager(null)}
                  aria-label="Close"
                >
                  ✕
                </button>
              </header>
              <p className="villager-panel-blurb">{selectedVillager.blurb}</p>
            </aside>
          ) : null}
        </div>
      ) : null}

      <div
        className="map-stage"
        style={{ display: mapOpen ? "block" : "none" }}
      >
        <PhaserMap
          mapVersion={mapVersion}
          onTileSelect={setSelectedTile}
          playerTile={playerTile}
          exploredTiles={exploredTiles}
          visionRadius={VISION_RADIUS}
        />
      </div>

      <div className="hud hud-top">
        <div className="hud-brand">
          <span className="brand-mark">◆</span>
          <div className="brand-text">
            <span className="brand-title">First Tribes</span>
            <span className="brand-sub">
              {playerTile.x}, {playerTile.y}
            </span>
          </div>
        </div>

        {character ? (
          <div className="hud-character">
            <div className="hud-stats">
              <span className="hud-stats-sex" title={character.sex}>
                {character.sex === "female" ? "♀" : "♂"}
              </span>
              {STAT_DEFS.map((def) => {
                const value = getStat(character, def.id);
                return (
                  <span
                    key={def.id}
                    className="hud-stat"
                    title={`${def.name}: ${value}`}
                  >
                    <span className="hud-stat-icon">{def.icon}</span>
                    <span className="hud-stat-value">{value}</span>
                  </span>
                );
              })}
            </div>
            <div className="hud-needs">
              {NEED_DEFS.map((def) => {
                const value = getNeed(character, def.id);
                const pct = (value / NEED_MAX) * 100;
                const low = value < 25;
                return (
                  <div
                    key={def.id}
                    className={`hud-need${low ? " hud-need-low" : ""}`}
                    title={`${def.name}: ${value}/${NEED_MAX}`}
                  >
                    <span className="hud-need-icon">{def.icon}</span>
                    <div className="hud-need-bar">
                      <div
                        className="hud-need-fill"
                        style={{
                          width: `${pct}%`,
                          background: def.tone,
                        }}
                      />
                    </div>
                    <span className="hud-need-value">{value}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="hud-actions">
          <button
            className={`icon-button${mapOpen ? " active" : ""}`}
            type="button"
            onClick={toggleMap}
            title={mapOpen ? "Close map" : "Open map"}
          >
            🗺
          </button>
          {mapOpen ? (
            <button
              className="icon-button"
              type="button"
              onClick={regenerateMap}
              title="Generate new map"
            >
              ⟳
            </button>
          ) : null}
          <button
            className="icon-button"
            type="button"
            onClick={returnToMenu}
            title="Back to main menu"
          >
            ☰
          </button>
        </div>
      </div>

      {mapOpen ? (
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
              Move Here
            </button>
            {!canMove ? (
              <p className="move-note">
                {crossesWater
                  ? "Route crosses water — no boat available."
                  : selectedDistance === 0
                    ? "Already here."
                    : "Pick a different tile."}
              </p>
            ) : null}
          </>
        ) : (
          <p className="tile-empty">
            Click a tile to inspect its terrain and plan a move.
          </p>
        )}
      </aside>
      ) : null}
    </main>
  );
}
