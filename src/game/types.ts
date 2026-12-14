export const GRID = 64;
export const CHUNK_SIZE = 32;
export const CHUNKS_PER_SIDE = GRID / CHUNK_SIZE; // 2x2 spatial chunks
export const FLOOR_HEIGHT = 2.6; // World Y height of Floor 1 Elevated Catwalks
export const SHIFT_DURATION = 150.0; // 2.5 minutes (02:30)
export const GRACE_DURATION = 10.0; // 10-second opening scatter grace period
export const THERMAL_PULSE_RADIUS = 9.5; // Scaled for 64x64 process campus
export const SPOT_LOCK_DURATION = 5.0; // 5-second visual lock-on before Alert rises on unrevealed Hiders
export const STUN_COOLDOWN = 120.0; // 2-minute Hider stun cooldown
export const STUN_DURATION = 3.5; // 3.5-second full Seeker stun
export const STUN_RANGE = 3.5; // 3.5m close-range stun radius
export const ENDGAME_BOOST_TIME = 30.0; // Final 30 seconds Seeker speed boost window
export const ENDGAME_REVEAL_DURATION = 5.0; // 5-second minimap reveal of all alive Hiders at 00:30
export const SAME_HEIGHT_TOLERANCE = 0.55; // Max vertical delta (m) considered same height for tagging & horizontal sight

export enum TileType {
  FLOOR = 0,
  WALL = 1,
  REACTOR = 2,
  CRYO_RACK = 3,
  COLUMN = 4,
  STEAM_VENT = 5,
  VALVE = 6,
  CONVEYOR = 7,
  CIP_ZONE = 8,
  CHILLER = 9,
  SILO = 10,
  ABSORBER = 11,
  PUMP = 12,
  DRUM = 13,
  MIXER = 14,
  CRYSTALLIZER = 15,
  PIPE_BRIDGE = 16,
  CONTROLLER = 17,
  INSTRUMENT = 18,
  ROAD = 19,
  ASSEMBLY_ZONE = 20,
  POND_SHALLOW = 21,
  POND_DEEP = 22,
  STAIR = 23,
  SIGN_HAZARD = 24,
  SIGN_ASSEMBLY = 25,
  SAFETY_SHOWER = 26,
  FIRE_HYDRANT = 27,
  WIND_SOCK = 28,
  BOLLARD = 29,
  LIGHT_POST = 30,
  GRASS = 31,
  FENCE = 32,
  HAY_BALE = 33,
  ELECTROLYZER = 34,
  FURNACE = 35,
  BARN_WALL = 36,
  COFFEE_SACK = 37,
  ROASTER_TRAY = 38,
  WIND_TURBINE = 39,
  SOLAR_PANEL = 40,
  COLUMN_5F = 41,
  COLUMN_10F = 42,
  FLARE_STACK = 43,
  BARREL_PALLET = 44,
  WELLHEAD_SKID = 45,
  NOODLE_CRATE = 46,
  SPICE_HOPPER = 47,
  MILK_CHURN = 48,
  FARM_TRACTOR = 49,
}

export enum UpperTileType {
  EMPTY = 0,
  PLATFORM = 1, // Grated steel catwalk with auto yellow safety railings on open edges
  PLATFORM_OPEN = 2, // Grated steel catwalk jump-off deck (no railings, drop to ground)
  UPPER_CONTROLLER = 3, // Elevated PLC/DCS panel on catwalk
  UPPER_VALVE = 4, // Elevated control/relief valve on catwalk
  UPPER_SIGN = 5, // Elevated hazard sign on catwalk
}

export type MapId = 'chem' | 'ammonia' | 'petrochem' | 'food' | 'noodle' | 'dairy' | 'custom';
export type MapStyle = 'chem' | 'ammonia' | 'food' | 'dairy';
export type Role = 'hider' | 'seeker';
export type DifficultyId = 'trainee' | 'operator' | 'chief';
export type CameraMode = 'third' | 'first';
export type GameState = 'WELCOME' | 'SETUP' | 'LOCKER' | 'EDITOR' | 'PLAYING' | 'PAUSED' | 'REPORT';

export interface DirSpec {
  id: number;
  name: string;
  dx: number;
  dz: number;
  arrow: string;
}

