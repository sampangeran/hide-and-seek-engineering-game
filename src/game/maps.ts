import {
  ACTIVE_PERKS,
  ActivePerkId,
  ALL_PERKS,
  DEFAULT_UNLOCKED_PERKS,
  DIRS,
  FLOOR_HEIGHT,
  GRID,
  MapBlueprint,
  MapId,
  MapStyle,
  PASSIVE_PERKS,
  PassivePerkId,
  PathNode,
  PerkId,
  ProgressData,
  SavedCustomMap,
  TileType,
  TowerDeckCell,
  UpperTileType,
} from './types';

export const STORAGE_KEY = 'hse_hide_seek_eng_v3';
const LEGACY_KEYS = ['hse_hide_seek_eng_v2', 'hse_hide_seek_eng_v1'];

export const DEFAULT_SEEKER_SPAWN = { x: 22, z: 24 };
export const DEFAULT_HIDER_SPAWN = { x: 40, z: 38 };

export function isSpawnProtected(
  x: number,
  z: number,
  seekerSpawn = DEFAULT_SEEKER_SPAWN,
  hiderSpawn = DEFAULT_HIDER_SPAWN,
): boolean {
  if (Math.abs(x - seekerSpawn.x) <= 2 && Math.abs(z - seekerSpawn.z) <= 2) return true;
  if (Math.abs(x - hiderSpawn.x) <= 2 && Math.abs(z - hiderSpawn.z) <= 2) return true;
  return false;
}

export function isSolidTile(t: number): boolean {
  return (
    t === TileType.WALL ||
    t === TileType.REACTOR ||
    t === TileType.COLUMN ||
    t === TileType.VALVE ||
    t === TileType.CHILLER ||
    t === TileType.SILO ||
    t === TileType.ABSORBER ||
    t === TileType.PUMP ||
    t === TileType.DRUM ||
    t === TileType.MIXER ||
    t === TileType.CRYSTALLIZER ||
    t === TileType.CONTROLLER ||
    t === TileType.INSTRUMENT ||
    t === TileType.POND_DEEP ||
    t === TileType.SIGN_HAZARD ||
    t === TileType.SIGN_ASSEMBLY ||
    t === TileType.SAFETY_SHOWER ||
    t === TileType.FIRE_HYDRANT ||
    t === TileType.WIND_SOCK ||
    t === TileType.BOLLARD ||
    t === TileType.LIGHT_POST ||
    t === TileType.FENCE ||
    t === TileType.HAY_BALE ||
    t === TileType.ELECTROLYZER ||
    t === TileType.FURNACE ||
    t === TileType.BARN_WALL ||
    t === TileType.COFFEE_SACK ||
    t === TileType.ROASTER_TRAY ||
    t === TileType.WIND_TURBINE ||
    t === TileType.SOLAR_PANEL ||
    t === TileType.COLUMN_5F ||
    t === TileType.COLUMN_10F ||
    t === TileType.FLARE_STACK ||
    t === TileType.BARREL_PALLET ||
    t === TileType.WELLHEAD_SKID ||
    t === TileType.NOODLE_CRATE ||
    t === TileType.SPICE_HOPPER ||
    t === TileType.MILK_CHURN ||
    t === TileType.FARM_TRACTOR
  );
}

export function getTowerMaxFloor(t: number): number {
  if (t === TileType.COLUMN_5F) return 5;
  if (t === TileType.COLUMN_10F) return 10;
  return 0;
}

// Ground obstacle height for jump-over clearance (0 = walkable or deep water channel leapable while airborne)
export function getGroundObstacleTop(t: number): number {
  switch (t) {
    case TileType.BOLLARD:
      return 0.78;
    case TileType.FENCE:
      return 0.85;
    case TileType.FIRE_HYDRANT:
      return 0.88;
    case TileType.MILK_CHURN:
      return 0.92;
    case TileType.ROASTER_TRAY:
      return 0.95;
    case TileType.PUMP:
      return 1.02;
    case TileType.VALVE:
      return 1.04;
    case TileType.HAY_BALE:
      return 1.04;
    case TileType.COFFEE_SACK:
      return 1.04;
    case TileType.BARREL_PALLET:
      return 1.05;
    case TileType.NOODLE_CRATE:
      return 1.08;
    case TileType.INSTRUMENT:
      return 1.12;
    case TileType.SPICE_HOPPER:
      return 1.12;
    case TileType.SIGN_HAZARD:
      return 1.15;
    case TileType.SOLAR_PANEL:
      return 1.15;
    case TileType.WELLHEAD_SKID:
      return 1.18;
    case TileType.POND_DEEP:
      return 0.05; // Leapable while airborne; landing in deep pond pushes back to bank
    default:
      return isSolidTile(t) ? 3.2 : 0;
  }
}

// Low-height units and walkable overhead bridges do NOT block horizontal LOS
export function isTallOccluding(t: number): boolean {
  return (
    t === TileType.WALL ||
    t === TileType.BARN_WALL ||
    t === TileType.REACTOR ||
    t === TileType.COLUMN ||
    t === TileType.COLUMN_5F ||
    t === TileType.COLUMN_10F ||
    t === TileType.WIND_TURBINE ||
    t === TileType.FLARE_STACK ||
    t === TileType.FARM_TRACTOR ||
    t === TileType.CHILLER ||
    t === TileType.SILO ||
    t === TileType.ABSORBER ||
    t === TileType.DRUM ||
    t === TileType.MIXER ||
    t === TileType.CRYSTALLIZER ||
    t === TileType.ELECTROLYZER ||
    t === TileType.FURNACE ||
    t === TileType.CONTROLLER
  );
}

// Tall ground equipment rising up through Floor 1 (y = 2.6) blocks walking on Floor 1
export function isTallThroughUpper(t: number): boolean {
  return (
    t === TileType.REACTOR ||
    t === TileType.COLUMN ||
    t === TileType.COLUMN_5F ||
    t === TileType.COLUMN_10F ||
    t === TileType.WIND_TURBINE ||
    t === TileType.FLARE_STACK ||
    t === TileType.SILO ||
    t === TileType.ABSORBER ||
    t === TileType.MIXER ||
    t === TileType.CRYSTALLIZER ||
    t === TileType.ELECTROLYZER ||
    t === TileType.FURNACE ||
    t === TileType.LIGHT_POST ||
    t === TileType.WIND_SOCK
  );
}

export function towerKey(tx: number, tz: number): string {
  return `${tx},${tz}`;
}

/**
 * Generates sparse multi-floor climbable catwalk & 180-degree switchback stair cells around every
 * COLUMN_5F (floors 1..5) and COLUMN_10F (floors 1..10) tile on the map.
 * - Even floor L (0,2,4,6,8): stair on North edge (cx, cz-1) ascending East (dir 1) from NW -> NE (floor L+1)
 * - Odd floor L (1,3,5,7,9): stair on South edge (cx, cz+1) ascending West (dir 3) from SE -> SW (floor L+1)
 * - Odd floors (1,3,5,7,9) have continuous East balcony (NE, E, SE); Even floors (2,4,6,8) have West balcony (SW, W, NW)
 * - Top floor (maxFloor) has a full 7-tile U-shaped panoramic observation catwalk ring!
 */
export function buildTowerDecks(tiles: number[][]): Map<string, TowerDeckCell[]> {
  const map = new Map<string, TowerDeckCell[]>();
  const addCell = (tx: number, tz: number, cell: TowerDeckCell) => {
    if (tx <= 0 || tz <= 0 || tx >= GRID - 1 || tz >= GRID - 1) return;
    const k = towerKey(tx, tz);
    let arr = map.get(k);
    if (!arr) {
      arr = [];
      map.set(k, arr);
    }
    if (!arr.some((c) => c.floor === cell.floor && c.kind === cell.kind)) {
      arr.push(cell);
    }
  };

  for (let cz = 2; cz < GRID - 2; cz++) {
    for (let cx = 2; cx < GRID - 2; cx++) {
      const maxFloor = getTowerMaxFloor(tiles[cz][cx]);
      if (maxFloor <= 0) continue;

      // Switchback stairs for each climb step L -> L+1 (0 <= L < maxFloor)
      for (let L = 0; L < maxFloor; L++) {
        if (L % 2 === 0) {
          // North edge stair ascending East (NW -> NE)
          addCell(cx, cz - 1, { floor: L, kind: 'stair', stairDir: 1, colX: cx, colZ: cz, maxFloor });
        } else {
          // South edge stair ascending West (SE -> SW)
          addCell(cx, cz + 1, { floor: L, kind: 'stair', stairDir: 3, colX: cx, colZ: cz, maxFloor });
        }
      }

      // Walkable catwalk decks for each floor 1..maxFloor
      for (let L = 1; L <= maxFloor; L++) {
        if (L === maxFloor) {
          // Top panoramic observation ring (all 7 perimeter tiles except incoming stairwell)
          const openNorth = L % 2 === 1;
          const ring: Array<[number, number]> = [
            [cx - 1, cz - 1],
            [cx + 1, cz - 1],
            [cx + 1, cz],
            [cx + 1, cz + 1],
            [cx - 1, cz + 1],
            [cx - 1, cz],
          ];
          if (!openNorth) ring.push([cx, cz - 1]);
          else ring.push([cx, cz + 1]);
          for (const [rx, rz] of ring) {
            addCell(rx, rz, { floor: L, kind: 'deck', colX: cx, colZ: cz, maxFloor });
          }
        } else if (L % 2 === 1) {
          // Odd floor landing: East balcony connects incoming NE landing -> E -> SE outgoing South stair
          addCell(cx + 1, cz - 1, { floor: L, kind: 'deck', colX: cx, colZ: cz, maxFloor });
          addCell(cx + 1, cz, { floor: L, kind: 'deck', colX: cx, colZ: cz, maxFloor });
          addCell(cx + 1, cz + 1, { floor: L, kind: 'deck', colX: cx, colZ: cz, maxFloor });
        } else {
          // Even floor landing: West balcony connects incoming SW landing -> W -> NW outgoing North stair
          addCell(cx - 1, cz + 1, { floor: L, kind: 'deck', colX: cx, colZ: cz, maxFloor });
          addCell(cx - 1, cz, { floor: L, kind: 'deck', colX: cx, colZ: cz, maxFloor });
          addCell(cx - 1, cz - 1, { floor: L, kind: 'deck', colX: cx, colZ: cz, maxFloor });
        }
      }
    }
  }
  return map;
}

export function getTowerDeckAt(
  towerDecks: Map<string, TowerDeckCell[]> | undefined,
  tx: number,
  tz: number,
  floor: number,
): TowerDeckCell | undefined {
  if (!towerDecks) return undefined;
  const arr = towerDecks.get(towerKey(tx, tz));
  if (!arr) return undefined;
  return arr.find((c) => c.kind === 'deck' && c.floor === floor);
}

export function getTowerStairAt(
  towerDecks: Map<string, TowerDeckCell[]> | undefined,
  tx: number,
  tz: number,
  baseFloor: number,
): TowerDeckCell | undefined {
  if (!towerDecks) return undefined;
  const arr = towerDecks.get(towerKey(tx, tz));
  if (!arr) return undefined;
  return arr.find((c) => c.kind === 'stair' && c.floor === baseFloor);
}

export function isFloorWalkableTile(
  tiles: number[][],
  upperTiles: number[][],
  towerDecks: Map<string, TowerDeckCell[]> | undefined,
  tx: number,
  tz: number,
  floor: number,
): boolean {
  if (tx <= 0 || tz <= 0 || tx >= GRID - 1 || tz >= GRID - 1) return false;
  if (floor === 0) {
    return !isSolidTile(tiles[tz][tx]);
  }
  if (floor === 1) {
    if (isUpperWalkableTile(tiles, upperTiles, tx, tz)) return true;
  }
  if (getTowerDeckAt(towerDecks, tx, tz, floor)) return true;
  if (getTowerStairAt(towerDecks, tx, tz, floor)) return true;
  return false;
}

export function hasUpperDeck(ut: number): boolean {
  return ut !== UpperTileType.EMPTY;
}

export function isUpperSolidFixture(ut: number): boolean {
  return (
    ut === UpperTileType.UPPER_CONTROLLER ||
    ut === UpperTileType.UPPER_VALVE ||
    ut === UpperTileType.UPPER_SIGN
  );
}

export function isUpperWalkableTile(
  tiles: number[][],
  upperTiles: number[][],
  x: number,
  z: number,
): boolean {
  if (x <= 0 || z <= 0 || x >= GRID - 1 || z >= GRID - 1) return false;
  const ut = upperTiles[z][x];
  if (ut !== UpperTileType.PLATFORM && ut !== UpperTileType.PLATFORM_OPEN) return false;
  if (isTallThroughUpper(tiles[z][x])) return false;
  return true;
}

export function isWaterShallow(t: number): boolean {
  return t === TileType.POND_SHALLOW;
}

export function isWaterDeep(t: number): boolean {
  return t === TileType.POND_DEEP;
}

export function isStairTile(t: number): boolean {
  return t === TileType.STAIR;
}

// Linear stair ramp height along ascent direction DIRS[dir]
export function getStairHeightAt(tx: number, tz: number, wx: number, wz: number, dir: number): number {
  const d = DIRS[dir & 3] || DIRS[0];
  const lx = Math.max(0, Math.min(1, wx - tx));
  const lz = Math.max(0, Math.min(1, wz - tz));
  let frac = 0;
  if (d.id === 0) frac = 1 - lz; // N (-Z)
  else if (d.id === 1) frac = lx; // E (+X)
  else if (d.id === 2) frac = lz; // S (+Z)
  else frac = 1 - lx; // W (-X)
  return frac * FLOOR_HEIGHT;
}

export function isHidingVessel(t: number): boolean {
  return (
    t === TileType.REACTOR ||
    t === TileType.DRUM ||
    t === TileType.SILO ||
    t === TileType.MIXER ||
    t === TileType.CRYSTALLIZER ||
    t === TileType.CHILLER
  );
}

export function isColdVessel(t: number): boolean {
  return t === TileType.CHILLER || t === TileType.CRYSTALLIZER;
}

export function getColdVesselLimits(t: number): { shiverLimit: number; defrostDuration: number; label: string } {
  if (t === TileType.CRYSTALLIZER) {
    return { shiverLimit: 11.0, defrostDuration: 8.0, label: 'CRYSTALLIZER' };
  }
  return { shiverLimit: 9.0, defrostDuration: 10.0, label: 'BLAST CHILLER' };
}

export function isAcousticHumTile(t: number): boolean {
  return t === TileType.PUMP || t === TileType.MIXER;
}

export function getVesselDisplayName(t: number): string {
  switch (t) {
    case TileType.REACTOR:
      return 'Reactor';
    case TileType.DRUM:
      return 'Knockout Drum';
    case TileType.SILO:
      return 'Percolator Silo';
    case TileType.MIXER:
      return 'Tall Mixer';
    case TileType.CRYSTALLIZER:
      return 'Crystallizer';
    case TileType.CHILLER:
      return 'Blast Chiller';
    default:
      return 'Vessel';
  }
}

