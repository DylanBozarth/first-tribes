import { useState } from "react";
import PhaserMap from "./map/PhaserMap";
import { terrainPalette, terrainTypes } from "./map/generator";

export default function App() {
  const [mapVersion, setMapVersion] = useState(0);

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

        <PhaserMap mapVersion={mapVersion} />
      </section>
    </main>
  );
}
