import { useEffect, useRef } from "react";
import { getOrCreateMap } from "./generator";

const GRID_WIDTH = 100;
const GRID_HEIGHT = 100;
const TILE_SIZE = 8;

export default function PhaserMap({ mapVersion }) {
  const containerRef = useRef(null);

  useEffect(() => {
    let game;
    let isMounted = true;

    async function loadGame() {
      const Phaser = (await import("phaser")).default;

      class MapScene extends Phaser.Scene {
        constructor() {
          super("map-scene");
        }

        create() {
          const map = getOrCreateMap(GRID_WIDTH, GRID_HEIGHT, mapVersion > 0);
          const graphics = this.add.graphics();

          for (const row of map) {
            for (const tile of row) {
              graphics.fillStyle(tile.color, 1);
              graphics.fillRect(
                tile.x * TILE_SIZE,
                tile.y * TILE_SIZE,
                TILE_SIZE,
                TILE_SIZE,
              );
            }
          }
        }
      }

      if (!isMounted || !containerRef.current) {
        return;
      }

      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: containerRef.current,
        width: GRID_WIDTH * TILE_SIZE,
        height: GRID_HEIGHT * TILE_SIZE,
        backgroundColor: "#0f172a",
        scene: MapScene,
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH,
        },
      });
    }

    if (containerRef.current) {
      loadGame();
    }

    return () => {
      isMounted = false;
      game?.destroy(true);
    };
  }, [mapVersion]);

  return <div className="map-frame" ref={containerRef} />;
}