export function getZoneLabel(
  mapId: MapId,
  style: MapStyle,
  x: number,
  z: number,
  floor = 0,
): string {
  const fTag = floor >= 2 ? ` · F${floor} TOWER` : floor === 1 ? ' · F1 CATWALK' : '';
  if (x <= 19 && z <= 18) return `NW EMERGENCY ASSEMBLY PLAZA${fTag}`;
  if (x >= 45 && z >= 45) return `SE DISPATCH ASSEMBLY YARD${fTag}`;
  if (x >= 19 && x <= 27 && z >= 20 && z <= 28) {
    if (mapId === 'dairy' || style === 'dairy') return `DAIRY SCADA & MILKING HUB${fTag}`;
    if (mapId === 'ammonia' || style === 'ammonia') return `GREEN H2 SCADA CONTROL HUB${fTag}`;
    if (mapId === 'noodle') return `FOOD SAFETY QA CONTROL HUB${fTag}`;
    return `${style === 'chem' ? 'CENTRAL DCS CONTROL ROOM' : 'QA CLEANROOM & SCADA HUB'}${fTag}`;
  }
  if (mapId === 'ammonia' || style === 'ammonia') {
    if (x <= 24 && z >= 36) return `DEMINERALIZED WATER PONDS${fTag}`;
    if (x <= 23 && z >= 19 && z < 36) return `PEM SOLAR ELECTROLYZER YARD${fTag}`;
    if (x >= 24 && x <= 41 && z <= 22) return `HABER-BOSCH SYNTHESIS CORE${fTag}`;
    if (x >= 41 && z <= 33) return `AIR SEPARATION & N2 TOWERS${fTag}`;
    if (z >= 34) return `CRYO LIQUID AMMONIA STORAGE${fTag}`;
    return `CLEAN-HYDROGEN PIPEWAY${fTag}`;
  }
  if (mapId === 'petrochem') {
    if (x >= 41 && z <= 25) return `FLARE QUENCH & API PONDS${fTag}`;
    if (x <= 23 && z >= 19) return `ETHYLENE FRACTIONATOR TRAIN${fTag}`;
    if (x >= 24 && x <= 41 && z <= 22) return `STEAM CRACKER FURNACE BAY${fTag}`;
    if (x >= 41 && z >= 25 && z <= 45) return `POLYMER EXTRUSION SILO HALL${fTag}`;
    if (z >= 34) return `PELLETIZING & CONVEYOR YARD${fTag}`;
    return `PETROCHEM CRACKER AVENUE${fTag}`;
  }
  if (mapId === 'noodle') {
    if (x <= 24 && z >= 36) return `STARCH EFFLUENT & COOLING PONDS${fTag}`;
    if (x <= 23 && z >= 19 && z < 36) return `FLOUR SILO & BRINE MIXING${fTag}`;
    if (x >= 24 && x <= 41 && z <= 22) return `STEAMING & FLASH-FRYER TUNNEL${fTag}`;
    if (x >= 41 && z <= 45) return `SEASONING & PACKAGING BELTS${fTag}`;
    if (z >= 34) return `NOODLE COLD DISPATCH HALL${fTag}`;
    return `SANITARY NOODLE CORRIDOR${fTag}`;
  }
  if (mapId === 'dairy' || style === 'dairy') {
    if (x <= 16 && z >= 19 && z <= 32) return `RED TIMBER DAIRY BARN${fTag}`;
    if (x <= 29 && z >= 34) return `HOLSTEIN COW PASTURES & POND${fTag}`;
    if (x >= 24 && x <= 41 && z <= 22) return `MILK PASTEURIZATION HALL${fTag}`;
    if (x >= 41 && z <= 45) return `CHEESE & CHURNING DAIRY HALL${fTag}`;
    if (z >= 34) return `COLD BOTTLING & CARTON BAY${fTag}`;
    return `FARM-TO-FACTORY MILKWAY${fTag}`;
  }
  if (style === 'chem') {
    if (x <= 24 && z >= 36) return `STORM-WATER & API PONDS${fTag}`;
    if (x <= 23 && z >= 19 && z < 36) return `AMINE ABSORBER TRAIN${fTag}`;
    if (x >= 41 && z <= 33) return `CRUDE DISTILLATION TOWERS${fTag}`;
    if (x >= 24 && x <= 41 && z <= 22) return `HYDROTREATER REACTOR CORE${fTag}`;
    if (z >= 34) return `STABILIZATION & DRUM YARD${fTag}`;
    return `REFINERY PIPEWAY AVENUE${fTag}`;
  }
  if (x >= 41 && z <= 25) return `COOLING & EFFLUENT PONDS${fTag}`;
  if (x <= 23 && z >= 19) return `PERCOLATION & EXTRACTION HALL${fTag}`;
  if (x >= 24 && x <= 41 && z <= 22) return `TALL AGITATOR MIXER HALL${fTag}`;
  if (x >= 41 && z >= 25 && z <= 45) return `FREEZE CRYSTALLIZER HALL${fTag}`;
  if (z >= 34) return `FREEZE-DRYER & CONVEYOR BAY${fTag}`;
  return `COFFEE CAMPUS LOGISTICS ROAD${fTag}`;
}

export function makeEmptyGrid(): {
  tiles: number[][];
  meta: number[][];
  upperTiles: number[][];
  upperMeta: number[][];
} {
  const tiles: number[][] = [];
  const meta: number[][] = [];
  const upperTiles: number[][] = [];
  const upperMeta: number[][] = [];
  for (let z = 0; z < GRID; z++) {
    const row = new Array<number>(GRID).fill(TileType.FLOOR);
    const mrow = new Array<number>(GRID).fill(1);
    const urow = new Array<number>(GRID).fill(UpperTileType.EMPTY);
    const umrow = new Array<number>(GRID).fill(0);
    if (z === 0 || z === GRID - 1) {
      row.fill(TileType.WALL);
    } else {
      row[0] = TileType.WALL;
      row[GRID - 1] = TileType.WALL;
    }
    tiles.push(row);
    meta.push(mrow);
    upperTiles.push(urow);
    upperMeta.push(umrow);
  }
  return { tiles, meta, upperTiles, upperMeta };
}

// Helper builder context for clean 64x64 two-floor plant layouts
function makePainter(
  tiles: number[][],
  meta: number[][],
  upperTiles: number[][],
  upperMeta: number[][],
  seekerSpawn = DEFAULT_SEEKER_SPAWN,
  hiderSpawn = DEFAULT_HIDER_SPAWN,
) {
  const set = (x: number, z: number, t: TileType, d = 1) => {
    if (x <= 0 || z <= 0 || x >= GRID - 1 || z >= GRID - 1) return;
    if (isSpawnProtected(x, z, seekerSpawn, hiderSpawn) && isSolidTile(t)) return;
    tiles[z][x] = t;
    meta[z][x] = d;
  };
  const rect = (x1: number, z1: number, x2: number, z2: number, t: TileType, d = 1) => {
    for (let z = z1; z <= z2; z++) {
      for (let x = x1; x <= x2; x++) set(x, z, t, d);
    }
  };
  const setU = (x: number, z: number, ut: UpperTileType, d = 0) => {
    if (x <= 1 || z <= 1 || x >= GRID - 2 || z >= GRID - 2) return;
    if (isTallThroughUpper(tiles[z][x])) return;
    upperTiles[z][x] = ut;
    upperMeta[z][x] = d;
  };
  const rectU = (x1: number, z1: number, x2: number, z2: number, ut: UpperTileType, d = 0) => {
    for (let z = z1; z <= z2; z++) {
      for (let x = x1; x <= x2; x++) setU(x, z, ut, d);
    }
  };
  // Place a connected staircase: (x, z) ground STAIR ascending in dir -> lands on (x+dx, z+dz) Floor 1 PLATFORM
  const placeStair = (x: number, z: number, dir: number) => {
    const d = DIRS[dir & 3];
    const ex = x - d.dx;
    const ez = z - d.dz;
    const tx = x + d.dx;
    const tz = z + d.dz;
    if (ex > 1 && ez > 1 && ex < GRID - 2 && ez < GRID - 2) {
      if (isSolidTile(tiles[ez][ex])) tiles[ez][ex] = TileType.FLOOR;
    }
    tiles[z][x] = TileType.STAIR;
    meta[z][x] = dir & 3;
    upperTiles[z][x] = UpperTileType.EMPTY; // Clear overhead so head never clips climbing up
    if (tx > 1 && tz > 1 && tx < GRID - 2 && tz < GRID - 2) {
      if (isTallThroughUpper(tiles[tz][tx])) tiles[tz][tx] = TileType.FLOOR;
      if (upperTiles[tz][tx] === UpperTileType.EMPTY) {
        upperTiles[tz][tx] = UpperTileType.PLATFORM;
      }
    }
  };

  // Sculpted pond basin with wadeable shallow shoreline and deep blocked center
  const stampPond = (cx: number, cz: number, rx: number, rz: number) => {
    for (let z = Math.max(2, Math.floor(cz - rz - 1)); z <= Math.min(GRID - 3, Math.ceil(cz + rz + 1)); z++) {
      for (let x = Math.max(2, Math.floor(cx - rx - 1)); x <= Math.min(GRID - 3, Math.ceil(cx + rx + 1)); x++) {
        const nx = (x - cx) / rx;
        const nz = (z - cz) / rz;
        const wobble = Math.sin(x * 0.34 + z * 0.23) * 0.08 + Math.cos(x * 0.19 - z * 0.35) * 0.05;
        const dist = Math.hypot(nx, nz) + wobble;
        if (dist <= 0.6) {
          set(x, z, TileType.POND_DEEP);
        } else if (dist <= 1.0) {
          set(x, z, TileType.POND_SHALLOW);
        }
      }
    }
  };

  // Standard 64x64 industrial loop road, central cross avenues & perimeter safety fixtures
  const stampRoadNetwork = () => {
    // Outer loop road (3 tiles wide)
    rect(2, 2, GRID - 3, 4, TileType.ROAD);
    rect(2, GRID - 5, GRID - 3, GRID - 3, TileType.ROAD);
    rect(2, 2, 4, GRID - 3, TileType.ROAD);
    rect(GRID - 5, 2, GRID - 3, GRID - 3, TileType.ROAD);
    // Central cross avenues (3 tiles wide at 30..32)
    rect(30, 5, 32, GRID - 6, TileType.ROAD);
    rect(5, 30, GRID - 6, 32, TileType.ROAD);

    // Yard floodlights & fire hydrants spaced cleanly along perimeter and cross avenues
    for (let i = 10; i <= GRID - 10; i += 14) {
      set(i, 5, TileType.LIGHT_POST);
      set(i, GRID - 6, TileType.LIGHT_POST);
      set(5, i, TileType.LIGHT_POST);
      set(GRID - 6, i, TileType.LIGHT_POST);
    }
    for (const i of [14, 48]) {
      set(i, 29, TileType.FIRE_HYDRANT);
      set(29, i, TileType.FIRE_HYDRANT);
    }
  };

  // Open Emergency Assembly Point Plaza with green muster pad, ISO signboards, wind sock & jumpable bollards
  const stampAssemblyPlaza = (x1: number, z1: number, x2: number, z2: number) => {
    rect(x1, z1, x2, z2, TileType.FLOOR);
    const padX1 = x1 + 2;
    const padZ1 = z1 + 2;
    const padX2 = x2 - 2;
    const padZ2 = z2 - 2;
    rect(padX1, padZ1, padX2, padZ2, TileType.ASSEMBLY_ZONE);
    set(padX1, padZ1, TileType.SIGN_ASSEMBLY);
    set(padX2, padZ2, TileType.SIGN_ASSEMBLY);
    set(x1 + 1, z2 - 1, TileType.WIND_SOCK);
    set(x2 - 1, z1 + 1, TileType.LIGHT_POST);
    for (let x = padX1 + 1; x <= padX2 - 1; x += 3) {
      set(x, padZ1 - 1, TileType.BOLLARD);
      set(x, padZ2 + 1, TileType.BOLLARD);
    }
    set(padX2 + 1, Math.floor((padZ1 + padZ2) / 2), TileType.FIRE_HYDRANT);
  };

  // Place a climbable 5-floor or 10-floor distillation column tower with an unobstructed 3x3 base ring
  const placeTower = (cx: number, cz: number, towerType: TileType.COLUMN_5F | TileType.COLUMN_10F) => {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx <= 1 || nz <= 1 || nx >= GRID - 2 || nz >= GRID - 2) continue;
        tiles[nz][nx] = TileType.FLOOR;
        upperTiles[nz][nx] = UpperTileType.EMPTY;
      }
    }
    tiles[cz][cx] = towerType;
  };

  return { set, rect, setU, rectU, placeStair, stampPond, stampRoadNetwork, stampAssemblyPlaza, placeTower };
}

/**
 * Compact, high-density 64x64 Oil & Gas Refinery Campus (2 Floors):
 * - NW & SE Open Emergency Assembly Point Plazas (ISO muster pads, signs, wind socks & bollards)
 * - SW Storm-Water & API Oil-Water Retention Ponds (wadeable shallow banks, deep center, jumpable canal & F1 catwalk bridge)
 * - Central DCS Control Room (Seeker Hub) & Hydrotreater Core (STRICTLY 5 EXOTHERMIC REACTORS + F1 catwalk ring)
 * - West Tall Amine Gas-Sweetening Absorber Train + F1 inspection mezzanine
 * - East Crude Distillation Fractionator Farm + multi-bay F1 catwalk deck & overpass
 * - South Stabilization Knockout Drum Yard, Pump Alley, Overhead Pipe Bridges, Valves & P&ID Instruments
 */
