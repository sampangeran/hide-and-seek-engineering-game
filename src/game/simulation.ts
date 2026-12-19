import { SFX } from './audio';
import {
  buildAmmoniaMap,
  buildChemMap,
  buildDairyMap,
  buildFoodMap,
  buildNoodleMap,
  buildPetrochemMap,
  buildTowerDecks,
  cloneMapData,
  findPathAStar,
  getColdVesselLimits,
  getGroundObstacleTop,
  getStairHeightAt,
  getTowerDeckAt,
  getTowerMaxFloor,
  getTowerStairAt,
  getVesselDisplayName,
  getZoneLabel,
  hasUpperDeck,
  isAcousticHumTile,
  isColdVessel,
  isFloorWalkableTile,
  isHidingVessel,
  isSolidTile,
  isStairTile,
  isTallOccluding,
  isTallThroughUpper,
  isUpperSolidFixture,
  isUpperWalkableTile,
  isWaterDeep,
  isWaterShallow,
  nearestAdjacentWalkable,
  towerKey,
} from './maps';
import {
  ControllerState,
  DIFFS,
  DIRS,
  ENDGAME_BOOST_TIME,
  ENDGAME_REVEAL_DURATION,
  Entity,
  FLOOR_HEIGHT,
  getActivePerkSpec,
  GRACE_DURATION,
  GRAPHICS_PRESETS,
  GRID,
  MapBlueprint,
  MapId,
  PALETTES,
  PaletteSpec,
  PassivePerkId,
  PathNode,
  ProgressData,
  SAME_HEIGHT_TOLERANCE,
  SHIFT_DURATION,
  ShiftConfig,
  ShiftEventState,
  ShiftEventType,
  SPOT_LOCK_DURATION,
  STUN_COOLDOWN,
  STUN_DURATION,
  STUN_RANGE,
  THERMAL_PULSE_RADIUS,
  TileType,
  TowerDeckCell,
  UpperTileType,
  ValveState,
  VesselState,
  WorldState,
} from './types';

let floaterIdSeq = 1;

const GRAVITY = 22.0;
const JUMP_VEL = 8.4;

const AI_SEEKER_PAL: PaletteSpec = {
  id: 'ai_s',
  name: 'Inspector',
  cost: 0,
  main: '#e67e22',
  shade: '#8c460d',
  trim: '#222f3d',
  visor: '#ff4d4f',
};

const AI_HIDER_PALS: PaletteSpec[] = [
  { id: 'ai_h0', name: 'H0', cost: 0, main: '#46a8c4', shade: '#245d70', trim: '#1c2833', visor: '#b8f4ff' },
  { id: 'ai_h1', name: 'H1', cost: 0, main: '#58b878', shade: '#2c6b42', trim: '#1e2e24', visor: '#d4ffe3' },
  { id: 'ai_h2', name: 'H2', cost: 0, main: '#c98542', shade: '#784b1e', trim: '#2b241d', visor: '#ffe4bd' },
  { id: 'ai_h3', name: 'H3', cost: 0, main: '#9982c9', shade: '#534278', trim: '#242030', visor: '#e3d6ff' },
  { id: 'ai_h4', name: 'H4', cost: 0, main: '#b8c7d4', shade: '#67798a', trim: '#25313d', visor: '#39e58c' },
];

export function getMapBlueprint(mapId: MapId, progress: ProgressData): MapBlueprint {
  if (mapId === 'chem') return buildChemMap();
  if (mapId === 'ammonia') return buildAmmoniaMap();
  if (mapId === 'petrochem') return buildPetrochemMap();
  if (mapId === 'food') return buildFoodMap();
  if (mapId === 'noodle') return buildNoodleMap();
  if (mapId === 'dairy') return buildDairyMap();
  return cloneMapData(progress.customMap);
}

export function createWorld(mapId: MapId, progress: ProgressData): WorldState {
  const bp = getMapBlueprint(mapId, progress);
  const tiles = bp.tiles.map((r) => r.slice());
  const meta = bp.meta.map((r) => r.slice());
  const upperTiles = bp.upperTiles.map((r) => r.slice());
  const upperMeta = bp.upperMeta.map((r) => r.slice());

  const towerDecks = buildTowerDecks(tiles);
  const sectorVisitTime = new Array(64).fill(-999);
  const vents = [];
  const valves: ValveState[] = [];
  const controllers: ControllerState[] = [];
  const cips = [];
  const vessels: VesselState[] = [];
  const reactors: VesselState[] = [];
  const heatSources: Array<{ x: number; z: number }> = [];
  const humSources: Array<{ x: number; z: number }> = [];
  const waypoints: PathNode[] = [];

  let ventIdx = 0;
  for (let z = 0; z < GRID; z++) {
    for (let x = 0; x < GRID; x++) {
      const t = tiles[z][x];
      const ut = upperTiles[z][x];

      if (t === TileType.STEAM_VENT) {
        vents.push({ x, z, phase: (ventIdx++ * 2.1) % 11.0, active: false });
      } else if (t === TileType.VALVE) {
        valves.push({ x, z, floor: 0, activeTimer: 0, cooldown: 0 });
      } else if (t === TileType.CONTROLLER) {
        controllers.push({ x, z, floor: 0, activeTimer: 0, cooldown: 0, mode: 'idle' });
      } else if (t === TileType.CIP_ZONE) {
        const zonePhase = ((Math.floor(x / 4) + Math.floor(z / 4)) * 4.8) % 16.0;
        cips.push({ x, z, phase: zonePhase, active: false, wetTimer: 0, wasActive: false });
      } else if (isHidingVessel(t)) {
        const v: VesselState = { x, z, type: t as TileType, occupant: null, defrostTimer: 0, knockFlash: 0 };
        vessels.push(v);
        if (t === TileType.REACTOR) {
          reactors.push(v);
          heatSources.push({ x, z });
        }
      } else if (t === TileType.FURNACE || t === TileType.FLARE_STACK || t === TileType.ROASTER_TRAY) {
        heatSources.push({ x, z });
      }

      const towerMaxF = getTowerMaxFloor(t);
      if (towerMaxF > 0 && x >= 2 && z >= 2 && x <= GRID - 3 && z <= GRID - 3) {
        // Add mid-height and top panoramic observation deck waypoints for climbable 5F / 10F columns
        const midF = towerMaxF >= 10 ? 5 : 3;
        waypoints.push({ x: x + 1.5, z: z + 0.5, floor: midF });
        waypoints.push({ x: x + 1.5, z: z + 0.5, floor: towerMaxF });
        if (towerMaxF >= 10) {
          waypoints.push({ x: x - 0.5, z: z + 0.5, floor: 2 });
          waypoints.push({ x: x - 0.5, z: z + 0.5, floor: 8 });
        }
      }

      if (ut === UpperTileType.UPPER_VALVE) {
        valves.push({ x, z, floor: 1, activeTimer: 0, cooldown: 0 });
      } else if (ut === UpperTileType.UPPER_CONTROLLER) {
        controllers.push({ x, z, floor: 1, activeTimer: 0, cooldown: 0, mode: 'idle' });
      }

      if (isAcousticHumTile(t)) {
        humSources.push({ x, z });
      }

      // Distributed patrol waypoints across 64x64 Ground districts & Floor 1 Catwalks
      if (!isSolidTile(t) && !isWaterShallow(t) && x >= 6 && x <= GRID - 7 && z >= 6 && z <= GRID - 7) {
        if (x % 8 === 4 && z % 8 === 4) {
          waypoints.push({ x: x + 0.5, z: z + 0.5, floor: 0 });
        }
      }
      if (isUpperWalkableTile(tiles, upperTiles, x, z) && x % 6 === 2 && z % 6 === 2) {
        waypoints.push({ x: x + 0.5, z: z + 0.5, floor: 1 });
      }
    }
  }
  if (waypoints.length < 10) {
    for (let z = 6; z < GRID - 6; z += 8) {
      for (let x = 6; x < GRID - 6; x += 8) {
        if (!isSolidTile(tiles[z][x])) waypoints.push({ x: x + 0.5, z: z + 0.5, floor: 0 });
      }
    }
  }

  return {
    mapId,
    style: bp.style,
    name: bp.name,
    tiles,
    meta,
    upperTiles,
    upperMeta,
    towerDecks,
    sectorVisitTime,
    seekerSpawn: { ...bp.seekerSpawn },
    hiderSpawn: { ...bp.hiderSpawn },
    vents,
    valves,
    controllers,
    cips,
    vessels,
    reactors,
    heatSources,
    humSources,
    waypoints,
    shiftTimer: SHIFT_DURATION,
    graceTimer: GRACE_DURATION,
    meter: 0,
    peakMeter: 0,
    spotLockTimer: 0,
    spotLockActive: false,
    spotLockRate: 0,
    spotLockTickAccum: 0,
    revealedInFov: false,
    spectateTargetId: null,
    warningTriggered: false,
    endgameRevealTimer: 0,
    hitstop: 0,
    shake: 0,
    shiftEvent: {
      phase: 'idle',
      type: null,
      timer: 0,
      duration: 0,
      nextCooldown: 24 + Math.random() * 10,
      centerX: GRID / 2,
      centerZ: GRID / 2,
      radius: 7.5,
      sectorName: '',
      coughAccum: 0,
      eventCount: 0,
      lastType: null,
    },
    decoyFlares: [],
    nextFlareId: 1,
    seeker: null,
    hiders: [],
    ripples: [],
    particles: [],
    pulses: [],
    floaters: [],
    fovPoly: [],
    stats: {
      flushes: 0,
      eliminations: 0,
      stunsLanded: 0,
      thermalPings: 0,
      valvesPulled: 0,
      spottedEntries: 0,
      timeHidden: 0,
      shiftElapsed: 0,
      detectedCount: 0,
      perksUsed: 0,
      eventsSurvived: 0,
    },
  };
}

function makeEntity(opts: {
  id: string;
  name: string;
  role: 'hider' | 'seeker';
  isPlayer: boolean;
  outfitId: string;
  palette: PaletteSpec;
  x: number;
  z: number;
  facing: number;
}): Entity {
  return {
    id: opts.id,
    name: opts.name,
    role: opts.role,
    isPlayer: opts.isPlayer,
    eliminated: false,
    outfitId: opts.outfitId,
    palette: opts.palette,
    x: opts.x,
    y: 0,
    z: opts.z,
    vy: 0,
    floor: 0,
    grounded: true,
    coyoteTimer: 0.1,
    jumpBufferTimer: 0,
    fallStartY: 0,
    inWater: false,
    facing: opts.facing,
    lookPitch: 0,
    stamina: 100,
    stamDelay: 0,
    sprinting: false,
    sprintPath: false,
    path: [],
    pendingAction: null,
    pursueTarget: null,
    hiddenVessel: null,
    adrenalineTimer: 0,
    immuneTimer: 0,
    chilledTimer: 0,
    shiverMeter: 0,
    thermalRevealTimer: 0,
    revealedTimer: 0,
    knockCooldown: 0,
    pulseCooldown: 0,
    stunCooldown: 0,
    stunTimer: 0,
    activePerkTimer: 0,
    activePerkCooldown: 0,
    inGasCloud: false,
    inFovPrev: false,
    stepAccum: 0,
    walkAnim: 0,
    alertBadge: '',
    badgeTimer: 0,
    aiState: 'PATROL',
    aiTimer: 0,
    investigatePos: null,
    investigateTimer: 0,
    knockQueue: [],
    aiTargetHider: null,
    lastTargetX: opts.x,
    lastTargetZ: opts.z,
    lastTargetVx: 0,
    lastTargetVz: 0,
    aiScanTimer: 0,
    checkedVesselTimes: {},
  };
}

function findNearestWalkable(tiles: number[][], gx: number, gz: number): { x: number; z: number } {
  const cx = Math.max(1, Math.min(GRID - 2, Math.floor(gx)));
  const cz = Math.max(1, Math.min(GRID - 2, Math.floor(gz)));
  if (!isSolidTile(tiles[cz][cx])) return { x: cx + 0.5, z: cz + 0.5 };
  for (let r = 1; r <= 8; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx > 0 && nz > 0 && nx < GRID - 1 && nz < GRID - 1 && !isSolidTile(tiles[nz][nx])) {
          return { x: nx + 0.5, z: nz + 0.5 };
        }
      }
    }
  }
  return { x: GRID / 2 + 0.5, z: GRID / 2 + 0.5 };
}

export function spawnShiftEntities(w: WorldState, config: ShiftConfig, progress: ProgressData): void {
  const playerPal = PALETTES.find((p) => p.id === progress.equippedPalette) || PALETTES[0];
  const playerOutfit = progress.equippedOutfit;

  const sSafe = findNearestWalkable(w.tiles, w.seekerSpawn.x, w.seekerSpawn.z);
  w.seeker = makeEntity({
    id: 'seeker',
    name: 'HSE Inspector',
    role: 'seeker',
    isPlayer: config.role === 'seeker',
    outfitId: config.role === 'seeker' ? playerOutfit : 'chief',
    palette: config.role === 'seeker' ? playerPal : AI_SEEKER_PAL,
    x: sSafe.x,
    z: sSafe.z,
    facing: Math.PI * 0.25,
  });

  // Always 5 Hiders (1 vs. 5 squad format in BOTH Hider and Seeker modes)
  const hs = w.hiderSpawn;
  const offsets = [
    [0, 0],
    [-1.4, -1.1],
    [1.4, -1.1],
    [-1.4, 1.3],
    [1.4, 1.3],
  ];
  const aiOutfits = ['standard', 'cryo', 'hazmat', 'cleanroom', 'solar'];
  const hiderNames = ['Lead Engineer', 'Tech Alpha', 'Tech Bravo', 'Tech Charlie', 'Tech Delta'];

  w.hiders = [];
  for (let i = 0; i < 5; i++) {
    const sp = findNearestWalkable(w.tiles, hs.x + offsets[i][0], hs.z + offsets[i][1]);
    const isP = config.role === 'hider' && i === 0;
    w.hiders.push(
      makeEntity({
        id: `hider_${i}`,
        name: hiderNames[i] || `Tech ${i + 1}`,
        role: 'hider',
        isPlayer: isP,
        outfitId: isP ? playerOutfit : aiOutfits[i % aiOutfits.length],
        palette: isP ? playerPal : AI_HIDER_PALS[i % AI_HIDER_PALS.length],
        x: sp.x,
        z: sp.z,
        facing: -Math.PI * 0.75,
      }),
    );
  }

  // Opening scatter routes fanning into distinct surrounding 64x64 districts (including elevated catwalks/towers!)
  const elevatedWps = w.waypoints.filter(
    (wp) => wp.floor >= 1 && Math.hypot(wp.x - w.seekerSpawn.x, wp.z - w.seekerSpawn.z) > 16,
  );
  const scatterTargets: Array<{ x: number; z: number; floor: number }> = [
    { x: hs.x + 12, z: hs.z - 14, floor: 0 }, // East Distillation / Crystallizer Hall
    { x: hs.x - 14, z: hs.z + 12, floor: 0 }, // South-West Pond / Drum / Conveyor Bay
    { x: hs.x + 11, z: hs.z + 12, floor: 0 }, // South-East Assembly / Dispatch
    { x: hs.x - 18, z: hs.z - 16, floor: 0 }, // North-West Absorber / Percolator Train
    { x: hs.x - 6, z: hs.z - 20, floor: 0 }, // Central Reactor / Mixer Core
  ];
  w.hiders.forEach((h, idx) => {
    if (h.isPlayer) return;
    // Send 1-2 AI Hiders straight up elevated catwalks or climbable 5F/10F towers during the 10s Grace Period!
    if (elevatedWps.length > 0 && idx % 3 === 1) {
      const ewp = elevatedWps[idx % elevatedWps.length];
      h.path = findPathAStar(
        w.tiles,
        w.meta,
        w.upperTiles,
        h.x,
        h.z,
        0,
        ewp.x,
        ewp.z,
        ewp.floor,
        2400,
        w.towerDecks,
      );
      h.sprintPath = true;
      h.aiTimer = 3.2 + idx * 0.35;
      return;
    }
    const raw = scatterTargets[idx % scatterTargets.length];
    const safe = findNearestWalkable(w.tiles, raw.x, raw.z);
    h.path = findPathAStar(w.tiles, w.meta, w.upperTiles, h.x, h.z, 0, safe.x, safe.z, 0, 1400, w.towerDecks);
    h.sprintPath = true;
    h.aiTimer = 2.4 + idx * 0.35;
  });

  w.fovPoly = computeFovPolygon(w, config);
}

export function requestEntityJump(ent: Entity): void {
  if (ent.hiddenVessel || ent.eliminated || ent.stunTimer > 0) return;
  ent.jumpBufferTimer = 0.13;
}

export function getPlayerEntity(w: WorldState | null, config: ShiftConfig): Entity | null {
  if (!w) return null;
  if (config.role === 'seeker') return w.seeker;
  return w.hiders.find((h) => h.isPlayer) || w.hiders[0] || null;
}

export function getAliveHiders(w: WorldState): Entity[] {
  return w.hiders.filter((h) => !h.eliminated);
}

export function isHiderRevealed(h: Entity): boolean {
  return h.revealedTimer > 0 || h.thermalRevealTimer > 0;
}

export function getSpectateTarget(w: WorldState): Entity | null {
  const alive = getAliveHiders(w);
  if (alive.length === 0) {
    w.spectateTargetId = null;
    return null;
  }
  if (w.spectateTargetId) {
    const match = alive.find((h) => h.id === w.spectateTargetId);
    if (match) return match;
  }
  w.spectateTargetId = alive[0].id;
  return alive[0];
}

export function cycleSpectateTarget(w: WorldState, delta: number): Entity | null {
  const alive = getAliveHiders(w);
  if (alive.length === 0) {
    w.spectateTargetId = null;
    return null;
  }
  const curIdx = alive.findIndex((h) => h.id === w.spectateTargetId);
  const startIdx = curIdx >= 0 ? curIdx : 0;
  const nextIdx = (startIdx + delta + alive.length * 4) % alive.length;
  w.spectateTargetId = alive[nextIdx].id;
  return alive[nextIdx];
}

export function takeOverSpectatedTeammate(w: WorldState, config: ShiftConfig): Entity | null {
  if (config.role !== 'hider') return null;
  const cur = getPlayerEntity(w, config);
  if (!cur || !cur.eliminated) return null;
  const target = getSpectateTarget(w);
  if (!target || target.eliminated) return null;
  cur.isPlayer = false;
  target.isPlayer = true;
  target.path = [];
  target.pendingAction = null;
  target.sprintPath = false;
  target.sprinting = false;
  w.spectateTargetId = null;
  addFloater(w, target.x, target.z, `CONTROL: ${target.name.toUpperCase()}`, '#39e58c', target.y + 2.2);
  return target;
}

export function getVesselAt(w: WorldState, tx: number, tz: number): VesselState | null {
  return w.vessels.find((v) => v.x === tx && v.z === tz) || null;
}

export function getValveAt(w: WorldState, tx: number, tz: number, floor?: 0 | 1): ValveState | null {
  if (floor !== undefined) {
    const exact = w.valves.find((v) => v.x === tx && v.z === tz && v.floor === floor);
    if (exact) return exact;
  }
  return w.valves.find((v) => v.x === tx && v.z === tz) || null;
}

