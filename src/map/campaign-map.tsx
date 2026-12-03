import { useMemo, useRef } from 'react';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { MapControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import { useAppDispatch, useAppSelector } from '../store';
import { hexClicked } from '../store/gameSlice';
import type { AnimalKind, Faction, HexCoord, HexKey, Population } from '../types';
import { hexKey, neighborsInBounds, sameHex } from './hex-utils';
import './campaign-map.css';

const HEX_RADIUS = 1;
const HEX_PRISM_HEIGHT = 0.18;
const HEX_H_SPACING = Math.sqrt(3) * HEX_RADIUS;
const HEX_V_SPACING = 1.5 * HEX_RADIUS;

type HexVisibility = 'visible' | 'explored' | 'unseen';

function coordToWorld(coord: HexCoord): [number, number, number] {
  const x = HEX_H_SPACING * (coord.col + 0.5 * (coord.row & 1));
  const z = HEX_V_SPACING * coord.row;
  return [x, 0, z];
}

const VISIBLE_COLOR = '#3a7a46';
const EXPLORED_COLOR = '#223a2b';
const UNSEEN_COLOR = '#06090b';
const SELECTED_EMISSIVE = '#f2c94c';
const MOVE_TARGET_EMISSIVE = '#2f88ff';
const ATTACK_TARGET_EMISSIVE = '#d14a4a';

interface HexTileProps {
  coord: HexCoord;
  visibility: HexVisibility;
  selected: boolean;
  moveTarget: boolean;
  attackTarget: boolean;
  onPick: (coord: HexCoord, event: ThreeEvent<MouseEvent>) => void;
}

function HexTile({
  coord,
  visibility,
  selected,
  moveTarget,
  attackTarget,
  onPick,
}: HexTileProps) {
  const [x, , z] = coordToWorld(coord);
  const color =
    visibility === 'visible'
      ? VISIBLE_COLOR
      : visibility === 'explored'
        ? EXPLORED_COLOR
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

interface SettlementTokenProps {
  coord: HexCoord;
  faction: Faction;
  selected: boolean;
  interactive: boolean;
  onPick: (coord: HexCoord, event: ThreeEvent<MouseEvent>) => void;
  population?: Population;
  showPopulation: boolean;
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
  coord,
  faction,
  selected,
  interactive,
  onPick,
  population,
  showPopulation,
  attackTarget,
}: SettlementTokenProps) {
  const [x, , z] = coordToWorld(coord);
  const emissive = attackTarget
    ? ATTACK_TARGET_EMISSIVE
    : selected
      ? SELECTED_EMISSIVE
      : '#000';
  const emissiveIntensity = attackTarget || selected ? 0.55 : 0;

  return (
    <group
      position={[x, HEX_PRISM_HEIGHT, z]}
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation();
              onPick(coord, e);
            }
          : undefined
      }
    >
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
      {showPopulation && population && (
        <Html position={[0, -0.15, 0.55]} center transform>
          <div className="settlement-pop-badges">
            <span className="pop-badge pop-badge--workforce">
              <span className="pop-badge__icon">👷</span>
              <span className="pop-badge__value">{population.workforce}</span>
            </span>
            <span className="pop-badge pop-badge--spare">
              <span className="pop-badge__icon">⚔️</span>
              <span className="pop-badge__value">{population.spare}</span>
            </span>
          </div>
        </Html>
      )}
    </group>
  );
}

interface GeneralTokenProps {
  coord: HexCoord;
  faction: Faction;
  selected: boolean;
  spent: boolean;
  onPick: (coord: HexCoord, event: ThreeEvent<MouseEvent>) => void;
}

function GeneralToken({
  coord,
  faction,
  selected,
  spent,
  onPick,
}: GeneralTokenProps) {
  const [x, , z] = coordToWorld(coord);
  const baseColor = faction === 'player' ? '#4aa3df' : '#c84a4a';
  return (
    <group
      position={[x, HEX_PRISM_HEIGHT, z]}
      onClick={(e) => {
        e.stopPropagation();
        onPick(coord, e);
      }}
    >
      <mesh position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.4, 0.15, 24]} />
        <meshStandardMaterial
          color={baseColor}
          emissive={selected ? SELECTED_EMISSIVE : '#000'}
          emissiveIntensity={selected ? 0.4 : 0}
          opacity={spent ? 0.75 : 1}
          transparent={spent}
        />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <coneGeometry args={[0.32, 0.7, 20]} />
        <meshStandardMaterial
          color={baseColor}
          emissive={selected ? SELECTED_EMISSIVE : '#000'}
          emissiveIntensity={selected ? 0.4 : 0}
          opacity={spent ? 0.75 : 1}
          transparent={spent}
        />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial color="#f0e8d0" emissive="#f0e8d0" emissiveIntensity={0.6} />
      </mesh>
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

  const visibleHexes = useMemo<Set<HexKey>>(() => {
    const set = new Set<HexKey>();
    const addVision = (coord: HexCoord) => {
      set.add(hexKey(coord));
      for (const n of neighborsInBounds(coord, game.mapWidth, game.mapHeight)) {
        set.add(hexKey(n));
      }
    };
    for (const settlement of game.settlements) {
      if (settlement.faction !== 'player') continue;
      addVision(settlement.coord);
    }
    for (const general of game.generals) {
      if (general.faction !== 'player') continue;
      addVision(general.coord);
    }
    return set;
  }, [game.settlements, game.generals, game.mapWidth, game.mapHeight]);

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
        set.add(hexKey(n));
      }
    }
    return set;
  }, [selectedGeneral, game.mapWidth, game.mapHeight]);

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
            coord={settlement.coord}
            faction={settlement.faction}
            selected={game.selectedSettlementId === settlement.id}
            interactive={settlement.faction === 'player'}
            population={settlement.population}
            showPopulation={showPop}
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
        return (
          <GeneralToken
            key={general.id}
            coord={general.coord}
            faction={general.faction}
            selected={game.selectedGeneralId === general.id}
            spent={general.hasMovedThisTurn}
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