export function buildChemMap(): MapBlueprint {
  const { tiles, meta, upperTiles, upperMeta } = makeEmptyGrid();
  const seekerSpawn = { ...DEFAULT_SEEKER_SPAWN };
  const hiderSpawn = { ...DEFAULT_HIDER_SPAWN };
  const p = makePainter(tiles, meta, upperTiles, upperMeta, seekerSpawn, hiderSpawn);

  // 1. Roads, Perimeter Floodlights & Hydrants
  p.stampRoadNetwork();

  // 2. Open Spaces: NW & SE Emergency Assembly Point Plazas
  p.stampAssemblyPlaza(6, 6, 17, 16);
  p.stampAssemblyPlaza(46, 47, 57, 57);

  // 3. SW Storm-Water Retention Pond & API Separator Basin
  p.stampPond(13, 44, 6.2, 5.2);
  p.stampPond(19, 53, 4.4, 3.4);
  // Narrow 1-tile jumpable drainage channel connecting the basins
  for (let x = 14; x <= 18; x++) {
    p.set(x, 49, TileType.POND_DEEP);
    p.set(x, 48, TileType.POND_SHALLOW);
    p.set(x, 50, TileType.POND_SHALLOW);
  }
  p.set(7, 38, TileType.SIGN_HAZARD);
  p.set(20, 38, TileType.SIGN_HAZARD);
  p.set(9, 51, TileType.BOLLARD);
  p.set(12, 51, TileType.BOLLARD);
  p.set(23, 47, TileType.WIND_SOCK);
  p.set(23, 43, TileType.SAFETY_SHOWER);

  // Elevated Floor 1 Steel Catwalk Footbridge right across the retention pond
  p.rectU(7, 43, 20, 44, UpperTileType.PLATFORM);
  p.setU(13, 43, UpperTileType.PLATFORM_OPEN);
  p.setU(13, 44, UpperTileType.UPPER_SIGN);
  p.placeStair(6, 44, 1); // Ascend East onto pond bridge
  p.placeStair(21, 44, 3); // Ascend West onto pond bridge

  // 4. Central DCS Control Room (Seeker Spawn ~22, 24)
  p.rect(19, 21, 26, 21, TileType.WALL);
  p.rect(19, 21, 19, 27, TileType.WALL);
  p.rect(26, 21, 26, 23, TileType.WALL);
  p.rect(19, 27, 22, 27, TileType.WALL);
  p.set(25, 22, TileType.CONTROLLER);
  p.set(20, 22, TileType.INSTRUMENT);
  p.set(20, 26, TileType.SAFETY_SHOWER);
  p.set(27, 25, TileType.SIGN_HAZARD);

  // 5. Overhead Walkable P&ID Pipe Bridge Spines interconnecting all units
  p.rect(8, 19, 55, 19, TileType.PIPE_BRIDGE); // North refinery pipeway
  p.rect(8, 34, 55, 34, TileType.PIPE_BRIDGE); // South refinery pipeway
  p.rect(24, 7, 24, 49, TileType.PIPE_BRIDGE); // West-Central riser
  p.rect(41, 7, 41, 49, TileType.PIPE_BRIDGE); // East-Central riser

  // 6. Central Hydrotreater Reactor Core (x=25..40, z=6..20) — STRICTLY 5 EXOTHERMIC REACTORS!
  [
    [28, 10], [36, 10],
    [32, 13],
    [28, 16], [36, 16],
  ].forEach(([rx, rz]) => p.set(rx, rz, TileType.REACTOR));

  // Cryo feedstock spine, relief valves, instruments, pumps & steam vents
  p.rect(26, 7, 38, 7, TileType.CRYO_RACK);
  [27, 31, 35, 38].forEach((px) => p.set(px, 8, TileType.PUMP));
  p.set(30, 10, TileType.VALVE);
  p.set(38, 10, TileType.VALVE);
  p.set(34, 13, TileType.INSTRUMENT);
  p.set(30, 16, TileType.INSTRUMENT);
  p.set(38, 16, TileType.VALVE);
  p.set(32, 9, TileType.STEAM_VENT);
  p.set(32, 18, TileType.STEAM_VENT);
  p.set(26, 13, TileType.CONTROLLER);
  p.set(39, 13, TileType.SAFETY_SHOWER);
  p.set(26, 9, TileType.SIGN_HAZARD);
  p.set(39, 9, TileType.SIGN_HAZARD);

  // Elevated Floor 1 Hydrotreater Catwalk Ring around the 5 Reactors
  p.rectU(27, 9, 37, 9, UpperTileType.PLATFORM);
  p.rectU(27, 17, 37, 17, UpperTileType.PLATFORM);
  p.rectU(27, 9, 27, 17, UpperTileType.PLATFORM);
  p.rectU(37, 9, 37, 17, UpperTileType.PLATFORM);
  p.rectU(28, 12, 36, 12, UpperTileType.PLATFORM);
  p.setU(32, 12, UpperTileType.PLATFORM_OPEN); // Drop-down ledge into reactor alley
  p.setU(27, 13, UpperTileType.UPPER_CONTROLLER);
  p.setU(37, 13, UpperTileType.UPPER_VALVE);
  p.setU(32, 9, UpperTileType.UPPER_SIGN);
  p.placeStair(26, 11, 1); // West stair up to Reactor Catwalk
  p.placeStair(38, 15, 3); // East stair up to Reactor Catwalk

  // 7. West Wing: Amine Gas-Sweetening Absorber Train (x=6..18, z=20..33)
  [
    [8, 22], [11, 22], [15, 22],
    [8, 27], [11, 27], [15, 27],
    [8, 32], [15, 32],
  ].forEach(([ax, az]) => p.set(ax, az, TileType.ABSORBER));

  [9, 13, 17].forEach((px) => {
    p.set(px, 24, TileType.PUMP);
    p.set(px + 1, 24, TileType.INSTRUMENT);
  });
  [
    [7, 25], [13, 21], [17, 28], [12, 32],
  ].forEach(([dx, dz]) => p.set(dx, dz, TileType.DRUM));
  p.set(13, 27, TileType.VALVE);
  p.set(17, 22, TileType.CONTROLLER);
  p.set(12, 29, TileType.STEAM_VENT);
  p.set(7, 20, TileType.SAFETY_SHOWER);
  p.set(18, 20, TileType.SIGN_HAZARD);
  p.rect(6, 24, 6, 29, TileType.CRYO_RACK);

  // Elevated Floor 1 Amine Absorber Mezzanine Catwalk
  p.rectU(9, 23, 16, 24, UpperTileType.PLATFORM);
  p.rectU(9, 28, 16, 29, UpperTileType.PLATFORM);
  p.rectU(12, 23, 13, 29, UpperTileType.PLATFORM);
  p.setU(13, 26, UpperTileType.UPPER_VALVE);
  p.setU(16, 24, UpperTileType.PLATFORM_OPEN);
  p.placeStair(8, 24, 1); // Ascend East
  p.placeStair(17, 29, 3); // Ascend West

  // 8. East Wing: Crude Distillation Fractionator Farm (x=43..57, z=7..31)
  [
    [45, 10], [50, 10], [55, 10],
    [45, 16], [50, 16], [55, 16],
    [45, 22], [50, 22], [55, 22],
    [45, 28], [50, 28], [55, 28],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.COLUMN));

  for (const cx of [47, 52]) {
    p.set(cx, 13, TileType.PUMP);
    p.set(cx + 1, 13, TileType.INSTRUMENT);
    p.set(cx, 25, TileType.PUMP);
    p.set(cx + 1, 25, TileType.VALVE);
  }
  [
    [43, 8], [52, 8], [57, 13], [43, 20], [57, 25], [48, 31],
  ].forEach(([dx, dz]) => p.set(dx, dz, TileType.DRUM));
  p.set(48, 19, TileType.STEAM_VENT);
  p.set(53, 19, TileType.STEAM_VENT);
  p.set(43, 27, TileType.CONTROLLER);
  p.set(57, 8, TileType.SAFETY_SHOWER);
  p.set(43, 12, TileType.SIGN_HAZARD);
  p.set(57, 19, TileType.SIGN_HAZARD);

  // Multi-Bay Floor 1 Elevated Distillation Tower Catwalk Deck + Overpass to Reactor Core
  p.rectU(44, 12, 56, 13, UpperTileType.PLATFORM);
  p.rectU(44, 18, 56, 19, UpperTileType.PLATFORM);
  p.rectU(44, 24, 56, 25, UpperTileType.PLATFORM);
  p.rectU(47, 12, 48, 25, UpperTileType.PLATFORM);
  p.rectU(52, 12, 53, 25, UpperTileType.PLATFORM);
  // Overpass linking Distillation Deck directly to Reactor Core F1 Ring
  p.rectU(37, 17, 44, 18, UpperTileType.PLATFORM);
  p.setU(48, 18, UpperTileType.UPPER_CONTROLLER);
  p.setU(53, 18, UpperTileType.UPPER_VALVE);
  p.setU(50, 12, UpperTileType.PLATFORM_OPEN);
  p.setU(41, 17, UpperTileType.UPPER_SIGN);
  p.placeStair(43, 13, 1); // West stair
  p.placeStair(57, 18, 3); // East stair
  p.placeStair(47, 26, 0); // South stair going North

  // 9. South-Central Stabilization & Knockout Drum Yard (x=26..44, z=36..57)
  [
    [27, 38], [27, 45], [27, 52],
    [34, 42], [34, 49], [34, 55],
    [42, 43], [42, 50],
    [48, 37], [54, 37],
  ].forEach(([dx, dz]) => p.set(dx, dz, TileType.DRUM));
  [
    [30, 46], [38, 46], [46, 41], [52, 41],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.COLUMN));
  for (const px of [29, 36, 44]) {
    p.set(px, 40, TileType.PUMP);
    p.set(px + 1, 40, TileType.VALVE);
    p.set(px, 53, TileType.PUMP);
    p.set(px + 1, 53, TileType.INSTRUMENT);
  }
  p.set(37, 42, TileType.CONTROLLER);
  p.set(31, 38, TileType.STEAM_VENT);
  p.set(44, 48, TileType.STEAM_VENT);
  p.set(34, 36, TileType.SAFETY_SHOWER);
  p.set(39, 36, TileType.SIGN_HAZARD);
  p.set(26, 56, TileType.SIGN_HAZARD);

  // Elevated South Tank Yard Overpass Catwalk + Stairs
  p.rectU(28, 43, 43, 44, UpperTileType.PLATFORM);
  p.rectU(35, 43, 36, 52, UpperTileType.PLATFORM);
  p.setU(36, 52, UpperTileType.PLATFORM_OPEN);
  p.setU(40, 43, UpperTileType.UPPER_VALVE);
  p.placeStair(27, 43, 1); // West stair
  p.placeStair(44, 43, 3); // East stair

  // Subtle jumpable corner bollards around central road intersection
  [29, 33].forEach((x) => {
    p.set(x, 29, TileType.BOLLARD);
    p.set(x, 33, TileType.BOLLARD);
  });

  // Refinery Signature Accessories: Oil Drum Pallets & Wellhead Pressure Manifolds
  [
    [10, 21], [14, 30], [26, 41], [29, 49], [38, 52], [46, 38], [52, 44], [55, 39],
  ].forEach(([bx, bz]) => p.set(bx, bz, TileType.BARREL_PALLET));
  [
    [26, 15], [35, 18], [10, 26], [48, 15], [53, 27], [33, 45],
  ].forEach(([wx, wz]) => p.set(wx, wz, TileType.WELLHEAD_SKID));

  return {
    tiles,
    meta,
    upperTiles,
    upperMeta,
    style: 'chem',
    name: 'Oil & Gas Refinery',
    seekerSpawn,
    hiderSpawn,
  };
}

/**
 * Compact, high-density 64x64 Instant Coffee Processing Campus (2 Floors):
 * - NW & SE Open Staff Emergency Assembly Point Plazas
 * - NE Cooling Tower Retention & Effluent Ponds (wadeable shallow banks, deep center, jumpable canal & F1 catwalk bridge)
 * - Central QA Cleanroom & SCADA Hub (Seeker Spawn)
 * - West Percolation & Coffee Extraction Silo Hall + F1 catwalk network
 * - Central Tall Agitator Mixer & Blending Hall + F1 mezzanine & stairs
 * - East-Central Freeze-Concentration Crystallizer Hall + F1 observation catwalk
 * - South Freeze-Dryer Cold Tunnel & Directional Conveyor Packaging Hall + F1 overpass
 */
export function buildFoodMap(): MapBlueprint {
  const { tiles, meta, upperTiles, upperMeta } = makeEmptyGrid();
  const seekerSpawn = { ...DEFAULT_SEEKER_SPAWN };
  const hiderSpawn = { ...DEFAULT_HIDER_SPAWN };
  const p = makePainter(tiles, meta, upperTiles, upperMeta, seekerSpawn, hiderSpawn);

  // 1. Roads, Perimeter Floodlights & Hydrants
  p.stampRoadNetwork();

  // 2. Open Spaces: NW Staff Assembly Point Courtyard & SE Dispatch Assembly Yard
  p.stampAssemblyPlaza(6, 6, 17, 16);
  p.stampAssemblyPlaza(46, 47, 57, 57);

  // 3. NE Cooling Tower Retention Pond & Effluent Treatment Basin
  p.stampPond(49, 12, 6.2, 4.6);
  p.stampPond(54, 21, 3.8, 3.2);
  // Narrow 1-tile jumpable cooling channel
  for (let x = 50; x <= 54; x++) {
    p.set(x, 17, TileType.POND_DEEP);
    p.set(x, 16, TileType.POND_SHALLOW);
    p.set(x, 18, TileType.POND_SHALLOW);
  }
  p.set(42, 8, TileType.SIGN_HAZARD);
  p.set(57, 8, TileType.WIND_SOCK);
  p.set(42, 18, TileType.SAFETY_SHOWER);
  p.set(46, 17, TileType.BOLLARD);
  p.set(48, 17, TileType.BOLLARD);

  // Floor 1 Catwalk Footbridge spanning the Cooling Pond
  p.rectU(43, 11, 55, 12, UpperTileType.PLATFORM);
  p.setU(49, 12, UpperTileType.PLATFORM_OPEN);
  p.setU(49, 11, UpperTileType.UPPER_SIGN);
  p.placeStair(42, 12, 1); // Ascend East
  p.placeStair(56, 12, 3); // Ascend West

  // 4. Central QA Cleanroom & SCADA Hub (Seeker Spawn ~22, 24)
  p.rect(19, 21, 26, 21, TileType.WALL);
  p.rect(19, 21, 19, 27, TileType.WALL);
  p.rect(26, 21, 26, 23, TileType.WALL);
  p.rect(19, 27, 22, 27, TileType.WALL);
  p.set(25, 22, TileType.CONTROLLER);
  p.set(20, 22, TileType.INSTRUMENT);
  p.set(20, 26, TileType.SAFETY_SHOWER);
  p.set(27, 25, TileType.SIGN_HAZARD);

  // 5. Overhead Walkable Sanitary Pipe Bridges
  p.rect(8, 19, 55, 19, TileType.PIPE_BRIDGE);
  p.rect(8, 34, 55, 34, TileType.PIPE_BRIDGE);
  p.rect(24, 7, 24, 55, TileType.PIPE_BRIDGE);
  p.rect(41, 7, 41, 55, TileType.PIPE_BRIDGE);

  // 6. West Wing: Percolation & Coffee Extraction Silo Hall (x=6..19, z=21..56)
  [
    [8, 22], [12, 22], [16, 22],
    [8, 28], [12, 28], [16, 28],
    [8, 38], [12, 38], [16, 38],
    [8, 46], [12, 46], [16, 46],
    [8, 54], [12, 54], [16, 54],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.SILO));

  for (const pz of [25, 42, 50]) {
    p.set(10, pz, TileType.PUMP);
    p.set(13, pz, TileType.VALVE);
    p.set(15, pz, TileType.PUMP);
    p.set(18, pz, TileType.INSTRUMENT);
  }
  p.rect(13, 23, 14, 27, TileType.CIP_ZONE);
  p.rect(13, 39, 14, 43, TileType.CIP_ZONE);
  p.rect(13, 48, 14, 52, TileType.CIP_ZONE);
  p.set(19, 38, TileType.CONTROLLER);
  p.set(6, 36, TileType.SAFETY_SHOWER);
  p.set(6, 21, TileType.SIGN_HAZARD);
  p.set(19, 55, TileType.SIGN_HAZARD);

  // Elevated Floor 1 Silo Inspection Catwalk Network
  p.rectU(9, 24, 17, 25, UpperTileType.PLATFORM);
  p.rectU(9, 40, 17, 41, UpperTileType.PLATFORM);
  p.rectU(9, 49, 17, 50, UpperTileType.PLATFORM);
  p.rectU(13, 24, 14, 50, UpperTileType.PLATFORM);
  p.setU(14, 34, UpperTileType.UPPER_VALVE);
  p.setU(17, 41, UpperTileType.PLATFORM_OPEN);
  p.setU(13, 25, UpperTileType.UPPER_SIGN);
  p.placeStair(8, 25, 1); // North stair up
  p.placeStair(18, 49, 3); // South stair up

  // 7. Central Tall Agitator Mixer & Blending Hall (x=26..39, z=7..19)
  [
    [28, 9], [32, 9], [36, 9],
    [28, 14], [32, 14], [36, 14],
    [28, 18], [36, 18],
  ].forEach(([mx, mz]) => p.set(mx, mz, TileType.MIXER));

  for (const px of [30, 34, 38]) {
    p.set(px, 11, TileType.PUMP);
    p.set(px, 16, TileType.VALVE);
  }
  p.set(26, 11, TileType.INSTRUMENT);
  p.set(26, 16, TileType.CONTROLLER);
  p.set(39, 8, TileType.SAFETY_SHOWER);
  p.set(26, 8, TileType.SIGN_HAZARD);
  p.rect(30, 6, 35, 7, TileType.CIP_ZONE);

  // Floor 1 Elevated Agitator Mixer Mezzanine Catwalk
  p.rectU(27, 11, 37, 12, UpperTileType.PLATFORM);
  p.rectU(27, 16, 37, 17, UpperTileType.PLATFORM);
  p.rectU(30, 11, 31, 17, UpperTileType.PLATFORM);
  p.rectU(34, 11, 35, 17, UpperTileType.PLATFORM);
  p.setU(32, 11, UpperTileType.PLATFORM_OPEN);
  p.setU(27, 14, UpperTileType.UPPER_CONTROLLER);
  p.setU(36, 17, UpperTileType.UPPER_VALVE);
  p.placeStair(26, 12, 1); // West stair
  p.placeStair(38, 16, 3); // East stair

  // 8. East-Central Freeze-Concentration Crystallizer Hall (x=43..57, z=27..44)
  [
    [45, 29], [50, 29], [55, 29],
    [45, 35], [50, 35], [55, 35],
    [45, 42], [50, 42], [55, 42],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CRYSTALLIZER));

  for (const cx of [47, 52]) {
    p.set(cx, 32, TileType.PUMP);
    p.set(cx + 1, 32, TileType.INSTRUMENT);
    p.set(cx, 38, TileType.VALVE);
  }
  p.rect(46, 37, 48, 39, TileType.CIP_ZONE);
  p.rect(52, 37, 54, 39, TileType.CIP_ZONE);
  p.set(43, 38, TileType.CONTROLLER);
  p.set(57, 29, TileType.SIGN_HAZARD);
  p.set(57, 42, TileType.SAFETY_SHOWER);

  // Elevated Floor 1 Crystallizer Viewing Catwalk
  p.rectU(44, 31, 56, 32, UpperTileType.PLATFORM);
  p.rectU(44, 38, 56, 39, UpperTileType.PLATFORM);
  p.rectU(49, 31, 51, 39, UpperTileType.PLATFORM);
  p.setU(50, 35, UpperTileType.UPPER_SIGN);
  p.setU(56, 31, UpperTileType.PLATFORM_OPEN);
  p.placeStair(43, 32, 1); // West stair
  p.placeStair(57, 38, 3); // East stair

  // 9. South Freeze-Dryer Cold Tunnel & Automated Conveyor Packaging Hall (x=26..44, z=36..57)
  for (let x = 27; x <= 42; x++) {
    p.set(x, 38, TileType.CONVEYOR, 1); // Eastbound
    p.set(x, 43, TileType.CONVEYOR, 3); // Westbound
    p.set(x, 49, TileType.CONVEYOR, 1); // Eastbound
    p.set(x, 55, TileType.CONVEYOR, 3); // Westbound
  }
  for (let z = 39; z <= 54; z++) {
    if (z !== 43 && z !== 49) {
      p.set(29, z, TileType.CONVEYOR, 2); // Southbound
      p.set(40, z, TileType.CONVEYOR, 0); // Northbound
    }
  }

  [
    [27, 41], [33, 41], [38, 41], [42, 41],
    [27, 46], [33, 46], [38, 46], [42, 46],
    [27, 52], [33, 52], [38, 52], [42, 52],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CHILLER));

  p.rect(35, 44, 37, 45, TileType.CIP_ZONE);
  p.rect(35, 50, 37, 51, TileType.CIP_ZONE);
  p.set(35, 36, TileType.VALVE);
  p.set(35, 53, TileType.CONTROLLER);
  p.set(31, 53, TileType.INSTRUMENT);
  p.set(39, 53, TileType.VALVE);
  p.set(26, 47, TileType.SIGN_HAZARD);

  // Elevated Floor 1 Overpass Catwalk spanning above the Conveyors & Chillers
  p.rectU(28, 44, 42, 45, UpperTileType.PLATFORM);
  p.rectU(35, 39, 36, 53, UpperTileType.PLATFORM);
  p.setU(36, 48, UpperTileType.PLATFORM_OPEN);
  p.setU(35, 44, UpperTileType.UPPER_VALVE);
  p.placeStair(27, 44, 1); // West stair
  p.placeStair(43, 44, 3); // East stair

  [29, 33].forEach((x) => {
    p.set(x, 29, TileType.BOLLARD);
    p.set(x, 33, TileType.BOLLARD);
  });

  // Instant Coffee Plant Signature Accessories: Burlap Coffee Bean Sacks & Copper Roaster Cooling Trays
  [
    [7, 25], [7, 30], [11, 32], [18, 25], [7, 42], [7, 50], [18, 44],
    [27, 7], [37, 7], [44, 46], [48, 45], [54, 45],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.COFFEE_SACK));
  [
    [30, 14], [34, 14], [30, 18], [34, 18], [10, 20], [22, 16],
  ].forEach(([rx, rz]) => p.set(rx, rz, TileType.ROASTER_TRAY));

  return {
    tiles,
    meta,
    upperTiles,
    upperMeta,
    style: 'food',
    name: 'Instant Coffee Plant',
    seekerSpawn,
    hiderSpawn,
  };
}

