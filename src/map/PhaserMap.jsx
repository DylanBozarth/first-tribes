import { useEffect, useRef } from "react";
import { getOrCreateMap } from "./generator";

const GRID_WIDTH = 100;
const GRID_HEIGHT = 100;
const TILE_SIZE = 8;

function isWaterTile(tile) {
  return tile.terrain === "water";
}

export default function PhaserMap({
  mapVersion,
  onTileSelect,
  playerTile,
  exploredTiles,
  visionRadius = 6,
}) {
  const containerRef = useRef(null);
  const gameRef = useRef(null);
  const playerGraphicsRef = useRef(null);
  const terrainGraphicsRef = useRef(null);
  const fogGraphicsRef = useRef(null);
  const mapDataRef = useRef(null);
  const phaserRef = useRef(null);
  const exploredRef = useRef(exploredTiles);
  const playerTileRef = useRef(playerTile);
  const visionRadiusRef = useRef(visionRadius);

  exploredRef.current = exploredTiles;
  playerTileRef.current = playerTile;
  visionRadiusRef.current = visionRadius;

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
          // Always read the saved map — regeneration is owned by the app
          // layer, which plants the home village before saving. If we forced
          // a new map here, Phaser would overwrite the saved map and lose it.
          const map = getOrCreateMap(GRID_WIDTH, GRID_HEIGHT, false);
          mapDataRef.current = map;

          const graphics = this.add.graphics();
          terrainGraphicsRef.current = graphics;
          const eventGraphics = this.add.graphics();
          const fogGraphics = this.add.graphics();
          const selectedGraphics = this.add.graphics();
          const playerGraphics = this.add.graphics();

          playerGraphicsRef.current = playerGraphics;
          fogGraphicsRef.current = fogGraphics;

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

          const drawEvents = () => {
            eventGraphics.clear();
            const explored = exploredRef.current;
            if (!explored) {
              return;
            }
            for (const row of map) {
              for (const tile of row) {
                if (!tile.event) {
                  continue;
                }
                if (!explored.has(`${tile.x},${tile.y}`)) {
                  continue;
                }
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
          };

          const drawFog = () => {
            fogGraphics.clear();
            const explored = exploredRef.current;
            const player = playerTileRef.current;
            const radius = visionRadiusRef.current;
            const radiusSq = radius * radius;
            for (let y = 0; y < GRID_HEIGHT; y += 1) {
              for (let x = 0; x < GRID_WIDTH; x += 1) {
                const dx = x - player.x;
                const dy = y - player.y;
                const inVision = dx * dx + dy * dy <= radiusSq;
                if (inVision) {
                  continue;
                }
                const isExplored = explored?.has(`${x},${y}`);
                const alpha = isExplored ? 0.55 : 1;
                fogGraphics.fillStyle(0x000000, alpha);
                fogGraphics.fillRect(
                  x * TILE_SIZE,
                  y * TILE_SIZE,
                  TILE_SIZE,
                  TILE_SIZE,
                );
              }
            }
          };

          this.redrawEvents = drawEvents;
          this.redrawFog = drawFog;

          drawEvents();
          drawFog();
          drawPlayer(playerTile);

          this.input.on("pointerdown", selectTile);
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

  useEffect(() => {
    const scene = gameRef.current?.scene.getScene("map-scene");
    scene?.redrawFog?.();
    scene?.redrawEvents?.();
  }, [playerTile, exploredTiles, visionRadius]);

  return <div className="map-frame" ref={containerRef} />;
}
