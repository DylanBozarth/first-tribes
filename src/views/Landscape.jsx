// Rough SVG landscape mockups for the default in-game view.
// Each scene is a 16:9 vignette tinted to match the terrain.
//
// Scene picking:
//   - Certain "camp" / "wagon" events read as a village overlay
//   - "ruin" / "watchtower" / "shrine" events read as a city overlay
//   - Water tiles render the river scene
//   - Otherwise the terrain decides

const VILLAGE_EVENT_HINTS = ["camp", "wagon", "grove", "herd"];
const CITY_EVENT_HINTS = ["ruin", "watchtower", "shrine", "crater"];

function pickScene(tile) {
  if (!tile) {
    return "grassland";
  }
  const eventName = tile.event?.name?.toLowerCase?.() ?? "";
  if (eventName) {
    if (CITY_EVENT_HINTS.some((hint) => eventName.includes(hint))) {
      return "city";
    }
    if (VILLAGE_EVENT_HINTS.some((hint) => eventName.includes(hint))) {
      return "village";
    }
  }
  if (tile.terrain === "water") {
    return "river";
  }
  return tile.terrain;
}

const SCENE_META = {
  grassland: {
    name: "Grassland",
    sky: ["#7dd3fc", "#bae6fd"],
    ground: ["#65a30d", "#3f6212"],
    caption: "Wide grass and quiet sky.",
  },
  forest: {
    name: "Forest",
    sky: ["#475569", "#334155"],
    ground: ["#166534", "#14532d"],
    caption: "Trunks close in on every side.",
  },
  mountain: {
    name: "Mountain",
    sky: ["#cbd5e1", "#94a3b8"],
    ground: ["#64748b", "#334155"],
    caption: "Thin cold air. Stone underfoot.",
  },
  desert: {
    name: "Desert",
    sky: ["#fde68a", "#fbbf24"],
    ground: ["#eab308", "#a16207"],
    caption: "Heat shimmers off the sand.",
  },
  river: {
    name: "River",
    sky: ["#7dd3fc", "#38bdf8"],
    ground: ["#1d4ed8", "#1e3a8a"],
    caption: "Running water cuts the land.",
  },
  village: {
    name: "Village",
    sky: ["#fcd34d", "#f59e0b"],
    ground: ["#78350f", "#451a03"],
    caption: "Smoke rising from thatched roofs.",
  },
  city: {
    name: "City",
    sky: ["#64748b", "#475569"],
    ground: ["#334155", "#1e293b"],
    caption: "Walls and towers against the sky.",
  },
};

function Sky({ meta }) {
  return (
    <>
      <defs>
        <linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={meta.sky[0]} />
          <stop offset="100%" stopColor={meta.sky[1]} />
        </linearGradient>
        <linearGradient id="scene-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={meta.ground[0]} />
          <stop offset="100%" stopColor={meta.ground[1]} />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="800" height="300" fill="url(#scene-sky)" />
      <rect x="0" y="300" width="800" height="150" fill="url(#scene-ground)" />
    </>
  );
}

function SunOrMoon({ cx, cy, r, color }) {
  return <circle cx={cx} cy={cy} r={r} fill={color} opacity="0.85" />;
}

function Grassland({ meta }) {
  return (
    <>
      <Sky meta={meta} />
      <SunOrMoon cx={640} cy={90} r={40} color="#fde68a" />
      <path
        d="M0 320 Q200 280 400 310 T800 300 L800 450 L0 450 Z"
        fill="#4d7c0f"
        opacity="0.9"
      />
      <path
        d="M0 360 Q250 340 500 360 T800 350 L800 450 L0 450 Z"
        fill="#365314"
        opacity="0.9"
      />
      {[80, 220, 360, 500, 640, 740].map((x) => (
        <g key={x}>
          <line
            x1={x}
            y1="400"
            x2={x - 4}
            y2="378"
            stroke="#84cc16"
            strokeWidth="2"
          />
          <line
            x1={x + 3}
            y1="400"
            x2={x + 6}
            y2="376"
            stroke="#84cc16"
            strokeWidth="2"
          />
        </g>
      ))}
    </>
  );
}