/**
 * 64x64 Green Ammonia & Solar-Hydrogen Plant (2 Floors):
 * - NW & SE Open Emergency Assembly Plazas
 * - SW Demineralized Water & Cooling Retention Ponds + F1 Catwalk Footbridge
 * - West PEM Solar-Hydrogen Electrolyzer Yard + F1 mezzanine
 * - North-Central Haber-Bosch Synthesis Reactor Core + F1 ring & overpass
 * - East Air Separation Unit (ASU) Nitrogen Towers + Solar Arrays + F1 Deck
 * - South Cryogenic Liquid Ammonia Storage Tank Farm + F1 overpass
 */
export function buildAmmoniaMap(): MapBlueprint {
  const { tiles, meta, upperTiles, upperMeta } = makeEmptyGrid();
  const seekerSpawn = { ...DEFAULT_SEEKER_SPAWN };
  const hiderSpawn = { ...DEFAULT_HIDER_SPAWN };
  const p = makePainter(tiles, meta, upperTiles, upperMeta, seekerSpawn, hiderSpawn);

  p.stampRoadNetwork();
  p.stampAssemblyPlaza(6, 6, 17, 16);
  p.stampAssemblyPlaza(46, 47, 57, 57);

  // SW Demineralized Process Water & Cooling Retention Ponds
  p.stampPond(13, 44, 6.0, 5.0);
  p.stampPond(19, 53, 4.2, 3.3);
  for (let x = 14; x <= 18; x++) {
    p.set(x, 49, TileType.POND_DEEP);
    p.set(x, 48, TileType.POND_SHALLOW);
    p.set(x, 50, TileType.POND_SHALLOW);
  }
  p.set(7, 38, TileType.SIGN_HAZARD);
  p.set(20, 38, TileType.SIGN_HAZARD);
  p.set(23, 47, TileType.WIND_SOCK);
  p.set(23, 42, TileType.SAFETY_SHOWER);
  p.rectU(7, 43, 20, 44, UpperTileType.PLATFORM);
  p.setU(13, 43, UpperTileType.PLATFORM_OPEN);
  p.setU(13, 44, UpperTileType.UPPER_SIGN);
  p.placeStair(6, 44, 1);
  p.placeStair(21, 44, 3);

  // Central Clean-Energy SCADA Hub
  p.rect(19, 21, 26, 21, TileType.WALL);
  p.rect(19, 21, 19, 27, TileType.WALL);
  p.rect(26, 21, 26, 23, TileType.WALL);
  p.rect(19, 27, 22, 27, TileType.WALL);
  p.set(25, 22, TileType.CONTROLLER);
  p.set(20, 22, TileType.INSTRUMENT);
  p.set(20, 26, TileType.SAFETY_SHOWER);
  p.set(27, 25, TileType.SIGN_HAZARD);

  // Overhead Hydrogen & Ammonia Pipe Bridges
  p.rect(8, 19, 55, 19, TileType.PIPE_BRIDGE);
  p.rect(8, 34, 55, 34, TileType.PIPE_BRIDGE);
  p.rect(24, 7, 24, 50, TileType.PIPE_BRIDGE);
  p.rect(41, 7, 41, 50, TileType.PIPE_BRIDGE);

  // West Wing: PEM Solar-Hydrogen Electrolyzer Array (x=6..18, z=20..33)
  [
    [8, 22], [11, 22], [14, 22], [17, 22],
    [8, 26], [11, 26], [14, 26], [17, 26],
    [8, 31], [14, 31],
  ].forEach(([ex, ez]) => p.set(ex, ez, TileType.ELECTROLYZER));
  [
    [7, 24], [12, 29], [17, 31],
  ].forEach(([dx, dz]) => p.set(dx, dz, TileType.DRUM));
  p.set(10, 24, TileType.PUMP);
  p.set(15, 24, TileType.VALVE);
  p.set(10, 29, TileType.INSTRUMENT);
  p.set(16, 29, TileType.CONTROLLER);
  p.set(6, 20, TileType.SAFETY_SHOWER);
  p.set(18, 20, TileType.SIGN_HAZARD);

  p.rectU(9, 24, 16, 25, UpperTileType.PLATFORM);
  p.rectU(9, 28, 16, 29, UpperTileType.PLATFORM);
  p.rectU(12, 24, 13, 29, UpperTileType.PLATFORM);
  p.setU(13, 27, UpperTileType.UPPER_VALVE);
  p.setU(16, 24, UpperTileType.PLATFORM_OPEN);
  p.placeStair(8, 24, 1);
  p.placeStair(17, 28, 3);

  // North-Central: Haber-Bosch Ammonia Synthesis Core (x=26..39, z=7..18)
  [
    [28, 10], [36, 10],
    [28, 16], [36, 16],
  ].forEach(([rx, rz]) => p.set(rx, rz, TileType.REACTOR));
  p.set(32, 13, TileType.ABSORBER);
  p.rect(26, 7, 38, 7, TileType.CRYO_RACK);
  [27, 31, 35, 38].forEach((px) => p.set(px, 8, TileType.PUMP));
  p.set(30, 10, TileType.VALVE);
  p.set(38, 10, TileType.VALVE);
  p.set(34, 13, TileType.INSTRUMENT);
  p.set(32, 9, TileType.STEAM_VENT);
  p.set(32, 18, TileType.STEAM_VENT);
  p.set(26, 13, TileType.CONTROLLER);
  p.set(39, 13, TileType.SAFETY_SHOWER);

  p.rectU(27, 9, 37, 9, UpperTileType.PLATFORM);
  p.rectU(27, 17, 37, 17, UpperTileType.PLATFORM);
  p.rectU(27, 9, 27, 17, UpperTileType.PLATFORM);
  p.rectU(37, 9, 37, 17, UpperTileType.PLATFORM);
  p.rectU(28, 12, 36, 12, UpperTileType.PLATFORM);
  p.setU(32, 12, UpperTileType.PLATFORM_OPEN);
  p.setU(27, 13, UpperTileType.UPPER_CONTROLLER);
  p.setU(37, 13, UpperTileType.UPPER_VALVE);
  p.setU(32, 9, UpperTileType.UPPER_SIGN);
  p.placeStair(26, 11, 1);
  p.placeStair(38, 15, 3);

  // East Wing: Air Separation Unit (ASU) Nitrogen Towers & Solar Boosters (x=43..57, z=7..31)
  [
    [45, 10], [50, 10], [55, 10],
    [45, 22], [50, 22], [55, 22],
    [45, 28], [55, 28],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.COLUMN));
  [
    [45, 16], [50, 16], [55, 16], [50, 28],
  ].forEach(([ex, ez]) => p.set(ex, ez, TileType.ELECTROLYZER));
  p.rect(44, 7, 56, 7, TileType.CRYO_RACK);
  for (const cx of [47, 52]) {
    p.set(cx, 13, TileType.PUMP);
    p.set(cx + 1, 13, TileType.INSTRUMENT);
    p.set(cx, 25, TileType.PUMP);
    p.set(cx + 1, 25, TileType.VALVE);
  }
  [
    [43, 8], [57, 13], [43, 20], [57, 25], [48, 31],
  ].forEach(([dx, dz]) => p.set(dx, dz, TileType.DRUM));
  p.set(48, 19, TileType.STEAM_VENT);
  p.set(43, 27, TileType.CONTROLLER);
  p.set(57, 8, TileType.SAFETY_SHOWER);

  p.rectU(44, 12, 56, 13, UpperTileType.PLATFORM);
  p.rectU(44, 18, 56, 19, UpperTileType.PLATFORM);
  p.rectU(44, 24, 56, 25, UpperTileType.PLATFORM);
  p.rectU(47, 12, 48, 25, UpperTileType.PLATFORM);
  p.rectU(52, 12, 53, 25, UpperTileType.PLATFORM);
  p.rectU(37, 17, 44, 18, UpperTileType.PLATFORM);
  p.setU(48, 18, UpperTileType.UPPER_CONTROLLER);
  p.setU(53, 18, UpperTileType.UPPER_VALVE);
  p.setU(50, 12, UpperTileType.PLATFORM_OPEN);
  p.setU(41, 17, UpperTileType.UPPER_SIGN);
  p.placeStair(43, 13, 1);
  p.placeStair(57, 18, 3);
  p.placeStair(47, 26, 0);

  // South-Central: Cryogenic Liquid Ammonia Storage Tanks (x=26..44, z=36..57)
  [
    [27, 38], [27, 46], [27, 54],
    [34, 46], [42, 46], [48, 38], [54, 38],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.SILO));
  [
    [34, 39], [34, 54], [42, 39], [42, 54],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CHILLER));
  p.rect(28, 41, 41, 41, TileType.CRYO_RACK);
  p.rect(28, 51, 41, 51, TileType.CRYO_RACK);
  p.set(30, 39, TileType.PUMP);
  p.set(38, 39, TileType.VALVE);
  p.set(37, 48, TileType.CONTROLLER);
  p.set(30, 54, TileType.INSTRUMENT);
  p.set(34, 36, TileType.SAFETY_SHOWER);
  p.set(39, 36, TileType.SIGN_HAZARD);

  p.rectU(28, 43, 43, 44, UpperTileType.PLATFORM);
  p.rectU(35, 43, 36, 52, UpperTileType.PLATFORM);
  p.setU(36, 52, UpperTileType.PLATFORM_OPEN);
  p.setU(40, 43, UpperTileType.UPPER_VALVE);
  p.placeStair(27, 43, 1);
  p.placeStair(44, 43, 3);

  [29, 33].forEach((x) => {
    p.set(x, 29, TileType.BOLLARD);
    p.set(x, 33, TileType.BOLLARD);
  });

  // Green Ammonia Signature Accessories: Towering Spinning Wind Turbines & Ground-Mounted Solar Panel Arrays
  [
    [7, 15], [56, 7], [56, 48], [21, 56], [39, 56],
  ].forEach(([tx, tz]) => p.set(tx, tz, TileType.WIND_TURBINE));
  [
    [7, 29], [9, 29], [11, 29], [15, 29],
    [44, 35], [47, 35], [50, 35], [53, 35], [56, 35],
    [27, 20], [35, 20],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.SOLAR_PANEL));

  return {
    tiles,
    meta,
    upperTiles,
    upperMeta,
    style: 'ammonia',
    name: 'Green Ammonia Plant',
    seekerSpawn,
    hiderSpawn,
  };
}

/**
 * 64x64 Petrochemical Steam Cracker & Polymer Plant (2 Floors):
 * - NW & SE Open Assembly Plazas
 * - NE Flare Quench & API Retention Pond + F1 Catwalk Bridge
 * - North-Central High-Heat Steam Cracker Furnace Bay (6 radiant Furnaces + thermal masking)
 * - West Towering Ethylene/Propylene Fractionator Columns + F1 inspection spine
 * - East-Central Polymerization Silos & Reactor Hall + F1 viewing deck
 * - South Pelletizing Conveyor & Dispatch Yard + F1 overpass
 */
