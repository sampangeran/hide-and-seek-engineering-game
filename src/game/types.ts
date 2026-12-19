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
    summary: '1.0× AI · Easy · Standard Sight · +100 CR Win',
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
    summary: '1.5× AI · Medium · Wide Sight · +175 CR Win',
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
    summary: '2.0× AI · Hard · Long Sight · +275 CR Win',
  },
};

export type ActivePerkId =
  | 'adrenaline_overdrive'
  | 'acoustic_shroud'
  | 'decoy_flare'
  | 'turbo_vent_surge';

export type PassivePerkId =
  | 'kinetic_recovery'
  | 'insulated_boots'
  | 'extended_xray'
  | 'grip_lock_treads'
  | 'telemetry_booster';

export type PerkId = ActivePerkId | PassivePerkId;

export interface PerkSpec {
  id: PerkId;
  slot: 'active' | 'passive';
  name: string;
  shortLabel: string;
  cost: number;
  roleTag: 'hider' | 'seeker' | 'universal';
  cooldown?: number;
  duration?: number;
  accent: string;
  desc: string;
  effects: string[];
}

export const ACTIVE_PERKS: PerkSpec[] = [
  {
    id: 'adrenaline_overdrive',
    slot: 'active',
    name: 'Adrenaline Overdrive',
    shortLabel: 'Speed Burst',
    cost: 0,
    roleTag: 'universal',
    cooldown: 35,
    duration: 4.5,
    accent: '#f5a623',
    desc: 'Trigger a rapid movement surge and instant stamina kick to break sightlines or close distance.',
    effects: ['+35% run speed for 4.5s', '+35 instant stamina restore', '35s cooldown · Starter Free'],
  },
  {
    id: 'acoustic_shroud',
    slot: 'active',
    name: 'Acoustic Shroud',
    shortLabel: 'Noise Dampener',
    cost: 120,
    roleTag: 'hider',
    cooldown: 30,
    duration: 7.0,
    accent: '#5ce1e6',
    desc: 'Engage an active sound-canceling collar that silences sprint footsteps and gas-cloud coughs.',
    effects: ['-70% footstep ripple radius for 7s', 'Mutes toxic gas cough alerts', '30s cooldown'],
  },
  {
    id: 'decoy_flare',
    slot: 'active',
    name: 'Decoy Flare',
    shortLabel: 'Decoy Flare',
    cost: 140,
    roleTag: 'universal',
    cooldown: 38,
    duration: 9.0,
    accent: '#ff6b4a',
    desc: 'Deploy a blazing thermal/acoustic plant flare that lures the AI Seeker and projects false pings.',
    effects: ['Emits lure pulses for 9s', 'Draws AI Seeker toward flare tile', '38s cooldown'],
  },
  {
    id: 'turbo_vent_surge',
    slot: 'active',
    name: 'Turbo Vent Surge',
    shortLabel: 'Turbo Vent',
    cost: 150,
    roleTag: 'hider',
    cooldown: 32,
    duration: 10.5,
    accent: '#a7f3d0',
    desc: 'Remotely overpressurize nearby relief valves or steam vents for extended dense steam cover.',
    effects: ['Triggers nearest valve/vent within 10m', '+50% steam duration & -35% valve CD', '32s cooldown'],
  },
];

export const PASSIVE_PERKS: PerkSpec[] = [
  {
    id: 'kinetic_recovery',
    slot: 'passive',
    name: 'Kinetic Recovery',
    shortLabel: 'Stamina Regen',
    cost: 0,
    roleTag: 'universal',
    accent: '#39e58c',
    desc: 'High-efficiency breath harness that accelerates stamina recovery and lowers sprint fatigue.',
    effects: ['+35% stamina recovery rate', '-20% sprint stamina drain', 'Always active · Starter Free'],
  },
  {
    id: 'insulated_boots',
    slot: 'passive',
    name: 'Insulated Boots',
    shortLabel: 'Insulated Boots',
    cost: 120,
    roleTag: 'universal',
    accent: '#38bdf8',
    desc: 'Thermal-sealed steel-toe boots impervious to cryo frost, shallow pond drag, and vessel chill.',
    effects: ['Immune to Cryo-Rack & shallow pond slow', 'Suppresses wet splash ripples & +50% cold hide time', 'Halves Toxic Gas movement drag'],
  },
  {
    id: 'extended_xray',
    slot: 'passive',
    name: 'Extended X-Ray Array',
    shortLabel: 'Extended X-Ray',
    cost: 150,
    roleTag: 'universal',
    accent: '#c084fc',
    desc: 'Amplified thermal/RF optics boosting Seeker X-Ray pulses and Hider danger/SCADA telemetry.',
    effects: ['Seeker: +4.5m Thermal Pulse & 6s CD', 'Hider: +40% SCADA/danger reveal range', 'Always active'],
  },
  {
    id: 'grip_lock_treads',
    slot: 'passive',
    name: 'Grip-Lock Treads',
    shortLabel: 'Grip Treads',
    cost: 130,
    roleTag: 'universal',
    accent: '#facc15',
    desc: 'High-traction industrial treads that neutralize conveyor counter-drag and speed vessel knocks.',
    effects: ['Immune to opposing conveyor belt push', 'Faster empty-vessel knock recovery', 'Crisper jump momentum'],
  },
  {
    id: 'telemetry_booster',
    slot: 'passive',
    name: 'Shift Telemetry Booster',
    shortLabel: '+25% Credits',
    cost: 200,
    roleTag: 'universal',
    accent: '#f5a623',
    desc: 'Encrypted HSE data logger that certifies every second and tag for bonus shift Credits.',
    effects: ['+25% Credits earned every shift', 'Stacks with win & difficulty payouts', 'Always active'],
  },
];