export function getControllerAt(w: WorldState, tx: number, tz: number, floor?: 0 | 1): ControllerState | null {
  if (floor !== undefined) {
    const exact = w.controllers.find((c) => c.x === tx && c.z === tz && c.floor === floor);
    if (exact) return exact;
  }
  return w.controllers.find((c) => c.x === tx && c.z === tz) || null;
}

export function getCipAt(w: WorldState, tx: number, tz: number) {
  return w.cips.find((c) => c.x === tx && c.z === tz) || null;
}

export function getVentAt(w: WorldState, tx: number, tz: number) {
  return w.vents.find((v) => v.x === tx && v.z === tz) || null;
}

export function isAcousticHumMasked(w: WorldState, x: number, z: number): boolean {
  for (const hs of w.humSources) {
    if (Math.abs(x - (hs.x + 0.5)) <= 1.55 && Math.abs(z - (hs.z + 0.5)) <= 1.55) {
      return true;
    }
  }
  return false;
}

export function isTileMisted(w: WorldState, tx: number, tz: number): boolean {
  const v = getVentAt(w, tx, tz);
  if (v && v.active) return true;
  const c = getCipAt(w, tx, tz);
  if (c && c.active) return true;
  for (const vl of w.valves) {
    if (vl.activeTimer > 0 && Math.abs(vl.x - tx) <= 1 && Math.abs(vl.z - tz) <= 1) return true;
  }
  return false;
}

export function isTileLOSBlocked(w: WorldState, tx: number, tz: number, floor = 0): boolean {
  if (tx < 0 || tz < 0 || tx >= GRID || tz >= GRID) return true;
  if (floor >= 2) {
    const t = w.tiles[tz][tx];
    return isTallThroughUpper(t) && getGroundObstacleTop(t) > floor * FLOOR_HEIGHT + 0.5;
  }
  if (floor === 1) {
    // From Floor 1 Catwalks, only tall towers rising above 2.6m or upper fixtures block LOS!
    if (isTallThroughUpper(w.tiles[tz][tx]) || isUpperSolidFixture(w.upperTiles[tz][tx])) return true;
    return false;
  }
  if (isTallOccluding(w.tiles[tz][tx])) return true;
  return isTileMisted(w, tx, tz);
}

export function isThermalMasked(w: WorldState, ent: Entity): boolean {
  if (ent.hiddenVessel && ent.hiddenVessel.type === TileType.REACTOR) return true;
  for (const r of w.heatSources) {
    if (Math.abs(ent.x - (r.x + 0.5)) <= 1.55 && Math.abs(ent.z - (r.z + 0.5)) <= 1.55) {
      return true;
    }
  }
  return false;
}

export function hasClearLOS(
  w: WorldState,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  ignoreEndpointTile = false,
  floor = 0,
): boolean {
  const dist = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(4, Math.ceil(dist * 6));
  const endTx = Math.floor(x2);
  const endTz = Math.floor(z2);
  const startTx = Math.floor(x1);
  const startTz = Math.floor(z1);
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const px = x1 + (x2 - x1) * f;
    const pz = z1 + (z2 - z1) * f;
    const tx = Math.floor(px);
    const tz = Math.floor(pz);
    if (tx === startTx && tz === startTz) continue;
    if (ignoreEndpointTile && tx === endTx && tz === endTz) continue;
    if (isTileLOSBlocked(w, tx, tz, floor)) return false;
  }
  return true;
}

export function hasClear3DLOS(
  w: WorldState,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  ignoreEndpointTile = false,
): boolean {
  const dist3D = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
  if (dist3D < 0.25) return true;
  const steps = Math.max(6, Math.ceil(dist3D * 6));
  const startTx = Math.floor(x1);
  const startTz = Math.floor(z1);
  const endTx = Math.floor(x2);
  const endTz = Math.floor(z2);

  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const rx = x1 + (x2 - x1) * f;
    const ry = y1 + (y2 - y1) * f;
    const rz = z1 + (z2 - z1) * f;
    const tx = Math.floor(rx);
    const tz = Math.floor(rz);
    if (tx < 0 || tz < 0 || tx >= GRID || tz >= GRID) return false;

    const ut = w.upperTiles[tz][tx];
    // Solid Floor 1 steel catwalk deck slab blocks vertical rays passing through y ≈ FLOOR_HEIGHT
    if (hasUpperDeck(ut) && ry >= FLOOR_HEIGHT - 0.32 && ry <= FLOOR_HEIGHT + 0.12) {
      if (Math.abs(y1 - FLOOR_HEIGHT) > 0.35 || !(tx === startTx && tz === startTz)) {
        return false;
      }
    }

    // Solid multi-floor 5F/10F tower catwalk slabs block vertical rays passing through deck floors
    const tCells = w.towerDecks.get(towerKey(tx, tz));
    if (tCells) {
      for (const cell of tCells) {
        if (cell.kind === 'deck') {
          const deckY = cell.floor * FLOOR_HEIGHT;
          if (ry >= deckY - 0.32 && ry <= deckY + 0.12) {
            if (Math.abs(y1 - deckY) > 0.35 || !(tx === startTx && tz === startTz)) {
              return false;
            }
          }
        }
      }
    }

    if (tx === startTx && tz === startTz) continue;
    if (ignoreEndpointTile && tx === endTx && tz === endTz) continue;

    const t = w.tiles[tz][tx];
    if (ry < FLOOR_HEIGHT - 0.08) {
      if (isTallOccluding(t)) return false;
      if (ry < 1.85 && isTileMisted(w, tx, tz)) return false;
      if (!(tx === endTx && tz === endTz) && isSolidTile(t) && !isWaterDeep(t)) {
        const obsTop = getGroundObstacleTop(t);
        if (obsTop > 0.2 && ry < obsTop - 0.08) return false;
      }
    } else {
      if (ry < FLOOR_HEIGHT + 2.1 && isUpperSolidFixture(ut)) return false;
      if (isTallThroughUpper(t) && getGroundObstacleTop(t) > ry + 0.08) return false;
    }
  }
  return true;
}

export interface SeekerCameraSight {
  horizHalfFov: number;
  vertHalfFov: number;
  pitch: number;
  maxRange: number;
}

export interface SeekerSightMetrics {
  visible: boolean;
  dist: number;
  absAngle: number;
  fillRate: number;
  targetPitch: number;
}

export function isPointInToxicGas(w: WorldState, x: number, z: number, floor = 0): boolean {
  const ev = w.shiftEvent;
  if (ev.phase !== 'active' || ev.type !== 'toxic_gas') return false;
  if (floor > 1) return false;
  return Math.hypot(x - ev.centerX, z - ev.centerZ) <= ev.radius;
}

export function isSteamBlowoutActive(w: WorldState): boolean {
  return w.shiftEvent.phase === 'active' && w.shiftEvent.type === 'steam_blowout';
}

export function isPowerBrownoutActive(w: WorldState): boolean {
  return w.shiftEvent.phase === 'active' && w.shiftEvent.type === 'power_brownout';
}

function hasPassive(config: ShiftConfig, ent: Entity, id: PassivePerkId): boolean {
  return ent.isPlayer && config.passivePerk === id;
}

export function computeSeekerSightMetrics(
  w: WorldState,
  config: ShiftConfig,
  px: number,
  pz: number,
  py?: number,
  ignoreEndTile = false,
  camSight?: SeekerCameraSight,
): SeekerSightMetrics {
  const s = w.seeker;
  if (!s || s.stunTimer > 0) return { visible: false, dist: Infinity, absAngle: Math.PI, fillRate: 0, targetPitch: 0 };

  const diff = DIFFS[config.diff];
  const isPlayerSeeker = config.role === 'seeker' && s.isPlayer;
  let maxRange = isPlayerSeeker ? camSight?.maxRange ?? 48.0 : diff.fovRange;
  // Dynamic Shift Events alter visibility range for both Player and AI Seekers
  if (isPowerBrownoutActive(w)) {
    maxRange *= 0.65;
  } else if (isSteamBlowoutActive(w)) {
    maxRange *= 0.72;
  }
  const targetFloor = Math.max(0, Math.round((py ?? 0) / FLOOR_HEIGHT));
  if (isPointInToxicGas(w, px, pz, targetFloor) || isPointInToxicGas(w, s.x, s.z, s.floor)) {
    maxRange = Math.min(maxRange, 7.5);
  }

  const maxHalfAngle = isPlayerSeeker ? camSight?.horizHalfFov ?? (54 * Math.PI) / 180 : diff.fovHalfAngle;
  const vertHalfFov = isPlayerSeeker ? camSight?.vertHalfFov ?? (38 * Math.PI) / 180 : (45 * Math.PI) / 180;
  const camPitch = isPlayerSeeker ? camSight?.pitch ?? 0 : s.lookPitch;

  const dx = px - s.x;
  const dz = pz - s.z;
  const dist = Math.hypot(dx, dz);
  if (dist > maxRange) return { visible: false, dist, absAngle: Math.PI, fillRate: 0, targetPitch: 0 };

  const eyeY = s.y + 1.54;
  const targetBaseY = py ?? 0;
  const dy = targetBaseY - s.y;
  const isDifferentHeight = Math.abs(dy) > SAME_HEIGHT_TOLERANCE;
  const horizSafe = Math.max(0.25, dist);
  const pMin = Math.atan2(targetBaseY + 0.18 - eyeY, horizSafe);
  const pCenter = Math.atan2(targetBaseY + 0.98 - eyeY, horizSafe);
  const pMax = Math.atan2(targetBaseY + 1.72 - eyeY, horizSafe);

  let absAngle = 0;
  if (dist >= 0.35) {
    const ang = Math.atan2(dz, dx);
    let dAng = ang - s.facing;
    while (dAng > Math.PI) dAng -= Math.PI * 2;
    while (dAng < -Math.PI) dAng += Math.PI * 2;
    absAngle = Math.abs(dAng);
    const angleMargin = isPlayerSeeker ? 0.06 : 0;
    if (absAngle > maxHalfAngle + angleMargin) {
      return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
    }
  }

  if (isDifferentHeight) {
    // Different height (catwalk, stairs, jump, or standing atop props):
    // Seeker CANNOT trigger passive horizontal Alert — must look straight up/down at the Hider with clear 3D sight!
    if (isPlayerSeeker) {
      // Tight direct crosshair alignment horizontally onto the Hider's body
      const directHorizHalf = Math.min(maxHalfAngle, Math.max(0.16, Math.atan2(0.58, Math.max(0.45, dist))));
      if (dist >= 0.35 && absAngle > directHorizHalf) {
        return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
      }
      // Direct vertical pitch alignment onto the Hider's body (must actively look up/down when above/below eye line)
      const lowerBound =
        dy > SAME_HEIGHT_TOLERANCE && pCenter > 0.06 ? Math.max(0.05, pMin - 0.08) : pMin - 0.1;
      const upperBound =
        dy < -SAME_HEIGHT_TOLERANCE && pCenter < -0.06 ? Math.min(-0.05, pMax + 0.08) : pMax + 0.1;
      if (camPitch < lowerBound || camPitch > upperBound) {
        return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
      }
    } else {
      // AI Seeker: looks up or down at clear forward-vertical angles when Hider is exposed on another height
      if (dist >= 0.35 && absAngle > diff.fovHalfAngle * 0.8) {
        return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
      }
      if (Math.abs(pCenter) > 1.08) {
        return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
      }
      if (Math.abs(dy) > 1.8 && dist < 1.15) {
        return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
      }
    }

    // Full 3D ray check (blocks sight through Floor 1 / Tower catwalk slabs, walls, tall units, and mist)
    const clearChest = hasClear3DLOS(w, s.x, eyeY, s.z, px, targetBaseY + 1.05, pz, ignoreEndTile);
    const clearHead = clearChest || hasClear3DLOS(w, s.x, eyeY, s.z, px, targetBaseY + 1.58, pz, ignoreEndTile);
    if (!clearHead) {
      return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
    }
  } else {
    // Same height band (<= 0.55m vertical delta): standard camera frustum + 2D floor LOS
    if (isPlayerSeeker && dist > 0.8) {
      if (pMax < camPitch - vertHalfFov - 0.1 || pMin > camPitch + vertHalfFov + 0.1) {
        return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
      }
    }
    if (dist >= 0.35) {
      const checkFloor = Math.max(0, Math.round(Math.max(s.y, targetBaseY) / FLOOR_HEIGHT));
      if (!hasClearLOS(w, s.x, s.z, px, pz, ignoreEndTile, checkFloor)) {
        return { visible: false, dist, absAngle, fillRate: 0, targetPitch: pCenter };
      }
    }
  }

  // Distance proximity + Line-of-Sight centerline proximity scaling:
  // Smoothly increases as Hiders get closer and centered, strictly capped at 1.50x max.
  const distCloseness = Math.max(0, 1 - Math.min(dist, maxRange) / Math.max(1, maxRange));
  const aimCloseness = Math.max(0, 1 - Math.min(absAngle, maxHalfAngle) / Math.max(0.1, maxHalfAngle));
  const distFactor = isPlayerSeeker
    ? 0.45 + 0.72 * Math.pow(distCloseness, 1.45)
    : 0.62 + 0.56 * Math.pow(distCloseness, 1.35);
  const aimFactor = 0.72 + 0.58 * aimCloseness;
  const fillRate = Math.max(0.35, Math.min(1.5, distFactor * aimFactor));

  return { visible: true, dist, absAngle, fillRate, targetPitch: pCenter };
}

export function isPointInSeekerFOV(
  w: WorldState,
  config: ShiftConfig,
  px: number,
  pz: number,
  ignoreEndTile = false,
  py?: number,
  camSight?: SeekerCameraSight,
): boolean {
  return computeSeekerSightMetrics(w, config, px, pz, py, ignoreEndTile, camSight).visible;
}

export function computeFovPolygon(
  w: WorldState,
  config: ShiftConfig,
  camSight?: SeekerCameraSight,
): Array<{ x: number; z: number }> {
  const s = w.seeker;
  if (!s) return [];
  const diff = DIFFS[config.diff];
  const isPlayerSeeker = config.role === 'seeker' && s.isPlayer;
  let coneRange = isPlayerSeeker ? Math.min(26, camSight?.maxRange ?? 26) : diff.fovRange;
  if (isPowerBrownoutActive(w)) coneRange *= 0.65;
  else if (isSteamBlowoutActive(w)) coneRange *= 0.72;
  if (isPointInToxicGas(w, s.x, s.z, s.floor)) coneRange = Math.min(coneRange, 7.5);
  const coneHalfAngle = isPlayerSeeker ? Math.min((56 * Math.PI) / 180, camSight?.horizHalfFov ?? (50 * Math.PI) / 180) : diff.fovHalfAngle;

  const qSpec = GRAPHICS_PRESETS[config.graphicsQuality ?? 'medium'];
  const rays = isPlayerSeeker ? qSpec.fovRaysPlayer : qSpec.fovRaysAi;
  const rayStep = config.graphicsQuality === 'low' ? 0.42 : config.graphicsQuality === 'high' ? 0.28 : 0.34;
  const pts: Array<{ x: number; z: number }> = [{ x: s.x, z: s.z }];
  const startAng = s.facing - coneHalfAngle;
  const span = coneHalfAngle * 2;
  const sxTile = Math.floor(s.x);
  const szTile = Math.floor(s.z);
  for (let i = 0; i <= rays; i++) {
    const a = startAng + (span * i) / rays;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    let hitDist = coneRange;
    for (let d = 0.25; d <= coneRange; d += rayStep) {
      const rx = s.x + cos * d;
      const rz = s.z + sin * d;
      const tx = Math.floor(rx);
      const tz = Math.floor(rz);
      if (tx !== sxTile || tz !== szTile) {
        if (isTileLOSBlocked(w, tx, tz, s.floor)) {
          hitDist = d;
          break;
        }
      }
    }
    pts.push({ x: s.x + cos * hitDist, z: s.z + sin * hitDist });
  }
  return pts;
}

export function addMeter(w: WorldState, delta: number): void {
  w.meter = Math.max(0, Math.min(100, w.meter + delta));
  if (w.meter > w.peakMeter) w.peakMeter = w.meter;
}

export function addFloater(w: WorldState, x: number, z: number, text: string, color = '#f5a623', y = 2.2): void {
  w.floaters.push({ id: floaterIdSeq++, x, y, z, text, color, life: 1.45, maxLife: 1.45 });
}

export function spawnParticles(
  w: WorldState,
  x: number,
  y: number,
  z: number,
  count: number,
  color: string,
  spread = 0.7,
  rise = 1.4,
): void {
  if (w.particles.length > 260) return;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = Math.random() * spread;
    w.particles.push({
      x: x + (Math.random() - 0.5) * 0.36,
      y: y + Math.random() * 0.3,
      z: z + (Math.random() - 0.5) * 0.36,
      vx: Math.cos(a) * sp,
      vy: rise * (0.65 + Math.random() * 0.65),
      vz: Math.sin(a) * sp,
      life: 0.55 + Math.random() * 0.6,
      maxLife: 1.15,
      size: 0.12 + Math.random() * 0.14,
      color,
    });
  }
}

export function emitNoiseRipple(
  w: WorldState,
  x: number,
  z: number,
  radius: number,
  color = '#f5a623',
  alertSeeker = true,
  y = 0,
): void {
  w.ripples.push({ x, y, z, r: 0.18, maxR: radius, life: 0.78, maxLife: 0.78, color });
  if (alertSeeker && w.seeker && !w.seeker.isPlayer && w.graceTimer <= 0) {
    const dist = Math.hypot(w.seeker.x - x, w.seeker.z - z);
    if (dist <= radius + 9.0) {
      w.seeker.investigatePos = { x, z, floor: Math.max(0, Math.round(y / FLOOR_HEIGHT)) };
      w.seeker.investigateTimer = 5.5;
      if (w.seeker.aiState !== 'PURSUE' && w.seeker.aiState !== 'KNOCK_TARGET') {
        w.seeker.aiState = 'INVESTIGATE';
        w.seeker.alertBadge = '?';
        w.seeker.badgeTimer = 1.6;
      }
    }
  }
}

function findActiveTowerStair(
  w: WorldState,
  tx: number,
  tz: number,
  wx: number,
  wz: number,
  curY: number,
): { cell: TowerDeckCell; stairY: number } | null {
  const cells = w.towerDecks.get(towerKey(tx, tz));
  if (!cells) return null;
  let best: { cell: TowerDeckCell; stairY: number } | null = null;
  for (const cell of cells) {
    if (cell.kind !== 'stair' || cell.stairDir === undefined) continue;
    const sy = cell.floor * FLOOR_HEIGHT + getStairHeightAt(tx, tz, wx, wz, cell.stairDir);
    if (sy <= curY + 0.95 && curY <= (cell.floor + 1) * FLOOR_HEIGHT + 0.55) {
      if (!best || sy > best.stairY) {
        best = { cell, stairY: sy };
      }
    }
  }
  return best;
}

