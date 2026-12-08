import { useMemo, useRef } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { MapControls, Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { useAppDispatch, useAppSelector } from '../store';
import { hexClicked, inspectHex, selectGeneral, selectSettlement } from '../store/gameSlice';
import type { AnimalKind, Faction, HexCoord, HexKey, HexType } from '../types';
import { countMilitaryMen, countWorkers } from '../store/population mechanics/population';
import { hexKey, neighborsInBounds, sameHex } from './hex-utils';
import { visibleHexKeys } from './visibility';
import { isPassable } from './terrain-map';
import knightUrl from '../assets/kenney_mini-characters/Models/GLB format/character-knight.glb';
import raiderUrl from '../assets/kenney_mini-characters/Models/GLB format/character-raider.glb';
import './campaign-map.css';

const HEX_RADIUS = 1;
const HEX_PRISM_HEIGHT = 0.18;
const HEX_H_SPACING = Math.sqrt(3) * HEX_RADIUS;
const HEX_V_SPACING = 1.5 * HEX_RADIUS;
const CHIEFTAIN_MODEL_SCALE = 1.0;
const CHIEFTAIN_WALK_SPEED = 2.2;
const CHIEFTAIN_STEP_BOB = 0.05;

type HexVisibility = 'visible' | 'explored' | 'unseen';

function coordToWorld(coord: HexCoord): [number, number, number] {
  const x = HEX_H_SPACING * (coord.col + 0.5 * (coord.row & 1));
  const z = HEX_V_SPACING * coord.row;
  return [x, 0, z];
}

const TERRAIN_COLORS: Record<HexType, string> = {
  grassland: '#3a7a46',
  forest: '#1f4a2c',
  hills: '#7d8a4e',
  mountain: '#6e6e78',
  tundra: '#b8cad0',
  seawater: '#1b4a72',
  freshwater: '#3f7fa8',
};
// Explored but not currently seen hexes are drawn at this brightness.
const EXPLORED_BRIGHTNESS = 0.45;
const UNSEEN_COLOR = '#06090b';
const SELECTED_EMISSIVE = '#f2c94c';
const MOVE_TARGET_EMISSIVE = '#2f88ff';
const ATTACK_TARGET_EMISSIVE = '#d14a4a';

interface HexTileProps {
  coord: HexCoord;
  terrain: HexType;
  visibility: HexVisibility;
  selected: boolean;
  moveTarget: boolean;
  attackTarget: boolean;
  onPick: (coord: HexCoord, event: ThreeEvent<MouseEvent>) => void;
}

function HexTile({
  coord,
  terrain,
  visibility,
  selected,
  moveTarget,
  attackTarget,
  onPick,
}: HexTileProps) {
  const [x, , z] = coordToWorld(coord);
  const color =
    visibility === 'visible'
      ? TERRAIN_COLORS[terrain]
      : visibility === 'explored'
        ? new THREE.Color(TERRAIN_COLORS[terrain]).multiplyScalar(EXPLORED_BRIGHTNESS)
        : UNSEEN_COLOR;
  const emissive = selected
    ? SELECTED_EMISSIVE
    : attackTarget
      ? ATTACK_TARGET_EMISSIVE
      : moveTarget
        ? MOVE_TARGET_EMISSIVE
        : '#000000';
  const emissiveIntensity = selected || attackTarget || moveTarget ? 0.55 : 0;
  return (
    <mesh
      position={[x, HEX_PRISM_HEIGHT / 2, z]}
      rotation={[0, Math.PI / 6, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onPick(coord, e);
      }}
      receiveShadow
    >
      <cylinderGeometry
        args={[HEX_RADIUS * 0.98, HEX_RADIUS * 0.98, HEX_PRISM_HEIGHT, 6]}
      />
      <meshStandardMaterial
        color={color}
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
        roughness={0.9}
      />
    </mesh>
  );
}

function NamePlate({
  text,
  position,
  onClick,
}: {
  text: string;
  position: [number, number, number];
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(14, 24, 30, 0.92)';
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#d8bd82';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 56);
      ctx.fillStyle = '#f0e8d0';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 34);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [text]);
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} onClick={onClick}>
      <planeGeometry args={[0.9, 0.225]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

interface SettlementTokenProps {
  name: string;
  coord: HexCoord;
  faction: Faction;
  selected: boolean;
  onSelect: () => void;
  onPick: (coord: HexCoord, event: ThreeEvent<MouseEvent>) => void;
  // Workers (aged 15-64) and military-age men (aged 16-45). Undefined hides the badges.
  workers?: number;
  men?: number;
  showPopulation: boolean;
  // Only player settlements track food; undefined hides the food badge.
  food?: number;
  attackTarget?: boolean;
}

const SETTLEMENT_ROOF_COLORS: Record<Faction, string> = {
  player: '#2f6a9a',
  outlaw: '#7a3a1f',
  neutral: '#6b6b6b',
  wild: '#3a3a3a',
};

const SETTLEMENT_BODY_COLORS: Record<Faction, string> = {
  player: '#d8bd82',
  outlaw: '#b89a6a',
  neutral: '#b4b0a4',
  wild: '#8a8a8a',
};

function SettlementToken({
  name,
  coord,
  faction,
  selected,
  onSelect,
  onPick,
  workers,
  men,
  showPopulation,
  food,
  attackTarget,
}: SettlementTokenProps) {
  const [x, , z] = coordToWorld(coord);
  const emissive = attackTarget
    ? ATTACK_TARGET_EMISSIVE
    : selected
      ? SELECTED_EMISSIVE
      : '#000';
  const emissiveIntensity = attackTarget || selected ? 0.55 : 0;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (faction === 'player') onSelect();
    else onPick(coord, e);
  };

  return (
    <group position={[x, HEX_PRISM_HEIGHT, z]}>
      <group onClick={handleClick}>
        <mesh position={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[0.55, 0.5, 0.55]} />
          <meshStandardMaterial
            color={SETTLEMENT_BODY_COLORS[faction]}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
          />
        </mesh>
        <mesh position={[0, 0.7, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.45, 0.4, 4]} />
          <meshStandardMaterial color={SETTLEMENT_ROOF_COLORS[faction]} />
        </mesh>
      </group>
      <NamePlate text={name} position={[0, 0.02, 0.66]} onClick={handleClick} />
      {showPopulation && workers !== undefined && men !== undefined && (
        <Html position={[0, 1.05, 0]} center>
          <div className="settlement-pop-badges">
            <span className="pop-badge pop-badge--workforce">
              <span className="pop-badge__icon">👷</span>
              <span className="pop-badge__value">{workers}</span>
            </span>
            <span className="pop-badge pop-badge--spare">
              <span className="pop-badge__icon">⚔️</span>
              <span className="pop-badge__value">{men}</span>
            </span>
            {food !== undefined && (
              <span className="pop-badge pop-badge--food">
                <span className="pop-badge__icon">🌾</span>
                <span className="pop-badge__value">{food}</span>
              </span>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

// Skinned meshes must be cloned with SkeletonUtils, otherwise the clone's
// skeleton still points at the original bones and the mesh collapses/disappears.
function useChieftainModel(url: string) {
  const { scene } = useGLTF(url);
  return useMemo(() => cloneRig(scene), [scene]);
}

interface ChieftainTokenProps {
  coord: HexCoord;
  faction: Faction;
  selected: boolean;
  raised: boolean;
  onSelect?: () => void;
  onPick: (coord: HexCoord, event: ThreeEvent<MouseEvent>) => void;
}

function ChieftainToken({
  coord,
  faction,
  selected,
  raised,
  onSelect,
  onPick,
}: ChieftainTokenProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const [tx, , tz] = coordToWorld(coord);
  const targetRef = useRef(new THREE.Vector3());
  targetRef.current.set(tx, HEX_PRISM_HEIGHT, tz);
  const initialPosition = useMemo<[number, number, number]>(
    () => [tx, HEX_PRISM_HEIGHT, tz],
    [],
  );
  const model = useChieftainModel(faction === 'player' ? knightUrl : raiderUrl);
  const flagColor = faction === 'player' ? '#2f6a9a' : '#c84a4a';

  useFrame((state, delta) => {
    const group = groupRef.current;
    const body = bodyRef.current;
    if (!group || !body) return;
    const toTarget = new THREE.Vector3().subVectors(targetRef.current, group.position);
    const dist = toTarget.length();
    if (dist < 0.001) {
      group.position.copy(targetRef.current);
      body.position.y = 0;
      return;
    }
    toTarget.normalize();
    group.position.addScaledVector(toTarget, Math.min(dist, delta * CHIEFTAIN_WALK_SPEED));
    body.rotation.y = Math.atan2(toTarget.x, toTarget.z);
    body.position.y = Math.abs(Math.sin(state.clock.elapsedTime * 12)) * CHIEFTAIN_STEP_BOB;
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (onSelect) onSelect();
    else onPick(coord, e);
  };

  return (
    <group ref={groupRef} position={initialPosition}>
      <group position={raised ? [-0.5, 0, 0.1] : [0, 0, 0]} onClick={handleClick}>
        {selected && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <ringGeometry args={[0.32, 0.4, 32]} />
            <meshBasicMaterial color={SELECTED_EMISSIVE} toneMapped={false} />
          </mesh>
        )}
        <group ref={bodyRef}>
          <primitive object={model} scale={CHIEFTAIN_MODEL_SCALE} />
        </group>
      </group>
      {/* The flag sits inside the walking group, so it travels with the chieftain. */}
      <group onClick={handleClick}>
        <mesh position={[0.3, 1.55, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.7, 6]} />
          <meshStandardMaterial color="#8b6a3d" />
        </mesh>
        <mesh position={[0.6, 2.25, 0]} castShadow>
          <planeGeometry args={[0.6, 0.38]} />
          <meshStandardMaterial
            color={flagColor}
            emissive={selected ? SELECTED_EMISSIVE : '#000'}
            emissiveIntensity={selected ? 0.4 : 0}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

interface AnimalTokenProps {
  coord: HexCoord;
  kind: AnimalKind;
  onPick: (coord: HexCoord, event: ThreeEvent<MouseEvent>) => void;
}

function AnimalToken({ coord, kind, onPick }: AnimalTokenProps) {
  const [x, , z] = coordToWorld(coord);
  const isBear = kind === 'bear';
  const bodyColor = isBear ? '#5a3a20' : '#6a6a6a';
  const headColor = isBear ? '#6b4628' : '#808080';
  const bodyScale = isBear ? 0.45 : 0.3;
  const headScale = isBear ? 0.25 : 0.18;
  const bodyHeight = isBear ? 0.4 : 0.26;
  return (
    <group
      position={[x, HEX_PRISM_HEIGHT, z]}
      onClick={(e) => {
        e.stopPropagation();
        onPick(coord, e);
      }}
    >
      <mesh position={[0, bodyHeight / 2, 0]} castShadow>
        <boxGeometry args={[bodyScale * 1.4, bodyHeight, bodyScale]} />
        <meshStandardMaterial color={bodyColor} roughness={0.95} />
      </mesh>
      <mesh position={[bodyScale * 0.6, bodyHeight * 0.9, 0]} castShadow>
        <sphereGeometry args={[headScale, 12, 12]} />
        <meshStandardMaterial color={headColor} roughness={0.95} />
      </mesh>
      {isBear && (
        <>
          <mesh position={[bodyScale * 0.6, bodyHeight * 1.2, headScale * 0.6]}>
            <sphereGeometry args={[headScale * 0.25, 8, 8]} />
            <meshStandardMaterial color="#2a1a10" />
          </mesh>
          <mesh position={[bodyScale * 0.6, bodyHeight * 1.2, -headScale * 0.6]}>
            <sphereGeometry args={[headScale * 0.25, 8, 8]} />
            <meshStandardMaterial color="#2a1a10" />
          </mesh>
        </>
      )}
    </group>
  );
}

function Scene() {
  const dispatch = useAppDispatch();
  const game = useAppSelector((s) => s.game);

  const visibleHexes = useMemo<Set<HexKey>>(
    () => visibleHexKeys(game),
    [game.settlements, game.generals, game.mapWidth, game.mapHeight],
  );

  const selectedGeneral = game.selectedGeneralId
    ? game.generals.find((g) => g.id === game.selectedGeneralId)
    : null;

  // Adjacent hexes the selected general can move to or attack
  const adjacentHexes = useMemo<Set<HexKey>>(() => {
    const set = new Set<HexKey>();
    if (
      selectedGeneral &&
      selectedGeneral.faction === 'player' &&
      !selectedGeneral.hasMovedThisTurn
    ) {
      for (const n of neighborsInBounds(selectedGeneral.coord, game.mapWidth, game.mapHeight)) {
        // Water cannot be entered, so it is never highlighted as a move.
        if (!isPassable(game.terrain[hexKey(n)])) continue;
        set.add(hexKey(n));
      }
    }
    return set;
  }, [selectedGeneral, game.mapWidth, game.mapHeight, game.terrain]);

  // Settlements that are attack targets (enemy/neutral on adjacent hexes)
  const attackTargetSettlements = useMemo<Set<string>>(() => {
    const set = new Set<string>();
    if (
      selectedGeneral &&
      selectedGeneral.faction === 'player' &&
      !selectedGeneral.hasMovedThisTurn
    ) {
      for (const settlement of game.settlements) {
        if (settlement.faction === 'player') continue;
        if (adjacentHexes.has(hexKey(settlement.coord))) {
          set.add(settlement.id);
        }
      }
    }
    return set;
  }, [selectedGeneral, game.settlements, adjacentHexes]);

  function visibilityFor(coord: HexCoord): HexVisibility {
    // Fog of war is off (testing aid): everything is seen.
    if (!game.fogOfWarEnabled) return 'visible';
    const key = hexKey(coord);
    if (visibleHexes.has(key)) return 'visible';
    if (game.exploredHexes[key]) return 'explored';
    return 'unseen';
  }

  const hexes: HexCoord[] = [];
  for (let row = 0; row < game.mapHeight; row++) {
    for (let col = 0; col < game.mapWidth; col++) {
      hexes.push({ col, row });
    }
  }

  const handlePick = (coord: HexCoord) => {
    dispatch(hexClicked(coord));
  };

  return (
    <>
      <ambientLight intensity={0.6} />
      <hemisphereLight args={['#a7c8e8', '#1a2a25', 0.5]} />
      <directionalLight position={[18, 28, 10]} intensity={1.0} />

      {hexes.map((coord) => {
        const vis = visibilityFor(coord);
        const key = hexKey(coord);
        const isSelectedGeneralHex =
          !!selectedGeneral && sameHex(selectedGeneral.coord, coord);
        const isAdjacentHex = adjacentHexes.has(key);
        const enemyGeneralHere = game.generals.find(
          (g) => g.faction !== 'player' && sameHex(g.coord, coord),
        );
        const animalHere = game.animals.find((a) => sameHex(a.coord, coord));
        const enemySettlementHere = game.settlements.find(
          (s) => s.faction !== 'player' && sameHex(s.coord, coord),
        );
        const isAttackTarget = isAdjacentHex && !!(enemyGeneralHere || animalHere || enemySettlementHere);
        const isMoveTarget = isAdjacentHex && !isAttackTarget && vis === 'visible';
        const isAttackVisible = isAttackTarget && vis === 'visible';
        return (
          <HexTile
            key={key}
            coord={coord}
            terrain={game.terrain[key]}
            visibility={vis}
            selected={isSelectedGeneralHex}
            moveTarget={isMoveTarget}
            attackTarget={isAttackVisible}
            onPick={handlePick}
          />
        );
      })}

      {game.settlements.map((settlement) => {
        const vis = visibilityFor(settlement.coord);
        const isPlayer = settlement.faction === 'player';
        const alwaysVisible = settlement.faction === 'neutral';
        if (!isPlayer && !alwaysVisible && vis === 'unseen') return null;
        const isAttackTarget = attackTargetSettlements.has(settlement.id);
        const showPop = isPlayer || (alwaysVisible && vis !== 'unseen');
        return (
          <SettlementToken
            key={settlement.id}
            name={settlement.name}
            coord={settlement.coord}
            faction={settlement.faction}
            selected={game.selectedSettlementId === settlement.id}
            onSelect={() => {
              dispatch(selectSettlement(settlement.id));
              dispatch(inspectHex(settlement.coord));
            }}
            workers={countWorkers(settlement.people)}
            men={countMilitaryMen(settlement.people)}
            showPopulation={showPop}
            food={isPlayer ? settlement.food : undefined}
            attackTarget={isAttackTarget && vis === 'visible'}
            onPick={handlePick}
          />
        );
      })}

      {game.animals.map((animal) => {
        const vis = visibilityFor(animal.coord);
        if (vis !== 'visible') return null;
        return (
          <AnimalToken
            key={animal.id}
            coord={animal.coord}
            kind={animal.kind}
            onPick={handlePick}
          />
        );
      })}

      {game.generals.map((general) => {
        const vis = visibilityFor(general.coord);
        const isPlayer = general.faction === 'player';
        if (!isPlayer && vis !== 'visible') return null;
        const raised = game.settlements.some(
          (s) => s.faction === 'player' && sameHex(s.coord, general.coord),
        );
        return (
          <ChieftainToken
            key={general.id}
            coord={general.coord}
            faction={general.faction}
            selected={game.selectedGeneralId === general.id}
            raised={raised}
            onSelect={
              isPlayer
                ? () => {
                    dispatch(selectGeneral(general.id));
                    dispatch(inspectHex(general.coord));
                  }
                : undefined
            }
            onPick={handlePick}
          />
        );
      })}
    </>
  );
}

export function CampaignMap() {
  const game = useAppSelector((s) => s.game);
  const controlsRef = useRef(null);

  const mapWorldWidth = HEX_H_SPACING * (game.mapWidth + 0.5);
  const mapWorldDepth = HEX_V_SPACING * (game.mapHeight - 1) + HEX_RADIUS * 2;
  const centerX = mapWorldWidth / 2;
  const centerZ = mapWorldDepth / 2;

  return (
    <div className="campaign-map">
      <Canvas
        camera={{
          position: [centerX, 14, centerZ + 16],
          fov: 45,
          near: 0.1,
          far: 500,
        }}
      >
        <color attach="background" args={['#0b1a1f']} />
        <Scene />
        <MapControls
          ref={controlsRef}
          target={[centerX, 0, centerZ]}
          enablePan
          enableRotate
          enableZoom
          minPolarAngle={THREE.MathUtils.degToRad(50)}
          maxPolarAngle={THREE.MathUtils.degToRad(50)}
          minDistance={5}
          maxDistance={60}
          screenSpacePanning={false}
        />
      </Canvas>
    </div>
  );
}