export function buildPetrochemMap(): MapBlueprint {
  const { tiles, meta, upperTiles, upperMeta } = makeEmptyGrid();
  const seekerSpawn = { ...DEFAULT_SEEKER_SPAWN };
  const hiderSpawn = { ...DEFAULT_HIDER_SPAWN };
  const p = makePainter(tiles, meta, upperTiles, upperMeta, seekerSpawn, hiderSpawn);

  p.stampRoadNetwork();
  p.stampAssemblyPlaza(6, 6, 17, 16);
  p.stampAssemblyPlaza(46, 47, 57, 57);

  // NE Flare Quench & API Retention Pond
  p.stampPond(49, 12, 6.0, 4.6);
  p.stampPond(54, 21, 3.8, 3.2);
  for (let x = 50; x <= 54; x++) {
    p.set(x, 17, TileType.POND_DEEP);
    p.set(x, 16, TileType.POND_SHALLOW);
    p.set(x, 18, TileType.POND_SHALLOW);
  }
  p.set(42, 8, TileType.SIGN_HAZARD);
  p.set(57, 8, TileType.WIND_SOCK);
  p.set(42, 18, TileType.SAFETY_SHOWER);
  p.rectU(43, 11, 55, 12, UpperTileType.PLATFORM);
  p.setU(49, 12, UpperTileType.PLATFORM_OPEN);
  p.setU(49, 11, UpperTileType.UPPER_SIGN);
  p.placeStair(42, 12, 1);
  p.placeStair(56, 12, 3);

  // Central Petrochem DCS Control Room
  p.rect(19, 21, 26, 21, TileType.WALL);
  p.rect(19, 21, 19, 27, TileType.WALL);
  p.rect(26, 21, 26, 23, TileType.WALL);
  p.rect(19, 27, 22, 27, TileType.WALL);
  p.set(25, 22, TileType.CONTROLLER);
  p.set(20, 22, TileType.INSTRUMENT);
  p.set(20, 26, TileType.SAFETY_SHOWER);
  p.set(27, 25, TileType.SIGN_HAZARD);

  // Overhead Hydrocarbon Pipe Bridges
  p.rect(8, 19, 55, 19, TileType.PIPE_BRIDGE);
  p.rect(8, 34, 55, 34, TileType.PIPE_BRIDGE);
  p.rect(24, 7, 24, 55, TileType.PIPE_BRIDGE);
  p.rect(41, 7, 41, 55, TileType.PIPE_BRIDGE);

  // North-Central: Steam Cracker Furnace Bay (x=26..39, z=7..19)
  [
    [28, 9], [32, 9], [36, 9],
    [28, 14], [36, 14],
    [32, 18],
  ].forEach(([fx, fz]) => p.set(fx, fz, TileType.FURNACE));
  p.set(28, 18, TileType.REACTOR);
  p.set(36, 18, TileType.REACTOR);
  p.set(32, 13, TileType.STEAM_VENT);
  p.set(30, 11, TileType.PUMP);
  p.set(34, 11, TileType.VALVE);
  p.set(30, 16, TileType.INSTRUMENT);
  p.set(34, 16, TileType.VALVE);
  p.set(26, 14, TileType.CONTROLLER);
  p.set(39, 9, TileType.SAFETY_SHOWER);
  p.set(26, 8, TileType.SIGN_HAZARD);

  p.rectU(27, 11, 37, 12, UpperTileType.PLATFORM);
  p.rectU(27, 16, 37, 17, UpperTileType.PLATFORM);
  p.rectU(30, 11, 31, 17, UpperTileType.PLATFORM);
  p.rectU(34, 11, 35, 17, UpperTileType.PLATFORM);
  p.setU(32, 11, UpperTileType.PLATFORM_OPEN);
  p.setU(27, 14, UpperTileType.UPPER_CONTROLLER);
  p.setU(36, 17, UpperTileType.UPPER_VALVE);
  p.placeStair(26, 12, 1);
  p.placeStair(38, 16, 3);

  // West Wing: Ethylene & Propylene Fractionation Train (x=6..19, z=21..56)
  [
    [8, 22], [12, 22], [16, 22],
    [8, 28], [16, 28],
    [8, 38], [12, 38], [16, 38],
    [8, 46], [16, 46],
    [8, 54], [12, 54], [16, 54],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.COLUMN));
  [
    [12, 28], [12, 46], [18, 22], [18, 46],
  ].forEach(([ax, az]) => p.set(ax, az, TileType.ABSORBER));
  [
    [7, 32], [17, 32], [7, 50], [17, 50],
  ].forEach(([dx, dz]) => p.set(dx, dz, TileType.DRUM));
  for (const pz of [25, 42, 50]) {
    p.set(10, pz, TileType.PUMP);
    p.set(13, pz, TileType.VALVE);
    p.set(15, pz, TileType.INSTRUMENT);
  }
  p.set(11, 36, TileType.STEAM_VENT);
  p.set(15, 48, TileType.STEAM_VENT);
  p.set(19, 38, TileType.CONTROLLER);
  p.set(6, 36, TileType.SAFETY_SHOWER);
  p.set(6, 21, TileType.SIGN_HAZARD);

  p.rectU(9, 24, 17, 25, UpperTileType.PLATFORM);
  p.rectU(9, 40, 17, 41, UpperTileType.PLATFORM);
  p.rectU(9, 49, 17, 50, UpperTileType.PLATFORM);
  p.rectU(13, 24, 14, 50, UpperTileType.PLATFORM);
  p.setU(14, 34, UpperTileType.UPPER_VALVE);
  p.setU(17, 41, UpperTileType.PLATFORM_OPEN);
  p.setU(13, 25, UpperTileType.UPPER_SIGN);
  p.placeStair(8, 25, 1);
  p.placeStair(18, 49, 3);

  // East-Central: Polymerization Reactor & Pellet Silo Hall (x=43..57, z=27..44)
  [
    [45, 29], [55, 29],
    [45, 35], [55, 35],
    [45, 42], [55, 42],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.SILO));
  [
    [50, 29], [50, 42],
  ].forEach(([rx, rz]) => p.set(rx, rz, TileType.REACTOR));
  p.set(50, 35, TileType.FURNACE);
  for (const cx of [47, 52]) {
    p.set(cx, 32, TileType.PUMP);
    p.set(cx + 1, 32, TileType.INSTRUMENT);
    p.set(cx, 38, TileType.VALVE);
  }
  p.set(43, 38, TileType.CONTROLLER);
  p.set(57, 29, TileType.SIGN_HAZARD);
  p.set(57, 42, TileType.SAFETY_SHOWER);

  p.rectU(44, 31, 56, 32, UpperTileType.PLATFORM);
  p.rectU(44, 38, 56, 39, UpperTileType.PLATFORM);
  p.rectU(49, 31, 51, 39, UpperTileType.PLATFORM);
  p.setU(51, 35, UpperTileType.UPPER_SIGN);
  p.setU(56, 31, UpperTileType.PLATFORM_OPEN);
  p.placeStair(43, 32, 1);
  p.placeStair(57, 38, 3);

  // South: Polymer Pelletizing Conveyors & Bulk Bagging Yard (x=26..44, z=36..57)
  for (let x = 27; x <= 42; x++) {
    p.set(x, 38, TileType.CONVEYOR, 1);
    p.set(x, 49, TileType.CONVEYOR, 3);
  }
  [
    [27, 41], [33, 41], [42, 41],
    [27, 46], [38, 46], [42, 46],
    [27, 53], [34, 53], [42, 53],
  ].forEach(([dx, dz]) => p.set(dx, dz, TileType.DRUM));
  p.set(35, 36, TileType.VALVE);
  p.set(35, 53, TileType.CONTROLLER);
  p.set(31, 46, TileType.PUMP);
  p.set(39, 53, TileType.INSTRUMENT);
  p.set(26, 47, TileType.SIGN_HAZARD);

  p.rectU(28, 44, 42, 45, UpperTileType.PLATFORM);
  p.rectU(35, 39, 36, 52, UpperTileType.PLATFORM);
  p.setU(36, 48, UpperTileType.PLATFORM_OPEN);
  p.setU(35, 44, UpperTileType.UPPER_VALVE);
  p.placeStair(27, 44, 1);
  p.placeStair(43, 44, 3);

  [29, 33].forEach((x) => {
    p.set(x, 29, TileType.BOLLARD);
    p.set(x, 33, TileType.BOLLARD);
  });

  // Petrochemical Signature Landmarks: Climbable 5-Floor & 10-Floor Distillation Columns + Safety Flare Stacks
  p.placeTower(10, 29, TileType.COLUMN_5F);  // West North 5-Floor Climbable Column (13.0m top deck)
  p.placeTower(10, 52, TileType.COLUMN_5F);  // West South 5-Floor Climbable Column (13.0m top deck)
  p.placeTower(51, 24, TileType.COLUMN_10F); // East Mega 10-Floor Climbable Column (26.0m top observation deck!)
  [
    [43, 7], [57, 15], [26, 7], [39, 17], [18, 36],
  ].forEach(([fx, fz]) => p.set(fx, fz, TileType.FLARE_STACK));

  return {
    tiles,
    meta,
    upperTiles,
    upperMeta,
    style: 'chem',
    name: 'Petrochemical Plant',
    seekerSpawn,
    hiderSpawn,
  };
}

/**
 * 64x64 Instant Noodle Factory (2 Floors):
 * - NW & SE Open Staff Emergency Assembly Plazas
 * - SW Starch Effluent & Cooling Pond + F1 Catwalk Footbridge
 * - West Wheat Flour Silos & Alkaline Brine Mixing Hall + F1 mezzanine
 * - North-Central Noodle Steaming & Flash-Frying Tunnel (Furnaces + Steam Vents + Belts + F1 Ring)
 * - East Multi-Lane Seasoning & Automated Packaging Conveyor Hall + F1 Catwalk Network
 * - South Cold Blast Chiller & Cup-Noodle Dispatch Bay + F1 Overpass
 */
export function buildNoodleMap(): MapBlueprint {
  const { tiles, meta, upperTiles, upperMeta } = makeEmptyGrid();
  const seekerSpawn = { ...DEFAULT_SEEKER_SPAWN };
  const hiderSpawn = { ...DEFAULT_HIDER_SPAWN };
  const p = makePainter(tiles, meta, upperTiles, upperMeta, seekerSpawn, hiderSpawn);

  p.stampRoadNetwork();
  p.stampAssemblyPlaza(6, 6, 17, 16);
  p.stampAssemblyPlaza(46, 47, 57, 57);

  // SW Process Water & Starch Effluent Treatment Pond
  p.stampPond(13, 44, 5.8, 4.8);
  p.stampPond(19, 53, 4.0, 3.2);
  for (let x = 14; x <= 18; x++) {
    p.set(x, 49, TileType.POND_DEEP);
    p.set(x, 48, TileType.POND_SHALLOW);
    p.set(x, 50, TileType.POND_SHALLOW);
  }
  p.set(7, 38, TileType.SIGN_HAZARD);
  p.set(20, 38, TileType.SIGN_HAZARD);
  p.set(23, 47, TileType.WIND_SOCK);
  p.set(23, 42, TileType.SAFETY_SHOWER);
  p.rectU(7, 43, 20, 44, UpperTileType.PLATFORM);
  p.setU(13, 43, UpperTileType.PLATFORM_OPEN);
  p.setU(13, 44, UpperTileType.UPPER_SIGN);
  p.placeStair(6, 44, 1);
  p.placeStair(21, 44, 3);

  // Central Food Safety QA & SCADA Hub
  p.rect(19, 21, 26, 21, TileType.WALL);
  p.rect(19, 21, 19, 27, TileType.WALL);
  p.rect(26, 21, 26, 23, TileType.WALL);
  p.rect(19, 27, 22, 27, TileType.WALL);
  p.set(25, 22, TileType.CONTROLLER);
  p.set(20, 22, TileType.INSTRUMENT);
  p.set(20, 26, TileType.SAFETY_SHOWER);
  p.set(27, 25, TileType.SIGN_HAZARD);

  // Overhead Sanitary Broth & Steam Pipe Bridges
  p.rect(8, 19, 55, 19, TileType.PIPE_BRIDGE);
  p.rect(8, 34, 55, 34, TileType.PIPE_BRIDGE);
  p.rect(24, 7, 24, 50, TileType.PIPE_BRIDGE);
  p.rect(41, 7, 41, 50, TileType.PIPE_BRIDGE);

  // West Wing: Wheat Flour Silos & Alkaline Brine Dough Mixing (x=6..18, z=20..33)
  [
    [8, 22], [12, 22], [16, 22],
    [8, 28], [16, 28],
    [8, 32], [16, 32],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.SILO));
  [
    [12, 27], [12, 32],
  ].forEach(([mx, mz]) => p.set(mx, mz, TileType.MIXER));
  p.rect(13, 23, 14, 26, TileType.CIP_ZONE);
  p.set(10, 25, TileType.PUMP);
  p.set(15, 25, TileType.VALVE);
  p.set(10, 30, TileType.INSTRUMENT);
  p.set(17, 25, TileType.CONTROLLER);
  p.set(6, 20, TileType.SAFETY_SHOWER);
  p.set(18, 20, TileType.SIGN_HAZARD);

  p.rectU(9, 24, 16, 25, UpperTileType.PLATFORM);
  p.rectU(9, 29, 16, 30, UpperTileType.PLATFORM);
  p.rectU(13, 24, 14, 30, UpperTileType.PLATFORM);
  p.setU(14, 27, UpperTileType.UPPER_VALVE);
  p.setU(16, 24, UpperTileType.PLATFORM_OPEN);
  p.placeStair(8, 24, 1);
  p.placeStair(17, 29, 3);

  // North-Central: Noodle Steaming & Flash-Frying Tunnel (x=26..39, z=7..19)
  [
    [28, 9], [32, 9], [36, 9],
    [28, 15], [36, 15],
  ].forEach(([fx, fz]) => p.set(fx, fz, TileType.FURNACE));
  [
    [32, 14], [28, 18], [36, 18],
  ].forEach(([mx, mz]) => p.set(mx, mz, TileType.MIXER));
  for (let x = 27; x <= 38; x++) {
    p.set(x, 7, TileType.CONVEYOR, 1);
    p.set(x, 12, TileType.CONVEYOR, 1);
  }
  p.set(30, 11, TileType.STEAM_VENT);
  p.set(34, 11, TileType.STEAM_VENT);
  p.set(32, 17, TileType.STEAM_VENT);
  p.set(26, 14, TileType.CONTROLLER);
  p.set(38, 14, TileType.VALVE);
  p.set(39, 8, TileType.SAFETY_SHOWER);

  p.rectU(27, 11, 37, 12, UpperTileType.PLATFORM);
  p.rectU(27, 16, 37, 17, UpperTileType.PLATFORM);
  p.rectU(30, 11, 31, 17, UpperTileType.PLATFORM);
  p.rectU(34, 11, 35, 17, UpperTileType.PLATFORM);
  p.setU(32, 11, UpperTileType.PLATFORM_OPEN);
  p.setU(27, 14, UpperTileType.UPPER_CONTROLLER);
  p.setU(36, 17, UpperTileType.UPPER_VALVE);
  p.placeStair(26, 12, 1);
  p.placeStair(38, 16, 3);

  // East Wing: Multi-Lane Noodle Packaging & Seasoning Conveyor Hall (x=43..57, z=7..44)
  for (let x = 44; x <= 56; x++) {
    p.set(x, 11, TileType.CONVEYOR, 1);
    p.set(x, 17, TileType.CONVEYOR, 3);
    p.set(x, 23, TileType.CONVEYOR, 1);
    p.set(x, 29, TileType.CONVEYOR, 3);
    p.set(x, 38, TileType.CONVEYOR, 1);
  }
  for (let z = 12; z <= 37; z++) {
    if (z !== 17 && z !== 23 && z !== 29 && z !== 34) {
      p.set(46, z, TileType.CONVEYOR, 2);
      p.set(54, z, TileType.CONVEYOR, 0);
    }
  }
  [
    [45, 9], [50, 9], [55, 9],
    [45, 20], [55, 20],
    [45, 32], [55, 32],
  ].forEach(([mx, mz]) => p.set(mx, mz, TileType.MIXER));
  [
    [50, 14], [50, 26], [45, 41], [50, 41], [55, 41],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CHILLER));
  p.rect(48, 20, 52, 21, TileType.CIP_ZONE);
  p.rect(48, 36, 52, 37, TileType.CIP_ZONE);
  p.set(43, 14, TileType.VALVE);
  p.set(43, 27, TileType.CONTROLLER);
  p.set(57, 14, TileType.INSTRUMENT);
  p.set(57, 26, TileType.SAFETY_SHOWER);
  p.set(43, 39, TileType.SIGN_HAZARD);

  p.rectU(44, 12, 56, 13, UpperTileType.PLATFORM);
  p.rectU(44, 18, 56, 19, UpperTileType.PLATFORM);
  p.rectU(44, 24, 56, 25, UpperTileType.PLATFORM);
  p.rectU(44, 30, 56, 31, UpperTileType.PLATFORM);
  p.rectU(48, 12, 49, 31, UpperTileType.PLATFORM);
  p.rectU(52, 12, 53, 31, UpperTileType.PLATFORM);
  p.rectU(37, 17, 44, 18, UpperTileType.PLATFORM);
  p.setU(48, 18, UpperTileType.UPPER_CONTROLLER);
  p.setU(53, 24, UpperTileType.UPPER_VALVE);
  p.setU(50, 12, UpperTileType.PLATFORM_OPEN);
  p.setU(41, 17, UpperTileType.UPPER_SIGN);
  p.placeStair(43, 13, 1);
  p.placeStair(57, 18, 3);
  p.placeStair(48, 32, 0);

  // South-Central: Cooling Tunnel & Cup-Noodle Cold Dispatch (x=26..44, z=36..57)
  for (let x = 27; x <= 42; x++) {
    p.set(x, 39, TileType.CONVEYOR, 1);
    p.set(x, 51, TileType.CONVEYOR, 3);
  }
  [
    [27, 42], [33, 42], [42, 42],
    [27, 48], [42, 48],
    [27, 54], [38, 54],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CHILLER));
  [
    [33, 48], [38, 42], [33, 54],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CRYSTALLIZER));
  p.rect(35, 45, 37, 46, TileType.CIP_ZONE);
  p.set(35, 36, TileType.VALVE);
  p.set(35, 54, TileType.CONTROLLER);
  p.set(30, 48, TileType.PUMP);
  p.set(40, 48, TileType.INSTRUMENT);

  p.rectU(28, 44, 42, 45, UpperTileType.PLATFORM);
  p.rectU(35, 40, 36, 53, UpperTileType.PLATFORM);
  p.setU(36, 50, UpperTileType.PLATFORM_OPEN);
  p.setU(35, 44, UpperTileType.UPPER_VALVE);
  p.placeStair(27, 44, 1);
  p.placeStair(43, 44, 3);

  [29, 33].forEach((x) => {
    p.set(x, 29, TileType.BOLLARD);
    p.set(x, 33, TileType.BOLLARD);
  });

  // Instant Noodle Factory Signature Accessories: Ramen Carton Pallet Stacks & Golden Spice Seasoning Hoppers
  [
    [44, 35], [47, 35], [53, 35], [56, 35],
    [44, 43], [56, 43], [28, 56], [31, 56], [40, 56],
  ].forEach(([nx, nz]) => p.set(nx, nz, TileType.NOODLE_CRATE));
  [
    [10, 22], [14, 22], [30, 14], [34, 14], [48, 14], [52, 26], [30, 44],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.SPICE_HOPPER));

  return {
    tiles,
    meta,
    upperTiles,
    upperMeta,
    style: 'food',
    name: 'Instant Noodle Factory',
    seekerSpawn,
    hiderSpawn,
  };
}