// Compute vertical support surface height under (wx, wz) given current elevation curY
export function getSupportHeightAt(w: WorldState, wx: number, wz: number, curY: number): number {
  const tx = Math.max(0, Math.min(GRID - 1, Math.floor(wx)));
  const tz = Math.max(0, Math.min(GRID - 1, Math.floor(wz)));
  const gt = w.tiles[tz][tx];
  const ut = w.upperTiles[tz][tx];

  let bestY = isWaterShallow(gt) ? -0.06 : 0;

  if (isStairTile(gt)) {
    bestY = Math.max(bestY, getStairHeightAt(tx, tz, wx, wz, w.meta[tz][tx]));
  }
  if (curY >= FLOOR_HEIGHT - 0.55 && hasUpperDeck(ut) && !isTallThroughUpper(gt)) {
    bestY = Math.max(bestY, FLOOR_HEIGHT);
  }

  // Climbable 5F / 10F distillation column decks & switchback stairs
  const tCells = w.towerDecks.get(towerKey(tx, tz));
  if (tCells) {
    for (const cell of tCells) {
      if (cell.kind === 'deck') {
        const deckY = cell.floor * FLOOR_HEIGHT;
        if (deckY <= curY + 0.72 && deckY > bestY) {
          bestY = deckY;
        }
      } else if (cell.kind === 'stair' && cell.stairDir !== undefined) {
        const stairY = cell.floor * FLOOR_HEIGHT + getStairHeightAt(tx, tz, wx, wz, cell.stairDir);
        if (stairY <= curY + 0.95 && curY <= (cell.floor + 1) * FLOOR_HEIGHT + 0.55 && stairY > bestY) {
          bestY = stairY;
        }
      }
    }
  }

  // Allow standing briefly atop jumpable low props (pumps, bollards, valves, hydrants, instruments, coffee sacks, crates)
  const obsTop = getGroundObstacleTop(gt);
  if (obsTop > 0.35 && obsTop <= 1.25 && curY >= obsTop - 0.2) {
    bestY = Math.max(bestY, obsTop);
  }
  return bestY;
}

function isConnectingStairTop(w: WorldState, sx: number, sz: number, fromX: number, fromZ: number): boolean {
  if (sx < 0 || sz < 0 || sx >= GRID || sz >= GRID) return false;
  if (w.tiles[sz][sx] !== TileType.STAIR) return false;
  const sd = DIRS[w.meta[sz][sx] & 3];
  return sx + sd.dx === fromX && sz + sd.dz === fromZ;
}

function isConnectingTowerStairTop(
  w: WorldState,
  sx: number,
  sz: number,
  fromX: number,
  fromZ: number,
  fromFloor: number,
): boolean {
  if (fromFloor < 1) return false;
  const downStair = getTowerStairAt(w.towerDecks, sx, sz, fromFloor - 1);
  if (!downStair || downStair.stairDir === undefined) return false;
  const sd = DIRS[downStair.stairDir & 3];
  return sx + sd.dx === fromX && sz + sd.dz === fromZ;
}

export function moveEntityWithCollision(w: WorldState, ent: Entity, dx: number, dz: number): void {
  const r = 0.26;
  const curTx = Math.max(0, Math.min(GRID - 1, Math.floor(ent.x)));
  const curTz = Math.max(0, Math.min(GRID - 1, Math.floor(ent.z)));
  const curUt = w.upperTiles[curTz][curTx];
  const curFloor = Math.max(0, Math.round(ent.y / FLOOR_HEIGHT));
  const onUpper = curFloor === 1 && ent.y >= FLOOR_HEIGHT - 0.45 && hasUpperDeck(curUt);
  const curTowerDeck = curFloor >= 1 ? getTowerDeckAt(w.towerDecks, curTx, curTz, curFloor) : undefined;
  const curTowerStair = findActiveTowerStair(w, curTx, curTz, ent.x, ent.z, ent.y);

  const canMoveTo = (nx: number, nz: number): boolean => {
    const pts: Array<[number, number]> = [
      [nx - r, nz - r],
      [nx + r, nz - r],
      [nx - r, nz + r],
      [nx + r, nz + r],
    ];
    for (const [px, pz] of pts) {
      const tx = Math.floor(px);
      const tz = Math.floor(pz);
      if (tx <= 0 || tz <= 0 || tx >= GRID - 1 || tz >= GRID - 1) return false;

      const gt = w.tiles[tz][tx];
      const ut = w.upperTiles[tz][tx];

      // Handrail containment while actively ascending/descending a tower switchback staircase
      if (curTowerStair && curTowerStair.cell.stairDir !== undefined) {
        const sd = DIRS[curTowerStair.cell.stairDir & 3];
        if (curTowerStair.cell.floor >= 1 || ent.y > 0.25) {
          if (sd.dx !== 0 && tz !== curTz) return false;
          if (sd.dz !== 0 && tx !== curTx) return false;
        }
      }

      if (ent.y >= FLOOR_HEIGHT - 0.45) {
        // Elevated Floor 1..10 movement & railing collision
        if (isTallThroughUpper(gt) && getGroundObstacleTop(gt) > ent.y + 0.1) return false;
        if (curFloor === 1 && isUpperSolidFixture(ut)) return false;

        // Tower catwalk deck railings (Floors 1..10)
        if (curTowerDeck && ent.y < curFloor * FLOOR_HEIGHT + 0.48) {
          const sameDeck = Boolean(getTowerDeckAt(w.towerDecks, tx, tz, curFloor));
          const f1Deck = curFloor === 1 && hasUpperDeck(ut);
          const upStair = Boolean(getTowerStairAt(w.towerDecks, tx, tz, curFloor));
          const downStair = isConnectingTowerStairTop(w, tx, tz, curTx, curTz, curFloor);
          if (!sameDeck && !f1Deck && !upStair && !downStair) {
            return false;
          }
        } else if (onUpper && !curTowerDeck && curUt === UpperTileType.PLATFORM && ent.y < FLOOR_HEIGHT + 0.42) {
          // Standard Floor 1 railed catwalk edge
          if (
            !hasUpperDeck(ut) &&
            !isConnectingStairTop(w, tx, tz, curTx, curTz) &&
            !getTowerDeckAt(w.towerDecks, tx, tz, 1) &&
            !getTowerStairAt(w.towerDecks, tx, tz, 1)
          ) {
            return false;
          }
        }
      } else {
        // Ground & F0 Stair movement
        // Block entering the ground-level tower staircase from the high side/sides (must enter from foot tile)
        if (tx !== curTx || tz !== curTz) {
          const gStair = getTowerStairAt(w.towerDecks, tx, tz, 0);
          if (gStair && gStair.stairDir !== undefined && curTowerStair?.cell !== gStair) {
            const sd = DIRS[gStair.stairDir & 3];
            if (curTx !== tx - sd.dx || curTz !== tz - sd.dz) return false;
          }
        }
        if (isSolidTile(gt)) {
          if (isWaterDeep(gt)) {
            // Leapable while airborne!
            if (ent.y <= 0.14) return false;
          } else {
            const topH = getGroundObstacleTop(gt);
            if (topH > 1.25 || ent.y < topH - 0.18) return false;
          }
        }
      }
    }
    return true;
  };

  if (canMoveTo(ent.x + dx, ent.z)) ent.x += dx;
  if (canMoveTo(ent.x, ent.z + dz)) ent.z += dz;
}

function getAlertScale(config: ShiftConfig, hider: Entity): number {
  if (config.role === 'hider' && !hider.isPlayer) return 0.62;
  return 1.0;
}

export function eliminateHiderOnTag(
  w: WorldState,
  config: ShiftConfig,
  hider: Entity,
  _sourceX: number,
  _sourceZ: number,
): boolean {
  if (hider.eliminated) return false;
  hider.eliminated = true;
  if (hider.hiddenVessel) {
    hider.hiddenVessel.occupant = null;
    hider.hiddenVessel = null;
  }
  hider.path = [];
  hider.pendingAction = null;
  hider.sprinting = false;
  hider.sprintPath = false;
  hider.inFovPrev = false;
  hider.immuneTimer = 0;
  hider.thermalRevealTimer = 0;
  hider.revealedTimer = 0;
  hider.shiverMeter = 0;

  const gain = 25;
  addMeter(w, gain);
  w.stats.eliminations++;
  w.stats.flushes++;

  if (w.seeker && w.seeker.aiTargetHider === hider) {
    w.seeker.aiTargetHider = null;
  }

  // If the Hider player was eliminated while teammates remain, pick nearest survivor for Spectate mode
  if (config.role === 'hider' && hider.isPlayer) {
    const alive = getAliveHiders(w);
    if (alive.length > 0) {
      alive.sort(
        (a, b) => Math.hypot(a.x - hider.x, a.z - hider.z) - Math.hypot(b.x - hider.x, b.z - hider.z),
      );
      w.spectateTargetId = alive[0].id;
    } else {
      w.spectateTargetId = null;
    }
  }

  const player = getPlayerEntity(w, config);
  const nearPlayer = !player || Math.hypot(hider.x - player.x, hider.z - player.z) < 20;
  if (hider.isPlayer || config.role === 'seeker') {
    w.hitstop = 0.04;
    w.shake = 0.26;
  }
  if (nearPlayer || hider.isPlayer || config.role === 'seeker') {
    SFX.eliminate();
  }
  emitNoiseRipple(w, hider.x, hider.z, 5.4, '#ff4d4f', false, hider.y);
  spawnParticles(w, hider.x, hider.y + 1.0, hider.z, 16, '#ff4d4f', 1.6, 2.2);
  addFloater(w, hider.x, hider.z, `ELIMINATED +${gain}%`, '#ff4d4f', hider.y + 2.2);
  return true;
}

export function triggerFlush(
  w: WorldState,
  config: ShiftConfig,
  hider: Entity,
  sourceX: number,
  sourceZ: number,
  reasonPrefix = 'FLUSHED',
): boolean {
  if (hider.eliminated) return false;
  const gain = reasonPrefix === 'HYPOTHERMIA' ? Math.round(25 * getAlertScale(config, hider)) : 25;
  addMeter(w, gain);
  w.stats.flushes++;

  if (hider.hiddenVessel) {
    const v = hider.hiddenVessel;
    v.occupant = null;
    v.knockFlash = 0.5;
    const exitSpot = nearestAdjacentWalkable(w.tiles, v.x, v.z, sourceX, sourceZ) || { x: v.x, z: v.z };
    hider.x = exitSpot.x + 0.5;
    hider.z = exitSpot.z + 0.5;
    hider.y = 0;
    hider.vy = 0;
    hider.floor = 0;
    hider.grounded = true;
    hider.hiddenVessel = null;
  }

  hider.shiverMeter = 0;
  hider.adrenalineTimer = 1.25;
  hider.immuneTimer = 0; // No post-flush/tag immunity cooldown
  if (reasonPrefix !== 'HYPOTHERMIA') {
    // Vessel flush pops Hider out REVEALED so Seeker bypasses 5s spotting delay during chase!
    hider.revealedTimer = Math.max(hider.revealedTimer, 8.0);
    hider.thermalRevealTimer = Math.max(hider.thermalRevealTimer, 8.0);
  }
  hider.path = [];
  hider.pendingAction = null;
  hider.alertBadge = '!';
  hider.badgeTimer = 1.2;

  const dx = hider.x - sourceX;
  const dz = hider.z - sourceZ;
  const d = Math.hypot(dx, dz) || 1;
  moveEntityWithCollision(w, hider, (dx / d) * 0.42, (dz / d) * 0.42);

  const player = getPlayerEntity(w, config);
  const nearPlayer = !player || Math.hypot(hider.x - player.x, hider.z - player.z) < 16;
  if (hider.isPlayer || config.role === 'seeker') {
    w.hitstop = 0.04;
    w.shake = 0.24;
  }
  if (nearPlayer) {
    SFX.flushPop();
    SFX.alertSting();
  }
  emitNoiseRipple(w, hider.x, hider.z, 5.2, '#ff4d4f', false, hider.y);
  spawnParticles(w, hider.x, hider.y + 1.0, hider.z, 12, '#ffae38', 1.4, 2.0);
  const label = reasonPrefix === 'FLUSHED' ? `FLUSHED · REVEALED +${gain}%` : `${reasonPrefix} +${gain}%`;
  addFloater(w, hider.x, hider.z, label, '#ff4d4f', hider.y + 2.2);
  return true;
}

export function tryEnterVessel(w: WorldState, config: ShiftConfig, hider: Entity, vessel: VesselState): boolean {
  if (hider.eliminated || hider.hiddenVessel) return false;
  if (vessel.occupant) {
    if (hider.isPlayer) addFloater(w, vessel.x + 0.5, vessel.z + 0.5, 'OCCUPIED BY ALLY', '#f5a623');
    return false;
  }
  if (isColdVessel(vessel.type) && vessel.defrostTimer > 0) {
    if (hider.isPlayer) addFloater(w, vessel.x + 0.5, vessel.z + 0.5, 'DEFROSTING', '#ff7a33');
    return false;
  }
  const dist = Math.hypot(hider.x - (vessel.x + 0.5), hider.z - (vessel.z + 0.5));
  if (dist > 1.95 || hider.y > 1.6) return false;

  const spotted =
    w.graceTimer <= 0 &&
    hider.immuneTimer <= 0 &&
    (isPointInSeekerFOV(w, config, hider.x, hider.z, false, hider.y) ||
      isPointInSeekerFOV(w, config, vessel.x + 0.5, vessel.z + 0.5, true, 0));

  vessel.occupant = hider;
  hider.hiddenVessel = vessel;
  hider.x = vessel.x + 0.5;
  hider.y = 0;
  hider.vy = 0;
  hider.floor = 0;
  hider.grounded = true;
  hider.z = vessel.z + 0.5;
  hider.path = [];
  hider.pendingAction = null;
  hider.sprinting = false;
  if (hider.isPlayer) SFX.hatch();

  if (spotted) {
    const gain = Math.round(15 * getAlertScale(config, hider));
    addMeter(w, gain);
    w.stats.spottedEntries++;
    if (hider.isPlayer || config.role === 'seeker') SFX.alertSting();
    addFloater(w, vessel.x + 0.5, vessel.z + 0.5, `SPOTTED +${gain}%`, '#ff4d4f');
    if (w.seeker) {
      w.seeker.alertBadge = '!';
      w.seeker.badgeTimer = 1.6;
      if (!w.seeker.isPlayer) {
        w.seeker.knockQueue.unshift({ x: vessel.x, z: vessel.z });
        w.seeker.aiState = 'KNOCK_TARGET';
      }
    }
  } else if (hider.isPlayer) {
    addFloater(w, vessel.x + 0.5, vessel.z + 0.5, 'CONCEALED', '#39e58c');
  }
  return true;
}

export function exitVessel(w: WorldState, hider: Entity): boolean {
  if (!hider.hiddenVessel) return false;
  const v = hider.hiddenVessel;
  const awayX = w.seeker ? v.x + 0.5 - (w.seeker.x - (v.x + 0.5)) : v.x;
  const awayZ = w.seeker ? v.z + 0.5 - (w.seeker.z - (v.z + 0.5)) : v.z;
  const spot = nearestAdjacentWalkable(w.tiles, v.x, v.z, awayX, awayZ);
  v.occupant = null;
  hider.hiddenVessel = null;
  if (spot) {
    hider.x = spot.x + 0.5;
    hider.z = spot.z + 0.5;
    hider.y = 0;
    hider.vy = 0;
    hider.floor = 0;
    hider.grounded = true;
  }
  if (hider.isPlayer) SFX.hatch();
  return true;
}

export function tryPullValve(w: WorldState, actor: Entity, valve: ValveState, config?: ShiftConfig): boolean {
  const vy = valve.floor * FLOOR_HEIGHT;
  if (valve.cooldown > 0) {
    if (actor.isPlayer) {
      addFloater(w, valve.x + 0.5, valve.z + 0.5, `REPRESSURIZING ${Math.ceil(valve.cooldown)}s`, '#8fa4b8', vy + 2.2);
    }
    return false;
  }
  const hasTurboVent = Boolean(actor.isPlayer && config?.activePerk === 'turbo_vent_surge');
  const reach = hasTurboVent ? 2.85 : 1.95;
  const dist = Math.hypot(actor.x - (valve.x + 0.5), actor.z - (valve.z + 0.5));
  if (dist > reach || Math.abs(actor.y - vy) > 1.6) return false;

  valve.activeTimer = hasTurboVent ? 8.2 : 5.5;
  valve.cooldown = hasTurboVent ? 9.75 : 15.0;
  w.stats.valvesPulled++;
  SFX.steam();
  emitNoiseRipple(w, valve.x + 0.5, valve.z + 0.5, 9.0, '#39e58c', false, vy);
  spawnParticles(w, valve.x + 0.5, vy + 1.3, valve.z + 0.5, hasTurboVent ? 24 : 16, '#dcebf5', 1.2, 2.3);
  addFloater(w, valve.x + 0.5, valve.z + 0.5, hasTurboVent ? 'TURBO STEAM VENTED!' : 'STEAM VENTED!', '#39e58c', vy + 2.2);

  if (w.seeker && !w.seeker.isPlayer && w.graceTimer <= 0) {
    w.seeker.investigatePos = { x: valve.x + 0.5, z: valve.z + 0.5, floor: valve.floor };
    w.seeker.investigateTimer = 7.0;
    w.seeker.alertBadge = '?';
    w.seeker.badgeTimer = 2.0;
    const nearby = w.vessels.filter((v) => Math.hypot(v.x - valve.x, v.z - valve.z) <= 2.45);
    for (const nv of nearby) {
      if (!w.seeker.knockQueue.some((q) => q.x === nv.x && q.z === nv.z)) {
        w.seeker.knockQueue.push({ x: nv.x, z: nv.z });
      }
    }
    w.seeker.aiState = nearby.length > 0 && valve.floor === 0 ? 'KNOCK_TARGET' : 'INVESTIGATE';
  }
  return true;
}

