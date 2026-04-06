import { useState } from "react";
import PhaserMap from "./map/PhaserMap";
import { terrainPalette, terrainTypes } from "./map/generator";

export default function App() {
  const [mapVersion, setMapVersion] = useState(0);
  const [selectedTile, setSelectedTile] = useState(null);

  return (
    <main className="app-shell">
      <section className="map-layout">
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
            onClick={() => setMapVersion((current) => current + 1)}
          >
            Generate New Map
          </button>
        </div>

        <div className="map-content">
          <div className="map-stage">
            <PhaserMap mapVersion={mapVersion} onTileSelect={setSelectedTile} />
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
