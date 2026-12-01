import { useEffect, useState } from "react";
import PhaserMap from "./map/PhaserMap";
import { getOrCreateMap, terrainPalette, terrainTypes } from "./map/generator";
import {
  STAT_DEFS,
  STAT_MIN,
  STAT_MAX,
  STAT_POINT_POOL,
  createCharacter,
  defaultStats,
  getStat,
  totalSpent,
} from "./character/character";

const GRID_SIZE = 100;
const HAS_BOAT = false;
const VISION_RADIUS = 6;
const START_POSITION = { x: 50, y: 50 };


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
  const [playerTile, setPlayerTile] = useState(START_POSITION);
  const [mapTiles, setMapTiles] = useState(() =>
    getOrCreateMap(GRID_SIZE, GRID_SIZE),
  );
  const [exploredTiles, setExploredTiles] = useState(() =>
    tilesInRadius(START_POSITION, VISION_RADIUS),
  );
  const [character, setCharacter] = useState(null);
  const [draftSex, setDraftSex] = useState("male");
  const [draftStats, setDraftStats] = useState(defaultStats);

  useEffect(() => {
    setMapTiles(getOrCreateMap(GRID_SIZE, GRID_SIZE, mapVersion > 0));
  }, [mapVersion]);

  const openCharacterCreator = () => {
    setDraftSex("male");
    setDraftStats(defaultStats());
    setScreen("create");
  };

  const confirmCharacter = () => {
    setCharacter(createCharacter(draftSex, draftStats));
    setSelectedTile(null);
    setPlayerTile(START_POSITION);
    setExploredTiles(tilesInRadius(START_POSITION, VISION_RADIUS));
    setMapVersion((current) => current + 1);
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
    setMapVersion((current) => current + 1);
    setSelectedTile(null);
    setPlayerTile(START_POSITION);
    setExploredTiles(tilesInRadius(START_POSITION, VISION_RADIUS));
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
  };

  return (
    <main className="game-shell">
      <div className="map-stage">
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
        ) : null}

        <div className="hud-actions">
          <button
            className="icon-button"
            type="button"
            onClick={regenerateMap}
            title="Generate new map"
          >
            ⟳
          </button>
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

      
    </main>
  );
}
