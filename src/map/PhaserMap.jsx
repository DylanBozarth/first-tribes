import { useEffect, useRef } from "react";
import { getOrCreateMap } from "./generator";

const GRID_WIDTH = 100;
const GRID_HEIGHT = 100;
const TILE_SIZE = 8;

const SEASON_TINT = {
  spring: { color: 0x6ee7b7, amount: 0.14 },
  summer: { color: 0xfde047, amount: 0.06 },
  fall: { color: 0xea580c, amount: 0.28 },
  winter: { color: 0xe2e8f0, amount: 0.55 },
};

function blendColor(color, target, amount) {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const tr = (target >> 16) & 0xff;
  const tg = (target >> 8) & 0xff;
  const tb = target & 0xff;
  const nr = Math.round(r * (1 - amount) + tr * amount);
  const ng = Math.round(g * (1 - amount) + tg * amount);
  const nb = Math.round(b * (1 - amount) + tb * amount);
  return (nr << 16) | (ng << 8) | nb;
}

function seasonalColor(color, season) {
  const tint = SEASON_TINT[season];
  if (!tint) {
    return color;
  }
  return blendColor(color, tint.color, tint.amount);
}

function isWaterTile(tile) {
  return tile.terrain === "water";
}

export default function PhaserMap({
  mapVersion,
  onTileSelect,
  playerTile,
  season = "summer",
}) {
  const containerRef = useRef(null);
  const gameRef = useRef(null);
  const playerGraphicsRef = useRef(null);
  const terrainGraphicsRef = useRef(null);
  const mapDataRef = useRef(null);
  const seasonRef = useRef(season);
  const phaserRef = useRef(null);

  seasonRef.current = season;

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

          const drawTerrain = (activeSeason) => {
            graphics.clear();
            const isWinter = activeSeason === "winter";
            for (const row of map) {
              for (const tile of row) {
                const baseColor = isWaterTile(tile) && isWinter
                  ? 0x94a3b8
                  : tile.color;
                const color = isWaterTile(tile) && isWinter
                  ? blendColor(baseColor, 0xe2e8f0, 0.5)
                  : seasonalColor(baseColor, activeSeason);
                graphics.fillStyle(color, 1);
                graphics.fillRect(
                  tile.x * TILE_SIZE,
                  tile.y * TILE_SIZE,
                  TILE_SIZE,
                  TILE_SIZE,
                );
              }
            }
          };

          this.redrawTerrain = drawTerrain;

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

          drawTerrain(seasonRef.current);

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
    const game = gameRef.current;
    if (!game) {
      return;
    }
    const scene = game.scene.getScene("map-scene");
    if (scene?.redrawTerrain) {
      scene.redrawTerrain(season);
    }
  }, [season]);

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