export const DIRS: DirSpec[] = [
  { id: 0, name: 'N', dx: 0, dz: -1, arrow: '↑' },
  { id: 1, name: 'E', dx: 1, dz: 0, arrow: '→' },
  { id: 2, name: 'S', dx: 0, dz: 1, arrow: '↓' },
  { id: 3, name: 'W', dx: -1, dz: 0, arrow: '←' },
];

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  tierTag: 'Easy' | 'Medium' | 'Hard';
  aiLevel: number;
  aiSpeed: number;
  fovRange: number;
  fovHalfAngle: number;
  fillRate: number;
  decayRate: number;
  winAP: number;
  summary: string;
}

export const DIFFS: Record<DifficultyId, DifficultyConfig> = {
  trainee: {
    id: 'trainee',
    label: 'Trainee',
    tierTag: 'Easy',
    aiLevel: 1.0,
    aiSpeed: 1.0,
    fovRange: 11.5,
    fovHalfAngle: (37 * Math.PI) / 180,
    fillRate: 13.5,
    decayRate: 4.5,
    winAP: 100,
    summary: '1.0× AI · Easy · Standard Sight · +100 AP Win',
  },
  operator: {
    id: 'operator',
    label: 'Operator',
    tierTag: 'Medium',
    aiLevel: 1.5,
    aiSpeed: 1.08,
    fovRange: 14.0,
    fovHalfAngle: (42 * Math.PI) / 180,
    fillRate: 17.5,
    decayRate: 2.8,
    winAP: 175,
    summary: '1.5× AI · Medium · Wide Sight · +175 AP Win',
  },
  chief: {
    id: 'chief',
    label: 'Chief Inspector',
    tierTag: 'Hard',
    aiLevel: 2.0,
    aiSpeed: 1.16,
    fovRange: 16.5,
    fovHalfAngle: (47 * Math.PI) / 180,
    fillRate: 22,
    decayRate: 1.5,
    winAP: 275,
    summary: '2.0× AI · Hard · Long Sight · +275 AP Win',
  },
};

export interface OutfitSpec {
  id: string;
  name: string;
  cost: number;
  desc: string;
}

export const OUTFITS: OutfitSpec[] = [
  { id: 'standard', name: 'Process Coveralls', cost: 0, desc: 'Hard hat & utility jumpsuit' },
  { id: 'cryo', name: 'Cryo Thermal Parka', cost: 100, desc: 'Insulated fur hood & frost goggles' },
  { id: 'farmer', name: 'Dairy Farmer Overalls', cost: 150, desc: 'Straw sunhat, denim overalls & work boots' },
  { id: 'chef', name: 'Noodle Chef Apron', cost: 175, desc: 'Tall white toque hat & sanitary kitchen apron' },
  { id: 'hazmat', name: 'Hazmat Containment', cost: 200, desc: 'Sealed dome & twin oxygen tanks' },
  { id: 'solar', name: 'Green Solar Tech', cost: 250, desc: 'PV solar-panel backpack & aero-visor helmet' },
  { id: 'cleanroom', name: 'Cleanroom Bio-Rig', cost: 300, desc: 'Sterile hood & glowing optic visor' },
  { id: 'firerig', name: 'Petrochem Fire-Rig', cost: 375, desc: 'Aluminized proximity suit, gold visor & SCBA pack' },
  { id: 'chief', name: 'Chief Inspector Trench', cost: 450, desc: 'Beacon helmet & armored shoulders' },
];

export interface PaletteSpec {
  id: string;
  name: string;
  cost: number;
  main: string;
  shade: string;
  trim: string;
  visor: string;
}