/**
 * 64x64 Dairy Factory & Cow Farm Campus (2 Floors):
 * - NW & SE Emergency Assembly Plazas
 * - West & SW Sunlit Grass Cow Pastures with jumpable Timber Fences, Red Timber Dairy Barn, Hay Bales,
 *   Farm Irrigation Pond + F1 Footbridge, and Animated Grazing Holstein/Brown Swiss Cows
 * - Overhead Sanitary Milk Pipe Bridges connecting Farm/Barn to East Processing Halls
 * - North-Central Milk Receiving & Pasteurization Hall + F1 Catwalk
 * - East Cheese, Yogurt & Butter Churning Hall + F1 Catwalk Network
 * - South-Central Milk Carton Bottling Conveyor & Cold Dispatch Vaults + F1 Overpass
 */
export function buildDairyMap(): MapBlueprint {
  const { tiles, meta, upperTiles, upperMeta } = makeEmptyGrid();
  const seekerSpawn = { ...DEFAULT_SEEKER_SPAWN };
  const hiderSpawn = { ...DEFAULT_HIDER_SPAWN };
  const p = makePainter(tiles, meta, upperTiles, upperMeta, seekerSpawn, hiderSpawn);

  p.stampRoadNetwork();
  p.stampAssemblyPlaza(6, 6, 17, 16);
  p.stampAssemblyPlaza(46, 47, 57, 57);

  // 1. Central Milking & Dairy SCADA Control Hub
  p.rect(19, 21, 26, 21, TileType.WALL);
  p.rect(19, 21, 19, 27, TileType.WALL);
  p.rect(26, 21, 26, 23, TileType.WALL);
  p.rect(19, 27, 22, 27, TileType.WALL);
  p.set(25, 22, TileType.CONTROLLER);
  p.set(20, 22, TileType.INSTRUMENT);
  p.set(20, 26, TileType.SAFETY_SHOWER);
  p.set(27, 25, TileType.SIGN_HAZARD);

  // 2. West & SW Sunlit Farm Pastures (Meadow Grass, Timber Fences, Red Barn, Hay Bales & Pond)
  p.rect(6, 20, 18, 29, TileType.GRASS);
  p.rect(6, 34, 28, 57, TileType.GRASS);

  // Red Timber Dairy Barn (x=6..14, z=20..28) with wide barn doors on East & South
  p.rect(6, 20, 14, 20, TileType.BARN_WALL);
  p.rect(6, 20, 6, 28, TileType.BARN_WALL);
  p.rect(14, 20, 14, 22, TileType.BARN_WALL);
  p.rect(14, 26, 14, 28, TileType.BARN_WALL);
  p.rect(6, 28, 9, 28, TileType.BARN_WALL);
  p.rect(12, 28, 14, 28, TileType.BARN_WALL);
  // Hay bales & feed silos inside/beside the Dairy Barn
  p.set(7, 21, TileType.HAY_BALE);
  p.set(8, 21, TileType.HAY_BALE);
  p.set(7, 26, TileType.HAY_BALE);
  p.set(12, 21, TileType.HAY_BALE);
  p.set(16, 21, TileType.SILO);
  p.set(16, 27, TileType.SILO);
  p.set(17, 24, TileType.PUMP);
  p.set(18, 21, TileType.SIGN_HAZARD);

  // Barn Hayloft Floor 1 Catwalk overlooking the Barn & Farm Yard
  p.rectU(9, 23, 16, 24, UpperTileType.PLATFORM);
  p.rectU(11, 24, 12, 29, UpperTileType.PLATFORM);
  p.setU(12, 29, UpperTileType.PLATFORM_OPEN);
  p.setU(13, 23, UpperTileType.UPPER_VALVE);
  p.placeStair(8, 24, 1); // Inside barn stair ascending East
  p.placeStair(17, 23, 3); // East yard stair ascending West

  // Jumpable Timber Pasture Fences enclosing the South-West Cow Meadow (with wide open farm gates!)
  for (let x = 6; x <= 28; x++) {
    if (x !== 15 && x !== 16 && x !== 24 && x !== 25) p.set(x, 34, TileType.FENCE);
    if (x !== 14 && x !== 15 && x !== 24 && x !== 25) p.set(x, 57, TileType.FENCE);
  }
  for (let z = 35; z <= 56; z++) {
    if (z !== 42 && z !== 43 && z !== 51 && z !== 52) p.set(6, z, TileType.FENCE);
    if (z !== 39 && z !== 40 && z !== 49 && z !== 50) p.set(28, z, TileType.FENCE);
  }
  // Inner paddock divider fence with wide pass-throughs
  for (let z = 35; z <= 45; z++) {
    if (z !== 38 && z !== 39 && z !== 42) p.set(18, z, TileType.FENCE);
  }
  // Scattered golden hay bales & farm landmarks inside pastures
  [
    [8, 36], [9, 36], [15, 37], [22, 36], [26, 37],
    [8, 55], [21, 54], [25, 55], [26, 44],
  ].forEach(([hx, hz]) => p.set(hx, hz, TileType.HAY_BALE));
  p.set(27, 42, TileType.WIND_SOCK);
  p.set(7, 41, TileType.SIGN_HAZARD);

  // Farm Irrigation Pond inside SW Meadow + Floor 1 Footbridge
  p.stampPond(13, 48, 5.2, 4.0);
  p.rectU(7, 47, 19, 48, UpperTileType.PLATFORM);
  p.setU(13, 47, UpperTileType.PLATFORM_OPEN);
  p.setU(13, 48, UpperTileType.UPPER_SIGN);
  p.placeStair(6, 48, 1);
  p.placeStair(20, 48, 3);

  // 3. Overhead Sanitary Stainless Milk Pipe Bridges (linking Barn -> Pasteurization -> Dairy Hall)
  p.rect(15, 19, 55, 19, TileType.PIPE_BRIDGE);
  p.rect(29, 34, 55, 34, TileType.PIPE_BRIDGE);
  p.rect(24, 7, 24, 20, TileType.PIPE_BRIDGE);
  p.rect(41, 7, 41, 50, TileType.PIPE_BRIDGE);

  // 4. North-Central: Milk Receiving & Pasteurization Hall (x=26..39, z=7..19)
  [
    [28, 9], [32, 9], [36, 9],
    [28, 18], [36, 18],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.SILO));
  [
    [28, 14], [32, 14], [36, 14],
  ].forEach(([mx, mz]) => p.set(mx, mz, TileType.MIXER));
  for (const px of [30, 34, 38]) {
    p.set(px, 11, TileType.PUMP);
    p.set(px, 16, TileType.VALVE);
  }
  p.rect(30, 6, 35, 7, TileType.CIP_ZONE);
  p.set(26, 11, TileType.INSTRUMENT);
  p.set(26, 16, TileType.CONTROLLER);
  p.set(39, 8, TileType.SAFETY_SHOWER);

  p.rectU(27, 11, 37, 12, UpperTileType.PLATFORM);
  p.rectU(27, 16, 37, 17, UpperTileType.PLATFORM);
  p.rectU(30, 11, 31, 17, UpperTileType.PLATFORM);
  p.rectU(34, 11, 35, 17, UpperTileType.PLATFORM);
  p.setU(32, 11, UpperTileType.PLATFORM_OPEN);
  p.setU(27, 14, UpperTileType.UPPER_CONTROLLER);
  p.setU(36, 17, UpperTileType.UPPER_VALVE);
  p.placeStair(26, 12, 1);
  p.placeStair(38, 16, 3);

  // 5. East Wing: Cheese, Yogurt & Creamery Processing Hall (x=43..57, z=7..44)
  [
    [45, 10], [50, 10], [55, 10],
    [45, 22], [55, 22],
    [45, 35], [55, 35],
  ].forEach(([sx, sz]) => p.set(sx, sz, TileType.SILO));
  [
    [45, 16], [50, 16], [55, 16],
    [50, 28], [50, 35],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CRYSTALLIZER));
  [
    [45, 28], [55, 28], [45, 41], [50, 41], [55, 41],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CHILLER));
  for (const cx of [47, 52]) {
    p.set(cx, 13, TileType.PUMP);
    p.set(cx + 1, 13, TileType.INSTRUMENT);
    p.set(cx, 25, TileType.VALVE);
    p.set(cx + 1, 38, TileType.PUMP);
  }
  p.rect(48, 20, 52, 21, TileType.CIP_ZONE);
  p.rect(48, 37, 52, 38, TileType.CIP_ZONE);
  p.set(43, 27, TileType.CONTROLLER);
  p.set(57, 8, TileType.SAFETY_SHOWER);
  p.set(57, 25, TileType.SIGN_HAZARD);

  p.rectU(44, 12, 56, 13, UpperTileType.PLATFORM);
  p.rectU(44, 18, 56, 19, UpperTileType.PLATFORM);
  p.rectU(44, 24, 56, 25, UpperTileType.PLATFORM);
  p.rectU(44, 31, 56, 32, UpperTileType.PLATFORM);
  p.rectU(47, 12, 48, 32, UpperTileType.PLATFORM);
  p.rectU(52, 12, 53, 32, UpperTileType.PLATFORM);
  p.rectU(37, 17, 44, 18, UpperTileType.PLATFORM);
  p.setU(48, 18, UpperTileType.UPPER_CONTROLLER);
  p.setU(53, 24, UpperTileType.UPPER_VALVE);
  p.setU(50, 12, UpperTileType.PLATFORM_OPEN);
  p.setU(41, 17, UpperTileType.UPPER_SIGN);
  p.placeStair(43, 13, 1);
  p.placeStair(57, 18, 3);
  p.placeStair(47, 33, 0);

  // 6. South-Central: Milk-Carton Bottling Conveyors & Cold Vaults (x=31..44, z=36..57)
  for (let x = 32; x <= 43; x++) {
    p.set(x, 38, TileType.CONVEYOR, 1);
    p.set(x, 49, TileType.CONVEYOR, 3);
    p.set(x, 55, TileType.CONVEYOR, 1);
  }
  [
    [33, 41], [38, 41], [42, 41],
    [33, 46], [42, 46],
    [33, 52], [38, 52], [42, 52],
  ].forEach(([cx, cz]) => p.set(cx, cz, TileType.CHILLER));
  p.rect(36, 46, 38, 47, TileType.CIP_ZONE);
  p.set(35, 36, TileType.VALVE);
  p.set(36, 52, TileType.CONTROLLER);
  p.set(31, 46, TileType.INSTRUMENT);

  p.rectU(32, 44, 43, 45, UpperTileType.PLATFORM);
  p.setU(37, 45, UpperTileType.PLATFORM_OPEN);
  p.setU(39, 44, UpperTileType.UPPER_VALVE);
  p.placeStair(31, 44, 1);
  p.placeStair(44, 44, 3);

  [29, 33].forEach((x) => {
    p.set(x, 29, TileType.BOLLARD);
    p.set(x, 33, TileType.BOLLARD);
  });

  // Dairy Factory & Farm Signature Accessories: Stainless Milk Churns & Red Utility Farm Tractors
  [
    [15, 22], [15, 26], [11, 29], [27, 11], [31, 18], [44, 15], [44, 21], [34, 37],
  ].forEach(([mx, mz]) => p.set(mx, mz, TileType.MILK_CHURN));
  [
    [16, 29], [21, 36], [25, 48], [9, 53],
  ].forEach(([tx, tz]) => p.set(tx, tz, TileType.FARM_TRACTOR));

  return {
    tiles,
    meta,
    upperTiles,
    upperMeta,
    style: 'dairy',
    name: 'Dairy Factory & Farm',
    seekerSpawn,
    hiderSpawn,
  };
}

