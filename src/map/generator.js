export const terrainTypes = [
  "water",
  "mountain",
  "desert",
  "forest",
  "grassland",
];

export const terrainPalette = {
  water: {
    color: 0x2563eb,
    css: "#2563eb",
  },
  mountain: {
    color: 0x6b7280,
    css: "#6b7280",
  },
  desert: {
    color: 0xeab308,
    css: "#eab308",
  },
  forest: {
    color: 0x15803d,
    css: "#15803d",
  },
  grassland: {
    color: 0x65a30d,
    css: "#65a30d",
  },
};

export const terrainTraits = {
  water: ["dirty", "fish", "flowing south", "cold"],
  mountain: ["rocky", "thin air", "ore veins", "steep ridge"],
  desert: ["dry", "sandy", "sun baked", "windy"],
  forest: ["dense canopy", "wildlife", "mossy", "shaded"],
  grassland: ["open plain", "fertile", "breezy", "grazing"],
};

export const terrainEvents = {
  water: ["sunken boat", "river shrine", "reed camp", "drifting cache"],
  mountain: ["abandoned mine", "stone watchtower", "goat trail", "echo cave"],
  desert: ["buried ruin", "dust caravan", "oasis camp", "glass crater"],
  forest: ["ancient grove", "hunter camp", "fallen idol", "wolf den"],
  grassland: ["nomad camp", "standing stones", "wild herd", "trader wagon"],
};

export const MAP_STORAGE_KEY = "first-tribes-generated-map";

const MAP_GENERATOR_VERSION = 5;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function createTile(x, y, terrain = "grassland") {
  return {
    x,
    y,
    terrain,
    color: terrainPalette[terrain].color,
    traits: [...terrainTraits[terrain]],
    event: null,
  };
}

function applyTerrain(tile, terrain) {
  tile.terrain = terrain;
  tile.color = terrainPalette[terrain].color;
  tile.traits = [...terrainTraits[terrain]];
}

function setTerrain(map, x, y, terrain, overwrite = true) {
  if (!map[y] || !map[y][x]) {
    return;
  }

  if (!overwrite) {
    const current = map[y][x].terrain;
    if (current === "mountain" || current === "water") {
      return;
    }
  }

  applyTerrain(map[y][x], terrain);
}

function paintCircle(map, centerX, centerY, radius, terrain, overwrite = true) {
  for (let y = centerY - radius; y <= centerY + radius; y += 1) {
    for (let x = centerX - radius; x <= centerX + radius; x += 1) {
      const dx = x - centerX;
      const dy = y - centerY;

      if (dx * dx + dy * dy <= radius * radius) {
        setTerrain(map, x, y, terrain, overwrite);
      }
    }
  }
}

function createBaseMap(width, height) {
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => createTile(x, y)),
  );
}

function createEdgePoint(width, height) {
  const edge = randomInt(0, 3);

  switch (edge) {
    case 0:
      return { x: 0, y: randomInt(0, height - 1) };
    case 1:
      return { x: width - 1, y: randomInt(0, height - 1) };
    case 2:
      return { x: randomInt(0, width - 1), y: 0 };
    default:
      return { x: randomInt(0, width - 1), y: height - 1 };
  }
}

function createOppositeEdgePoint(start, width, height) {
  if (start.x === 0) {
    return { x: width - 1, y: randomInt(0, height - 1) };
  }

  if (start.x === width - 1) {
    return { x: 0, y: randomInt(0, height - 1) };
  }

  if (start.y === 0) {
    return { x: randomInt(0, width - 1), y: height - 1 };
  }

  return { x: randomInt(0, width - 1), y: 0 };
}

function createInteriorPoint(width, height, margin = 8) {
  return {
    x: randomInt(margin, width - margin - 1),
    y: randomInt(margin, height - margin - 1),
  };
}

function createPath(start, end, width, height, wobbleChance) {
  const path = [];
  let x = start.x;
  let y = start.y;

  path.push({ x, y });

  while (x !== end.x || y !== end.y) {
    const dx = end.x - x;
    const dy = end.y - y;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const moveHorizontally =
      absDx > absDy ? true : absDy > absDx ? false : Math.random() > 0.5;

    if (moveHorizontally && dx !== 0) {
      x += Math.sign(dx);
    } else if (dy !== 0) {
      y += Math.sign(dy);
    } else if (dx !== 0) {
      x += Math.sign(dx);
    }

    if (Math.random() < wobbleChance) {
      if (moveHorizontally) {
        y += randomInt(-1, 1);
      } else {
        x += randomInt(-1, 1);
      }
    }

    x = clamp(x, 0, width - 1);
    y = clamp(y, 0, height - 1);
    path.push({ x, y });
  }

  return path;
}

function paintPath(map, path, thickness, terrain, overwrite = true) {
  const startOffset = -Math.floor((thickness - 1) / 2);
  const endOffset = startOffset + thickness - 1;

  for (let index = 0; index < path.length; index += 1) {
    const point = path[index];
    const previousPoint = path[index - 1] ?? point;
    const nextPoint = path[index + 1] ?? point;
    const deltaX = nextPoint.x - previousPoint.x;
    const deltaY = nextPoint.y - previousPoint.y;
    const spreadHorizontally = Math.abs(deltaY) > Math.abs(deltaX);

    for (let offset = startOffset; offset <= endOffset; offset += 1) {
      const targetX = spreadHorizontally ? point.x + offset : point.x;
      const targetY = spreadHorizontally ? point.y : point.y + offset;
      setTerrain(map, targetX, targetY, terrain, overwrite);
    }
  }
}

