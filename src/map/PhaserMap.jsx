import { useEffect, useRef } from "react";
import { getOrCreateMap } from "./generator";

const GRID_WIDTH = 100;
const GRID_HEIGHT = 100;
const TILE_SIZE = 8;

function isWaterTile(tile) {
  return tile.terrain === "water";
}

export default function PhaserMap({ mapVersion, onTileSelect, playerTile }) {
  const containerRef = useRef(null);
  const gameRef = useRef(null);
  const playerGraphicsRef = useRef(null);
  const terrainGraphicsRef = useRef(null);
  const mapDataRef = useRef(null);
  const phaserRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    async function loadGame() {
      const Phaser = (await import("phaser")).default;
      phaserRef.current = Phaser;

      class MapScene extends Phaser.Scene {
        constructor() {
          super("map-scene");
        }

        create() {
          const map = getOrCreateMap(GRID_WIDTH, GRID_HEIGHT, mapVersion > 0);
          mapDataRef.current = map;

          const graphics = this.add.graphics();
          terrainGraphicsRef.current = graphics;
          const gridGraphics = this.add.graphics();
          const eventGraphics = this.add.graphics();
          const selectedGraphics = this.add.graphics();
          const playerGraphics = this.add.graphics();

          playerGraphicsRef.current = playerGraphics;

          const drawTerrain = () => {
            graphics.clear();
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
          };

          const drawPlayer = (tilePosition) => {
            playerGraphics.clear();
            playerGraphics.fillStyle(0xf97316, 1);
            playerGraphics.fillCircle(
              tilePosition.x * TILE_SIZE + TILE_SIZE / 2,
              tilePosition.y * TILE_SIZE + TILE_SIZE / 2,
              3,
            );
            playerGraphics.lineStyle(1, 0xffedd5, 0.95);
            playerGraphics.strokeCircle(
              tilePosition.x * TILE_SIZE + TILE_SIZE / 2,
              tilePosition.y * TILE_SIZE + TILE_SIZE / 2,
              3,
            );
          };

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

          drawTerrain();

          for (const row of map) {
            for (const tile of row) {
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

          drawPlayer(playerTile);

          this.input.on("pointerdown", selectTile);
          selectTile({ x: TILE_SIZE / 2, y: TILE_SIZE / 2 });
        }
      }

      if (!isMounted || !containerRef.current) {
        return;
      }

      gameRef.current = new Phaser.Game({
        type: Phaser.AUTO,
        parent: containerRef.current,
        width: GRID_WIDTH * TILE_SIZE,
        height: GRID_HEIGHT * TILE_SIZE,
        backgroundColor: "#0b1120",
        scene: MapScene,
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH,
          parent: containerRef.current,
          expandParent: false,
        },
      });
    }

    const handleResize = () => {
      gameRef.current?.scale.refresh();
    };

    window.addEventListener("resize", handleResize);

    let resizeObserver;
    if (containerRef.current && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(containerRef.current);
    }

    if (containerRef.current) {
      loadGame();
    }

    return () => {
      isMounted = false;
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
      playerGraphicsRef.current = null;
      terrainGraphicsRef.current = null;
      mapDataRef.current = null;
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, [mapVersion]);

  useEffect(() => {
    const playerGraphics = playerGraphicsRef.current;

    if (!playerGraphics) {
      return;
    }

    playerGraphics.clear();
    playerGraphics.fillStyle(0xf97316, 1);
    playerGraphics.fillCircle(
      playerTile.x * TILE_SIZE + TILE_SIZE / 2,
      playerTile.y * TILE_SIZE + TILE_SIZE / 2,
      3,
    );
    playerGraphics.lineStyle(1, 0xffedd5, 0.95);
    playerGraphics.strokeCircle(
      playerTile.x * TILE_SIZE + TILE_SIZE / 2,
      playerTile.y * TILE_SIZE + TILE_SIZE / 2,
      3,
    );
  }, [playerTile]);

  return <div className="map-frame" ref={containerRef} />;
}