export function tryTriggerController(
  w: WorldState,
  config: ShiftConfig,
  actor: Entity,
  ctrl: ControllerState,
): boolean {
  if (actor.stunTimer > 0) return false;
  const cy = ctrl.floor * FLOOR_HEIGHT;
  if (isPowerBrownoutActive(w)) {
    if (actor.isPlayer) {
      addFloater(w, ctrl.x + 0.5, ctrl.z + 0.5, 'PLC OFFLINE (BROWNOUT)', '#ff4d4f', cy + 2.2);
    }
    return false;
  }
  if (ctrl.cooldown > 0) {
    if (actor.isPlayer) {
      addFloater(w, ctrl.x + 0.5, ctrl.z + 0.5, `PLC REBOOT ${Math.ceil(ctrl.cooldown)}s`, '#8fa4b8', cy + 2.2);
    }
    return false;
  }
  const dist = Math.hypot(actor.x - (ctrl.x + 0.5), actor.z - (ctrl.z + 0.5));
  if (dist > 2.05 || Math.abs(actor.y - cy) > 1.6) return false;

  ctrl.cooldown = 18.0;
  ctrl.activeTimer = 5.0;

  if (actor.role === 'hider') {
    ctrl.mode = 'decoy';
    w.stats.valvesPulled++;
    SFX.scadaTrigger(false);
    const hasXray = hasPassive(config, actor, 'extended_xray');
    emitNoiseRipple(w, ctrl.x + 0.5, ctrl.z + 0.5, hasXray ? 14.5 : 11.5, '#f5a623', true, cy);
    spawnParticles(w, ctrl.x + 0.5, cy + 1.8, ctrl.z + 0.5, 10, '#f5a623', 0.9, 1.6);
    addFloater(w, ctrl.x + 0.5, ctrl.z + 0.5, 'SCADA DECOY TRIPPED!', '#f5a623', cy + 2.2);

    if (hasXray && w.seeker) {
      // Extended X-Ray passive lets Hider track Seeker briefly when tripping SCADA
      w.seeker.alertBadge = 'TRACKED';
      w.seeker.badgeTimer = 4.5;
      addFloater(w, w.seeker.x, w.seeker.z, 'X-RAY PING', '#c084fc', w.seeker.y + 2.3);
    }

    let nearestValve: ValveState | null = null;
    let bestVD = hasXray ? 19.5 : 14.0;
    for (const vl of w.valves) {
      if (vl.cooldown > 0) continue;
      const d = Math.hypot(vl.x - ctrl.x, vl.z - ctrl.z);
      if (d < bestVD) {
        bestVD = d;
        nearestValve = vl;
      }
    }
    if (nearestValve) {
      const nvy = nearestValve.floor * FLOOR_HEIGHT;
      nearestValve.activeTimer = actor.isPlayer && config.activePerk === 'turbo_vent_surge' ? 8.2 : 5.5;
      nearestValve.cooldown = actor.isPlayer && config.activePerk === 'turbo_vent_surge' ? 9.75 : 15.0;
      SFX.steam();
      spawnParticles(w, nearestValve.x + 0.5, nvy + 1.3, nearestValve.z + 0.5, 14, '#c8f7e0', 1.0, 2.0);
      addFloater(w, nearestValve.x + 0.5, nearestValve.z + 0.5, 'REMOTE VENT!', '#39e58c', nvy + 2.2);
    }

    if (w.seeker && !w.seeker.isPlayer && w.graceTimer <= 0) {
      w.seeker.investigatePos = { x: ctrl.x + 0.5, z: ctrl.z + 0.5, floor: ctrl.floor };
      w.seeker.investigateTimer = 7.5;
      w.seeker.alertBadge = '?';
      w.seeker.badgeTimer = 2.0;
      w.seeker.aiState = 'INVESTIGATE';
    }
    return true;
  } else {
    ctrl.mode = 'scan';
    const hasXray = hasPassive(config, actor, 'extended_xray');
    const scanRadius = hasXray ? 16.0 : 11.5;
    w.pulses.push({ x: ctrl.x + 0.5, y: cy, z: ctrl.z + 0.5, r: 0.3, maxR: scanRadius, life: 0.85, maxLife: 0.85 });
    SFX.scadaTrigger(true);

    for (const vl of w.valves) {
      if (Math.hypot(vl.x - ctrl.x, vl.z - ctrl.z) <= 14.0) vl.activeTimer = 0;
    }

    let hits = 0;
    const revealDur = hasXray ? 5.6 : 4.0;
    for (const h of w.hiders) {
      if (h.eliminated) continue;
      const d = Math.hypot(h.x - (ctrl.x + 0.5), h.z - (ctrl.z + 0.5));
      if (d <= scanRadius) {
        if (isThermalMasked(w, h)) {
          addFloater(w, h.x, h.z, 'THERMAL MASKED', '#39e58c', h.y + 2.2);
        } else {
          const gain = Math.round(8 * getAlertScale(config, h));
          h.thermalRevealTimer = Math.max(h.thermalRevealTimer, revealDur);
          h.revealedTimer = Math.max(h.revealedTimer, revealDur);
          hits++;
          w.stats.thermalPings++;
          addMeter(w, gain);
          addFloater(w, h.x, h.z, `DCS SCAN +${gain}%`, '#5ce1e6', h.y + 2.2);
        }
      }
    }
    if (hits > 0) {
      SFX.alertSting();
      w.shake = 0.16;
      addFloater(w, ctrl.x + 0.5, ctrl.z + 0.5, `DCS SCAN: ${hits} DETECTED`, '#5ce1e6', cy + 2.2);
    } else {
      addFloater(w, ctrl.x + 0.5, ctrl.z + 0.5, 'DCS SCAN CLEAR', '#5ce1e6', cy + 2.2);
    }
    return true;
  }
}

export function tryKnockVessel(w: WorldState, config: ShiftConfig, seeker: Entity, vessel: VesselState): boolean {
  if (w.graceTimer > 0 || seeker.knockCooldown > 0 || seeker.stunTimer > 0) return false;
  const dist = Math.hypot(seeker.x - (vessel.x + 0.5), seeker.z - (vessel.z + 0.5));
  if (dist > 1.95 || seeker.y > 1.6) return false;

  vessel.knockFlash = 0.4;
  seeker.checkedVesselTimes[`${vessel.x},${vessel.z}`] = w.stats.shiftElapsed;
  if (vessel.occupant) {
    triggerFlush(w, config, vessel.occupant, seeker.x, seeker.z, 'FLUSHED');
    return true;
  }
  const player = getPlayerEntity(w, config);
  if (seeker.isPlayer || (player && Math.hypot(vessel.x + 0.5 - player.x, vessel.z + 0.5 - player.z) < 12)) {
    SFX.knock(false);
  }
  emitNoiseRipple(w, vessel.x + 0.5, vessel.z + 0.5, 2.4, '#8fa4b8', false, 0);
  addFloater(w, vessel.x + 0.5, vessel.z + 0.5, 'EMPTY', '#8fa4b8');
  if (seeker.isPlayer) {
    seeker.knockCooldown = hasPassive(config, seeker, 'grip_lock_treads') ? 0.8 : 1.5;
  }
  return false;
}

export function triggerThermalPulse(w: WorldState, config: ShiftConfig, seeker: Entity): boolean {
  if (w.graceTimer > 0 || seeker.pulseCooldown > 0 || seeker.stunTimer > 0) return false;
  const hasXray = hasPassive(config, seeker, 'extended_xray');
  const pulseRadius = hasXray ? THERMAL_PULSE_RADIUS + 4.5 : THERMAL_PULSE_RADIUS;
  seeker.pulseCooldown = hasXray ? 6.0 : 8.0;
  w.pulses.push({ x: seeker.x, y: seeker.y, z: seeker.z, r: 0.3, maxR: pulseRadius, life: 0.9, maxLife: 0.9 });
  SFX.sonar();

  let hits = 0;
  const revealDur = hasXray ? 5.8 : 4.5;
  for (const h of w.hiders) {
    if (h.eliminated) continue;
    const dist = Math.hypot(h.x - seeker.x, h.z - seeker.z);
    if (dist <= pulseRadius) {
      if (isThermalMasked(w, h)) {
        addFloater(w, h.x, h.z, 'THERMAL MASKED', '#39e58c', h.y + 2.2);
      } else {
        const gain = Math.round(10 * getAlertScale(config, h));
        h.thermalRevealTimer = Math.max(h.thermalRevealTimer, revealDur);
        h.revealedTimer = Math.max(h.revealedTimer, revealDur);
        hits++;
        w.stats.thermalPings++;
        addMeter(w, gain);
        addFloater(w, h.x, h.z, `THERMAL PING +${gain}%`, '#ff4d4f', h.y + 2.2);
        if (!seeker.isPlayer) {
          if (h.hiddenVessel) {
            seeker.knockQueue.unshift({ x: h.hiddenVessel.x, z: h.hiddenVessel.z });
            seeker.aiState = 'KNOCK_TARGET';
          } else {
            seeker.investigatePos = { x: h.x, z: h.z, floor: h.floor };
            seeker.investigateTimer = 5.0;
            seeker.aiState = 'INVESTIGATE';
          }
        }
      }
    }
  }
  // Decoy flares also ping falsely on thermal scans!
  for (const fl of w.decoyFlares) {
    if (Math.hypot(fl.x - seeker.x, fl.z - seeker.z) <= pulseRadius) {
      addFloater(w, fl.x, fl.z, 'HEAT SIGNATURE', '#ff6b4a', fl.y + 2.0);
    }
  }
  if (hits > 0) {
    SFX.alertSting();
    w.shake = 0.18;
  }
  return true;
}

export function triggerActivePerk(w: WorldState, config: ShiftConfig, actor: Entity): boolean {
  if (!actor || actor.eliminated || actor.stunTimer > 0) return false;
  if (actor.activePerkCooldown > 0) {
    if (actor.isPlayer) SFX.stunDry();
    return false;
  }
  const spec = getActivePerkSpec(config.activePerk);
  const cd = spec.cooldown ?? 35;
  const dur = spec.duration ?? 5;

  if (config.activePerk === 'adrenaline_overdrive') {
    if (actor.hiddenVessel) return false;
    actor.activePerkTimer = dur;
    actor.activePerkCooldown = cd;
    actor.stamina = Math.min(100, actor.stamina + 35);
    w.stats.perksUsed++;
    SFX.perkTrigger('speed');
    spawnParticles(w, actor.x, actor.y + 1.0, actor.z, 12, '#f5a623', 1.1, 1.4);
    addFloater(w, actor.x, actor.z, 'OVERDRIVE +35% SPD!', '#f5a623', actor.y + 2.2);
    return true;
  }

  if (config.activePerk === 'acoustic_shroud') {
    actor.activePerkTimer = dur;
    actor.activePerkCooldown = cd;
    w.stats.perksUsed++;
    SFX.perkTrigger('shroud');
    spawnParticles(w, actor.x, actor.y + 1.0, actor.z, 10, '#5ce1e6', 0.9, 1.1);
    addFloater(w, actor.x, actor.z, 'ACOUSTIC SHROUD ACTIVE', '#5ce1e6', actor.y + 2.2);
    return true;
  }

  if (config.activePerk === 'decoy_flare') {
    if (actor.hiddenVessel) return false;
    actor.activePerkTimer = dur;
    actor.activePerkCooldown = cd;
    w.decoyFlares.push({
      id: w.nextFlareId++,
      x: actor.x,
      y: actor.y,
      z: actor.z,
      floor: actor.floor,
      timer: dur,
      maxTimer: dur,
      pulseAccum: 0,
      ownerRole: actor.role,
    });
    w.stats.perksUsed++;
    SFX.perkTrigger('flare');
    emitNoiseRipple(w, actor.x, actor.z, 14.5, '#ff6b4a', actor.role === 'hider', actor.y);
    spawnParticles(w, actor.x, actor.y + 0.6, actor.z, 16, '#ff6b4a', 1.2, 2.2);
    addFloater(w, actor.x, actor.z, 'DECOY FLARE DEPLOYED!', '#ff6b4a', actor.y + 2.2);
    if (actor.role === 'hider' && w.seeker && !w.seeker.isPlayer && w.graceTimer <= 0) {
      if (w.seeker.aiState !== 'PURSUE') {
        w.seeker.investigatePos = { x: actor.x, z: actor.z, floor: actor.floor };
        w.seeker.investigateTimer = 8.5;
        w.seeker.aiState = 'INVESTIGATE';
        w.seeker.alertBadge = '!';
        w.seeker.badgeTimer = 2.5;
      }
    }
    return true;
  }

  if (config.activePerk === 'turbo_vent_surge') {
    actor.activePerkTimer = dur;
    actor.activePerkCooldown = cd;
    w.stats.perksUsed++;
    SFX.perkTrigger('vent');
    // Remotely surge nearest relief valve within 10m (even bypassing cooldown!) or nearest steam vent
    let bestValve: ValveState | null = null;
    let bestVD = 10.5;
    for (const vl of w.valves) {
      const d = Math.hypot(vl.x + 0.5 - actor.x, vl.z + 0.5 - actor.z);
      if (d < bestVD) {
        bestVD = d;
        bestValve = vl;
      }
    }
    if (bestValve) {
      const vy = bestValve.floor * FLOOR_HEIGHT;
      bestValve.activeTimer = Math.max(bestValve.activeTimer, 9.5);
      bestValve.cooldown = 9.75;
      w.stats.valvesPulled++;
      emitNoiseRipple(w, bestValve.x + 0.5, bestValve.z + 0.5, 11.0, '#a7f3d0', actor.role === 'hider', vy);
      spawnParticles(w, bestValve.x + 0.5, vy + 1.3, bestValve.z + 0.5, 22, '#dcebf5', 1.4, 2.5);
      addFloater(w, bestValve.x + 0.5, bestValve.z + 0.5, 'TURBO VENT SURGE!', '#a7f3d0', vy + 2.3);
      return true;
    }
    let surgedVent = false;
    for (const vn of w.vents) {
      if (Math.hypot(vn.x + 0.5 - actor.x, vn.z + 0.5 - actor.z) <= 10.5) {
        vn.phase = 0;
        vn.active = true;
        spawnParticles(w, vn.x + 0.5, 0.5, vn.z + 0.5, 18, '#dcebf5', 1.3, 2.3);
        surgedVent = true;
      }
    }
    if (surgedVent) {
      addFloater(w, actor.x, actor.z, 'LOCAL VENTS SURGED!', '#a7f3d0', actor.y + 2.2);
    } else {
      // Fallback: immediate emergency steam burst at player's tile
      emitNoiseRipple(w, actor.x, actor.z, 9.5, '#a7f3d0', actor.role === 'hider', actor.y);
      spawnParticles(w, actor.x, actor.y + 0.9, actor.z, 22, '#dcebf5', 1.5, 2.2);
      addFloater(w, actor.x, actor.z, 'PRESSURE STEAM BURST!', '#a7f3d0', actor.y + 2.2);
    }
    return true;
  }

  return false;
}

export function triggerHiderStun(w: WorldState, config: ShiftConfig, hider: Entity): boolean {
  const s = w.seeker;
  if (!s || hider.role !== 'hider' || hider.eliminated || hider.hiddenVessel) return false;

  if (w.graceTimer > 0) {
    if (hider.isPlayer) {
      SFX.stunDry();
      addFloater(w, hider.x, hider.z, 'GRACE PERIOD ACTIVE', '#8fa4b8', hider.y + 2.2);
    }
    return false;
  }

  if (hider.stunCooldown > 0) {
    if (hider.isPlayer) {
      SFX.stunDry();
    }
    return false;
  }

  if (s.stunTimer > 0) {
    if (hider.isPlayer) {
      SFX.stunDry();
      addFloater(w, hider.x, hider.z, 'SEEKER ALREADY STUNNED', '#5ce1e6', hider.y + 2.2);
    }
    return false;
  }

  const dist = Math.hypot(s.x - hider.x, s.z - hider.z);
  const dy = Math.abs(s.y - hider.y);
  if (dist > STUN_RANGE || dy > 2.0) {
    if (hider.isPlayer) {
      SFX.stunDry();
      addFloater(w, hider.x, hider.z, `TOO FAR (${dist.toFixed(1)}m / ${STUN_RANGE.toFixed(1)}m)`, '#f5a623', hider.y + 2.2);
    }
    return false;
  }

  // Successful close-range stun: 3.5s full lock, 120s cooldown, resets Seeker visual lock-on bar
  hider.stunCooldown = STUN_COOLDOWN;
  s.stunTimer = STUN_DURATION;
  s.path = [];
  s.pendingAction = null;
  s.sprinting = false;
  s.sprintPath = false;
  s.jumpBufferTimer = 0;
  s.alertBadge = 'STUNNED';
  s.badgeTimer = STUN_DURATION;

  w.spotLockTimer = 0;
  w.spotLockActive = false;
  w.spotLockRate = 0;
  w.spotLockTickAccum = 0;
  w.revealedInFov = false;
  for (const h of w.hiders) {
    h.inFovPrev = false;
  }

  w.stats.stunsLanded++;
  const player = getPlayerEntity(w, config);
  const nearPlayer = !player || Math.hypot(s.x - player.x, s.z - player.z) < 22;
  if (hider.isPlayer || config.role === 'seeker') {
    w.hitstop = 0.045;
    w.shake = 0.3;
  }
  if (nearPlayer || hider.isPlayer || config.role === 'seeker') {
    SFX.stunHit();
  }
  emitNoiseRipple(w, s.x, s.z, 4.4, '#5ce1e6', false, s.y + 0.15);
  spawnParticles(w, s.x, s.y + 1.25, s.z, 18, '#5ce1e6', 1.65, 2.1);
  spawnParticles(w, s.x, s.y + 1.45, s.z, 10, '#f5a623', 1.35, 1.8);
  addFloater(w, s.x, s.z, `STUNNED ${STUN_DURATION.toFixed(1)}s!`, '#5ce1e6', s.y + 2.4);
  return true;
}

export interface ContextAction {
  type: 'exit' | 'hide' | 'valve' | 'knock' | 'occupied' | 'controller';
  label: string;
  tx: number;
  tz: number;
  floor?: 0 | 1;
  vessel?: VesselState;
  valve?: ValveState;
  controller?: ControllerState;
}