function growCluster(map, terrain, centerX, centerY, size, minRadius, maxRadius) {
  let x = centerX;
  let y = centerY;

  for (let i = 0; i < size; i += 1) {
    const radius = randomInt(minRadius, maxRadius);
    paintCircle(map, x, y, radius, terrain, false);

    x = clamp(x + randomInt(-6, 6), 0, map[0].length - 1);
    y = clamp(y + randomInt(-6, 6), 0, map.length - 1);
  }
}

function addBiomeClusters(map, width, height) {
  const biomeConfigs = [
    { terrain: "forest", clusters: randomInt(5, 8), size: randomInt(8, 14) },
    { terrain: "desert", clusters: randomInt(4, 7), size: randomInt(9, 15) },
  ];

  for (const config of biomeConfigs) {
    for (let i = 0; i < config.clusters; i += 1) {
      const centerX = randomInt(8, width - 9);
      const centerY = randomInt(8, height - 9);
      growCluster(map, config.terrain, centerX, centerY, config.size, 2, 5);
    }
  }
}

function addMountainRanges(map, width, height) {
  const rangeCount = randomInt(2, 4);

  for (let i = 0; i < rangeCount; i += 1) {
    const start = createInteriorPoint(width, height, 6);
    let end = createInteriorPoint(width, height, 6);

    while (Math.abs(start.x - end.x) + Math.abs(start.y - end.y) < 18) {
      end = createInteriorPoint(width, height, 6);
    }

    const path = createPath(start, end, width, height, 0.28);
    const thickness = randomInt(2, 5);
    paintPath(map, path, thickness, "mountain");
  }
}

function addRivers(map, width, height) {
  const riverCount = randomInt(1, 3);

  for (let i = 0; i < riverCount; i += 1) {
    const start = createEdgePoint(width, height);
    const end = createOppositeEdgePoint(start, width, height);
    const path = createPath(start, end, width, height, 0.4);
    const thickness = randomInt(2, 3);
    paintPath(map, path, thickness, "water");
  }
}

function addTileEvents(map, width, height) {
  const eventCount = randomInt(15, 20);
  const usedTiles = new Set();
  let placed = 0;

  while (placed < eventCount) {
    const x = randomInt(0, width - 1);
    const y = randomInt(0, height - 1);
    const key = `${x},${y}`;

    if (usedTiles.has(key)) {
      continue;
    }

    const tile = map[y]?.[x];

    if (!tile) {
      continue;
    }

    const eventNames = terrainEvents[tile.terrain];
    const eventName = eventNames[randomInt(0, eventNames.length - 1)];

    tile.event = {
      name: eventName,
      marker: "!",
      color: "#f8fafc",
    };

    usedTiles.add(key);
    placed += 1;
  }
}

export function createGridMap(width = 100, height = 100) {
  const map = createBaseMap(width, height);

  addBiomeClusters(map, width, height);
  addMountainRanges(map, width, height);
  addRivers(map, width, height);
  addTileEvents(map, width, height);

  return map;
}

function isValidStoredMap(map, width, height) {
  return (
    Array.isArray(map) &&
    map.length === height &&
    map.every(
      (row) =>
        Array.isArray(row) &&
        row.length === width &&
        row.every(
          (tile) =>
            tile &&
            typeof tile.x === "number" &&
            typeof tile.y === "number" &&
            terrainTypes.includes(tile.terrain) &&
            typeof tile.color === "number" &&
            Array.isArray(tile.traits) &&
            tile.traits.length === 4 &&
            (tile.event === null ||
              (typeof tile.event.name === "string" &&
                typeof tile.event.marker === "string" &&
                typeof tile.event.color === "string")),
        ),
    )
  );
}

export function loadStoredMap(width = 100, height = 100) {
  if (typeof window === "undefined") {
    return null;
  }

  const savedMap = window.localStorage.getItem(MAP_STORAGE_KEY);

  if (!savedMap) {
    return null;
  }

  try {
    const parsedMap = JSON.parse(savedMap);

    if (
      parsedMap?.version !== MAP_GENERATOR_VERSION ||
      parsedMap?.width !== width ||
      parsedMap?.height !== height ||
      !isValidStoredMap(parsedMap.tiles, width, height)
    ) {
      return null;
    }

    return parsedMap.tiles;
  } catch {
    return null;
  }
}

export function saveMap(map) {
  if (typeof window === "undefined") {
    return;
  }

  const height = map.length;
  const width = map[0]?.length ?? 0;

  window.localStorage.setItem(
    MAP_STORAGE_KEY,
    JSON.stringify({
      version: MAP_GENERATOR_VERSION,
      width,
      height,
      tiles: map,
    }),
  );
}

export function getOrCreateMap(width = 100, height = 100, forceNew = false) {
  if (!forceNew) {
    const existingMap = loadStoredMap(width, height);

    if (existingMap) {
      return existingMap;
    }
  }

  const newMap = createGridMap(width, height);
  saveMap(newMap);
  return newMap;
}