export function buildStarterCustomMap(): MapBlueprint {
  // Crisp 64x64 starter custom facility with roads, NW assembly plaza, SW pond + F1 bridge, mixed process units & central catwalk
  const { tiles, meta, upperTiles, upperMeta } = makeEmptyGrid();
  const seekerSpawn = { ...DEFAULT_SEEKER_SPAWN };
  const hiderSpawn = { ...DEFAULT_HIDER_SPAWN };
  const p = makePainter(tiles, meta, upperTiles, upperMeta, seekerSpawn, hiderSpawn);

  p.stampRoadNetwork();
  p.stampAssemblyPlaza(6, 6, 17, 16);
  p.stampPond(14, 46, 5.8, 4.5);

  // Catwalk over pond
  p.rectU(8, 45, 20, 46, UpperTileType.PLATFORM);
  p.placeStair(7, 46, 1);
  p.placeStair(21, 46, 3);

  // Central mixed showcase around spawn districts
  p.rect(19, 21, 25, 21, TileType.WALL);
  p.set(24, 22, TileType.CONTROLLER);
  p.set(25, 22, TileType.INSTRUMENT);
  p.set(20, 22, TileType.SAFETY_SHOWER);

  p.rect(24, 18, 48, 18, TileType.PIPE_BRIDGE);
  p.rect(24, 35, 48, 35, TileType.PIPE_BRIDGE);

  [
    [28, 13], [34, 13], [40, 13],
  ].forEach(([x, z]) => p.set(x, z, TileType.REACTOR));
  [
    [46, 14], [52, 14], [46, 22], [52, 22],
  ].forEach(([x, z]) => p.set(x, z, TileType.COLUMN));
  [
    [10, 22], [15, 22], [10, 28], [15, 28],
  ].forEach(([x, z]) => p.set(x, z, TileType.ABSORBER));
  [
    [28, 42], [34, 42], [40, 42],
  ].forEach(([x, z]) => p.set(x, z, TileType.MIXER));
  [
    [46, 42], [52, 42], [46, 48],
  ].forEach(([x, z]) => p.set(x, z, TileType.CRYSTALLIZER));

  for (let x = 26; x <= 44; x++) p.set(x, 33, TileType.CONVEYOR, 1);
  p.set(31, 16, TileType.PUMP);
  p.set(37, 16, TileType.VALVE);
  p.set(31, 39, TileType.DRUM);
  p.set(37, 39, TileType.DRUM);
  p.set(28, 25, TileType.SIGN_HAZARD);

  // Central Floor 1 inspection catwalk with drop-down ledge & stairs
  p.rectU(28, 24, 42, 25, UpperTileType.PLATFORM);
  p.setU(35, 25, UpperTileType.PLATFORM_OPEN);
  p.setU(32, 24, UpperTileType.UPPER_CONTROLLER);
  p.placeStair(27, 25, 1);
  p.placeStair(43, 25, 3);

  return {
    tiles,
    meta,
    upperTiles,
    upperMeta,
    style: 'chem',
    name: 'Custom 64×64 Plant',
    seekerSpawn,
    hiderSpawn,
  };
}

export function cloneMapData(m: MapBlueprint): MapBlueprint {
  return {
    tiles: m.tiles.map((r) => r.slice()),
    meta: m.meta.map((r) => r.slice()),
    upperTiles: m.upperTiles.map((r) => r.slice()),
    upperMeta: m.upperMeta.map((r) => r.slice()),
    style: m.style,
    name: m.name,
    seekerSpawn: { ...m.seekerSpawn },
    hiderSpawn: { ...m.hiderSpawn },
  };
}

// Compact RLE codec for 64x64 grids
function encodeGridRle(grid: number[][]): string {
  const parts: string[] = [];
  let cur = grid[0][0];
  let count = 0;
  for (let z = 0; z < GRID; z++) {
    const row = grid[z];
    for (let x = 0; x < GRID; x++) {
      const v = row[x];
      if (v === cur) {
        count++;
      } else {
        parts.push(count > 1 ? `${cur}x${count}` : `${cur}`);
        cur = v;
        count = 1;
      }
    }
  }
  if (count > 0) parts.push(count > 1 ? `${cur}x${count}` : `${cur}`);
  return parts.join(',');
}

function decodeGridRle(str: string, fallbackVal = 0): number[][] | null {
  if (typeof str !== 'string' || !str.length) return null;
  const tokens = str.split(',');
  const flat = new Array<number>(GRID * GRID);
  let idx = 0;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const xPos = tok.indexOf('x');
    if (xPos >= 0) {
      const val = Number(tok.slice(0, xPos));
      const cnt = Number(tok.slice(xPos + 1));
      if (!Number.isFinite(val) || !Number.isFinite(cnt) || cnt <= 0) return null;
      for (let k = 0; k < cnt && idx < flat.length; k++) flat[idx++] = val;
    } else {
      const val = Number(tok);
      if (!Number.isFinite(val)) return null;
      if (idx < flat.length) flat[idx++] = val;
    }
  }
  if (idx !== GRID * GRID) {
    while (idx < GRID * GRID) flat[idx++] = fallbackVal;
  }
  const out: number[][] = [];
  for (let z = 0; z < GRID; z++) {
    out.push(flat.slice(z * GRID, (z + 1) * GRID));
  }
  return out;
}

export function cloneBlueprint(bp: MapBlueprint): MapBlueprint {
  return {
    tiles: bp.tiles.map((row) => [...row]),
    meta: bp.meta.map((row) => [...row]),
    upperTiles: bp.upperTiles.map((row) => [...row]),
    upperMeta: bp.upperMeta.map((row) => [...row]),
    style: bp.style,
    name: bp.name,
    seekerSpawn: { x: bp.seekerSpawn.x, z: bp.seekerSpawn.z },
    hiderSpawn: { x: bp.hiderSpawn.x, z: bp.hiderSpawn.z },
  };
}

interface EncodedMapRle {
  tiles: string;
  meta: string;
  upperTiles: string;
  upperMeta: string;
  style: MapStyle;
  name: string;
  seekerSpawn: { x: number; z: number };
  hiderSpawn: { x: number; z: number };
}

function encodeBlueprintRle(bp: MapBlueprint): EncodedMapRle {
  return {
    tiles: encodeGridRle(bp.tiles),
    meta: encodeGridRle(bp.meta),
    upperTiles: encodeGridRle(bp.upperTiles),
    upperMeta: encodeGridRle(bp.upperMeta),
    style: bp.style,
    name: bp.name,
    seekerSpawn: { x: bp.seekerSpawn.x, z: bp.seekerSpawn.z },
    hiderSpawn: { x: bp.hiderSpawn.x, z: bp.hiderSpawn.z },
  };
}

function decodeBlueprintRle(cm: Partial<EncodedMapRle> | null | undefined): MapBlueprint | null {
  if (!cm || typeof cm.tiles !== 'string' || typeof cm.meta !== 'string') return null;
  const tiles = decodeGridRle(cm.tiles, TileType.FLOOR);
  const meta = decodeGridRle(cm.meta, 1);
  const upperTiles =
    typeof cm.upperTiles === 'string' && cm.upperTiles.length > 0
      ? decodeGridRle(cm.upperTiles, UpperTileType.EMPTY)
      : Array.from({ length: GRID }, () => new Array<number>(GRID).fill(UpperTileType.EMPTY));
  const upperMeta =
    typeof cm.upperMeta === 'string' && cm.upperMeta.length > 0
      ? decodeGridRle(cm.upperMeta, 0)
      : Array.from({ length: GRID }, () => new Array<number>(GRID).fill(0));
  if (!tiles || !meta || !upperTiles || !upperMeta) return null;
  const validStyles: MapStyle[] = ['chem', 'ammonia', 'food', 'dairy'];
  const loadedStyle: MapStyle = cm.style && validStyles.includes(cm.style) ? cm.style : 'chem';
  const clampSpawn = (sp: { x?: number; z?: number } | undefined, fallback: { x: number; z: number }) => ({
    x: Math.max(2, Math.min(GRID - 3, Math.round(typeof sp?.x === 'number' ? sp.x : fallback.x))),
    z: Math.max(2, Math.min(GRID - 3, Math.round(typeof sp?.z === 'number' ? sp.z : fallback.z))),
  });
  return {
    tiles,
    meta,
    upperTiles,
    upperMeta,
    style: loadedStyle,
    name: typeof cm.name === 'string' && cm.name.trim() ? cm.name.trim().slice(0, 40) : 'Custom 64×64 Plant',
    seekerSpawn: clampSpawn(cm.seekerSpawn, DEFAULT_SEEKER_SPAWN),
    hiderSpawn: clampSpawn(cm.hiderSpawn, DEFAULT_HIDER_SPAWN),
  };
}

const MAX_TILE_ID = TileType.FARM_TRACTOR;
const MAX_UPPER_ID = UpperTileType.UPPER_SIGN;

export function serializeMapToJson(bp: MapBlueprint): string {
  const formatMatrix = (mat: number[][]): string =>
    '[\n' + mat.map((row) => '    [' + row.join(',') + ']').join(',\n') + '\n  ]';
  return (
    '{\n' +
    `  "version": 1,\n` +
    `  "size": ${GRID},\n` +
    `  "name": ${JSON.stringify(bp.name || 'Custom 64×64 Plant')},\n` +
    `  "style": ${JSON.stringify(bp.style)},\n` +
    `  "seekerSpawn": { "x": ${bp.seekerSpawn.x}, "z": ${bp.seekerSpawn.z} },\n` +
    `  "hiderSpawn": { "x": ${bp.hiderSpawn.x}, "z": ${bp.hiderSpawn.z} },\n` +
    `  "tiles": ${formatMatrix(bp.tiles)},\n` +
    `  "meta": ${formatMatrix(bp.meta)},\n` +
    `  "upperTiles": ${formatMatrix(bp.upperTiles)}\n` +
    '}'
  );
}

export interface ParsedMapJsonResult {
  ok: boolean;
  map?: MapBlueprint;
  error?: string;
  connected?: boolean;
}