export function getContextInteraction(
  w: WorldState,
  player: Entity | null,
  preferredTile?: { tx: number; tz: number; floor?: 0 | 1 } | null,
): ContextAction | null {
  if (!player || player.eliminated) return null;
  if (player.floor >= 2) return null;
  const pf = player.floor as 0 | 1;
  if (player.role === 'hider') {
    if (player.hiddenVessel) {
      return {
        type: 'exit',
        label: `Exit ${getVesselDisplayName(player.hiddenVessel.type)}`,
        tx: player.hiddenVessel.x,
        tz: player.hiddenVessel.z,
        vessel: player.hiddenVessel,
      };
    }
    if (preferredTile) {
      if (pf === 0) {
        const pv = getVesselAt(w, preferredTile.tx, preferredTile.tz);
        if (pv && Math.hypot(player.x - (pv.x + 0.5), player.z - (pv.z + 0.5)) <= 1.95) {
          if (pv.occupant) {
            return { type: 'occupied', label: 'Occupied', tx: pv.x, tz: pv.z, vessel: pv };
          }
          if (!(isColdVessel(pv.type) && pv.defrostTimer > 0)) {
            return { type: 'hide', label: `Hide: ${getVesselDisplayName(pv.type)}`, tx: pv.x, tz: pv.z, vessel: pv };
          }
        }
      }
      const pvl = getValveAt(w, preferredTile.tx, preferredTile.tz, pf);
      if (
        pvl &&
        pvl.floor === pf &&
        pvl.cooldown <= 0 &&
        Math.hypot(player.x - (pvl.x + 0.5), player.z - (pvl.z + 0.5)) <= 1.95
      ) {
        return { type: 'valve', label: 'Vent Valve', tx: pvl.x, tz: pvl.z, floor: pvl.floor, valve: pvl };
      }
      const pc = getControllerAt(w, preferredTile.tx, preferredTile.tz, pf);
      if (
        pc &&
        pc.floor === pf &&
        pc.cooldown <= 0 &&
        Math.hypot(player.x - (pc.x + 0.5), player.z - (pc.z + 0.5)) <= 2.05
      ) {
        return {
          type: 'controller',
          label: isPowerBrownoutActive(w) ? 'PLC OFFLINE (BROWNOUT)' : 'Trip SCADA',
          tx: pc.x,
          tz: pc.z,
          floor: pc.floor,
          controller: pc,
        };
      }
    }

    let best: ContextAction | null = null;
    let bestD = 1.85;
    if (pf === 0) {
      for (const v of w.vessels) {
        if (v.occupant) continue;
        if (isColdVessel(v.type) && v.defrostTimer > 0) continue;
        const d = Math.hypot(player.x - (v.x + 0.5), player.z - (v.z + 0.5));
        if (d < bestD) {
          bestD = d;
          best = { type: 'hide', label: `Hide: ${getVesselDisplayName(v.type)}`, tx: v.x, tz: v.z, vessel: v };
        }
      }
    }
    for (const vl of w.valves) {
      if (vl.floor !== pf || vl.cooldown > 0) continue;
      const d = Math.hypot(player.x - (vl.x + 0.5), player.z - (vl.z + 0.5));
      if (d < bestD) {
        bestD = d;
        best = { type: 'valve', label: 'Vent Valve', tx: vl.x, tz: vl.z, floor: vl.floor, valve: vl };
      }
    }
    for (const ctrl of w.controllers) {
      if (ctrl.floor !== pf || ctrl.cooldown > 0) continue;
      const d = Math.hypot(player.x - (ctrl.x + 0.5), player.z - (ctrl.z + 0.5));
      if (d < bestD + 0.12) {
        bestD = d;
        best = {
          type: 'controller',
          label: isPowerBrownoutActive(w) ? 'PLC OFFLINE (BROWNOUT)' : 'Trip SCADA',
          tx: ctrl.x,
          tz: ctrl.z,
          floor: ctrl.floor,
          controller: ctrl,
        };
      }
    }
    return best;
  } else {
    if (preferredTile) {
      if (pf === 0) {
        const pv = getVesselAt(w, preferredTile.tx, preferredTile.tz);
        if (pv && Math.hypot(player.x - (pv.x + 0.5), player.z - (pv.z + 0.5)) <= 1.95) {
          return { type: 'knock', label: `Knock ${getVesselDisplayName(pv.type)}`, tx: pv.x, tz: pv.z, vessel: pv };
        }
      }
      const pc = getControllerAt(w, preferredTile.tx, preferredTile.tz, pf);
      if (
        pc &&
        pc.floor === pf &&
        pc.cooldown <= 0 &&
        w.graceTimer <= 0 &&
        Math.hypot(player.x - (pc.x + 0.5), player.z - (pc.z + 0.5)) <= 2.05
      ) {
        return {
          type: 'controller',
          label: isPowerBrownoutActive(w) ? 'PLC OFFLINE (BROWNOUT)' : 'SCADA Scan',
          tx: pc.x,
          tz: pc.z,
          floor: pc.floor,
          controller: pc,
        };
      }
    }
    let best: ContextAction | null = null;
    let bestD = 1.9;
    if (pf === 0) {
      for (const v of w.vessels) {
        const d = Math.hypot(player.x - (v.x + 0.5), player.z - (v.z + 0.5));
        if (d < bestD) {
          bestD = d;
          best = { type: 'knock', label: `Knock ${getVesselDisplayName(v.type)}`, tx: v.x, tz: v.z, vessel: v };
        }
      }
    }
    if (w.graceTimer <= 0) {
      for (const ctrl of w.controllers) {
        if (ctrl.floor !== pf || ctrl.cooldown > 0) continue;
        const d = Math.hypot(player.x - (ctrl.x + 0.5), player.z - (ctrl.z + 0.5));
        if (d < bestD + 0.1) {
          bestD = d;
          best = {
            type: 'controller',
            label: isPowerBrownoutActive(w) ? 'PLC OFFLINE (BROWNOUT)' : 'SCADA Scan',
            tx: ctrl.x,
            tz: ctrl.z,
            floor: ctrl.floor,
            controller: ctrl,
          };
        }
      }
    }
    return best;
  }
}

function updateAISeeker(w: WorldState, config: ShiftConfig, s: Entity, dt: number): void {
  if (w.graceTimer > 0 || s.stunTimer > 0) {
    s.lookPitch += (0 - s.lookPitch) * Math.min(1, dt * 8);
    return;
  }

  const diff = DIFFS[config.diff];
  const aiLevel = diff.aiLevel; // 1.0 (Easy) | 1.5 (Medium) | 2.0 (Hard)
  const now = w.stats.shiftElapsed;
  const maxNodes = Math.round(1700 + aiLevel * 550);

  // Record 8x8 sector patrol memory so Seeker methodically sweeps every district
  const sx = Math.max(0, Math.min(7, Math.floor(s.x / 8)));
  const sz = Math.max(0, Math.min(7, Math.floor(s.z / 8)));
  w.sectorVisitTime[sz * 8 + sx] = now;

  s.aiTimer = Math.max(0, s.aiTimer - dt);
  s.aiScanTimer = Math.max(0, s.aiScanTimer - dt);

  // 1. Visual Target Acquisition (prioritize revealed / same-height / closest Hiders)
  let spottedHider: Entity | null = null;
  let spottedPitch = 0;
  let bestTargetScore = -1e9;
  for (const h of w.hiders) {
    if (h.eliminated || h.hiddenVessel) continue;
    const inMist = h.floor === 0 && isTileMisted(w, Math.floor(h.x), Math.floor(h.z));
    if (inMist) continue;
    const sight = computeSeekerSightMetrics(w, config, h.x, h.z, h.y, false);
    if (sight.visible) {
      let sc = -sight.dist;
      if (isHiderRevealed(h)) sc += 4.5;
      if (Math.abs(h.y - s.y) <= SAME_HEIGHT_TOLERANCE) sc += 3.0;
      if (h === s.aiTargetHider) sc += 2.2;
      if (sc > bestTargetScore) {
        bestTargetScore = sc;
        spottedHider = h;
        spottedPitch = Math.abs(h.y - s.y) > SAME_HEIGHT_TOLERANCE ? sight.targetPitch : 0;
      }
    }
  }

  // Subtle vertical gaze sweep when patrolling/investigating near elevated catwalks or columns
  let desiredPitch = 0;
  if (spottedHider) {
    desiredPitch = Math.max(-1.05, Math.min(1.05, spottedPitch));
  } else if (s.aiState === 'INVESTIGATE' && s.investigatePos && (s.investigatePos.floor ?? 0) !== s.floor) {
    const invFloor = s.investigatePos.floor ?? 0;
    const dInv = Math.max(1.2, Math.hypot(s.investigatePos.x - s.x, s.investigatePos.z - s.z));
    desiredPitch = Math.max(-0.85, Math.min(0.85, Math.atan2((invFloor - s.floor) * FLOOR_HEIGHT, dInv)));
  } else if (s.aiState === 'PATROL' || s.aiState === 'INVESTIGATE') {
    desiredPitch = Math.sin(now * (0.9 + aiLevel * 0.25)) * (s.floor >= 1 ? 0.22 : 0.16);
  }
  s.lookPitch += (desiredPitch - s.lookPitch) * Math.min(1, dt * 9);

  if (spottedHider) {
    if (s.aiTargetHider === spottedHider && dt > 0.001) {
      const vx = (spottedHider.x - s.lastTargetX) / dt;
      const vz = (spottedHider.z - s.lastTargetZ) / dt;
      s.lastTargetVx = s.lastTargetVx * 0.6 + vx * 0.4;
      s.lastTargetVz = s.lastTargetVz * 0.6 + vz * 0.4;
    } else {
      s.lastTargetVx = 0;
      s.lastTargetVz = 0;
    }
    s.lastTargetX = spottedHider.x;
    s.lastTargetZ = spottedHider.z;
    s.aiState = 'PURSUE';
    s.aiTargetHider = spottedHider;
    s.pendingAction = null;
    s.investigatePos = { x: spottedHider.x, z: spottedHider.z, floor: spottedHider.floor };
    s.investigateTimer = 3.8 + aiLevel * 1.4;
  }

  // 2. Endgame 30s Radar Ping Tracking (Seeker actively hunts revealed ping coordinates!)
  if (!spottedHider && w.endgameRevealTimer > 0 && s.aiState !== 'PURSUE') {
    const alive = getAliveHiders(w);
    if (alive.length > 0) {
      alive.sort(
        (a, b) =>
          Math.hypot(a.x - s.x, a.z - s.z) +
          Math.abs(a.floor - s.floor) * 4 -
          (Math.hypot(b.x - s.x, b.z - s.z) + Math.abs(b.floor - s.floor) * 4),
      );
      const nearest = alive[0];
      if (nearest.hiddenVessel && aiLevel >= 1.5) {
        const hv = nearest.hiddenVessel;
        if (!s.knockQueue.some((q) => q.x === hv.x && q.z === hv.z)) {
          s.knockQueue.unshift({ x: hv.x, z: hv.z });
        }
        s.aiState = 'KNOCK_TARGET';
      } else {
        s.investigatePos = { x: nearest.x, z: nearest.z, floor: nearest.floor };
        s.investigateTimer = 6.5;
        s.aiState = 'INVESTIGATE';
      }
    }
  }

  // 3. Smart Thermal Pulse Discipline (fire more eagerly during Steam Blowout or Power Brownout!)
  if (!spottedHider && s.pulseCooldown <= 0 && s.aiTimer <= 0) {
    const vesselClusterNear =
      w.vessels.filter(
        (v) =>
          Math.hypot(v.x + 0.5 - s.x, v.z + 0.5 - s.z) <= THERMAL_PULSE_RADIUS - 1.5 &&
          now - (s.checkedVesselTimes[`${v.x},${v.z}`] ?? -999) > 25,
      ).length >= 2;
    const lowVisBoost = isSteamBlowoutActive(w) || isPowerBrownoutActive(w) ? 2.1 : 1.0;
    const pulseChance = (s.aiState === 'INVESTIGATE' ? 0.45 : vesselClusterNear ? 0.08 : 0.018) * aiLevel * lowVisBoost;
    if (Math.random() < pulseChance) {
      triggerThermalPulse(w, config, s);
      s.aiTimer = Math.max(0.8, 2.2 - aiLevel * 0.55);
    }
  }

  s.sprinting = false;

  // 4. State Machine
  if (s.aiState === 'PURSUE' && s.aiTargetHider) {
    const th = s.aiTargetHider;
    const currentlySeen = !th.eliminated && !th.hiddenVessel && isPointInSeekerFOV(w, config, th.x, th.z, false, th.y);
    if (th.eliminated || th.hiddenVessel || (!currentlySeen && s.investigateTimer <= 0)) {
      // If target slipped out of sight near ground hiding vessels, sweep unchecked nearby vessels!
      if (!th.eliminated && s.floor === 0) {
        const suspectCount = aiLevel >= 1.5 ? 2 : 1;
        const nearbyVessels = w.vessels
          .filter(
            (v) =>
              Math.hypot(v.x + 0.5 - s.lastTargetX, v.z + 0.5 - s.lastTargetZ) <= 4.8 &&
              now - (s.checkedVesselTimes[`${v.x},${v.z}`] ?? -999) > 18,
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x + 0.5 - s.lastTargetX, a.z + 0.5 - s.lastTargetZ) -
              Math.hypot(b.x + 0.5 - s.lastTargetX, b.z + 0.5 - s.lastTargetZ),
          );
        for (const nv of nearbyVessels.slice(0, suspectCount)) {
          if (!s.knockQueue.some((q) => q.x === nv.x && q.z === nv.z)) {
            s.knockQueue.push({ x: nv.x, z: nv.z });
          }
        }
        if (s.pulseCooldown <= 0 && aiLevel >= 1.5) {
          triggerThermalPulse(w, config, s);
        }
      }
      s.aiState = s.knockQueue.length > 0 ? 'KNOCK_TARGET' : 'INVESTIGATE';
      s.aiTargetHider = null;
    } else {
      const distToT = Math.hypot(th.x - s.x, th.z - s.z);
      s.sprinting = s.stamina > (aiLevel >= 1.5 ? 16 : 24);
      if (s.aiTimer <= 0 || s.path.length === 0) {
        // Predictive intercept lead when on same floor & target is moving
        let goalX = th.x;
        let goalZ = th.z;
        if (currentlySeen && th.floor === s.floor && distToT > 2.2) {
          const leadT = Math.min(0.6, distToT * 0.065) * Math.max(0.25, aiLevel - 0.5);
          const predX = th.x + s.lastTargetVx * leadT;
          const predZ = th.z + s.lastTargetVz * leadT;
          const ptx = Math.floor(predX);
          const ptz = Math.floor(predZ);
          if (isFloorWalkableTile(w.tiles, w.upperTiles, w.towerDecks, ptx, ptz, th.floor)) {
            goalX = predX;
            goalZ = predZ;
          }
        }
        s.path = findPathAStar(
          w.tiles,
          w.meta,
          w.upperTiles,
          s.x,
          s.z,
          s.floor,
          goalX,
          goalZ,
          th.floor,
          maxNodes,
          w.towerDecks,
        );
        s.aiTimer = Math.max(0.18, 0.42 - aiLevel * 0.1);
      }
      if (!currentlySeen) s.investigateTimer -= dt;
    }
  } else if (s.aiState === 'KNOCK_TARGET' && s.knockQueue.length > 0) {
    const target = s.knockQueue[0];
    const vessel = getVesselAt(w, target.x, target.z);
    if (!vessel) {
      s.knockQueue.shift();
    } else {
      const dist = Math.hypot(s.x - (vessel.x + 0.5), s.z - (vessel.z + 0.5));
      if (dist <= 1.7 && s.floor === 0) {
        s.facing = Math.atan2(vessel.z + 0.5 - s.z, vessel.x + 0.5 - s.x);
        tryKnockVessel(w, config, s, vessel);
        s.knockQueue.shift();
        s.path = [];
        if (s.knockQueue.length === 0) s.aiState = s.investigatePos ? 'INVESTIGATE' : 'PATROL';
      } else if (s.path.length === 0 || s.aiTimer <= 0) {
        const adj = nearestAdjacentWalkable(w.tiles, vessel.x, vessel.z, s.x, s.z);
        if (adj) {
          s.path = findPathAStar(
            w.tiles,
            w.meta,
            w.upperTiles,
            s.x,
            s.z,
            s.floor,
            adj.x,
            adj.z,
            0,
            maxNodes,
            w.towerDecks,
          );
        } else {
          s.knockQueue.shift();
        }
        s.aiTimer = 0.55;
      }
      s.sprinting = s.stamina > (aiLevel >= 1.5 ? 32 : 44);
    }
  } else if (s.aiState === 'INVESTIGATE' && s.investigatePos) {
    s.investigateTimer -= dt;
    const targetFloor = s.investigatePos.floor ?? 0;
    const dist = Math.hypot(s.x - s.investigatePos.x, s.z - s.investigatePos.z);
    if ((dist < 1.35 && s.floor === targetFloor) || s.investigateTimer <= 0) {
      // Sweep head around the disturbance & queue nearby unchecked ground vessels
      s.facing += dt * (2.5 + aiLevel * 0.5);
      if (s.floor === 0 && s.knockQueue.length === 0 && dist < 2.2) {
        const checkCooldown = 34 / aiLevel;
        const nearV = w.vessels.find(
          (v) =>
            Math.hypot(v.x + 0.5 - s.x, v.z + 0.5 - s.z) <= 3.8 &&
            now - (s.checkedVesselTimes[`${v.x},${v.z}`] ?? -999) > checkCooldown,
        );
        if (nearV) {
          s.knockQueue.push({ x: nearV.x, z: nearV.z });
          s.aiState = 'KNOCK_TARGET';
          s.investigatePos = null;
          return;
        }
      }
      if (s.investigateTimer <= 0.45) {
        s.aiState = s.knockQueue.length > 0 ? 'KNOCK_TARGET' : 'PATROL';
        s.investigatePos = null;
      }
    } else if (s.path.length === 0 || s.aiTimer <= 0) {
      s.path = findPathAStar(
        w.tiles,
        w.meta,
        w.upperTiles,
        s.x,
        s.z,
        s.floor,
        s.investigatePos.x,
        s.investigatePos.z,
        targetFloor,
        maxNodes,
        w.towerDecks,
      );
      s.aiTimer = Math.max(0.42, 0.8 - aiLevel * 0.15);
    }
    s.sprinting = s.stamina > (aiLevel >= 1.5 ? 40 : 52) && dist > 4.2;
  } else {
    s.aiState = 'PATROL';

    // Tactical SCADA Console DCS Scans during patrol (skipped during Power Brownout when PLC panels are offline)
    if (!isPowerBrownoutActive(w) && !s.pendingAction && s.aiScanTimer <= 0 && s.floor <= 1) {
      const scanReach = 7.0 + aiLevel * 3.5;
      const readyCtrl = w.controllers.find(
        (c) =>
          c.floor === s.floor &&
          c.cooldown <= 0 &&
          Math.hypot(c.x + 0.5 - s.x, c.z + 0.5 - s.z) <= scanReach,
      );
      if (readyCtrl) {
        const adj =
          readyCtrl.floor === 0
            ? nearestAdjacentWalkable(w.tiles, readyCtrl.x, readyCtrl.z, s.x, s.z)
            : { x: readyCtrl.x, z: readyCtrl.z };
        if (adj) {
          const p = findPathAStar(
            w.tiles,
            w.meta,
            w.upperTiles,
            s.x,
            s.z,
            s.floor,
            adj.x + 0.5,
            adj.z + 0.5,
            readyCtrl.floor,
            maxNodes,
            w.towerDecks,
          );
          if (p.length > 0 || Math.hypot(s.x - (readyCtrl.x + 0.5), s.z - (readyCtrl.z + 0.5)) <= 2.0) {
            s.path = p;
            s.pendingAction = { type: 'controller', tx: readyCtrl.x, tz: readyCtrl.z, floor: readyCtrl.floor };
            s.aiScanTimer = 18.0 / aiLevel;
            return;
          }
        }
      }
    }

    // Proactive Vessel Sweeps during Patrol (scaled by aiLevel)
    if (s.floor === 0 && !s.pendingAction && s.aiTimer <= 0 && s.knockQueue.length === 0) {
      const sweepCooldown = 44 / aiLevel;
      const sweepRange = 4.6 + aiLevel * 1.6;
      const candV = w.vessels.find(
        (v) =>
          Math.hypot(v.x + 0.5 - s.x, v.z + 0.5 - s.z) <= sweepRange &&
          now - (s.checkedVesselTimes[`${v.x},${v.z}`] ?? -999) > sweepCooldown,
      );
      if (candV && Math.random() < 0.28 * aiLevel) {
        s.knockQueue.push({ x: candV.x, z: candV.z });
        s.aiState = 'KNOCK_TARGET';
        s.aiTimer = 1.2;
        return;
      }
    }

    // Methodical Least-Recently-Visited Sector Patrol (includes F0 districts, F1 catwalks & 5F/10F columns!)
    if (s.path.length === 0 && !s.pendingAction && w.waypoints.length > 0) {
      let bestWp: PathNode | null = null;
      let bestScore = -1e9;
      for (const wp of w.waypoints) {
        const d = Math.hypot(wp.x - s.x, wp.z - s.z);
        if (d < 4.5 && wp.floor === s.floor) continue;
        const wSx = Math.max(0, Math.min(7, Math.floor(wp.x / 8)));
        const wSz = Math.max(0, Math.min(7, Math.floor(wp.z / 8)));
        const staleness = Math.min(90, now - w.sectorVisitTime[wSz * 8 + wSx]);
        // Prioritize stale sectors; gently encourage checking catwalks & towers without getting stuck on one tower
        const elevBonus = wp.floor >= 2 ? 4.5 * aiLevel : wp.floor === 1 ? 3.5 : 0;
        const sc = staleness * (0.6 + aiLevel * 0.35) + elevBonus - d * 0.42 + Math.random() * (14 / aiLevel);
        if (sc > bestScore) {
          bestScore = sc;
          bestWp = wp;
        }
      }
      if (bestWp) {
        s.path = findPathAStar(
          w.tiles,
          w.meta,
          w.upperTiles,
          s.x,
          s.z,
          s.floor,
          bestWp.x,
          bestWp.z,
          bestWp.floor,
          maxNodes,
          w.towerDecks,
        );
        s.sprinting = s.stamina > 65 && Math.hypot(bestWp.x - s.x, bestWp.z - s.z) > 16;
      }
    }
  }
}