function Forest({ meta }) {
  const trees = [
    { x: 80, h: 220 },
    { x: 180, h: 260 },
    { x: 280, h: 200 },
    { x: 380, h: 270 },
    { x: 480, h: 230 },
    { x: 580, h: 280 },
    { x: 680, h: 240 },
    { x: 760, h: 220 },
  ];
  return (
    <>
      <Sky meta={meta} />
      <SunOrMoon cx={120} cy={70} r={28} color="#f1f5f9" />
      {trees.map((t) => (
        <g key={t.x}>
          <rect
            x={t.x - 8}
            y={450 - t.h * 0.35}
            width="16"
            height={t.h * 0.35}
            fill="#422006"
          />
          <polygon
            points={`${t.x - 50},${450 - t.h * 0.35} ${t.x + 50},${
              450 - t.h * 0.35
            } ${t.x},${450 - t.h}`}
            fill="#14532d"
          />
          <polygon
            points={`${t.x - 40},${450 - t.h * 0.55} ${t.x + 40},${
              450 - t.h * 0.55
            } ${t.x},${450 - t.h * 0.9}`}
            fill="#166534"
          />
        </g>
      ))}
    </>
  );
}

function Mountain({ meta }) {
  return (
    <>
      <Sky meta={meta} />
      <SunOrMoon cx={700} cy={80} r={34} color="#f8fafc" />
      <polygon points="0,420 200,180 380,420" fill="#475569" />
      <polygon points="200,180 240,220 170,290 160,250" fill="#f1f5f9" />
      <polygon points="260,420 500,120 760,420" fill="#334155" />
      <polygon points="500,120 560,200 460,280 440,200" fill="#f8fafc" />
      <polygon points="600,420 750,260 800,420" fill="#1e293b" />
      <rect x="0" y="400" width="800" height="50" fill="#64748b" />
    </>
  );
}

function Desert({ meta }) {
  return (
    <>
      <Sky meta={meta} />
      <SunOrMoon cx={640} cy={110} r={56} color="#fbbf24" />
      <path
        d="M0 360 Q200 310 400 350 T800 330 L800 450 L0 450 Z"
        fill="#d97706"
        opacity="0.9"
      />
      <path
        d="M0 400 Q250 370 500 400 T800 390 L800 450 L0 450 Z"
        fill="#92400e"
        opacity="0.9"
      />
      <g fill="#78350f">
        <rect x="140" y="370" width="6" height="40" />
        <rect x="150" y="365" width="6" height="45" />
      </g>
    </>
  );
}

function River({ meta }) {
  return (
    <>
      <Sky meta={meta} />
      <SunOrMoon cx={120} cy={90} r={32} color="#f1f5f9" />
      {/* banks */}
      <path
        d="M0 320 Q200 290 400 310 T800 295 L800 340 L0 340 Z"
        fill="#78350f"
      />
      <path
        d="M0 380 Q250 360 500 380 T800 370 L800 450 L0 450 Z"
        fill="#422006"
      />
      {/* water */}
      <rect x="0" y="330" width="800" height="55" fill="#1d4ed8" />
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={`M${i * 60 - 20} ${345 + i * 8} Q${i * 60 + 20} ${340 + i * 8} ${
            i * 60 + 60
          } ${345 + i * 8}`}
          stroke="#93c5fd"
          strokeWidth="2"
          fill="none"
          opacity="0.6"
        />
      ))}
    </>
  );
}

function Village({ meta }) {
  const huts = [
    { x: 160, w: 90, h: 80 },
    { x: 310, w: 110, h: 100 },
    { x: 470, w: 90, h: 78 },
    { x: 610, w: 100, h: 90 },
  ];
  return (
    <>
      <Sky meta={meta} />
      <SunOrMoon cx={670} cy={90} r={36} color="#fde047" />
      <path
        d="M0 340 Q200 310 400 330 T800 320 L800 450 L0 450 Z"
        fill="#78350f"
      />
      {huts.map((hut, i) => {
        const y = 420;
        return (
          <g key={i}>
            <rect x={hut.x} y={y - hut.h / 2} width={hut.w} height={hut.h / 2} fill="#92400e" />
            <polygon
              points={`${hut.x - 10},${y - hut.h / 2} ${hut.x + hut.w + 10},${
                y - hut.h / 2
              } ${hut.x + hut.w / 2},${y - hut.h}`}
              fill="#431407"
            />
            <rect
              x={hut.x + hut.w / 2 - 6}
              y={y - hut.h / 4}
              width="12"
              height={hut.h / 4}
              fill="#1c0a02"
            />
            {/* smoke */}
            <circle
              cx={hut.x + hut.w / 2}
              cy={y - hut.h - 10}
              r="8"
              fill="#f1f5f9"
              opacity="0.5"
            />
            <circle
              cx={hut.x + hut.w / 2 + 6}
              cy={y - hut.h - 24}
              r="6"
              fill="#e2e8f0"
              opacity="0.4"
            />
          </g>
        );
      })}
    </>
  );
}