export function parseMapFromJson(rawText: string): ParsedMapJsonResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a 64×64 facility JSON string first.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return { ok: false, error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'parse error'}` };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Root JSON value must be an object.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== undefined && obj.version !== 1) {
    return { ok: false, error: `Unsupported blueprint version "${String(obj.version)}". Expected version 1.` };
  }
  if (obj.size !== undefined && obj.size !== GRID) {
    return { ok: false, error: `Unsupported grid size "${String(obj.size)}". Only 64×64 layouts are supported.` };
  }

  const validateMatrix = (
    src: unknown,
    label: string,
    minVal: number,
    maxVal: number,
    optionalFallback?: number,
  ): { grid?: number[][]; error?: string } => {
    if (src === undefined && optionalFallback !== undefined) {
      return {
        grid: Array.from({ length: GRID }, () => Array<number>(GRID).fill(optionalFallback)),
      };
    }
    if (!Array.isArray(src) || src.length !== GRID) {
      return { error: `"${label}" must be a ${GRID}-row array.` };
    }
    const out: number[][] = [];
    for (let z = 0; z < GRID; z++) {
      const row = src[z];
      if (!Array.isArray(row) || row.length !== GRID) {
        return { error: `"${label}" row ${z} must have exactly ${GRID} columns.` };
      }
      const cleanRow: number[] = new Array(GRID);
      for (let x = 0; x < GRID; x++) {
        const v = row[x];
        if (typeof v !== 'number' || !Number.isInteger(v) || v < minVal || v > maxVal) {
          return { error: `"${label}" contains invalid ID (${String(v)}) at (${x}, ${z}).` };
        }
        cleanRow[x] = v;
      }
      out.push(cleanRow);
    }
    return { grid: out };
  };

  const tRes = validateMatrix(obj.tiles, 'tiles', 0, MAX_TILE_ID);
  if (!tRes.grid) return { ok: false, error: tRes.error };
  const mRes = validateMatrix(obj.meta, 'meta', 0, 3, 1);
  if (!mRes.grid) return { ok: false, error: mRes.error };
  const uRes = validateMatrix(obj.upperTiles, 'upperTiles', 0, MAX_UPPER_ID, UpperTileType.EMPTY);
  if (!uRes.grid) return { ok: false, error: uRes.error };
  const umRes = validateMatrix(obj.upperMeta, 'upperMeta', 0, 3, 0);
  if (!umRes.grid) return { ok: false, error: umRes.error };

  const parseSpawn = (raw: unknown, label: string, fallback: { x: number; z: number }) => {
    if (raw === undefined) return { spawn: { ...fallback } };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { error: `"${label}" must be an object with integer { x, z } coordinates.` };
    }
    const r = raw as Record<string, unknown>;
    if (
      typeof r.x !== 'number' ||
      typeof r.z !== 'number' ||
      !Number.isInteger(r.x) ||
      !Number.isInteger(r.z) ||
      r.x < 1 ||
      r.x > GRID - 2 ||
      r.z < 1 ||
      r.z > GRID - 2
    ) {
      return { error: `"${label}" coordinates must be integers within 1..${GRID - 2}.` };
    }
    return { spawn: { x: r.x, z: r.z } };
  };

  const ssRes = parseSpawn(obj.seekerSpawn, 'seekerSpawn', DEFAULT_SEEKER_SPAWN);
  if (!ssRes.spawn) return { ok: false, error: ssRes.error };
  const hsRes = parseSpawn(obj.hiderSpawn, 'hiderSpawn', DEFAULT_HIDER_SPAWN);
  if (!hsRes.spawn) return { ok: false, error: hsRes.error };

  // Enforce clean solid perimeter border and walkable spawn tiles
  for (let i = 0; i < GRID; i++) {
    tRes.grid[0][i] = TileType.WALL;
    tRes.grid[GRID - 1][i] = TileType.WALL;
    tRes.grid[i][0] = TileType.WALL;
    tRes.grid[i][GRID - 1] = TileType.WALL;
  }
  if (isSolidTile(tRes.grid[ssRes.spawn.z][ssRes.spawn.x])) {
    tRes.grid[ssRes.spawn.z][ssRes.spawn.x] = TileType.FLOOR;
  }
  if (isSolidTile(tRes.grid[hsRes.spawn.z][hsRes.spawn.x])) {
    tRes.grid[hsRes.spawn.z][hsRes.spawn.x] = TileType.FLOOR;
  }

  const validStyles: MapStyle[] = ['chem', 'ammonia', 'food', 'dairy'];
  const style: MapStyle =
    typeof obj.style === 'string' && validStyles.includes(obj.style as MapStyle)
      ? (obj.style as MapStyle)
      : 'chem';
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 40)
      : 'Imported 64×64 Plant';

  const map: MapBlueprint = {
    tiles: tRes.grid,
    meta: mRes.grid,
    upperTiles: uRes.grid,
    upperMeta: umRes.grid,
    style,
    name,
    seekerSpawn: ssRes.spawn,
    hiderSpawn: hsRes.spawn,
  };
  const connected = validateMapConnectivity(map.tiles, map.seekerSpawn, map.hiderSpawn);
  return { ok: true, map, connected };
}

function sanitizeUnlockedPerks(raw: unknown): PerkId[] {
  const validIds = new Set<string>(ALL_PERKS.map((p) => p.id));
  const out = new Set<PerkId>(DEFAULT_UNLOCKED_PERKS);
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === 'string' && validIds.has(id)) out.add(id as PerkId);
    }
  }
  return Array.from(out);
}

function sanitizeActivePerk(raw: unknown, unlocked: PerkId[]): ActivePerkId {
  const validActive = new Set<string>(ACTIVE_PERKS.map((p) => p.id));
  if (typeof raw === 'string' && validActive.has(raw) && unlocked.includes(raw as PerkId)) {
    return raw as ActivePerkId;
  }
  return 'adrenaline_overdrive';
}

function sanitizePassivePerk(raw: unknown, unlocked: PerkId[]): PassivePerkId {
  const validPassive = new Set<string>(PASSIVE_PERKS.map((p) => p.id));
  if (typeof raw === 'string' && validPassive.has(raw) && unlocked.includes(raw as PerkId)) {
    return raw as PassivePerkId;
  }
  return 'kinetic_recovery';
}

export function loadProgress(): ProgressData {
  const starterMap = buildStarterCustomMap();
  const starterSlot: SavedCustomMap = {
    id: 'slot_starter',
    name: starterMap.name,
    updatedAt: Date.now(),
    map: cloneBlueprint(starterMap),
  };
  const def: ProgressData = {
    ap: 150,
    unlockedOutfits: ['standard'],
    unlockedPalettes: ['amber'],
    equippedOutfit: 'standard',
    equippedPalette: 'amber',
    unlockedPerks: [...DEFAULT_UNLOCKED_PERKS],
    equippedActivePerk: 'adrenaline_overdrive',
    equippedPassivePerk: 'kinetic_recovery',
    tutorialSeen: false,
    graphicsQuality: 'medium',
    showFps: false,
    customMap: starterMap,
    savedCustomMaps: [starterSlot],
    activeCustomMapId: starterSlot.id,
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const unlockedPerks = sanitizeUnlockedPerks(parsed.unlockedPerks);
      const gq = parsed.graphicsQuality;
      const validQuality = gq === 'low' || gq === 'medium' || gq === 'high' ? gq : 'medium';
      const merged: ProgressData = {
        ap: typeof parsed.credits === 'number' ? parsed.credits : typeof parsed.ap === 'number' ? parsed.ap : def.ap,
        unlockedOutfits: Array.isArray(parsed.unlockedOutfits) ? parsed.unlockedOutfits : def.unlockedOutfits,
        unlockedPalettes: Array.isArray(parsed.unlockedPalettes) ? parsed.unlockedPalettes : def.unlockedPalettes,
        equippedOutfit: typeof parsed.equippedOutfit === 'string' ? parsed.equippedOutfit : def.equippedOutfit,
        equippedPalette: typeof parsed.equippedPalette === 'string' ? parsed.equippedPalette : def.equippedPalette,
        unlockedPerks,
        equippedActivePerk: sanitizeActivePerk(parsed.equippedActivePerk, unlockedPerks),
        equippedPassivePerk: sanitizePassivePerk(parsed.equippedPassivePerk, unlockedPerks),
        tutorialSeen: Boolean(parsed.tutorialSeen),
        graphicsQuality: validQuality,
        showFps: Boolean(parsed.showFps),
        customMap: def.customMap,
        savedCustomMaps: [],
        activeCustomMapId: typeof parsed.activeCustomMapId === 'string' ? parsed.activeCustomMapId : null,
      };
      if (parsed.customMapRle) {
        const decoded = decodeBlueprintRle(parsed.customMapRle);
        if (decoded) merged.customMap = decoded;
      }
      if (Array.isArray(parsed.savedCustomMapsRle)) {
        for (const item of parsed.savedCustomMapsRle) {
          if (!item || typeof item !== 'object') continue;
          const decoded = decodeBlueprintRle(item.mapRle);
          if (decoded && typeof item.id === 'string') {
            merged.savedCustomMaps.push({
              id: item.id,
              name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : decoded.name,
              updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
              map: decoded,
            });
          }
        }
      }
      if (merged.savedCustomMaps.length === 0) {
        const migrated: SavedCustomMap = {
          id: 'slot_starter',
          name: merged.customMap.name,
          updatedAt: Date.now(),
          map: cloneBlueprint(merged.customMap),
        };
        merged.savedCustomMaps = [migrated];
        merged.activeCustomMapId = migrated.id;
      } else if (
        !merged.activeCustomMapId ||
        !merged.savedCustomMaps.some((s) => s.id === merged.activeCustomMapId)
      ) {
        merged.activeCustomMapId = merged.savedCustomMaps[0].id;
      }
      return merged;
    }

    // Carry over AP & unlocked gear cleanly from legacy v2 (128x128) or v1 (32x32) saves
    for (const key of LEGACY_KEYS) {
      const legacy = window.localStorage.getItem(key);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        return {
          ...def,
          ap: typeof parsed.ap === 'number' ? parsed.ap : def.ap,
          unlockedOutfits: Array.isArray(parsed.unlockedOutfits) ? parsed.unlockedOutfits : def.unlockedOutfits,
          unlockedPalettes: Array.isArray(parsed.unlockedPalettes) ? parsed.unlockedPalettes : def.unlockedPalettes,
          equippedOutfit: typeof parsed.equippedOutfit === 'string' ? parsed.equippedOutfit : def.equippedOutfit,
          equippedPalette: typeof parsed.equippedPalette === 'string' ? parsed.equippedPalette : def.equippedPalette,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return def;
}

export function saveProgress(prog: ProgressData): void {
  try {
    const payload = {
      ap: prog.ap,
      credits: prog.ap,
      unlockedOutfits: prog.unlockedOutfits,
      unlockedPalettes: prog.unlockedPalettes,
      equippedOutfit: prog.equippedOutfit,
      equippedPalette: prog.equippedPalette,
      unlockedPerks: prog.unlockedPerks,
      equippedActivePerk: prog.equippedActivePerk,
      equippedPassivePerk: prog.equippedPassivePerk,
      tutorialSeen: prog.tutorialSeen,
      graphicsQuality: prog.graphicsQuality ?? 'medium',
      showFps: Boolean(prog.showFps),
      activeCustomMapId: prog.activeCustomMapId,
      customMapRle: encodeBlueprintRle(prog.customMap),
      savedCustomMapsRle: (prog.savedCustomMaps || []).slice(0, 12).map((slot) => ({
        id: slot.id,
        name: slot.name,
        updatedAt: slot.updatedAt,
        mapRle: encodeBlueprintRle(slot.map),
      })),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function validateMapConnectivity(
  tiles: number[][],
  seekerSpawn = DEFAULT_SEEKER_SPAWN,
  hiderSpawn = DEFAULT_HIDER_SPAWN,
): boolean {
  const sx = seekerSpawn.x;
  const sz = seekerSpawn.z;
  const tx = hiderSpawn.x;
  const tz = hiderSpawn.z;
  if (isSolidTile(tiles[sz][sx]) || isSolidTile(tiles[tz][tx])) return false;

  const seen = new Uint8Array(GRID * GRID);
  const queue = new Int32Array(GRID * GRID);
  let head = 0;
  let tail = 0;
  const startKey = sz * GRID + sx;
  seen[startKey] = 1;
  queue[tail++] = startKey;

  while (head < tail) {
    const k = queue[head++];
    const cx = k % GRID;
    const cz = (k - cx) / GRID;
    if (cx === tx && cz === tz) return true;
    for (let i = 0; i < 4; i++) {
      const nx = cx + DIRS[i].dx;
      const nz = cz + DIRS[i].dz;
      if (nx < 1 || nz < 1 || nx >= GRID - 1 || nz >= GRID - 1) continue;
      const nk = nz * GRID + nx;
      if (seen[nk] || isSolidTile(tiles[nz][nx])) continue;
      seen[nk] = 1;
      queue[tail++] = nk;
    }
  }
  return false;
}

// Fast binary-heap 3D-aware (x, z, floor) A* pathfinder supporting Ground (0), F1 Catwalk (1), and Climbable 5F/10F Towers (2..10)
export function findPathAStar(
  tiles: number[][],
  meta: number[][],
  upperTiles: number[][],
  sx: number,
  sz: number,
  sFloor: number,
  gx: number,
  gz: number,
  gFloor = 0,
  maxExpanded = 1400,
  towerDecks?: Map<string, TowerDeckCell[]>,
): PathNode[] {
  const MAX_FLOORS = 11; // Floors 0..10
  const startX = Math.max(1, Math.min(GRID - 2, Math.floor(sx)));
  const startZ = Math.max(1, Math.min(GRID - 2, Math.floor(sz)));
  const goalX = Math.max(1, Math.min(GRID - 2, Math.floor(gx)));
  const goalZ = Math.max(1, Math.min(GRID - 2, Math.floor(gz)));
  const sf = Math.max(0, Math.min(MAX_FLOORS - 1, Math.round(sFloor)));
  const gf = Math.max(0, Math.min(MAX_FLOORS - 1, Math.round(gFloor)));

  if (startX === goalX && startZ === goalZ && sf === gf) return [];
  if (!isFloorWalkableTile(tiles, upperTiles, towerDecks, goalX, goalZ, gf)) return [];

  const LAYER = GRID * GRID;
  const TOTAL = LAYER * MAX_FLOORS;
  const keyOf = (x: number, z: number, f: number) => f * LAYER + z * GRID + x;
  const startK = keyOf(startX, startZ, sf);
  const goalK = keyOf(goalX, goalZ, gf);

  const gScore = new Float32Array(TOTAL);
  gScore.fill(1e9);
  const parent = new Int32Array(TOTAL);
  parent.fill(-1);
  const closed = new Uint8Array(TOTAL);

  const heapKeys: number[] = [startK];
  const heapF: number[] = [Math.abs(goalX - startX) + Math.abs(goalZ - startZ) + Math.abs(sf - gf) * 2.5];
  gScore[startK] = 0;

  const pushHeap = (k: number, f: number) => {
    let i = heapKeys.length;
    heapKeys.push(k);
    heapF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heapKeys[i] = heapKeys[p];
      heapF[i] = heapF[p];
      i = p;
    }
    heapKeys[i] = k;
    heapF[i] = f;
  };

  const popHeap = (): number => {
    const top = heapKeys[0];
    const lastK = heapKeys.pop()!;
    const lastF = heapF.pop()!;
    if (heapKeys.length > 0) {
      let i = 0;
      const n = heapKeys.length;
      while (true) {
        const l = (i << 1) + 1;
        const r = l + 1;
        let sm = i;
        if (l < n && heapF[l] < (sm === i ? lastF : heapF[sm])) sm = l;
        if (r < n && heapF[r] < (sm === i ? lastF : heapF[sm])) sm = r;
        if (sm === i) break;
        heapKeys[i] = heapKeys[sm];
        heapF[i] = heapF[sm];
        i = sm;
      }
      heapKeys[i] = lastK;
      heapF[i] = lastF;
    }
    return top;
  };

  let bestK = startK;
  let bestH = Math.abs(goalX - startX) + Math.abs(goalZ - startZ) + Math.abs(sf - gf) * 3.0;
  let expanded = 0;

  const tryRelax = (fromK: number, nx: number, nz: number, nf: number, stepCost: number) => {
    if (nf < 0 || nf >= MAX_FLOORS) return;
    const nk = keyOf(nx, nz, nf);
    if (closed[nk]) return;
    const ng = gScore[fromK] + stepCost;
    if (ng < gScore[nk]) {
      gScore[nk] = ng;
      parent[nk] = fromK;
      const h = Math.abs(goalX - nx) + Math.abs(goalZ - nz) + Math.abs(nf - gf) * 2.5;
      if (h < bestH) {
        bestH = h;
        bestK = nk;
      }
      pushHeap(nk, ng + h);
    }
  };

  while (heapKeys.length > 0 && expanded < maxExpanded) {
    const cur = popHeap();
    if (closed[cur]) continue;
    closed[cur] = 1;
    expanded++;

    if (cur === goalK) {
      bestK = cur;
      break;
    }

    const cf = Math.floor(cur / LAYER);
    const rem = cur - cf * LAYER;
    const cx = rem % GRID;
    const cz = (rem - cx) / GRID;

    // 1. Horizontal neighbors on same floor `cf`
    for (let i = 0; i < 4; i++) {
      const nx = cx + DIRS[i].dx;
      const nz = cz + DIRS[i].dz;
      if (nx < 1 || nz < 1 || nx >= GRID - 1 || nz >= GRID - 1) continue;

      if (cf === 0) {
        const curGStair = getTowerStairAt(towerDecks, cx, cz, 0);
        if (curGStair && curGStair.stairDir !== undefined) {
          const csd = DIRS[curGStair.stairDir & 3];
          if (nx !== cx - csd.dx || nz !== cz - csd.dz) continue;
        }
        const nt = tiles[nz][nx];
        if (!isSolidTile(nt)) {
          // Ground-level tower staircase (L=0): only step onto it from its foot tile so physics climbs smoothly
          const gStair = getTowerStairAt(towerDecks, nx, nz, 0);
          if (gStair && gStair.stairDir !== undefined) {
            const sd = DIRS[gStair.stairDir & 3];
            if (cx !== nx - sd.dx || cz !== nz - sd.dz) continue;
          }
          const cost = nt === TileType.POND_SHALLOW ? 1.75 : 1.0;
          tryRelax(cur, nx, nz, 0, cost);
        }
      } else {
        if (isFloorWalkableTile(tiles, upperTiles, towerDecks, nx, nz, cf)) {
          tryRelax(cur, nx, nz, cf, 1.0);
        }
      }
    }

    // 2. Ground <-> F1 standard map staircase transitions
    if (cf === 0 && tiles[cz][cx] === TileType.STAIR) {
      const d = DIRS[meta[cz][cx] & 3];
      const tx = cx + d.dx;
      const tz = cz + d.dz;
      if (isFloorWalkableTile(tiles, upperTiles, towerDecks, tx, tz, 1)) {
        tryRelax(cur, tx, tz, 1, 1.35);
      }
    }
    if (cf === 1) {
      const utHere = upperTiles[cz][cx];
      for (let i = 0; i < 4; i++) {
        const nx = cx + DIRS[i].dx;
        const nz = cz + DIRS[i].dz;
        if (nx < 1 || nz < 1 || nx >= GRID - 1 || nz >= GRID - 1) continue;
        if (tiles[nz][nx] === TileType.STAIR) {
          const sd = DIRS[meta[nz][nx] & 3];
          if (nx + sd.dx === cx && nz + sd.dz === cz) {
            tryRelax(cur, nx, nz, 0, 1.35);
          }
        } else if (utHere === UpperTileType.PLATFORM_OPEN && !isSolidTile(tiles[nz][nx])) {
          tryRelax(cur, nx, nz, 0, 1.65);
        }
      }
    }

    // 3. Multi-floor climbable tower stairs (cf -> cf + 1 and cf -> cf - 1)
    const upTowerStair = getTowerStairAt(towerDecks, cx, cz, cf);
    if (upTowerStair && upTowerStair.stairDir !== undefined) {
      const sd = DIRS[upTowerStair.stairDir & 3];
      const tx = cx + sd.dx;
      const tz = cz + sd.dz;
      if (isFloorWalkableTile(tiles, upperTiles, towerDecks, tx, tz, cf + 1)) {
        tryRelax(cur, tx, tz, cf + 1, 1.35);
      }
    }
    if (cf >= 1 && towerDecks) {
      for (let i = 0; i < 4; i++) {
        const nx = cx + DIRS[i].dx;
        const nz = cz + DIRS[i].dz;
        if (nx < 1 || nz < 1 || nx >= GRID - 1 || nz >= GRID - 1) continue;
        const downStair = getTowerStairAt(towerDecks, nx, nz, cf - 1);
        if (downStair && downStair.stairDir !== undefined) {
          const sd = DIRS[downStair.stairDir & 3];
          if (nx + sd.dx === cx && nz + sd.dz === cz) {
            tryRelax(cur, nx, nz, cf - 1, 1.35);
          }
        }
      }
    }
  }

  const targetK = closed[goalK] ? goalK : bestK;
  if (targetK === startK) return [];
  const out: PathNode[] = [];
  let k = targetK;
  while (k !== -1 && k !== startK) {
    const f = Math.floor(k / LAYER);
    const rem = k - f * LAYER;
    const x = rem % GRID;
    const z = (rem - x) / GRID;
    out.push({ x: x + 0.5, z: z + 0.5, floor: f });
    k = parent[k];
  }
  out.reverse();
  return out;
}

export function nearestAdjacentWalkable(
  tiles: number[][],
  tx: number,
  tz: number,
  fromX: number,
  fromZ: number,
): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null;
  let bestD = Infinity;
  for (let i = 0; i < 4; i++) {
    const nx = tx + DIRS[i].dx;
    const nz = tz + DIRS[i].dz;
    if (nx < 1 || nz < 1 || nx >= GRID - 1 || nz >= GRID - 1) continue;
    if (isSolidTile(tiles[nz][nx])) continue;
    const d = Math.hypot(nx + 0.5 - fromX, nz + 0.5 - fromZ);
    if (d < bestD) {
      bestD = d;
      best = { x: nx, z: nz };
    }
  }
  return best;
}