function updateAIHider(w: WorldState, config: ShiftConfig, h: Entity, dt: number): void {
  const s = w.seeker;
  if (!s) return;
  const diff = DIFFS[config.diff];
  const aiLevel = diff.aiLevel; // 1.0 (Easy) | 1.5 (Medium) | 2.0 (Hard)
  const maxNodes = Math.round(1400 + aiLevel * 500);

  h.aiTimer = Math.max(0, h.aiTimer - dt);
  const distSeeker = Math.hypot(h.x - s.x, h.z - s.z);
  const dySeeker = Math.abs(h.y - s.y);

  // 1. Inside Hiding Vessel — Smart Exit & Stealth Survival Decisions
  if (h.hiddenVessel) {
    const v = h.hiddenVessel;
    if (isColdVessel(v.type) && h.shiverMeter >= getColdVesselLimits(v.type).shiverLimit - (1.8 + aiLevel * 0.5)) {
      exitVessel(w, h);
      h.aiState = 'EVADE';
      h.aiTimer = 0.08;
      return;
    }
    // Exit proactively if thermally revealed or endgame radar exposed our vessel while Seeker approaches
    const exposed = h.thermalRevealTimer > 0 || w.endgameRevealTimer > 0;
    if (exposed && distSeeker < 8.5 + aiLevel * 2.2 && distSeeker > 2.3) {
      exitVessel(w, h);
      h.aiState = 'EVADE';
      h.aiTimer = 0.08;
      return;
    }
    // At 1.5x/2.0x AI, slip out the opposite side if Seeker is walking straight at our vessel from close range
    if (aiLevel >= 1.5 && distSeeker < 4.6 && distSeeker > 2.2 && s.floor === 0) {
      const angToV = Math.atan2(v.z + 0.5 - s.z, v.x + 0.5 - s.x);
      let dAng = angToV - s.facing;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      if (Math.abs(dAng) < 0.65 && !isThermalMasked(w, h)) {
        exitVessel(w, h);
        h.aiState = 'EVADE';
        h.aiTimer = 0.08;
        return;
      }
    }
    if (h.aiTimer <= 0 && distSeeker > 15.5 && Math.random() < 0.16) {
      exitVessel(w, h);
      h.aiTimer = 2.4;
    }
    return;
  }

  // Cancel any queued vessel entry immediately if Seeker can see us (prevents +15% SPOTTED penalty!)
  const inFov = w.graceTimer <= 0 && isPointInSeekerFOV(w, config, h.x, h.z, false, h.y);
  if (h.pendingAction?.type === 'hide' && (inFov || (distSeeker < 7.5 && s.floor === 0))) {
    h.pendingAction = null;
    h.path = [];
  }

  // 2. Smart Same-Height Defensive Stun Discipline
  // Never waste 120s stun from a safe elevated catwalk/tower! Only stun when truly on same height & threatened
  // (or rescuing a cornered ally on the same floor at 1.5x/2.0x AI).
  if (
    w.graceTimer <= 0 &&
    h.stunCooldown <= 0 &&
    s.stunTimer <= 0 &&
    distSeeker <= STUN_RANGE - 0.15 &&
    dySeeker <= SAME_HEIGHT_TOLERANCE + 0.12
  ) {
    const angToH = Math.atan2(h.z - s.z, h.x - s.x);
    let dAng = angToH - s.facing;
    while (dAng > Math.PI) dAng -= Math.PI * 2;
    while (dAng < -Math.PI) dAng += Math.PI * 2;
    const seekerFacingMe = Math.abs(dAng) < 1.35 || distSeeker < 1.85;
    const allyInDanger =
      aiLevel >= 1.5 &&
      w.hiders.some(
        (ally) =>
          ally !== h &&
          !ally.eliminated &&
          !ally.hiddenVessel &&
          Math.abs(ally.y - s.y) <= SAME_HEIGHT_TOLERANCE &&
          Math.hypot(ally.x - s.x, ally.z - s.z) < 2.6,
      );
    if (seekerFacingMe || inFov || allyInDanger) {
      if (triggerHiderStun(w, config, h)) {
        h.aiTimer = 0;
        h.path = [];
      }
    }
  }

  // 3. Multi-Floor Tactical Evasion when Threatened (or evacuating an active Toxic Gas Leak!)
  const inGasHazard = isPointInToxicGas(w, h.x, h.z, h.floor);
  const threatDist = dySeeker > SAME_HEIGHT_TOLERANCE ? 4.8 : 7.8 + aiLevel * 1.4;
  const threatened =
    inGasHazard ||
    (w.graceTimer <= 0 &&
      (inFov ||
        h.adrenalineTimer > 0 ||
        (distSeeker < threatDist && (dySeeker <= SAME_HEIGHT_TOLERANCE || hasClear3DLOS(w, s.x, s.y + 1.5, s.z, h.x, h.y + 1.2, h.z)))));

  if (threatened) {
    // Quiet crouch-walk when unseen & close so we don't broadcast sprint noise ripples; sprint when spotted, in gas, or very close!
    const needSprint = inFov || inGasHazard || h.adrenalineTimer > 0 || distSeeker < 5.2 || isHiderRevealed(h);
    h.sprinting = needSprint && (h.stamina > 14 || h.adrenalineTimer > 0);
    if (h.aiTimer <= 0 || h.path.length === 0) {
      const sFwdX = Math.cos(s.facing);
      const sFwdZ = Math.sin(s.facing);
      let bestSpot: PathNode | null = null;
      let bestScore = -1e9;

      // Sample ground escape candidates
      const groundSamples = Math.round(14 + aiLevel * 6);
      for (let tries = 0; tries < groundSamples; tries++) {
        const tx = Math.max(2, Math.min(GRID - 3, Math.floor(h.x + (Math.random() - 0.5) * 28)));
        const tz = Math.max(2, Math.min(GRID - 3, Math.floor(h.z + (Math.random() - 0.5) * 28)));
        if (isSolidTile(w.tiles[tz][tx]) || isWaterDeep(w.tiles[tz][tx])) continue;
        const cx = tx + 0.5;
        const cz = tz + 0.5;
        const dFromS = Math.hypot(cx - s.x, cz - s.z);
        const dFromH = Math.hypot(cx - h.x, cz - h.z);
        // Penalize running directly into Seeker's forward gaze cone
        const dotFwd = ((cx - s.x) * sFwdX + (cz - s.z) * sFwdZ) / Math.max(0.5, dFromS);
        let sc = dFromS * 2.15 - dFromH * 0.32 - Math.max(0, dotFwd) * (5.5 * aiLevel);
        if (!hasClearLOS(w, s.x, s.z, cx, cz, false, 0)) sc += 5.5 + aiLevel * 1.4;
        if (isTileMisted(w, tx, tz)) sc += 4.2;
        if (isAcousticHumMasked(w, cx, cz)) sc += 2.2;
        if (isWaterShallow(w.tiles[tz][tx])) sc -= 5.2;
        if (isPointInToxicGas(w, cx, cz, 0)) sc -= 18.0;
        if (sc > bestScore) {
          bestScore = sc;
          bestSpot = { x: cx, z: cz, floor: 0 };
        }
      }

      // Also score elevated F1 catwalks & climbable 5F/10F tower decks for vertical escape!
      for (const wp of w.waypoints) {
        if (wp.floor < 1) continue;
        const dFromH = Math.hypot(wp.x - h.x, wp.z - h.z);
        if (dFromH > 26) continue;
        const dFromS = Math.hypot(wp.x - s.x, wp.z - s.z);
        const floorSep = Math.abs(wp.floor - s.floor);
        let sc = dFromS * 1.95 - dFromH * 0.35 + floorSep * (3.2 * aiLevel);
        if (!hasClear3DLOS(w, s.x, s.y + 1.5, s.z, wp.x, wp.floor * FLOOR_HEIGHT + 1.2, wp.z)) {
          sc += 6.0;
        }
        if (sc > bestScore) {
          bestScore = sc;
          bestSpot = { x: wp.x, z: wp.z, floor: wp.floor };
        }
      }

      if (bestSpot) {
        h.path = findPathAStar(
          w.tiles,
          w.meta,
          w.upperTiles,
          h.x,
          h.z,
          h.floor,
          bestSpot.x,
          bestSpot.z,
          bestSpot.floor,
          maxNodes,
          w.towerDecks,
        );
      }
      h.aiTimer = Math.max(0.45, 0.92 - aiLevel * 0.2);
    }
    return;
  }

  // 4. Quiet Stealth Discipline when Unseen (suppress noisy sprint near Seeker unless in Grace Period)
  const safeToSprint = w.graceTimer > 0 || distSeeker > 12.5 || dySeeker >= FLOOR_HEIGHT;
  h.sprinting = h.sprintPath && safeToSprint && h.stamina > 24;

  // 5. Proactive Stealth, Decoys, Catwalk & Tower Positioning
  if (h.path.length === 0 && h.aiTimer <= 0) {
    h.sprintPath = w.graceTimer > 0;
    const roll = Math.random();
    const seekerChasingAlly =
      w.graceTimer <= 0 &&
      s.aiState === 'PURSUE' &&
      s.aiTargetHider !== null &&
      s.aiTargetHider !== h;

    // Tactical SCADA Decoy (extra likely when distracting Seeker away from a chased teammate!)
    const readyControllers = w.controllers.filter(
      (c) =>
        c.floor === h.floor &&
        c.cooldown <= 0 &&
        Math.hypot(c.x + 0.5 - s.x, c.z + 0.5 - s.z) > 7.5 &&
        Math.hypot(c.x + 0.5 - h.x, c.z + 0.5 - h.z) < 22.0,
    );
    if (w.graceTimer <= 0 && roll < (seekerChasingAlly ? 0.34 : 0.12 * aiLevel) && readyControllers.length > 0) {
      const ctrl = readyControllers[Math.floor(Math.random() * readyControllers.length)];
      const adj =
        ctrl.floor === 0
          ? nearestAdjacentWalkable(w.tiles, ctrl.x, ctrl.z, h.x, h.z)
          : { x: ctrl.x, z: ctrl.z };
      if (adj) {
        h.path = findPathAStar(
          w.tiles,
          w.meta,
          w.upperTiles,
          h.x,
          h.z,
          h.floor,
          adj.x + 0.5,
          adj.z + 0.5,
          ctrl.floor,
          maxNodes,
          w.towerDecks,
        );
        h.pendingAction = { type: 'controller', tx: ctrl.x, tz: ctrl.z, floor: ctrl.floor };
        h.aiTimer = 4.0;
        return;
      }
    }

    // Tactical Steam Valve Screen
    const readyValves = w.valves.filter(
      (vl) =>
        vl.floor === h.floor &&
        vl.cooldown <= 0 &&
        Math.hypot(vl.x + 0.5 - s.x, vl.z + 0.5 - s.z) > 6.5 &&
        Math.hypot(vl.x + 0.5 - h.x, vl.z + 0.5 - h.z) < 20.0,
    );
    if (w.graceTimer <= 0 && roll < 0.24 && readyValves.length > 0) {
      const vl = readyValves[Math.floor(Math.random() * readyValves.length)];
      const adj =
        vl.floor === 0
          ? nearestAdjacentWalkable(w.tiles, vl.x, vl.z, h.x, h.z)
          : { x: vl.x, z: vl.z };
      if (adj) {
        h.path = findPathAStar(
          w.tiles,
          w.meta,
          w.upperTiles,
          h.x,
          h.z,
          h.floor,
          adj.x + 0.5,
          adj.z + 0.5,
          vl.floor,
          maxNodes,
          w.towerDecks,
        );
        h.pendingAction = { type: 'valve', tx: vl.x, tz: vl.z, floor: vl.floor };
        h.aiTimer = 3.6;
        return;
      }
    }

    // Concealment inside Thermal-Masked Reactors or Distant Ground Vessels (only when unseen!)
    const freeVessels = w.vessels.filter(
      (v) =>
        !v.occupant &&
        !(isColdVessel(v.type) && v.defrostTimer > 0) &&
        Math.hypot(v.x + 0.5 - s.x, v.z + 0.5 - s.z) > 9.0 &&
        Math.hypot(v.x + 0.5 - h.x, v.z + 0.5 - h.z) < 24.0,
    );
    if (h.floor === 0 && roll < 0.56 && freeVessels.length > 0) {
      freeVessels.sort((a, b) => {
        const aThermal = a.type === TileType.REACTOR ? -6 * aiLevel : 0;
        const bThermal = b.type === TileType.REACTOR ? -6 * aiLevel : 0;
        const aCold = isColdVessel(a.type) ? 4 : 0;
        const bCold = isColdVessel(b.type) ? 4 : 0;
        return (
          Math.hypot(a.x - h.x, a.z - h.z) -
          Math.hypot(a.x - s.x, a.z - s.z) * 0.45 +
          aThermal +
          aCold -
          (Math.hypot(b.x - h.x, b.z - h.z) - Math.hypot(b.x - s.x, b.z - s.z) * 0.45 + bThermal + bCold)
        );
      });
      const v = freeVessels[Math.min(freeVessels.length - 1, Math.floor(Math.random() * Math.min(3, freeVessels.length)))];
      const adj = nearestAdjacentWalkable(w.tiles, v.x, v.z, h.x, h.z);
      if (adj) {
        h.path = findPathAStar(
          w.tiles,
          w.meta,
          w.upperTiles,
          h.x,
          h.z,
          h.floor,
          adj.x,
          adj.z,
          0,
          maxNodes,
          w.towerDecks,
        );
        h.pendingAction = { type: 'hide', tx: v.x, tz: v.z };
        h.aiTimer = 4.6;
        return;
      }
    }

    // Reposition to distant, LOS-broken waypoints including F1 Catwalks & climbable 5F/10F Towers (spreading away from teammates!)
    let bestWp: PathNode | null = null;
    let bestScore = -1e9;
    for (const wp of w.waypoints) {
      const dH = Math.hypot(wp.x - h.x, wp.z - h.z);
      if (dH > 40 || (dH < 3.0 && wp.floor === h.floor)) continue;
      const dS = Math.hypot(wp.x - s.x, wp.z - s.z);
      let allyCrowding = 0;
      for (const ally of w.hiders) {
        if (ally === h || ally.eliminated) continue;
        if (Math.hypot(wp.x - ally.x, wp.z - ally.z) < 8.0 && ally.floor === wp.floor) allyCrowding += 5.0;
      }
      const elevBonus = wp.floor >= 2 ? 5.5 * aiLevel : wp.floor === 1 ? 3.8 * aiLevel : 0;
      const sc = dS * 1.15 + elevBonus - dH * 0.25 - allyCrowding + Math.random() * (12 / aiLevel);
      if (sc > bestScore) {
        bestScore = sc;
        bestWp = wp;
      }
    }
    if (bestWp) {
      h.path = findPathAStar(
        w.tiles,
        w.meta,
        w.upperTiles,
        h.x,
        h.z,
        h.floor,
        bestWp.x,
        bestWp.z,
        bestWp.floor,
        maxNodes,
        w.towerDecks,
      );
      h.sprintPath = w.graceTimer > 0 || distSeeker > 15.0;
      h.aiTimer = 3.0;
    }
  }
}