export const ALL_PERKS: PerkSpec[] = [...ACTIVE_PERKS, ...PASSIVE_PERKS];

export const DEFAULT_UNLOCKED_PERKS: PerkId[] = ['adrenaline_overdrive', 'kinetic_recovery'];

export function getActivePerkSpec(id: ActivePerkId): PerkSpec {
  return ACTIVE_PERKS.find((p) => p.id === id) ?? ACTIVE_PERKS[0];
}

export function getPassivePerkSpec(id: PassivePerkId): PerkSpec {
  return PASSIVE_PERKS.find((p) => p.id === id) ?? PASSIVE_PERKS[0];
}

export type ShiftEventType = 'toxic_gas' | 'steam_blowout' | 'power_brownout';
export type ShiftEventPhase = 'idle' | 'warning' | 'active';

export interface ShiftEventState {
  phase: ShiftEventPhase;
  type: ShiftEventType | null;
  timer: number;
  duration: number;
  nextCooldown: number;
  centerX: number;
  centerZ: number;
  radius: number;
  sectorName: string;
  coughAccum: number;
  eventCount: number;
  lastType: ShiftEventType | null;
}

export interface DecoyFlareState {
  id: number;
  x: number;
  y: number;
  z: number;
  floor: number;
  timer: number;
  maxTimer: number;
  pulseAccum: number;
  ownerRole: Role;
}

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

export interface SavedCustomMap {
  id: string;
  name: string;
  updatedAt: number;
  map: MapBlueprint;
}

export type EditorDragPayload =
  | { kind: 'ground'; tile: TileType; label: string }
  | { kind: 'upper'; upperTile: UpperTileType; label: string }
  | { kind: 'spawn'; role: Role; label: string };

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GraphicsPresetSpec {
  id: GraphicsQuality;
  label: string;
  shortLabel: string;
  maxDpr: number;
  shadows: boolean;
  shadowMapSize: number;
  shadowSnapMeters: number;
  maxParticles: number;
  gasLobeCount: number;
  animCullDistSq: number;
  fovRaysPlayer: number;
  fovRaysAi: number;
  desc: string;
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPresetSpec> = {
  low: {
    id: 'low',
    label: 'Low (Max FPS)',
    shortLabel: 'LOW',
    maxDpr: 1.0,
    shadows: false,
    shadowMapSize: 512,
    shadowSnapMeters: 4.0,
    maxParticles: 64,
    gasLobeCount: 4,
    animCullDistSq: 36 * 36,
    fovRaysPlayer: 26,
    fovRaysAi: 20,
    desc: '1x scale · Shadows off · Light particles',
  },
  medium: {
    id: 'medium',
    label: 'Medium (Balanced)',
    shortLabel: 'MED',
    maxDpr: 1.35,
    shadows: true,
    shadowMapSize: 1024,
    shadowSnapMeters: 2.0,
    maxParticles: 140,
    gasLobeCount: 8,
    animCullDistSq: 48 * 48,
    fovRaysPlayer: 36,
    fovRaysAi: 28,
    desc: '1.35x scale · 1024px shadows · Balanced FX',
  },
  high: {
    id: 'high',
    label: 'High (Full Visuals)',
    shortLabel: 'HIGH',
    maxDpr: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    shadowSnapMeters: 1.0,
    maxParticles: 240,
    gasLobeCount: 12,
    animCullDistSq: 60 * 60,
    fovRaysPlayer: 48,
    fovRaysAi: 36,
    desc: 'Up to 2x Retina · 2048px soft shadows · Max FX',
  },
};

export interface PerfStats {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
}

export interface ProgressData {
  ap: number; // Unified Shift Credits (CR), kept as `ap` for backwards save compatibility
  unlockedOutfits: string[];
  unlockedPalettes: string[];
  equippedOutfit: string;
  equippedPalette: string;
  unlockedPerks: PerkId[];
  equippedActivePerk: ActivePerkId;
  equippedPassivePerk: PassivePerkId;
  tutorialSeen: boolean;
  graphicsQuality?: GraphicsQuality;
  showFps?: boolean;
  customMap: MapBlueprint;
  savedCustomMaps: SavedCustomMap[];
  activeCustomMapId: string | null;
}

export interface ShiftConfig {
  mapId: MapId;
  role: Role;
  diff: DifficultyId;
  camRot: number; // 0..3 for Editor overhead 90-deg orbit
  cameraMode: CameraMode;
  crtOn: boolean;
  shiftEvents: boolean;
  graphicsQuality?: GraphicsQuality;
  showFps?: boolean;
  activePerk: ActivePerkId;
  passivePerk: PassivePerkId;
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
  activePerkTimer: number;
  activePerkCooldown: number;
  inGasCloud: boolean;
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
  perksUsed: number;
  eventsSurvived: number;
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
  shiftEvent: ShiftEventState;
  decoyFlares: DecoyFlareState[];
  nextFlareId: number;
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
  activePerkId: ActivePerkId;
  activePerkName: string;
  activePerkShort: string;
  activePerkTimer: number;
  activePerkDuration: number;
  activePerkCd: number;
  activePerkReady: boolean;
  passivePerkId: PassivePerkId;
  passivePerkName: string;
  passivePerkShort: string;
  eventPhase: ShiftEventPhase;
  eventType: ShiftEventType | null;
  eventTimer: number;
  eventSector: string;
  inToxicGas: boolean;
  inSteamBlowout: boolean;
  inPowerBrownout: boolean;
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
  survivalSeconds: number;
  tagsScored: number;
  stats: ShiftStats;
  fromEditor: boolean;
}
