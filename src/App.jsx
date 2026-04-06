import { useEffect, useState } from "react";
import PhaserMap from "./map/PhaserMap";
import { getOrCreateMap, terrainPalette, terrainTypes } from "./map/generator";

const BASE_MOVES_PER_TURN = 5;
const MOVEMENT_TEST_MULTIPLIER = 10;
const MOVES_PER_TURN = BASE_MOVES_PER_TURN * MOVEMENT_TEST_MULTIPLIER;
const HAS_BOAT = false;
const GRID_SIZE = 100;
const RESOURCE_DRAIN_PER_TURN = 1;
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
  const [mapVersion, setMapVersion] = useState(0);
  const [selectedTile, setSelectedTile] = useState(null);
  const [playerTile, setPlayerTile] = useState({ x: 50, y: 50 });
  const [turn, setTurn] = useState(1);
  const [movesLeft, setMovesLeft] = useState(MOVES_PER_TURN);
  const [mapTiles, setMapTiles] = useState(() => getOrCreateMap(GRID_SIZE, GRID_SIZE));
  const [resources, setResources] = useState({
    food: 180,
    population: 42,
    knowledge: 12,
  });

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
    selectedTile &&
    selectedDistance > 0 &&
    !crossesWater &&
    selectedMoveCost <= movesLeft;

  const regenerateMap = () => {
    setMapVersion((current) => current + 1);
    setSelectedTile(null);
    setPlayerTile({ x: 50, y: 50 });
    setTurn(1);
    setMovesLeft(MOVES_PER_TURN);
    setResources({
      food: 180,
      population: 42,
      knowledge: 12,
    });
  };

  const endTurn = () => {
    setTurn((current) => current + 1);
    setMovesLeft(MOVES_PER_TURN);
    setResources((current) => ({
      food: Math.max(0, current.food - RESOURCE_DRAIN_PER_TURN),
      population: Math.max(0, current.population - RESOURCE_DRAIN_PER_TURN),
      knowledge: Math.max(0, current.knowledge - RESOURCE_DRAIN_PER_TURN),
    }));
  };

  const moveToSelectedTile = () => {
    if (!canMove) {
      return;
    }

    setPlayerTile({ x: selectedTile.x, y: selectedTile.y });
    setMovesLeft((current) => current - selectedMoveCost);
  };

  return (
    <main className="app-shell">
      <section className="map-layout">
        <div className="resource-bar">
          <div className="resource-card">
            <span className="resource-label">Food</span>
            <strong className="resource-value">{resources.food}</strong>
            <span className="resource-rate">-{RESOURCE_DRAIN_PER_TURN}/turn</span>
          </div>
          <div className="resource-card">
            <span className="resource-label">Population</span>
            <strong className="resource-value">{resources.population}</strong>
            <span className="resource-rate">-{RESOURCE_DRAIN_PER_TURN}/turn</span>
          </div>
          <div className="resource-card">
            <span className="resource-label">Knowledge</span>
            <strong className="resource-value">{resources.knowledge}</strong>
            <span className="resource-rate">-{RESOURCE_DRAIN_PER_TURN}/turn</span>
          </div>
        </div>

        <div className="turn-bar">
          <div className="turn-stats">
            <span className="turn-pill">Turn {turn}</span>
            <span className="turn-pill">Moves Left {movesLeft}</span>
          </div>
          <button className="end-turn-button" type="button" onClick={endTurn}>
            End Turn
          </button>
        </div>

        <header className="map-header">
          <p className="eyebrow">Map Generator</p>
          <h1>100 x 100 Terrain Grid</h1>
          <p className="hero-text">
            A Phaser-rendered map with five terrain types: water, mountain,
            desert, forest, and grassland.
          </p>
        </header>

        <div className="map-toolbar">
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

          <button
            className="generate-button"
            type="button"
            onClick={regenerateMap}
          >
            Generate New Map
          </button>
        </div>

        <div className="map-content">
          <div className="map-stage">
            <PhaserMap
              mapVersion={mapVersion}
              onTileSelect={setSelectedTile}
              playerTile={playerTile}
            />
          </div>

          <aside className="tile-panel">
            <div className="tile-panel-header">
              <h2>Selected Tile</h2>
              {selectedTile ? (
                <span className="tile-coords">
                  x: {selectedTile.x}, y: {selectedTile.y}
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
                <div className="traits-list">
                  {selectedTile.traits.map((trait) => (
                    <span className="trait-chip" key={trait}>
                      {trait}
                    </span>
                  ))}
                </div>
                <div className="event-row">
                  <span className="event-label">Event</span>
                  <span className="event-value">
                    {selectedTile.event ? selectedTile.event.name : "None"}
                  </span>
                </div>
                <div className="event-row">
                  <span className="event-label">Player</span>
                  <span className="event-value">
                    at {playerTile.x}, {playerTile.y}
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
                      : `${selectedMoveCost} point${
                          selectedMoveCost === 1 ? "" : "s"
                        }`}
                  </span>
                </div>
                <button
                  className="move-button"
                  type="button"
                  onClick={moveToSelectedTile}
                  disabled={!canMove}
                >
                  Move To
                </button>
                {!canMove ? (
                  <p className="move-note">
                    {crossesWater
                      ? "This route crosses water, and you do not have a boat."
                      : selectedDistance === 0
                        ? "Select a different tile to move."
                        : `This move costs ${selectedMoveCost} points, and you have ${movesLeft} left this turn.`}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="tile-empty">
                Click a square to inspect its terrain and traits.
              </p>
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}