function stepEntityPhysics(
  w: WorldState,
  config: ShiftConfig,
  ent: Entity,
  dt: number,
  inputVec: { x: number; z: number } | null,
  playerSprintHeld: boolean,
  forcedFacing?: number,
): void {
  const diff = DIFFS[config.diff];
  if (ent.adrenalineTimer > 0) ent.adrenalineTimer = Math.max(0, ent.adrenalineTimer - dt);
  if (ent.immuneTimer > 0) ent.immuneTimer = Math.max(0, ent.immuneTimer - dt);
  if (ent.chilledTimer > 0) ent.chilledTimer = Math.max(0, ent.chilledTimer - dt);
  if (ent.thermalRevealTimer > 0) ent.thermalRevealTimer = Math.max(0, ent.thermalRevealTimer - dt);
  if (ent.revealedTimer > 0) ent.revealedTimer = Math.max(0, ent.revealedTimer - dt);
  if (ent.knockCooldown > 0) ent.knockCooldown = Math.max(0, ent.knockCooldown - dt);
  if (ent.pulseCooldown > 0) ent.pulseCooldown = Math.max(0, ent.pulseCooldown - dt);
  if (ent.stunCooldown > 0) ent.stunCooldown = Math.max(0, ent.stunCooldown - dt);
  if (ent.stunTimer > 0) ent.stunTimer = Math.max(0, ent.stunTimer - dt);
  if (ent.activePerkTimer > 0) ent.activePerkTimer = Math.max(0, ent.activePerkTimer - dt);
  if (ent.activePerkCooldown > 0) ent.activePerkCooldown = Math.max(0, ent.activePerkCooldown - dt);
  if (ent.badgeTimer > 0) ent.badgeTimer = Math.max(0, ent.badgeTimer - dt);
  if (ent.coyoteTimer > 0) ent.coyoteTimer = Math.max(0, ent.coyoteTimer - dt);
  if (ent.jumpBufferTimer > 0) ent.jumpBufferTimer = Math.max(0, ent.jumpBufferTimer - dt);

  const hasKinetic = hasPassive(config, ent, 'kinetic_recovery');
  const hasInsulated = hasPassive(config, ent, 'insulated_boots');
  const hasGrip = hasPassive(config, ent, 'grip_lock_treads');
  const overdriveActive = ent.isPlayer && config.activePerk === 'adrenaline_overdrive' && ent.activePerkTimer > 0;
  const shroudActive = ent.isPlayer && config.activePerk === 'acoustic_shroud' && ent.activePerkTimer > 0;

  ent.inGasCloud = !ent.hiddenVessel && isPointInToxicGas(w, ent.x, ent.z, ent.floor);

  if (ent.hiddenVessel) {
    ent.stamina = Math.min(100, ent.stamina + (hasKinetic ? 32.4 : 24) * dt);
    if (ent.isPlayer) w.stats.timeHidden += dt;
    if (isColdVessel(ent.hiddenVessel.type)) {
      const limits = getColdVesselLimits(ent.hiddenVessel.type);
      const prevTick = Math.floor(ent.shiverMeter);
      // Insulated Boots slows cold shiver buildup (+50% hide duration inside chillers/crystallizers)
      ent.shiverMeter += dt * (hasInsulated ? 0.667 : 1.0);
      if (Math.floor(ent.shiverMeter) > prevTick && ent.shiverMeter > limits.shiverLimit - 4.0 && ent.isPlayer) {
        SFX.shiver();
      }
      if (ent.shiverMeter >= limits.shiverLimit) {
        const ch = ent.hiddenVessel;
        ch.defrostTimer = limits.defrostDuration;
        ent.chilledTimer = hasInsulated ? 0 : 5.0;
        ent.immuneTimer = 0;
        triggerFlush(w, config, ent, ch.x + 0.5, ch.z + 0.5, 'HYPOTHERMIA');
        addFloater(w, ch.x + 0.5, ch.z + 0.5, `DEFROST ${limits.defrostDuration}s`, '#5ce1e6');
      }
    } else {
      ent.shiverMeter = Math.max(0, ent.shiverMeter - dt * 2.5);
    }
    return;
  } else {
    ent.shiverMeter = Math.max(0, ent.shiverMeter - dt * 2.0);
  }

  const isStunned = ent.stunTimer > 0;
  const isGraceFrozen = ent.role === 'seeker' && w.graceTimer > 0;
  const movementLocked = isStunned || isGraceFrozen;
  let mx = 0;
  let mz = 0;
  if (movementLocked) {
    ent.path = [];
    ent.pendingAction = null;
    ent.sprinting = false;
    ent.sprintPath = false;
    ent.jumpBufferTimer = 0;
    if (isStunned && Math.random() < dt * 9.0) {
      spawnParticles(w, ent.x, ent.y + 1.35, ent.z, 1, Math.random() < 0.7 ? '#ffffff' : '#5ce1e6', 0.55, 0.9);
    }
  } else if (inputVec && (inputVec.x !== 0 || inputVec.z !== 0)) {
    mx = inputVec.x;
    mz = inputVec.z;
    ent.path = [];
    ent.pendingAction = null;
    ent.pursueTarget = null;
    ent.sprintPath = false;
  } else if (ent.path.length > 0) {
    const wp = ent.path[0];
    const dx = wp.x - ent.x;
    const dz = wp.z - ent.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.22 && Math.abs(ent.floor - wp.floor) <= 1) {
      ent.path.shift();
      if (ent.path.length === 0) ent.sprintPath = false;
    } else if (d < 0.22) {
      // Floor desynced from multi-floor path; clear so AI cleanly replans from current floor
      ent.path = [];
      ent.sprintPath = false;
    } else {
      mx = dx / d;
      mz = dz / d;
    }
  }

  if (!movementLocked && ent.pendingAction && ent.path.length === 0) {
    const act = ent.pendingAction;
    ent.pendingAction = null;
    if (act.type === 'hide') {
      const v = getVesselAt(w, act.tx, act.tz);
      if (v) tryEnterVessel(w, config, ent, v);
    } else if (act.type === 'valve') {
      const vl = getValveAt(w, act.tx, act.tz, act.floor);
      if (vl) tryPullValve(w, ent, vl, config);
    } else if (act.type === 'knock') {
      const v = getVesselAt(w, act.tx, act.tz);
      if (v) tryKnockVessel(w, config, ent, v);
    } else if (act.type === 'controller') {
      const c = getControllerAt(w, act.tx, act.tz, act.floor);
      if (c) tryTriggerController(w, config, ent, c);
    }
  }

  const moving = !movementLocked && (mx !== 0 || mz !== 0);
  const wantSprint = !movementLocked && (ent.isPlayer ? playerSprintHeld || ent.sprintPath : ent.sprinting) && moving && ent.stamina > 3;
  const isSprinting = wantSprint && ent.knockCooldown <= 0;

  if (isSprinting) {
    const drainRate = hasKinetic ? 24 : 30; // -20% sprint stamina drain
    ent.stamina = Math.max(0, ent.stamina - drainRate * dt);
    ent.stamDelay = hasKinetic ? 0.25 : 0.45;
    if (ent.stamina <= 1) ent.sprintPath = false;
  } else {
    if (ent.stamDelay > 0) ent.stamDelay -= dt;
    else ent.stamina = Math.min(100, ent.stamina + (hasKinetic ? 32.4 : 24) * dt); // +35% stamina regen
  }

  // Crisply tuned speeds for navigating the expansive 64x64 industrial campus
  let baseSpeed = ent.role === 'seeker' ? 4.65 : 4.35;
  if (!ent.isPlayer) baseSpeed *= diff.aiSpeed;
  if (ent.role === 'seeker' && w.shiftTimer <= ENDGAME_BOOST_TIME) baseSpeed *= 1.15;
  if (isSprinting) baseSpeed *= 1.48;
  if (ent.adrenalineTimer > 0) baseSpeed *= 1.42;
  if (overdriveActive) {
    baseSpeed *= 1.35;
    if (moving && Math.random() < dt * 10) {
      spawnParticles(w, ent.x, ent.y + 0.5, ent.z, 1, '#f5a623', 0.4, 0.7);
    }
  }
  if (ent.knockCooldown > 0) baseSpeed *= 0.35;

  const tx0 = Math.max(0, Math.min(GRID - 1, Math.floor(ent.x)));
  const tz0 = Math.max(0, Math.min(GRID - 1, Math.floor(ent.z)));
  const tileType = w.tiles[tz0][tx0];
  let onConveyorWith = false;

  // Ground-floor environmental modifiers (Conveyors, Cryo, Shallow Cooling Pond, Toxic Gas Cloud)
  const inShallowWater = ent.floor === 0 && ent.y < 0.25 && isWaterShallow(tileType);
  ent.inWater = inShallowWater;
  if (inShallowWater && !hasInsulated) {
    baseSpeed *= 0.68;
  }

  if (ent.inGasCloud) {
    // Toxic Gas Leak area denial: slows movement (Insulated Boots halves drag)
    baseSpeed *= hasInsulated ? 0.85 : 0.7;
  }

  if (ent.floor === 0 && ent.y < 0.3 && tileType === TileType.CONVEYOR && moving) {
    const bdir = DIRS[w.meta[tz0][tx0] & 3];
    const dot = mx * bdir.dx + mz * bdir.dz;
    if (dot > 0.35) {
      baseSpeed *= 1.35;
      onConveyorWith = true;
    } else if (dot < -0.35 && !isSprinting && !hasGrip) {
      baseSpeed *= 0.5;
    }
  }

  if (ent.floor === 0 && ent.y < 0.3 && tileType === TileType.CRYO_RACK && !hasInsulated) {
    ent.chilledTimer = 2.6;
  }

  if (forcedFacing !== undefined) {
    ent.facing = forcedFacing;
  } else if (moving) {
    ent.facing = Math.atan2(mz, mx);
  }

  // Horizontal movement
  if (moving) {
    const stepDist = baseSpeed * dt;
    moveEntityWithCollision(w, ent, mx * stepDist, mz * stepDist);
    ent.walkAnim += dt * (isSprinting ? 11.5 : 7.5);
    if (ent.grounded) ent.stepAccum += stepDist;
  } else {
    ent.walkAnim = 0;
  }

  // Vertical Jump, Gravity, Stair Ramp & Multi-Floor Deck Resolution (F0..F10)
  const tx = Math.max(0, Math.min(GRID - 1, Math.floor(ent.x)));
  const tz = Math.max(0, Math.min(GRID - 1, Math.floor(ent.z)));
  const curGroundTile = w.tiles[tz][tx];
  const onStair = isStairTile(curGroundTile);
  const onTowerStair = Boolean(findActiveTowerStair(w, tx, tz, ent.x, ent.z, ent.y));
  const supportY = getSupportHeightAt(w, ent.x, ent.z, ent.y);

  if (ent.grounded) {
    ent.coyoteTimer = 0.11;
  }

  // Consume buffered jump!
  if (ent.jumpBufferTimer > 0 && ent.coyoteTimer > 0) {
    ent.vy = hasGrip ? JUMP_VEL * 1.07 : JUMP_VEL;
    ent.grounded = false;
    ent.coyoteTimer = 0;
    ent.jumpBufferTimer = 0;
    ent.fallStartY = ent.y;
    if (ent.isPlayer) SFX.jump();
    if (inShallowWater && !hasInsulated) {
      spawnParticles(w, ent.x, 0.12, ent.z, 6, '#8ff3ff', 0.85, 1.5);
    }
  }

  if (ent.grounded && (onStair || onTowerStair) && ent.vy <= 0) {
    // Smooth linear stair climb/descent without bounce!
    ent.y = supportY;
    ent.vy = 0;
    ent.fallStartY = ent.y;
  } else if (ent.grounded && ent.vy <= 0 && Math.abs(ent.y - supportY) <= 0.45) {
    // Smooth step onto/off stair landing or shallow pond curb
    ent.y = supportY;
    ent.vy = 0;
    ent.fallStartY = ent.y;
  } else {
    // Airborne or stepping off an open catwalk ledge!
    if (ent.grounded) {
      ent.grounded = false;
      ent.fallStartY = ent.y;
    }
    ent.vy -= GRAVITY * dt;
    ent.y += ent.vy * dt;
    if (ent.y > ent.fallStartY) ent.fallStartY = ent.y;

    // Prevent bonking head into underside of a Floor 1 catwalk deck while jumping from Ground
    if (ent.vy > 0 && ent.floor === 0 && hasUpperDeck(w.upperTiles[tz][tx]) && !onStair && !onTowerStair) {
      const ceilingY = FLOOR_HEIGHT - 1.78;
      if (ent.y > ceilingY) {
        ent.y = ceilingY;
        ent.vy = 0;
      }
    }

    if (ent.y <= supportY) {
      const dropDist = ent.fallStartY - supportY;
      ent.y = supportY;
      ent.vy = 0;
      ent.grounded = true;

      // Safety recovery if player somehow landed on POND_DEEP -> nudge onto nearest shallow/solid bank
      if (isWaterDeep(curGroundTile) && supportY < 0.5) {
        const bank = findNearestWalkable(w.tiles, ent.x, ent.z);
        ent.x = bank.x;
        ent.z = bank.z;
        ent.y = 0;
      }

      const landedInWater = isWaterShallow(curGroundTile) && supportY < 0.25;
      const playerEnt = getPlayerEntity(w, config);
      const nearPlayer = !playerEnt || Math.hypot(ent.x - playerEnt.x, ent.z - playerEnt.z) < 12;

      if (dropDist >= 1.75) {
        // Heavy catwalk drop-down -> louder acoustic ripple & particles (dampened by Acoustic Shroud!)
        const dropRadius = shroudActive ? 2.0 : 6.4;
        emitNoiseRipple(w, ent.x, ent.z, dropRadius, landedInWater ? '#5ce1e6' : '#f5a623', ent.role === 'hider' && !shroudActive, ent.y);
        spawnParticles(w, ent.x, ent.y + 0.15, ent.z, landedInWater ? 12 : 8, landedInWater ? '#8ff3ff' : '#d2dfe8', 1.1, 1.5);
        if (ent.isPlayer || nearPlayer) SFX.land(true, landedInWater);
      } else if (dropDist >= 0.35) {
        if (landedInWater && !hasInsulated) {
          emitNoiseRipple(w, ent.x, ent.z, shroudActive ? 1.5 : 4.8, '#5ce1e6', ent.role === 'hider' && !shroudActive, 0);
          spawnParticles(w, ent.x, 0.14, ent.z, 8, '#8ff3ff', 0.9, 1.3);
        }
        if (ent.isPlayer) SFX.land(false, landedInWater);
      }
      ent.fallStartY = ent.y;
    }
  }

  ent.floor = Math.max(0, Math.round(ent.y / FLOOR_HEIGHT));

  // Footstep acoustics & water splash ripples (only when grounded!)
  if (moving && ent.grounded && ent.stepAccum >= 0.98) {
    ent.stepAccum = 0;
    const steamRoarMuffle = isSteamBlowoutActive(w);
    const muffled = steamRoarMuffle || (ent.floor === 0 && (isTileMisted(w, tx, tz) || isAcousticHumMasked(w, ent.x, ent.z)));
    const cipTile = ent.floor === 0 ? getCipAt(w, tx, tz) : null;
    const onWetFloor = cipTile && !cipTile.active && cipTile.wetTimer > 0;
    const playerEnt = getPlayerEntity(w, config);
    const nearP = ent.isPlayer || (playerEnt && Math.hypot(ent.x - playerEnt.x, ent.z - playerEnt.z) < 9.5);
    const noiseScale = shroudActive ? 0.3 : 1.0;
    const alertOnStep = ent.role === 'hider' && !shroudActive;

    if (ent.inWater) {
      if (!hasInsulated) {
        emitNoiseRipple(w, ent.x, ent.z, (isSprinting ? 6.5 : 4.8) * noiseScale, '#5ce1e6', alertOnStep, 0.04);
        spawnParticles(w, ent.x, 0.12, ent.z, isSprinting ? 5 : 3, '#8ff3ff', 0.65, 1.15);
        if (nearP) SFX.step('wet');
      } else if (ent.isPlayer) {
        SFX.step('normal');
      }
    } else if (!muffled && !onConveyorWith) {
      if (onWetFloor && !hasInsulated) {
        emitNoiseRipple(w, ent.x, ent.z, (isSprinting ? 5.2 : 3.8) * noiseScale, '#5ce1e6', alertOnStep, ent.y);
        if (nearP) SFX.step('wet');
      } else if (ent.chilledTimer > 0) {
        emitNoiseRipple(w, ent.x, ent.z, (isSprinting ? 4.0 : 2.5) * noiseScale, '#8be8ef', alertOnStep, ent.y);
        spawnParticles(w, ent.x, ent.y + 0.2, ent.z, 2, '#a8f4f8', 0.35, 0.7);
        if (ent.isPlayer) SFX.step('chilled');
      } else if (isSprinting) {
        emitNoiseRipple(w, ent.x, ent.z, 4.4 * noiseScale, shroudActive ? '#5ce1e6' : '#f5a623', alertOnStep, ent.y);
        if (ent.isPlayer) SFX.step(ent.floor >= 1 || onStair || onTowerStair ? 'metal' : 'normal');
      } else if (ent.isPlayer) {
        SFX.step(ent.floor >= 1 || onStair || onTowerStair ? 'metal' : 'normal');
      }
    }
  }
}

export function updateWorldHazards(w: WorldState, config: ShiftConfig, dt: number, activeGameplay: boolean): void {
  const player = getPlayerEntity(w, config);
  const blowout = isSteamBlowoutActive(w);
  for (const v of w.vents) {
    v.phase = (v.phase + dt) % 11.0;
    const prev = v.active;
    v.active = blowout || v.phase < 5.0;
    if (v.active && !prev && activeGameplay && player) {
      if (Math.hypot(player.x - (v.x + 0.5), player.z - (v.z + 0.5)) < 9.0) SFX.steam();
    }
    if (v.active && Math.random() < dt * (blowout ? 8.5 : 4.5)) {
      if (!player || Math.hypot(player.x - (v.x + 0.5), player.z - (v.z + 0.5)) < 24) {
        spawnParticles(w, v.x + 0.5, 0.3, v.z + 0.5, 1, blowout ? '#ffe7c4' : '#e1edf5', blowout ? 0.65 : 0.35, blowout ? 2.6 : 1.8);
      }
    }
  }

  for (const vl of w.valves) {
    if (vl.activeTimer > 0) {
      vl.activeTimer = Math.max(0, vl.activeTimer - dt);
      if (Math.random() < dt * 8) {
        const vy = vl.floor * FLOOR_HEIGHT;
        spawnParticles(w, vl.x + 0.5, vy + 1.25, vl.z + 0.5, 1, '#c8f7e0', 0.65, 2.0);
      }
    }
    if (vl.cooldown > 0) vl.cooldown = Math.max(0, vl.cooldown - dt);
  }

  for (const ctrl of w.controllers) {
    if (ctrl.activeTimer > 0) {
      ctrl.activeTimer = Math.max(0, ctrl.activeTimer - dt);
      if (ctrl.activeTimer === 0) ctrl.mode = 'idle';
    }
    if (ctrl.cooldown > 0) ctrl.cooldown = Math.max(0, ctrl.cooldown - dt);
  }

  for (const c of w.cips) {
    c.phase = (c.phase + dt) % 16.0;
    c.active = c.phase < 6.0;
    if (c.wasActive && !c.active) c.wetTimer = 8.0;
    c.wasActive = c.active;
    if (!c.active && c.wetTimer > 0) c.wetTimer = Math.max(0, c.wetTimer - dt);
    if (c.active && Math.random() < dt * 2.2) {
      if (!player || Math.hypot(player.x - (c.x + 0.5), player.z - (c.z + 0.5)) < 20) {
        spawnParticles(w, c.x + 0.5, 2.1, c.z + 0.5, 1, '#a6f2f7', 0.35, -1.6);
      }
    }
  }

  for (const v of w.vessels) {
    if (v.defrostTimer > 0) v.defrostTimer = Math.max(0, v.defrostTimer - dt);
    if (v.knockFlash > 0) v.knockFlash = Math.max(0, v.knockFlash - dt);
  }
}

export function forceTriggerShiftEvent(
  w: WorldState,
  type: ShiftEventType,
  centerX?: number,
  centerZ?: number,
  skipWarning = false,
): void {
  const ev = w.shiftEvent;
  let cx = centerX;
  let cz = centerZ;
  if (cx === undefined || cz === undefined) {
    const candidates: Array<{ x: number; z: number }> = [];
    for (const v of w.vessels) candidates.push({ x: v.x + 0.5, z: v.z + 0.5 });
    for (const vn of w.vents) candidates.push({ x: vn.x + 0.5, z: vn.z + 0.5 });
    if (candidates.length === 0) {
      for (const wp of w.waypoints) {
        if (wp.floor === 0) candidates.push({ x: wp.x, z: wp.z });
      }
    }
    const pick =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : { x: GRID / 2, z: GRID / 2 };
    cx = pick.x;
    cz = pick.z;
  }
  ev.type = type;
  ev.lastType = type;
  ev.centerX = Math.max(6, Math.min(GRID - 6, cx));
  ev.centerZ = Math.max(6, Math.min(GRID - 6, cz));
  ev.radius = type === 'toxic_gas' ? 7.8 : type === 'steam_blowout' ? 20.0 : GRID;
  ev.sectorName =
    type === 'power_brownout'
      ? 'PLANT-WIDE GRID'
      : getZoneLabel(w.mapId, w.style, ev.centerX, ev.centerZ, 0);
  ev.duration = type === 'toxic_gas' ? 18.0 : type === 'steam_blowout' ? 17.0 : 18.0;
  ev.coughAccum = 0;

  if (skipWarning) {
    ev.phase = 'active';
    ev.timer = ev.duration;
    ev.eventCount++;
    SFX.eventStart(type);
    if (type === 'steam_blowout') {
      for (const vl of w.valves) vl.activeTimer = Math.max(vl.activeTimer, 8.0);
    }
  } else {
    ev.phase = 'warning';
    ev.timer = 4.0;
    SFX.eventWarning();
  }
}

