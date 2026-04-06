import { useEffect, useRef } from "react";
import { getOrCreateMap } from "./generator";

const GRID_WIDTH = 100;
const GRID_HEIGHT = 100;
const TILE_SIZE = 8;

export default function PhaserMap({ mapVersion, onTileSelect }) {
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
          const gridGraphics = this.add.graphics();
          const eventGraphics = this.add.graphics();
          const selectedGraphics = this.add.graphics();

          const selectTile = (pointer) => {
            const tileX = Math.floor(pointer.x / TILE_SIZE);
            const tileY = Math.floor(pointer.y / TILE_SIZE);
            const tile = map[tileY]?.[tileX];

            if (!tile) {
              return;
            }

            selectedGraphics.clear();
            selectedGraphics.lineStyle(1, 0xf8fafc, 0.95);
            selectedGraphics.strokeRect(
              tile.x * TILE_SIZE,
              tile.y * TILE_SIZE,
              TILE_SIZE,
              TILE_SIZE,
            );

            onTileSelect?.(tile);
          };

          for (const row of map) {
            for (const tile of row) {
              graphics.fillStyle(tile.color, 1);
              graphics.fillRect(
                tile.x * TILE_SIZE,
                tile.y * TILE_SIZE,
                TILE_SIZE,
                TILE_SIZE,
              );

              if (tile.event) {
                eventGraphics.fillStyle(0x111827, 0.95);
                eventGraphics.fillCircle(
                  tile.x * TILE_SIZE + TILE_SIZE / 2,
                  tile.y * TILE_SIZE + TILE_SIZE / 2,
                  2,
                );
                eventGraphics.lineStyle(1, 0xf8fafc, 0.85);
                eventGraphics.strokeCircle(
                  tile.x * TILE_SIZE + TILE_SIZE / 2,
                  tile.y * TILE_SIZE + TILE_SIZE / 2,
                  2,
                );
              }
            }
          }

          gridGraphics.lineStyle(1, 0x0f172a, 0.45);

          for (let x = 0; x <= GRID_WIDTH; x += 1) {
            gridGraphics.lineBetween(
              x * TILE_SIZE,
              0,
              x * TILE_SIZE,
              GRID_HEIGHT * TILE_SIZE,
            );
          }

          for (let y = 0; y <= GRID_HEIGHT; y += 1) {
            gridGraphics.lineBetween(
              0,
              y * TILE_SIZE,
              GRID_WIDTH * TILE_SIZE,
              y * TILE_SIZE,
            );
          }

          this.input.on("pointerdown", selectTile);
          this.input.on("pointermove", (pointer) => {
            if (pointer.isDown) {
              selectTile(pointer);
            }
          });

          selectTile({ x: TILE_SIZE / 2, y: TILE_SIZE / 2 });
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