export const PALETTES: PaletteSpec[] = [
  { id: 'amber', name: 'Hazard Amber', cost: 0, main: '#e89a25', shade: '#9c6010', trim: '#384b5e', visor: '#5ce1e6' },
  { id: 'emerald', name: 'Phosphor Emerald', cost: 75, main: '#2fd17e', shade: '#187a48', trim: '#253442', visor: '#e8ff9c' },
  { id: 'holstein', name: 'Holstein Dairy', cost: 90, main: '#edf2f7', shade: '#2c3540', trim: '#c93b3b', visor: '#5cc8ff' },
  { id: 'hydrogen', name: 'Green Hydrogen', cost: 110, main: '#34d399', shade: '#14532d', trim: '#22d3ee', visor: '#a7f3d0' },
  { id: 'cyan', name: 'Cryo Nitrogen', cost: 125, main: '#46cad4', shade: '#1f7a85', trim: '#29384a', visor: '#ffffff' },
  { id: 'ramen', name: 'Golden Ramen', cost: 140, main: '#f2b632', shade: '#7c4a1d', trim: '#d93829', visor: '#fff3c4' },
  { id: 'crimson', name: 'Oxide Crimson', cost: 175, main: '#e0484c', shade: '#8c2023', trim: '#2e3945', visor: '#ffd166' },
  { id: 'cobalt', name: 'Petrochem Cobalt', cost: 200, main: '#2b6cb0', shade: '#1a365d', trim: '#ed8936', visor: '#63e6be' },
  { id: 'titanium', name: 'Cleanroom White', cost: 250, main: '#d5e0ea', shade: '#8599ad', trim: '#34485c', visor: '#39e58c' },
  { id: 'aluminized', name: 'Aluminized Silver', cost: 280, main: '#cbd5e1', shade: '#64748b', trim: '#facc15', visor: '#fde047' },
  { id: 'midnight', name: 'Graphite & Gold', cost: 350, main: '#394654', shade: '#1f2833', trim: '#f5a623', visor: '#ff6b6b' },
  { id: 'biohazard', name: 'Neon Bio-Hazard', cost: 400, main: '#a3e635', shade: '#1e293b', trim: '#8b5cf6', visor: '#fbbf24' },
];

export interface MapBlueprint {
  tiles: number[][];
  meta: number[][];
  upperTiles: number[][];
  upperMeta: number[][];
  style: MapStyle;
  name: string;
  seekerSpawn: { x: number; z: number };
  hiderSpawn: { x: number; z: number };
}

export interface ProgressData {
  ap: number;
  unlockedOutfits: string[];
  unlockedPalettes: string[];
  equippedOutfit: string;
  equippedPalette: string;
  tutorialSeen: boolean;
  customMap: MapBlueprint;
}

export interface ShiftConfig {
  mapId: MapId;
  role: Role;
  diff: DifficultyId;
  camRot: number; // 0..3 for Editor overhead 90-deg orbit
  cameraMode: CameraMode;
  crtOn: boolean;
}

export interface SteamVentState {
  x: number;
  z: number;
  phase: number;
  active: boolean;
}

export interface ValveState {
  x: number;
  z: number;
  floor: 0 | 1;
  activeTimer: number;
  cooldown: number;
}

export interface CipZoneState {
  x: number;
  z: number;
  phase: number;
  active: boolean;
  wetTimer: number;
  wasActive: boolean;
}

export interface VesselState {
  x: number;
  z: number;
  type: TileType;
  occupant: Entity | null;
  defrostTimer: number;
  knockFlash: number;
}

export interface ControllerState {
  x: number;
  z: number;
  floor: 0 | 1;
  activeTimer: number;
  cooldown: number;
  mode: 'idle' | 'decoy' | 'scan';
}

export interface PendingAction {
  type: 'hide' | 'valve' | 'knock' | 'controller';
  tx: number;
  tz: number;
  floor?: 0 | 1;
}

export interface PathNode {
  x: number;
  z: number;
  floor: number;
}

export interface TowerDeckCell {
  floor: number; // 0..(maxFloor-1) for stair base; 1..maxFloor for walkable deck landing
  kind: 'deck' | 'stair';
  stairDir?: number; // DIRS index (0=N, 1=E, 2=S, 3=W) ascending from `floor` to `floor + 1`
  colX: number;
  colZ: number;
  maxFloor: number;
}