export function updateDynamicShiftEvents(w: WorldState, config: ShiftConfig, dt: number): void {
  if (!config.shiftEvents) {
    if (w.shiftEvent.phase !== 'idle') {
      w.shiftEvent.phase = 'idle';
      w.shiftEvent.type = null;
      w.shiftEvent.timer = 0;
    }
    return;
  }
  if (w.graceTimer > 0) return;

  const ev: ShiftEventState = w.shiftEvent;
  if (ev.phase === 'idle') {
    ev.nextCooldown -= dt;
    if (ev.nextCooldown <= 0 && w.shiftTimer > 12) {
      const pool: ShiftEventType[] = ['toxic_gas', 'steam_blowout', 'power_brownout'];
      const filtered = ev.lastType ? pool.filter((t) => t !== ev.lastType) : pool;
      const nextType = filtered[Math.floor(Math.random() * filtered.length)];
      forceTriggerShiftEvent(w, nextType);
    }
    return;
  }

  if (ev.phase === 'warning') {
    ev.timer -= dt;
    if (ev.timer <= 0 && ev.type) {
      ev.phase = 'active';
      ev.timer = ev.duration;
      ev.eventCount++;
      SFX.eventStart(ev.type);
      w.shake = Math.max(w.shake, 0.22);
      if (ev.type === 'steam_blowout') {
        for (const vl of w.valves) vl.activeTimer = Math.max(vl.activeTimer, 8.0);
      } else if (ev.type === 'toxic_gas') {
        emitNoiseRipple(w, ev.centerX, ev.centerZ, 12.0, '#9ef01a', true, 0);
      }
    }
    return;
  }

  // Active emergency phase
  ev.timer -= dt;
  if (ev.type === 'toxic_gas') {
    if (Math.random() < dt * 11) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * ev.radius * 0.92;
      spawnParticles(w, ev.centerX + Math.cos(a) * r, 0.25, ev.centerZ + Math.sin(a) * r, 1, '#9ef01a', 0.45, 1.35);
    }
    // Any Hider inside the toxic cloud coughs periodically, emitting ripples that draw the AI Seeker!
    let anyUnprotectedHider = false;
    for (const h of w.hiders) {
      if (h.eliminated || h.hiddenVessel) continue;
      if (isPointInToxicGas(w, h.x, h.z, h.floor)) {
        const shrouded = h.isPlayer && config.activePerk === 'acoustic_shroud' && h.activePerkTimer > 0;
        if (!shrouded) {
          anyUnprotectedHider = true;
        }
      }
    }
    if (anyUnprotectedHider) {
      ev.coughAccum += dt;
      if (ev.coughAccum >= 2.3) {
        ev.coughAccum = 0;
        for (const h of w.hiders) {
          if (h.eliminated || h.hiddenVessel) continue;
          if (!isPointInToxicGas(w, h.x, h.z, h.floor)) continue;
          const shrouded = h.isPlayer && config.activePerk === 'acoustic_shroud' && h.activePerkTimer > 0;
          if (!shrouded) {
            emitNoiseRipple(w, h.x, h.z, 9.2, '#9ef01a', true, h.y);
            addFloater(w, h.x, h.z, 'GAS COUGH!', '#9ef01a', h.y + 2.1);
          }
        }
      }
    } else {
      ev.coughAccum = Math.max(0, ev.coughAccum - dt * 0.5);
    }
    // Periodically draw patrolling AI Seeker toward the toxic gas rupture zone
    if (w.seeker && !w.seeker.isPlayer && w.seeker.aiState === 'PATROL' && Math.random() < dt * 0.45) {
      w.seeker.investigatePos = { x: ev.centerX, z: ev.centerZ, floor: 0 };
      w.seeker.investigateTimer = 6.5;
      w.seeker.aiState = 'INVESTIGATE';
      w.seeker.alertBadge = 'GAS';
      w.seeker.badgeTimer = 2.0;
    }
  } else if (ev.type === 'steam_blowout') {
    if (Math.random() < dt * 6 && w.vents.length === 0) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 14;
      spawnParticles(w, ev.centerX + Math.cos(a) * r, 0.3, ev.centerZ + Math.sin(a) * r, 1, '#ffe7c4', 0.8, 2.4);
    }
  }

  if (ev.timer <= 0) {
    w.stats.eventsSurvived++;
    ev.phase = 'idle';
    ev.type = null;
    ev.timer = 0;
    ev.nextCooldown = 28 + Math.random() * 14;
    SFX.eventClear();
  }
}

export function updateDecoyFlares(w: WorldState, dt: number): void {
  for (let i = w.decoyFlares.length - 1; i >= 0; i--) {
    const fl = w.decoyFlares[i];
    fl.timer -= dt;
    fl.pulseAccum += dt;
    if (Math.random() < dt * 10) {
      spawnParticles(w, fl.x, fl.y + 0.4, fl.z, 1, Math.random() < 0.6 ? '#ff6b4a' : '#ffe066', 0.55, 2.0);
    }
    if (fl.pulseAccum >= 2.2) {
      fl.pulseAccum = 0;
      emitNoiseRipple(w, fl.x, fl.z, 12.5, '#ff6b4a', fl.ownerRole === 'hider', fl.y);
      if (fl.ownerRole === 'hider' && w.seeker && !w.seeker.isPlayer && w.graceTimer <= 0 && w.seeker.aiState !== 'PURSUE') {
        w.seeker.investigatePos = { x: fl.x, z: fl.z, floor: fl.floor };
        w.seeker.investigateTimer = 5.5;
        w.seeker.aiState = 'INVESTIGATE';
      }
    }
    if (fl.timer <= 0) {
      w.decoyFlares.splice(i, 1);
    }
  }
}

export interface ShiftCreditBreakdown {
  creditsEarned: number;
  parts: string[];
  survivalSeconds: number;
  tagsScored: number;
}

export function calculateShiftCredits(
  w: WorldState,
  config: ShiftConfig,
  playerWon: boolean,
): ShiftCreditBreakdown {
  const diff = DIFFS[config.diff];
  const survivalSeconds = Math.max(0, Math.round(w.stats.shiftElapsed));
  const tagsScored = w.stats.eliminations;
  const parts: string[] = [];
  let credits = 0;

  // Anti-abuse floor: genuine shift engagement (>10s or any tag/flush or victory)
  const engaged = playerWon || survivalSeconds >= 10 || tagsScored > 0 || w.stats.flushes > 0;
  if (!engaged) {
    return { creditsEarned: 0, parts: ['Shift aborted early (<10s)'], survivalSeconds, tagsScored };
  }

  if (config.role === 'hider') {
    const survCr = Math.max(5, Math.round(survivalSeconds * 0.5));
    credits += survCr;
    parts.push(`Survival Time (${survivalSeconds}s) +${survCr} CR`);
    if (playerWon) {
      credits += diff.winAP;
      parts.push(`${diff.label} Shift Win +${diff.winAP} CR`);
      if (w.peakMeter < 25) {
        credits += 50;
        parts.push('Ghost Shift (<25% Alert) +50 CR');
      }
    }
    if (w.stats.valvesPulled > 0) {
      const decCr = Math.min(40, w.stats.valvesPulled * 10);
      credits += decCr;
      parts.push(`Decoys & Valves (${w.stats.valvesPulled}) +${decCr} CR`);
    }
    if (w.stats.stunsLanded > 0) {
      const stCr = w.stats.stunsLanded * 20;
      credits += stCr;
      parts.push(`Seeker Stuns (${w.stats.stunsLanded}) +${stCr} CR`);
    }
  } else {
    if (tagsScored > 0) {
      const tagCr = tagsScored * 28;
      credits += tagCr;
      parts.push(`Successful Tags (${tagsScored}) +${tagCr} CR`);
    }
    if (w.stats.flushes > 0) {
      const flCr = w.stats.flushes * 12;
      credits += flCr;
      parts.push(`Vessel Flushes (${w.stats.flushes}) +${flCr} CR`);
    }
    if (w.stats.thermalPings > 0) {
      const tpCr = Math.min(35, w.stats.thermalPings * 5);
      credits += tpCr;
      parts.push(`Thermal Pings (${w.stats.thermalPings}) +${tpCr} CR`);
    }
    if (playerWon) {
      credits += diff.winAP;
      parts.push(`${diff.label} Sweep Win +${diff.winAP} CR`);
      if (w.shiftTimer >= 40) {
        credits += 45;
        parts.push('Rapid Sweep Bonus +45 CR');
      }
    } else if (credits === 0) {
      credits += 15;
      parts.push('Patrol Effort +15 CR');
    }
  }

  if (w.stats.eventsSurvived > 0) {
    const evCr = w.stats.eventsSurvived * 15;
    credits += evCr;
    parts.push(`Emergency Events (${w.stats.eventsSurvived}) +${evCr} CR`);
  }

  if (config.passivePerk === 'telemetry_booster' && credits > 0) {
    const bonus = Math.max(5, Math.round(credits * 0.25));
    credits += bonus;
    parts.push(`Telemetry Booster (+25%) +${bonus} CR`);
  }

  return { creditsEarned: credits, parts, survivalSeconds, tagsScored };
}

export function updateVisualFX(w: WorldState, dt: number): void {
  for (let i = w.ripples.length - 1; i >= 0; i--) {
    const rp = w.ripples[i];
    rp.life -= dt;
    rp.r = rp.maxR * (1 - rp.life / rp.maxLife);
    if (rp.life <= 0) w.ripples.splice(i, 1);
  }
  for (let i = w.pulses.length - 1; i >= 0; i--) {
    const pl = w.pulses[i];
    pl.life -= dt;
    pl.r = pl.maxR * (1 - pl.life / pl.maxLife);
    if (pl.life <= 0) w.pulses.splice(i, 1);
  }
  for (let i = w.particles.length - 1; i >= 0; i--) {
    const pt = w.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y = Math.max(0.08, pt.y + pt.vy * dt);
    pt.z += pt.vz * dt;
    if (pt.life <= 0) w.particles.splice(i, 1);
  }
  for (let i = w.floaters.length - 1; i >= 0; i--) {
    const fl = w.floaters[i];
    fl.life -= dt;
    fl.y += dt * 0.7;
    if (fl.life <= 0) w.floaters.splice(i, 1);
  }
}

export function stepSimulation(
  w: WorldState,
  config: ShiftConfig,
  dt: number,
  playerMoveVec: { x: number; z: number },
  playerSprintHeld: boolean,
  forcedPlayerFacing?: number,
  camSight?: SeekerCameraSight,
): 'continue' | 'win' | 'loss' {
  if (w.hitstop > 0) {
    w.hitstop = Math.max(0, w.hitstop - dt);
    w.shake = Math.max(0, w.shake - dt * 1.4);
    return 'continue';
  }
  w.shake = Math.max(0, w.shake - dt * 1.6);

  if (w.graceTimer > 0) w.graceTimer = Math.max(0, w.graceTimer - dt);
  if (w.endgameRevealTimer > 0) w.endgameRevealTimer = Math.max(0, w.endgameRevealTimer - dt);
  w.shiftTimer = Math.max(0, w.shiftTimer - dt);
  w.stats.shiftElapsed = SHIFT_DURATION - w.shiftTimer;

  if (!w.warningTriggered && w.shiftTimer <= ENDGAME_BOOST_TIME) {
    w.warningTriggered = true;
    w.endgameRevealTimer = ENDGAME_REVEAL_DURATION;
    SFX.klaxon();
    SFX.endgameRadarPing();
    w.shake = 0.24;
  }

  updateDynamicShiftEvents(w, config, dt);
  updateDecoyFlares(w, dt);
  updateWorldHazards(w, config, dt, true);

  if (w.seeker) {
    if (w.seeker.isPlayer) {
      w.seeker.lookPitch = camSight?.pitch ?? 0;
      stepEntityPhysics(w, config, w.seeker, dt, playerMoveVec, playerSprintHeld, forcedPlayerFacing);
    } else {
      updateAISeeker(w, config, w.seeker, dt);
      stepEntityPhysics(w, config, w.seeker, dt, null, false);
    }
  }

  for (const h of w.hiders) {
    if (h.eliminated) continue;
    if (h.isPlayer) {
      stepEntityPhysics(w, config, h, dt, playerMoveVec, playerSprintHeld, forcedPlayerFacing);
    } else {
      updateAIHider(w, config, h, dt);
      stepEntityPhysics(w, config, h, dt, null, false);
    }
  }

  // Hider-Hider soft-slide (same elevation band only; skipped on narrow multi-floor tower staircases so allies pass smoothly!)
  for (let i = 0; i < w.hiders.length; i++) {
    const a = w.hiders[i];
    if (a.eliminated || a.hiddenVessel || a.floor >= 2) continue;
    if (findActiveTowerStair(w, Math.floor(a.x), Math.floor(a.z), a.x, a.z, a.y)) continue;
    for (let j = i + 1; j < w.hiders.length; j++) {
      const b = w.hiders[j];
      if (b.eliminated || b.hiddenVessel || b.floor >= 2 || Math.abs(a.y - b.y) > 1.2) continue;
      if (findActiveTowerStair(w, Math.floor(b.x), Math.floor(b.z), b.x, b.z, b.y)) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < 0.52) {
        const push = (0.52 - d) * 0.5;
        moveEntityWithCollision(w, a, -(dx / d) * push, -(dz / d) * push);
        moveEntityWithCollision(w, b, (dx / d) * push, (dz / d) * push);
      }
    }
  }

  // Seeker-Hider solid contact -> instant elimination, +25% Alert, zero post-tag cooldown
  // Blocked while Seeker is stunned OR whenever Hider and Seeker are on a different height (> 0.55m)
  if (w.graceTimer <= 0 && w.seeker && w.seeker.stunTimer <= 0) {
    for (const h of w.hiders) {
      if (h.eliminated || h.hiddenVessel) continue;
      if (Math.abs(h.y - w.seeker.y) > SAME_HEIGHT_TOLERANCE) continue;
      const d = Math.hypot(h.x - w.seeker.x, h.z - w.seeker.z);
      if (d < 0.68) {
        eliminateHiderOnTag(w, config, h, w.seeker.x, w.seeker.z);
      }
    }
  }

  // Camera-wide Seeker LOS detection with proximity + aim-center scaled 5s visual lock-on bar (capped at 1.5x)
  w.fovPoly = computeFovPolygon(w, config, camSight);
  const diff = DIFFS[config.diff];
  const visibleRevealed: Entity[] = [];
  const visibleUnrevealed: Entity[] = [];
  let maxLockRate = 0;

  if (w.graceTimer <= 0 && w.seeker && w.seeker.stunTimer <= 0) {
    for (const h of w.hiders) {
      if (h.eliminated || h.hiddenVessel) {
        h.inFovPrev = false;
        continue;
      }
      const inMist = h.floor === 0 && isTileMisted(w, Math.floor(h.x), Math.floor(h.z));
      if (inMist) {
        h.inFovPrev = false;
        continue;
      }
      const sight = computeSeekerSightMetrics(w, config, h.x, h.z, h.y, false, camSight);
      if (sight.visible) {
        if (isHiderRevealed(h)) {
          visibleRevealed.push(h);
        } else {
          visibleUnrevealed.push(h);
          if (sight.fillRate > maxLockRate) maxLockRate = sight.fillRate;
        }
      } else {
        h.inFovPrev = false;
      }
    }

    w.revealedInFov = visibleRevealed.length > 0;
    const prevLocked = w.spotLockTimer >= SPOT_LOCK_DURATION;

    if (visibleUnrevealed.length > 0) {
      w.spotLockActive = true;
      w.spotLockRate = maxLockRate;
      w.spotLockTimer = Math.min(SPOT_LOCK_DURATION, w.spotLockTimer + dt * maxLockRate);
    } else {
      w.spotLockActive = false;
      w.spotLockRate = 0;
      w.spotLockTickAccum = 0;
      if (w.spotLockTimer > 0) {
        w.spotLockTimer = Math.max(0, w.spotLockTimer - 0.85 * dt);
      }
    }

    const lockComplete = w.spotLockTimer >= SPOT_LOCK_DURATION;

    // Radar lock-on audio feedback for player Seeker
    if (config.role === 'seeker') {
      if (lockComplete && !prevLocked && visibleUnrevealed.length > 0) {
        SFX.lockComplete();
      } else if (visibleUnrevealed.length > 0 && !lockComplete) {
        const frac = w.spotLockTimer / SPOT_LOCK_DURATION;
        const interval = Math.max(0.14, 0.46 - frac * 0.28);
        w.spotLockTickAccum += dt * Math.max(0.8, Math.min(2.0, w.spotLockRate));
        if (w.spotLockTickAccum >= interval) {
          w.spotLockTickAccum = 0;
          SFX.lockTick(frac, w.spotLockRate);
        }
      }
    }

    // Single-target Alert rate cap: spotting multiple Hiders simultaneously never multiplies Alert gain
    let bestAlertScale = 0;

    // Revealed Hiders bypass the 5-second lock-on bar and raise Alert immediately
    for (const h of visibleRevealed) {
      const scale = getAlertScale(config, h);
      if (scale > bestAlertScale) bestAlertScale = scale;
      if (!h.inFovPrev) {
        if (h.isPlayer || config.role === 'seeker') SFX.alertSting();
        h.alertBadge = '!';
        h.badgeTimer = 1.25;
        w.seeker.alertBadge = '!';
        w.seeker.badgeTimer = 1.0;
        w.stats.detectedCount++;
      }
      h.inFovPrev = true;
    }

    // Unrevealed Hiders raise Alert only after the 5-second visual lock-on bar fills
    for (const h of visibleUnrevealed) {
      if (lockComplete) {
        const scale = getAlertScale(config, h);
        if (scale > bestAlertScale) bestAlertScale = scale;
        if (!h.inFovPrev || !prevLocked) {
          if (h.isPlayer || config.role === 'seeker') SFX.alertSting();
          h.alertBadge = '!';
          h.badgeTimer = 1.25;
          w.seeker.alertBadge = '!';
          w.seeker.badgeTimer = 1.0;
          w.stats.detectedCount++;
        }
      }
      h.inFovPrev = true;
    }

    if (bestAlertScale > 0) {
      addMeter(w, diff.fillRate * bestAlertScale * dt);
    }

    // Decay Alert only when no Hider is currently in Seeker line-of-sight
    if (visibleRevealed.length === 0 && visibleUnrevealed.length === 0 && w.meter > 0) {
      addMeter(w, -diff.decayRate * dt);
    }
  } else {
    w.spotLockActive = false;
    w.spotLockRate = 0;
    w.spotLockTickAccum = 0;
    w.revealedInFov = false;
    w.spotLockTimer = 0;
    for (const h of w.hiders) {
      h.inFovPrev = false;
    }
    if (w.graceTimer <= 0 && w.meter > 0) {
      addMeter(w, -diff.decayRate * dt);
    }
  }

  updateVisualFX(w, dt);

  if (w.meter >= 100 || getAliveHiders(w).length === 0) {
    return config.role === 'seeker' ? 'win' : 'loss';
  }
  if (w.shiftTimer <= 0) {
    return config.role === 'hider' ? 'win' : 'loss';
  }
  return 'continue';
}