function City({ meta }) {
  const buildings = [
    { x: 80, w: 90, h: 180 },
    { x: 190, w: 70, h: 230 },
    { x: 280, w: 110, h: 150 },
    { x: 410, w: 80, h: 260 },
    { x: 510, w: 100, h: 200 },
    { x: 630, w: 70, h: 240 },
    { x: 720, w: 60, h: 180 },
  ];
  return (
    <>
      <Sky meta={meta} />
      <SunOrMoon cx={140} cy={90} r={30} color="#e2e8f0" />
      {/* wall */}
      <rect x="0" y="320" width="800" height="30" fill="#1e293b" />
      {[0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720, 780].map(
        (x) => (
          <rect key={x} x={x} y="310" width="20" height="14" fill="#334155" />
        ),
      )}
      {buildings.map((b, i) => (
        <g key={i}>
          <rect
            x={b.x}
            y={450 - b.h}
            width={b.w}
            height={b.h}
            fill={i % 2 === 0 ? "#475569" : "#334155"}
          />
          {/* window grid */}
          {Array.from({ length: Math.floor(b.h / 32) }).map((_, row) =>
            Array.from({ length: Math.floor(b.w / 22) }).map((_, col) => (
              <rect
                key={`${row}-${col}`}
                x={b.x + 6 + col * 22}
                y={450 - b.h + 10 + row * 32}
                width="10"
                height="14"
                fill="#fde68a"
                opacity="0.6"
              />
            )),
          )}
          {/* roof */}
          <polygon
            points={`${b.x - 4},${450 - b.h} ${b.x + b.w + 4},${450 - b.h} ${
              b.x + b.w / 2
            },${450 - b.h - 20}`}
            fill="#0f172a"
          />
        </g>
      ))}
    </>
  );
}

const SCENE_COMPONENTS = {
  grassland: Grassland,
  forest: Forest,
  mountain: Mountain,
  desert: Desert,
  river: River,
  village: Village,
  city: City,
};

function Villager({ villager, selected, onClick }) {
  return (
    <g
      className={`landscape-villager${selected ? " selected" : ""}`}
      onClick={() => onClick?.(villager)}
      role="button"
      tabIndex={0}
      aria-label={villager.name}
    >
      {/* generous hit target */}
      <rect
        x={villager.x - 28}
        y={villager.y - 70}
        width="56"
        height="90"
        fill="transparent"
      />
      {/* shadow */}
      <ellipse
        cx={villager.x}
        cy={villager.y + 12}
        rx="18"
        ry="4"
        fill="#000"
        opacity="0.35"
      />
      {/* body */}
      <rect
        x={villager.x - 12}
        y={villager.y - 30}
        width="24"
        height="40"
        rx="6"
        fill={villager.color}
        stroke="#0f172a"
        strokeWidth="2"
      />
      {/* head */}
      <circle
        cx={villager.x}
        cy={villager.y - 42}
        r="12"
        fill="#fde68a"
        stroke="#0f172a"
        strokeWidth="2"
      />
      {selected ? (
        <circle
          cx={villager.x}
          cy={villager.y - 20}
          r="36"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="2"
          strokeDasharray="4 3"
          opacity="0.9"
        />
      ) : null}
    </g>
  );
}

export default function Landscape({
  tile,
  villagers = null,
  onVillagerClick,
  selectedVillagerId = null,
}) {
  const sceneId = pickScene(tile);
  const meta = SCENE_META[sceneId] ?? SCENE_META.grassland;
  const Scene = SCENE_COMPONENTS[sceneId] ?? SCENE_COMPONENTS.grassland;
  const showVillagers =
    villagers && villagers.length > 0 && sceneId === "village";
  return (
    <div className="landscape">
      <svg
        className="landscape-svg"
        viewBox="0 0 800 450"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={meta.name}
      >
        <Scene meta={meta} />
        {showVillagers
          ? villagers.map((villager) => (
              <Villager
                key={villager.id}
                villager={villager}
                selected={villager.id === selectedVillagerId}
                onClick={onVillagerClick}
              />
            ))
          : null}
      </svg>
      <div className="landscape-overlay">
        <span className="landscape-eyebrow">{meta.name}</span>
        <p className="landscape-caption">{meta.caption}</p>
      </div>
    </div>
  );
}