export interface Entity {
  id: string;
  name: string;
  role: Role;
  isPlayer: boolean;
  eliminated: boolean;
  outfitId: string;
  palette: PaletteSpec;
  x: number;
  y: number; // Vertical world elevation (0 = Ground, 2.6 = F1 Catwalk, up to 26.0 = F10 Tower)
  z: number;
  vy: number;
  floor: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  fallStartY: number;
  inWater: boolean;
  facing: number; // yaw angle in world XZ (atan2(dz, dx))
  lookPitch: number; // vertical gaze pitch in radians (0 = level, +up, -down)
  stamina: number;
  stamDelay: number;
  sprinting: boolean;
  sprintPath: boolean;
  path: PathNode[];
  pendingAction: PendingAction | null;
  pursueTarget: Entity | null;
  hiddenVessel: VesselState | null;
  adrenalineTimer: number;
  immuneTimer: number;
  chilledTimer: number;
  shiverMeter: number;
  thermalRevealTimer: number;
  revealedTimer: number;
  knockCooldown: number;
  pulseCooldown: number;
  stunCooldown: number;
  stunTimer: number;
  inFovPrev: boolean;
  stepAccum: number;
  walkAnim: number;
  alertBadge: string;
  badgeTimer: number;
  aiState: string;
  aiTimer: number;
  investigatePos: { x: number; z: number; floor?: number } | null;
  investigateTimer: number;
  knockQueue: Array<{ x: number; z: number }>;
  aiTargetHider: Entity | null;
  lastTargetX: number;
  lastTargetZ: number;
  lastTargetVx: number;
  lastTargetVz: number;
  aiScanTimer: number;
  checkedVesselTimes: Record<string, number>;
}

export interface RippleFX {
  x: number;
  y: number;
  z: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface PulseFX {
  x: number;
  y: number;
  z: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
}

export interface ParticleFX {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloaterFX {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShiftStats {
  flushes: number;
  eliminations: number;
  stunsLanded: number;
  thermalPings: number;
  valvesPulled: number;
  spottedEntries: number;
  timeHidden: number;
  shiftElapsed: number;
  detectedCount: number;
}

export interface WorldState {
  mapId: MapId;
  style: MapStyle;
  name: string;
  tiles: number[][];
  meta: number[][];
  upperTiles: number[][];
  upperMeta: number[][];
  seekerSpawn: { x: number; z: number };
  hiderSpawn: { x: number; z: number };
  vents: SteamVentState[];
  valves: ValveState[];
  controllers: ControllerState[];
  cips: CipZoneState[];
  vessels: VesselState[];
  reactors: VesselState[];
  heatSources: Array<{ x: number; z: number }>;
  humSources: Array<{ x: number; z: number }>;
  towerDecks: Map<string, TowerDeckCell[]>;
  sectorVisitTime: number[];
  waypoints: PathNode[];
  shiftTimer: number;
  graceTimer: number;
  meter: number;
  peakMeter: number;
  spotLockTimer: number;
  spotLockActive: boolean;
  spotLockRate: number;
  spotLockTickAccum: number;
  revealedInFov: boolean;
  spectateTargetId: string | null;
  warningTriggered: boolean;
  endgameRevealTimer: number;
  hitstop: number;
  shake: number;
  seeker: Entity | null;
  hiders: Entity[];
  ripples: RippleFX[];
  particles: ParticleFX[];
  pulses: PulseFX[];
  floaters: FloaterFX[];
  fovPoly: Array<{ x: number; z: number }>;
  stats: ShiftStats;
}

export interface HudSnapshot {
  shiftTimer: number;
  graceTimer: number;
  meter: number;
  stamina: number;
  cameraMode: CameraMode;
  thirdZoomDist: number;
  playerFloor: number;
  airborne: boolean;
  inWater: boolean;
  pointerLocked: boolean;
  isHidden: boolean;
  hiddenInChiller: boolean;
  coldVesselName: string;
  shiverFrac: number;
  interactLabel: string;
  interactReady: boolean;
  interactDisabled: boolean;
  sprintingNow: boolean;
  pulseCd: number;
  pulseReady: boolean;
  stunCd: number;
  stunReady: boolean;
  stunInRange: boolean;
  seekerDist: number;
  seekerStunTimer: number;
  endgameRevealTimer: number;
  knockCd: number;
  hoverTag: string;
  hoverCoord: string;
  statusTags: string[];
  zoneLabel: string;
  spotLockFrac: number;
  spotLockSeconds: number;
  spotLockActive: boolean;
  spotLockRate: number;
  spotLocked: boolean;
  revealedInFov: boolean;
  aliveHiders: number;
  totalHiders: number;
  playerEliminated: boolean;
  spectatingName: string;
  canTakeControl: boolean;
}

export interface ReportData {
  playerWon: boolean;
  role: Role;
  mapName: string;
  diffLabel: string;
  apEarned: number;
  apParts: string[];
  totalAp: number;
  peakMeter: number;
  stats: ShiftStats;
  fromEditor: boolean;
}
