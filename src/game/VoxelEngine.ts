import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SFX } from './audio';
import {
  cloneBlueprint,
  DEFAULT_HIDER_SPAWN,
  DEFAULT_SEEKER_SPAWN,
  getColdVesselLimits,
  getGroundObstacleTop,
  getZoneLabel,
  hasUpperDeck,
  isColdVessel,
  isHidingVessel,
  isSolidTile,
  isSpawnProtected,
  isTallThroughUpper,
  isUpperSolidFixture,
  isWaterDeep,
  isWaterShallow,
  validateMapConnectivity,
} from './maps';
import {
  calculateShiftCredits,
  createWorld,
  cycleSpectateTarget,
  exitVessel,
  getAliveHiders,
  getCipAt,
  getContextInteraction,
  getControllerAt,
  getPlayerEntity,
  getSpectateTarget,
  getValveAt,
  getVentAt,
  getVesselAt,
  isAcousticHumMasked,
  isPointInToxicGas,
  isPowerBrownoutActive,
  isSteamBlowoutActive,
  isThermalMasked,
  isTileMisted,
  requestEntityJump,
  SeekerCameraSight,
  spawnShiftEntities,
  stepSimulation,
  takeOverSpectatedTeammate,
  triggerActivePerk,
  triggerHiderStun,
  triggerThermalPulse,
  tryEnterVessel,
  tryKnockVessel,
  tryPullValve,
  tryTriggerController,
  updateVisualFX,
  updateWorldHazards,
} from './simulation';
import { createVoxelTextures, VoxelTextureSet } from './textures';
import {
  CameraMode,
  CHUNK_SIZE,
  CHUNKS_PER_SIDE,
  DIFFS,
  EditorDragPayload,
  Entity,
  FLOOR_HEIGHT,
  GameState,
  getActivePerkSpec,
  getPassivePerkSpec,
  GRAPHICS_PRESETS,
  GraphicsQuality,
  GRID,
  HudSnapshot,
  MapBlueprint,
  MapId,
  PALETTES,
  PerfStats,
  ProgressData,
  ReportData,
  Role,
  ShiftConfig,
  SPOT_LOCK_DURATION,
  STUN_DURATION,
  STUN_RANGE,
  TileType,
  UpperTileType,
  WorldState,
} from './types';
import {
  batchStaticUnitBoxes,
  buildChunkStaticLayer,
  buildEquipmentRig,
  buildOutdoorYard,
  buildPipeBridgeRig,
  buildUpperFixtureRig,
  buildVoxelCharacter,
  buildVoxelCow,
  CharacterRig,
  ChunkSharedMaterials,
  CowRig,
  createChunkSharedMaterials,
  EquipmentRig,
  getBadgeTexture,
  MAP_ENV_PROFILES,
  MapEnvTheme,
  resolveMapEnvTheme,
} from './voxelModels';

// Pre-allocated scratch math helpers (zero GC inside animation tick)
const _v3a = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _dummyObj = new THREE.Object3D();
const _tmpCol = new THREE.Color();
const _brownoutBgCol = new THREE.Color(0x0b121b);
const MAX_FOV_TRIANGLES = 128;

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onPerfUpdate?: (perf: PerfStats) => void;
  onShiftFinish: (report: ReportData) => void;
  onGameStateRequest: (next: GameState) => void;
  onEditorValidation: (valid: boolean) => void;
  onProgressMutated: () => void;
}

interface DynamicFloorVisual {
  padMesh?: THREE.Mesh;
  steamMesh?: THREE.Mesh;
  cipMistMesh?: THREE.Mesh;
  tx: number;
  tz: number;
  floor: 0 | 1;
  type: TileType;
}

interface DynamicEntityVisual {
  rig: CharacterRig;
  badgeSprite: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
}

interface MapChunk {
  cx: number;
  cz: number;
  group: THREE.Group;
  equipRigs: EquipmentRig[];
  dynamicFloors: DynamicFloorVisual[];
  vesselBadges: Array<{ key: string; sprite: THREE.Sprite }>;
}

interface PipeBridgeMatSet {
  steel: THREE.MeshStandardMaterial;
  pipeA: THREE.MeshStandardMaterial;
  pipeB: THREE.MeshStandardMaterial;
  pipeC: THREE.MeshStandardMaterial;
  flange: THREE.MeshStandardMaterial;
}

interface AmbientCow {
  rig: CowRig;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  yaw: number;
  state: 'graze' | 'walk';
  timer: number;
  walkPhase: number;
  tailPhase: number;
}

export class VoxelEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private sunOffset: [number, number, number] = [34, 42, 26];
  private tex: VoxelTextureSet;
  private tiledChemFloor: THREE.CanvasTexture;
  private tiledAmmoniaFloor: THREE.CanvasTexture;
  private tiledFoodFloor: THREE.CanvasTexture;
  private tiledDairyFloor: THREE.CanvasTexture;
  private currentEnvTheme: MapEnvTheme | null = null;
  private outdoorYardGroup: THREE.Group | null = null;
  private cloudsGroup: THREE.Group;
  private turbineRotors: THREE.Group[] = [];
  private flareMeshes: THREE.Mesh[] = [];

  // Shared long-lived materials & geometries (never disposed during per-chunk rebuilds!)
  private chunkSharedMats: ChunkSharedMaterials;
  private sharedTileGeo: THREE.PlaneGeometry;
  private sharedBeltGeo: THREE.BoxGeometry;
  private sharedSteamGeo: THREE.BoxGeometry;
  private sharedUpperSteamGeo: THREE.BoxGeometry;
  private sharedNozzleGeo: THREE.BoxGeometry;
  private sharedCipMistGeo: THREE.BoxGeometry;
  private sharedSteamMat: THREE.MeshStandardMaterial;
  private sharedValveSteamMat: THREE.MeshStandardMaterial;
  private sharedCipMistMat: THREE.MeshStandardMaterial;
  private sharedCipDryMat: THREE.MeshStandardMaterial;
  private sharedCipWetMat: THREE.MeshStandardMaterial;
  private sharedNozzleMat: THREE.MeshStandardMaterial;
  private sharedVentFloorMat: THREE.MeshStandardMaterial;
  private sharedCryoMat: THREE.MeshStandardMaterial;
  private sharedConveyorMat: THREE.MeshStandardMaterial;
  private sharedControlMat: THREE.MeshStandardMaterial;
  private sharedScatterMat: THREE.MeshStandardMaterial;
  private sharedAuraMat: THREE.MeshBasicMaterial;
  private pipeBridgeMatsChem: PipeBridgeMatSet;
  private pipeBridgeMatsAmmonia: PipeBridgeMatSet;
  private pipeBridgeMatsFood: PipeBridgeMatSet;
  private pipeBridgeMatsDairy: PipeBridgeMatSet;
  private protectedMaterials = new Set<THREE.Material>();
  private protectedGeos = new Set<THREE.BufferGeometry>();

  // Base floor slab mesh
  private baseFloorMesh: THREE.Mesh;
  private baseFloorMat: THREE.MeshStandardMaterial;

  // Groups for clean world rebuilds
  private mapGroup = new THREE.Group();
  private chunkGrid: Array<Array<MapChunk | null>> = [];
  private ambientCowGroup = new THREE.Group();
  private ambientCows: AmbientCow[] = [];
  private entityGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private lockerGroup = new THREE.Group();

  // Live visual indices (aggregated across all chunks)
  private dynamicFloors: DynamicFloorVisual[] = [];
  private equipRigs: EquipmentRig[] = [];
  private entityVisuals = new Map<string, DynamicEntityVisual>();
  private vesselBadges = new Map<string, THREE.Sprite>();
  private fovMesh: THREE.Mesh;
  private fovPositions: Float32Array;
  private fovPosAttr: THREE.BufferAttribute;
  private editorGhost: THREE.Mesh;
  private rippleMeshes: THREE.Mesh[] = [];
  private pulseRingMesh: THREE.Mesh;
  private pulseDomeMesh: THREE.Mesh;
  private particleMesh: THREE.InstancedMesh;
  private floaterSprites = new Map<number, THREE.Sprite>();
  private toxicGasGroup: THREE.Group;
  private toxicGasRingMesh: THREE.Mesh;
  private toxicGasCloudGroup: THREE.Group;
  private toxicGasLobes: THREE.Mesh[] = [];
  private brownoutSeekerLight: THREE.PointLight;
  private brownoutFade = 0;
  private flareMeshes3D = new Map<number, THREE.Group>();
  private editorSpawnSeekerBeacon: THREE.Group;
  private editorSpawnHiderBeacon: THREE.Group;

  // Zero-GC scratch pools, shadow focus cache, editor dirty-chunk queue & FPS telemetry
  private graphicsQuality: GraphicsQuality = 'medium';
  private lastSunSnapX = NaN;
  private lastSunSnapZ = NaN;
  private lastEditorHoverCoord = '';
  private dirtyEditorChunks = new Set<string>();
  private editorSyncTimer: number | null = null;
  private lastDragPreviewMs = 0;
  private scratchAllEnts: Entity[] = [];
  private scratchActiveFloaterIds = new Set<number>();
  private scratchActiveFlareIds = new Set<number>();
  private perfFrameCount = 0;
  private perfWindowStartMs = 0;
  private perfAccumFrameMs = 0;

  // Cached 128x128 offscreen terrain image for zero-overhead HUD minimap rendering
  private minimapCacheCanvas: HTMLCanvasElement;
  private minimapCacheCtx: CanvasRenderingContext2D | null;
  private minimapDirty = true;

  // Live 3D WebGL map thumbnail snapshot cache & progressive capture queue
  private mapThumbnailCache: Partial<Record<MapId, string>> = {};
  private thumbnailCaptureToken = 0;
  private desiredBgMapId: MapId | null = null;

  // Locker 3D preview avatar (parked safely outside the yard at (-38, 0, -38))
  private lockerAvatar: CharacterRig | null = null;
  private lockerPreviewRole: Role = 'hider';
  private lockerPreviewOutfitId: string | null = null;
  private lockerPreviewPaletteId: string | null = null;
  private lockerYaw = 0.55;
  private lockerAutoSpin = true;

  // Game & Input state
  public config: ShiftConfig;
  public progress: ProgressData;
  public gameState: GameState = 'WELCOME';
  public world: WorldState;
  public returnToEditor = false;
  public editorFloor: 0 | 1 = 0;
  public editorBrush: TileType = TileType.WALL;
  public editorUpperBrush: UpperTileType = UpperTileType.PLATFORM;
  public editorBeltDir = 1;
  public editorSpawnTool: Role | null = null;
  private activeDragPayload: EditorDragPayload | null = null;

  // Movement, 3rd-person zoom & multi-touch state
  private keys = { up: false, down: false, left: false, right: false, sprint: false };
  private touchMove = { x: 0, z: 0 };
  private lookYaw = Math.PI * 0.25;
  private lookPitch = -0.1;
  private thirdZoomTarget = 4.8;
  private thirdZoomCur = 4.8;
  private camPosCur = new THREE.Vector3(GRID / 2 + 24, 15, GRID / 2 + 24);
  private camLookCur = new THREE.Vector3(GRID / 2, 2.2, GRID / 2);
  private currentFov = 56;
  private pointerLocked = false;
  private dragLooking = false;
  private activeLookPointerId: number | null = null;
  private touchPointers = new Map<number, { x: number; y: number }>();
  private pinchActive = false;
  private lastPinchDist = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Dedicated 64x64 2-Floor Level Editor Overhead Build Camera state
  private editorYaw = Math.PI * 0.25;
  private editorTargetX = GRID / 2;
  private editorTargetZ = GRID / 2;
  private editorZoom = 1.0;
  private editorPainting = false;
  private editorEraseDrag = false;
  private hoverTile: { tx: number; tz: number } | null = null;
  private lastRaycastMs = 0;

  // Loop management
  private simTime = 0;
  private lastFrameMs = 0;
  private lastHudMs = 0;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialConfig: ShiftConfig,
    initialProgress: ProgressData,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.progress = initialProgress;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    for (let cz = 0; cz < CHUNKS_PER_SIDE; cz++) {
      this.chunkGrid.push(new Array(CHUNKS_PER_SIDE).fill(null));
    }

    this.minimapCacheCanvas = document.createElement('canvas');
    this.minimapCacheCanvas.width = GRID;
    this.minimapCacheCanvas.height = GRID;
    this.minimapCacheCtx = this.minimapCacheCanvas.getContext('2d');

    this.graphicsQuality = this.isSoftwareGl ? 'low' : initialConfig.graphicsQuality ?? initialProgress.graphicsQuality ?? 'medium';
    const qSpec = GRAPHICS_PRESETS[this.graphicsQuality];

    // 1. Renderer setup (Three.js r160+ PBR + Software WebGL Guard + Quality Preset)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qSpec.maxDpr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && qSpec.shadows;
    this.renderer.shadowMap.type = this.graphicsQuality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Sky, Horizon-Matched Fog & Studio RoomEnvironment Reflections (tuned for 64x64 scale)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bb8cc);
    this.scene.fog = new THREE.FogExp2(0x9bb8cc, 0.0082);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3. Camera (far plane = 280 so the 185-radius sky dome & voxel sun never clip from any corner)
    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 280);

    // 4. Industrial Daylight Lighting Rig with per-map mood tuning & quality-scaled Sun Shadow Frustum
    const hemi = new THREE.HemisphereLight(0xd4eafc, 0x454f59, 0.92);
    hemi.position.set(GRID / 2, 56, GRID / 2);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const sun = new THREE.DirectionalLight(0xffe8c2, 2.15);
    sun.position.set(GRID / 2 + 34, 42, GRID / 2 + 26);
    sun.target.position.set(GRID / 2, 0, GRID / 2);
    sun.castShadow = !this.isSoftwareGl && qSpec.shadows;
    sun.shadow.mapSize.width = qSpec.shadowMapSize;
    sun.shadow.mapSize.height = qSpec.shadowMapSize;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 145;
    sun.shadow.camera.left = -38;
    sun.shadow.camera.right = 38;
    sun.shadow.camera.top = 38;
    sun.shadow.camera.bottom = -38;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.028;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;

    const rim = new THREE.DirectionalLight(0x9ec5e6, 0.55);
    rim.position.set(-28, 30, -24);
    this.scene.add(rim);
    this.rimLight = rim;

    // 5. Procedural Pixel Block Textures + Tiled 64x64 Base Floor Maps + Shared Chunk Materials
    this.tex = createVoxelTextures(this.renderer.capabilities.getMaxAnisotropy());
    const makeTiledFloor = (src: THREE.CanvasTexture) => {
      const t = src.clone();
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(GRID, GRID);
      t.needsUpdate = true;
      return t;
    };
    this.tiledChemFloor = makeTiledFloor(this.tex.floorChem);
    this.tiledAmmoniaFloor = makeTiledFloor(this.tex.floorAmmonia);
    this.tiledFoodFloor = makeTiledFloor(this.tex.floorFood);
    this.tiledDairyFloor = makeTiledFloor(this.tex.floorDairy);

    this.chunkSharedMats = createChunkSharedMaterials(this.tex);
    this.sharedTileGeo = new THREE.PlaneGeometry(1, 1);
    this.sharedTileGeo.rotateX(-Math.PI / 2);
    this.sharedBeltGeo = new THREE.BoxGeometry(0.96, 0.08, 0.96);
    this.sharedSteamGeo = new THREE.BoxGeometry(0.86, 2.2, 0.86);
    this.sharedUpperSteamGeo = new THREE.BoxGeometry(0.86, 2.1, 0.86);
    this.sharedNozzleGeo = new THREE.BoxGeometry(0.35, 0.14, 0.35);
    this.sharedCipMistGeo = new THREE.BoxGeometry(0.94, 2.45, 0.94);
    const registerGeo = (g: THREE.BufferGeometry) => {
      g.userData.shared = true;
      this.protectedGeos.add(g);
    };
    registerGeo(this.sharedTileGeo);
    registerGeo(this.sharedBeltGeo);
    registerGeo(this.sharedSteamGeo);
    registerGeo(this.sharedUpperSteamGeo);
    registerGeo(this.sharedNozzleGeo);
    registerGeo(this.sharedCipMistGeo);

    this.sharedSteamMat = new THREE.MeshStandardMaterial({
      color: 0xe4eff7,
      transparent: true,
      opacity: 0.52,
      roughness: 0.95,
      depthWrite: false,
    });
    this.sharedValveSteamMat = new THREE.MeshStandardMaterial({
      color: 0xcffae4,
      transparent: true,
      opacity: 0.52,
      roughness: 0.95,
      depthWrite: false,
    });
    this.sharedCipMistMat = new THREE.MeshStandardMaterial({
      color: 0x99f0f7,
      transparent: true,
      opacity: 0.44,
      roughness: 0.9,
      depthWrite: false,
    });
    this.sharedCipDryMat = new THREE.MeshStandardMaterial({
      map: this.tex.floorCipDry,
      roughness: 0.72,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedCipWetMat = new THREE.MeshStandardMaterial({
      map: this.tex.floorCipWet,
      roughness: 0.14,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedNozzleMat = new THREE.MeshStandardMaterial({ color: 0x8ea6ba, roughness: 0.3, metalness: 0.85 });
    this.sharedVentFloorMat = new THREE.MeshStandardMaterial({
      map: this.tex.floorVent,
      roughness: 0.65,
      metalness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedCryoMat = new THREE.MeshStandardMaterial({
      map: this.tex.floorCryo,
      roughness: 0.34,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedConveyorMat = new THREE.MeshStandardMaterial({
      map: this.tex.conveyor,
      roughness: 0.65,
      metalness: 0.25,
    });
    this.sharedControlMat = new THREE.MeshStandardMaterial({
      map: this.tex.floorControl,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedScatterMat = new THREE.MeshStandardMaterial({
      map: this.tex.floorScatter,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedAuraMat = new THREE.MeshBasicMaterial({
      color: 0xff8c24,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    this.pipeBridgeMatsChem = {
      steel: new THREE.MeshStandardMaterial({ color: 0x455769, roughness: 0.58, metalness: 0.72 }),
      pipeA: new THREE.MeshStandardMaterial({ color: 0xe6b822, roughness: 0.32, metalness: 0.55 }),
      pipeB: new THREE.MeshStandardMaterial({ color: 0xd96826, roughness: 0.36, metalness: 0.68 }),
      pipeC: new THREE.MeshStandardMaterial({ color: 0x49c6d6, roughness: 0.3, metalness: 0.62 }),
      flange: new THREE.MeshStandardMaterial({ color: 0x26323d, roughness: 0.5, metalness: 0.8 }),
    };
    this.pipeBridgeMatsAmmonia = {
      steel: new THREE.MeshStandardMaterial({ color: 0x526975, roughness: 0.52, metalness: 0.7 }),
      pipeA: new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.3, metalness: 0.58 }),
      pipeB: new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.3, metalness: 0.65 }),
      pipeC: new THREE.MeshStandardMaterial({ color: 0xe2eef2, roughness: 0.28, metalness: 0.78 }),
      flange: new THREE.MeshStandardMaterial({ color: 0x1e383d, roughness: 0.5, metalness: 0.75 }),
    };
    this.pipeBridgeMatsFood = {
      steel: new THREE.MeshStandardMaterial({ color: 0x455769, roughness: 0.58, metalness: 0.72 }),
      pipeA: new THREE.MeshStandardMaterial({ color: 0xcfdce8, roughness: 0.32, metalness: 0.86 }),
      pipeB: new THREE.MeshStandardMaterial({ color: 0xb57035, roughness: 0.36, metalness: 0.68 }),
      pipeC: new THREE.MeshStandardMaterial({ color: 0x5ce1e6, roughness: 0.3, metalness: 0.62 }),
      flange: new THREE.MeshStandardMaterial({ color: 0x26323d, roughness: 0.5, metalness: 0.8 }),
    };
    this.pipeBridgeMatsDairy = {
      steel: new THREE.MeshStandardMaterial({ color: 0x627380, roughness: 0.48, metalness: 0.72 }),
      pipeA: new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.24, metalness: 0.82 }),
      pipeB: new THREE.MeshStandardMaterial({ color: 0x5cc8ff, roughness: 0.3, metalness: 0.64 }),
      pipeC: new THREE.MeshStandardMaterial({ color: 0xf0c954, roughness: 0.36, metalness: 0.52 }),
      flange: new THREE.MeshStandardMaterial({ color: 0x364652, roughness: 0.48, metalness: 0.78 }),
    };

    // Register all shared materials so per-chunk disposal & auto-batcher never dispose them
    const registerMat = (m: THREE.Material | THREE.Material[]) => {
      if (Array.isArray(m)) {
        m.forEach((x) => {
          x.userData.shared = true;
          this.protectedMaterials.add(x);
        });
      } else {
        m.userData.shared = true;
        this.protectedMaterials.add(m);
      }
    };
    registerMat(this.chunkSharedMats.wallBase);
    registerMat(this.chunkSharedMats.wallBody);
    registerMat(this.chunkSharedMats.wallCap);
    registerMat(this.chunkSharedMats.barnBase);
    registerMat(this.chunkSharedMats.barnBody);
    registerMat(this.chunkSharedMats.barnCap);
    registerMat(this.chunkSharedMats.perimChemCap);
    registerMat(this.chunkSharedMats.perimPetroBody);
    registerMat(this.chunkSharedMats.perimPetroCap);
    registerMat(this.chunkSharedMats.perimFoodBody);
    registerMat(this.chunkSharedMats.perimFoodCap);
    registerMat(this.chunkSharedMats.perimNoodleBody);
    registerMat(this.chunkSharedMats.perimNoodleCap);
    registerMat(this.chunkSharedMats.perimSecurityPost);
    registerMat(this.chunkSharedMats.perimSecurityMesh);
    registerMat(this.chunkSharedMats.grass);
    registerMat(this.chunkSharedMats.fenceWood);
    registerMat(this.chunkSharedMats.road);
    registerMat(this.chunkSharedMats.assembly);
    registerMat(this.chunkSharedMats.pondShallowBed);
    registerMat(this.chunkSharedMats.pondDeepBed);
    registerMat(this.chunkSharedMats.pondWater);
    registerMat(this.chunkSharedMats.catwalkDeck);
    registerMat(this.chunkSharedMats.catwalkOpenDeck);
    registerMat(this.chunkSharedMats.catwalkLeg);
    registerMat(this.chunkSharedMats.catwalkRail);
    registerMat(this.sharedSteamMat);
    registerMat(this.sharedValveSteamMat);
    registerMat(this.sharedCipMistMat);
    registerMat(this.sharedCipDryMat);
    registerMat(this.sharedCipWetMat);
    registerMat(this.sharedNozzleMat);
    registerMat(this.sharedVentFloorMat);
    registerMat(this.sharedCryoMat);
    registerMat(this.sharedConveyorMat);
    registerMat(this.sharedControlMat);
    registerMat(this.sharedScatterMat);
    registerMat(this.sharedAuraMat);
    Object.values(this.pipeBridgeMatsChem).forEach(registerMat);
    Object.values(this.pipeBridgeMatsAmmonia).forEach(registerMat);
    Object.values(this.pipeBridgeMatsFood).forEach(registerMat);
    Object.values(this.pipeBridgeMatsDairy).forEach(registerMat);

    // Base 64x64 plant slab (1 single draw call!)
    const baseFloorGeo = new THREE.PlaneGeometry(GRID, GRID);
    baseFloorGeo.rotateX(-Math.PI / 2);
    this.baseFloorMat = new THREE.MeshStandardMaterial({
      map: this.tiledChemFloor,
      roughness: 0.8,
      metalness: 0.14,
    });
    this.baseFloorMesh = new THREE.Mesh(baseFloorGeo, this.baseFloorMat);
    this.baseFloorMesh.position.set(GRID / 2, 0, GRID / 2);
    this.baseFloorMesh.receiveShadow = true;
    this.scene.add(this.baseFloorMesh);

    this.cloudsGroup = new THREE.Group();
    this.applyMapEnvironment(resolveMapEnvTheme(this.config.mapId, 'chem'));

    this.scene.add(this.mapGroup);
    this.scene.add(this.ambientCowGroup);
    this.scene.add(this.entityGroup);
    this.scene.add(this.fxGroup);
    this.lockerGroup.visible = false;
    this.scene.add(this.lockerGroup);

    // 6. Diegetic World Overlays (Zero-GC Pre-Allocated FOV Cone, Editor Ghost, Thermal Pulse, Instanced Particles)
    const fovGeo = new THREE.BufferGeometry();
    this.fovPositions = new Float32Array(MAX_FOV_TRIANGLES * 9);
    this.fovPosAttr = new THREE.BufferAttribute(this.fovPositions, 3);
    this.fovPosAttr.setUsage(THREE.DynamicDrawUsage);
    fovGeo.setAttribute('position', this.fovPosAttr);
    fovGeo.setDrawRange(0, 0);
    this.fovMesh = new THREE.Mesh(
      fovGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf5a623,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.fovMesh.frustumCulled = false;
    this.fovMesh.position.y = 0.045;
    this.fovMesh.renderOrder = 2;
    this.fxGroup.add(this.fovMesh);

    this.editorGhost = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 1.8, 0.98),
      new THREE.MeshStandardMaterial({
        color: 0x39e58c,
        transparent: true,
        opacity: 0.42,
        roughness: 0.4,
      }),
    );
    this.editorGhost.visible = false;
    this.fxGroup.add(this.editorGhost);

    const pulseRingGeo = new THREE.RingGeometry(0.88, 1.0, 36);
    pulseRingGeo.rotateX(-Math.PI / 2);
    this.pulseRingMesh = new THREE.Mesh(
      pulseRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0x5ce1e6,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.pulseRingMesh.position.y = 0.08;
    this.pulseRingMesh.visible = false;
    this.fxGroup.add(this.pulseRingMesh);

    this.pulseDomeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x5ce1e6,
        wireframe: true,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    );
    this.pulseDomeMesh.visible = false;
    this.fxGroup.add(this.pulseDomeMesh);

    this.particleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, transparent: true, opacity: 0.85 }),
      240,
    );
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.fxGroup.add(this.particleMesh);

    // Dynamic Shift Event: Localized Toxic Gas Leak 3D cloud + ground warning ring
    this.toxicGasGroup = new THREE.Group();
    this.toxicGasGroup.visible = false;
    const gasRingGeo = new THREE.RingGeometry(0.92, 1.0, 48);
    gasRingGeo.rotateX(-Math.PI / 2);
    this.toxicGasRingMesh = new THREE.Mesh(
      gasRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0xa3e635,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.toxicGasRingMesh.position.y = 0.07;
    this.toxicGasGroup.add(this.toxicGasRingMesh);

    this.toxicGasCloudGroup = new THREE.Group();
    const gasDomeMat = new THREE.MeshStandardMaterial({
      color: 0x76e83a,
      emissive: 0x4d9c19,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.24,
      roughness: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const gasDome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      gasDomeMat,
    );
    gasDome.scale.set(1, 0.48, 1);
    this.toxicGasCloudGroup.add(gasDome);

    const lobeMat = new THREE.MeshStandardMaterial({
      color: 0xa3e635,
      emissive: 0x3b7a14,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.2,
      roughness: 0.95,
      depthWrite: false,
    });
    const lobeGeo = new THREE.SphereGeometry(0.46, 12, 10);
    const lobeOffsets: Array<[number, number, number, number]> = [
      [0.42, 0.16, 0.24, 1.05],
      [-0.4, 0.18, 0.28, 0.95],
      [0.12, 0.15, -0.44, 1.1],
      [-0.36, 0.14, -0.32, 0.9],
      [0.0, 0.26, 0.0, 1.15],
      [0.46, 0.12, -0.18, 0.85],
      [-0.14, 0.2, 0.44, 0.9],
      [0.24, 0.22, 0.08, 0.88],
    ];
    this.toxicGasLobes = [];
    for (let i = 0; i < lobeOffsets.length; i++) {
      const [lx, ly, lz, sc] = lobeOffsets[i];
      const m = new THREE.Mesh(lobeGeo, lobeMat);
      m.position.set(lx, ly, lz);
      m.scale.set(sc, sc * 0.62, sc);
      m.visible = i < qSpec.gasLobeCount;
      this.toxicGasLobes.push(m);
      this.toxicGasCloudGroup.add(m);
    }
    this.toxicGasGroup.add(this.toxicGasCloudGroup);
    this.fxGroup.add(this.toxicGasGroup);

    // Dynamic Shift Event: Power Brownout Seeker headlamp light
    this.brownoutSeekerLight = new THREE.PointLight(0xffbe55, 0, 18, 1.5);
    this.brownoutSeekerLight.position.set(GRID / 2, 2.2, GRID / 2);
    this.fxGroup.add(this.brownoutSeekerLight);

    // Level Editor 3D Spawn Point Beacons (Seeker = Crimson/Amber, Hider = Emerald/Cyan)
    const makeSpawnBeacon = (hex: number, ringHex: number): THREE.Group => {
      const g = new THREE.Group();
      const baseRingGeo = new THREE.RingGeometry(0.32, 0.48, 24);
      baseRingGeo.rotateX(-Math.PI / 2);
      const baseRing = new THREE.Mesh(
        baseRingGeo,
        new THREE.MeshBasicMaterial({
          color: ringHex,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      baseRing.position.y = 0.08;
      g.add(baseRing);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.24, 2.8, 12),
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.72,
          transparent: true,
          opacity: 0.74,
          roughness: 0.3,
        }),
      );
      pillar.position.y = 1.45;
      g.add(pillar);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({
          color: ringHex,
          emissive: hex,
          emissiveIntensity: 0.95,
          roughness: 0.2,
        }),
      );
      orb.position.y = 3.15;
      orb.name = 'beaconOrb';
      g.add(orb);
      g.visible = false;
      return g;
    };
    this.editorSpawnSeekerBeacon = makeSpawnBeacon(0xff4d4f, 0xf5a623);
    this.editorSpawnHiderBeacon = makeSpawnBeacon(0x39e58c, 0x5ce1e6);
    this.fxGroup.add(this.editorSpawnSeekerBeacon);
    this.fxGroup.add(this.editorSpawnHiderBeacon);

    // Build dedicated 3D Character Locker studio pedestal outside the 128x128 yard
    this.buildLockerPedestal();

    // Initialize preview world
    this.world = createWorld(this.config.mapId, this.progress);
    this.rebuildAllChunks();

    // Events & ResizeObserver
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.handleResize();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  public getPreviewUrls(): Record<number, string> {
    return this.tex.previewUrls;
  }

  public getUpperPreviewUrls(): Record<number, string> {
    return this.tex.upperPreviewUrls;
  }

  public getCachedMapThumbnails(): Partial<Record<MapId, string>> {
    return { ...this.mapThumbnailCache };
  }

  public invalidateCustomMapThumbnail(): void {
    delete this.mapThumbnailCache.custom;
  }

  public previewBackgroundMap(mapId: MapId): void {
    this.desiredBgMapId = mapId;
    if (this.gameState !== 'SETUP' && this.gameState !== 'WELCOME') return;
    if (this.world.mapId === mapId) return;
    this.world = createWorld(mapId, this.progress);
    this.rebuildAllChunks();
  }

  private renderSingleMapSnapshot(mapId: MapId): string | null {
    if (this.disposed || this.contextLost) return null;
    const prevWorld = this.world;
    const prevPos = this.camera.position.clone();
    const prevQuat = this.camera.quaternion.clone();
    const prevFov = this.camera.fov;
    const prevAspect = this.camera.aspect;
    const prevEntityVis = this.entityGroup.visible;
    const prevFovVis = this.fovMesh.visible;
    const prevGhostVis = this.editorGhost.visible;
    const prevSize = new THREE.Vector2();
    this.renderer.getSize(prevSize);

    try {
      this.world = createWorld(mapId, this.progress);
      this.rebuildAllChunks();

      this.entityGroup.visible = false;
      this.fovMesh.visible = false;
      this.editorGhost.visible = false;

      // Tailored 16:9 architectural framing showcasing each facility's signature landmarks
      const cx = GRID / 2;
      const cz = GRID / 2;
      const framing: Record<MapId, { pos: [number, number, number]; look: [number, number, number] }> = {
        chem: { pos: [cx + 25, 19, cz + 25], look: [cx - 2, 2.2, cz - 2] },
        ammonia: { pos: [cx - 26, 18.5, cz + 25], look: [cx + 2, 2.5, cz - 3] },
        petrochem: { pos: [cx + 26, 18, cz - 24], look: [cx - 2, 2.8, cz + 2] },
        food: { pos: [cx + 24, 18.5, cz + 24], look: [cx - 1, 2.2, cz - 1] },
        noodle: { pos: [cx - 24, 18, cz + 24], look: [cx + 1, 2.2, cz - 2] },
        dairy: { pos: [cx - 25, 15.5, cz + 24], look: [cx + 2, 1.4, cz - 2] },
        custom: { pos: [cx + 26, 20, cz + 26], look: [cx, 1.8, cz] },
      };
      const f = framing[mapId] || framing.chem;

      const snapW = 480;
      const snapH = 270;
      this.renderer.setSize(snapW, snapH, false);
      this.camera.aspect = snapW / snapH;
      this.camera.fov = 46;
      this.camera.position.set(f.pos[0], f.pos[1], f.pos[2]);
      this.camera.lookAt(f.look[0], f.look[1], f.look[2]);
      this.camera.updateProjectionMatrix();
      this.updateSunShadowFocus(cx, cz);

      this.renderer.render(this.scene, this.camera);
      const dataUrl = this.renderer.domElement.toDataURL('image/jpeg', 0.84);
      this.mapThumbnailCache[mapId] = dataUrl;
      return dataUrl;
    } catch {
      return null;
    } finally {
      this.entityGroup.visible = prevEntityVis;
      this.fovMesh.visible = prevFovVis;
      this.editorGhost.visible = prevGhostVis;
      this.renderer.setSize(Math.max(1, prevSize.x), Math.max(1, prevSize.y), false);
      this.camera.position.copy(prevPos);
      this.camera.quaternion.copy(prevQuat);
      this.camera.fov = prevFov;
      this.camera.aspect = prevAspect;
      this.camera.updateProjectionMatrix();
      const restoreId = this.desiredBgMapId ?? prevWorld.mapId;
      this.world = restoreId === prevWorld.mapId ? prevWorld : createWorld(restoreId, this.progress);
      this.rebuildAllChunks();
    }
  }

  public ensureMapThumbnails(
    mapIds: MapId[],
    onProgress: (mapId: MapId, url: string) => void,
  ): void {
    const missing = mapIds.filter((id) => !this.mapThumbnailCache[id]);
    if (missing.length === 0) return;

    const token = ++this.thumbnailCaptureToken;
    let idx = 0;

    const step = () => {
      if (this.disposed || token !== this.thumbnailCaptureToken) return;
      if (this.gameState !== 'SETUP') return;
      const id = missing[idx++];
      if (!id) return;
      const url = this.renderSingleMapSnapshot(id);
      if (url) onProgress(id, url);
      if (idx < missing.length) {
        window.setTimeout(step, 18);
      }
    };
    window.setTimeout(step, 24);
  }

  private buildLockerPedestal(): void {
    this.lockerGroup.position.set(-38, 0, -38);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.35, 3.2),
      new THREE.MeshStandardMaterial({ map: this.tex.wallTop, roughness: 0.55, metalness: 0.5 }),
    );
    base.position.y = 0.175;
    base.receiveShadow = true;
    this.lockerGroup.add(base);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.12, 3.4),
      new THREE.MeshStandardMaterial({ color: 0xf5a623, roughness: 0.45, metalness: 0.4 }),
    );
    trim.position.y = 0.06;
    this.lockerGroup.add(trim);

    const backdrop = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 4.5, 0.35),
      new THREE.MeshStandardMaterial({ map: this.tex.wallSide, roughness: 0.7, metalness: 0.4 }),
    );
    backdrop.position.set(0, 2.25, -2.4);
    this.lockerGroup.add(backdrop);

    this.rebuildLockerAvatar();
  }

  public rebuildLockerAvatar(overrideOutfitId?: string | null, overridePaletteId?: string | null): void {
    if (overrideOutfitId !== undefined) this.lockerPreviewOutfitId = overrideOutfitId;
    if (overridePaletteId !== undefined) this.lockerPreviewPaletteId = overridePaletteId;
    if (this.lockerAvatar) {
      this.lockerGroup.remove(this.lockerAvatar.group);
      this.disposeObject(this.lockerAvatar.group);
      this.lockerAvatar = null;
    }
    const outfitId = this.lockerPreviewOutfitId || this.progress.equippedOutfit;
    const palId = this.lockerPreviewPaletteId || this.progress.equippedPalette;
    const pal = PALETTES.find((p) => p.id === palId) || PALETTES[0];
    this.lockerAvatar = buildVoxelCharacter(this.lockerPreviewRole, outfitId, pal);
    this.lockerAvatar.group.position.set(0, 0.35, 0);
    this.lockerAvatar.group.rotation.y = this.lockerYaw;
    this.lockerGroup.add(this.lockerAvatar.group);
  }

  public setLockerPreview(outfitId: string | null, paletteId: string | null): void {
    this.rebuildLockerAvatar(outfitId, paletteId);
  }

  public setLockerPreviewRole(role: Role): void {
    this.lockerPreviewRole = role;
    this.rebuildLockerAvatar();
  }

  public spinLockerAvatar(deltaRad: number): void {
    this.lockerAutoSpin = false;
    this.lockerYaw += deltaRad;
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    const resolved: GraphicsQuality = this.isSoftwareGl ? 'low' : quality;
    this.graphicsQuality = resolved;
    this.config.graphicsQuality = resolved;
    const spec = GRAPHICS_PRESETS[resolved];

    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, spec.maxDpr));
    this.handleResize();

    const wantShadows = !this.isSoftwareGl && spec.shadows;
    const prevShadowType = this.renderer.shadowMap.type;
    const nextShadowType = resolved === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.shadowMap.enabled = wantShadows;
    this.sunLight.castShadow = wantShadows;
    if (prevShadowType !== nextShadowType) {
      this.renderer.shadowMap.type = nextShadowType;
    }
    if (wantShadows && this.sunLight.shadow.mapSize.width !== spec.shadowMapSize) {
      this.sunLight.shadow.mapSize.width = spec.shadowMapSize;
      this.sunLight.shadow.mapSize.height = spec.shadowMapSize;
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.lastSunSnapX = NaN;
    this.lastSunSnapZ = NaN;

    for (let i = 0; i < this.toxicGasLobes.length; i++) {
      this.toxicGasLobes[i].visible = i < spec.gasLobeCount;
    }
  }

  public setConfig(partial: Partial<ShiftConfig>): void {
    const prevMap = this.config.mapId;
    const prevQuality = this.config.graphicsQuality;
    this.config = { ...this.config, ...partial };
    if (this.config.role === 'seeker') {
      this.config.cameraMode = 'first';
    }
    if (partial.graphicsQuality && partial.graphicsQuality !== prevQuality) {
      this.applyGraphicsQuality(partial.graphicsQuality);
    }
    if (partial.mapId && partial.mapId !== prevMap && (this.gameState === 'SETUP' || this.gameState === 'WELCOME')) {
      this.world = createWorld(this.config.mapId, this.progress);
      this.rebuildAllChunks();
    }
    if (partial.cameraMode || partial.role) {
      this.syncPlayerVisibility();
    }
  }

  public setEditorFloor(floor: 0 | 1): void {
    this.editorFloor = floor;
    _groundPlane.constant = floor === 1 ? -FLOOR_HEIGHT : 0;
    SFX.uiClick();
  }

  public setEditorUpperBrush(ut: UpperTileType): void {
    this.editorUpperBrush = ut;
  }

  public setGameState(next: GameState): void {
    const prev = this.gameState;
    this.gameState = next;
    this.clearKeys();
    this.touchMove.x = 0;
    this.touchMove.z = 0;
    this.activeLookPointerId = null;
    this.pinchActive = false;
    this.lastPinchDist = 0;
    this.touchPointers.clear();

    // Hide the 64x64 facility when viewing the isolated Locker podium (cuts Locker GPU load >95%)
    const inLocker = next === 'LOCKER';
    this.lockerGroup.visible = inLocker;
    this.mapGroup.visible = !inLocker;
    this.baseFloorMesh.visible = !inLocker;
    this.ambientCowGroup.visible = !inLocker;
    this.entityGroup.visible = !inLocker;
    this.fxGroup.visible = !inLocker;
    if (this.outdoorYardGroup) this.outdoorYardGroup.visible = !inLocker;

    if (prev === 'EDITOR' && next !== 'EDITOR') {
      if (this.editorSyncTimer !== null) {
        window.clearTimeout(this.editorSyncTimer);
        this.editorSyncTimer = null;
      }
      this.dirtyEditorChunks.clear();
    }
    if (next !== 'PLAYING') {
      this.exitPointerLock();
      this.fovMesh.visible = false;
    }
    if (next !== 'LOCKER') {
      this.lockerPreviewOutfitId = null;
      this.lockerPreviewPaletteId = null;
    }
    if (next === 'WELCOME' || next === 'SETUP') {
      this.desiredBgMapId = this.config.mapId;
      const alreadyLoaded =
        (prev === 'WELCOME' || prev === 'SETUP' || prev === 'LOCKER') &&
        this.world &&
        this.world.mapId === this.config.mapId &&
        this.chunkGrid[0][0] !== null;
      if (!alreadyLoaded) {
        this.world = createWorld(this.config.mapId, this.progress);
        this.rebuildAllChunks();
      }
      this.clearEntityVisuals();
    } else if (next === 'EDITOR') {
      this.thumbnailCaptureToken++;
      this.invalidateCustomMapThumbnail();
      this.world = createWorld('custom', this.progress);
      this.rebuildAllChunks();
      this.clearEntityVisuals();
      this.editorFloor = 0;
      _groundPlane.constant = 0;
      this.editorTargetX = GRID / 2;
      this.editorTargetZ = GRID / 2;
      this.editorZoom = 1.0;
      this.lastEditorHoverCoord = '';
      this.callbacks.onEditorValidation(
        validateMapConnectivity(
          this.progress.customMap.tiles,
          this.progress.customMap.seekerSpawn,
          this.progress.customMap.hiderSpawn,
        ),
      );
    } else if (next === 'LOCKER') {
      this.thumbnailCaptureToken++;
      this.lockerAutoSpin = true;
      this.rebuildLockerAvatar(null, null);
    } else if (next === 'PLAYING') {
      this.thumbnailCaptureToken++;
      this.fovMesh.visible = true;
      this.syncPlayerVisibility();
      this.emitHudSnapshot();
    } else if (next === 'PAUSED') {
      this.emitHudSnapshot();
    }
  }

  public startShift(fromEditor = false): void {
    this.returnToEditor = fromEditor;
    // Seeker is strictly 1st-Person; Hider starts in 3rd-Person and can toggle 1st/3rd anytime
    this.config.cameraMode = this.config.role === 'seeker' ? 'first' : 'third';
    this.thirdZoomTarget = 4.8;
    this.thirdZoomCur = 4.8;
    this.world = createWorld(this.config.mapId, this.progress);
    spawnShiftEntities(this.world, this.config, this.progress);
    this.rebuildAllChunks();
    this.rebuildEntityVisuals();

    const pl = getPlayerEntity(this.world, this.config);
    if (pl) {
      this.lookYaw = pl.facing;
      this.lookPitch = -0.1;
      if (this.config.cameraMode === 'first') {
        this.camPosCur.set(pl.x, pl.y + 1.54, pl.z);
        this.camLookCur.set(
          pl.x + Math.cos(this.lookYaw) * 6,
          pl.y + 1.54 + Math.sin(this.lookPitch) * 6,
          pl.z + Math.sin(this.lookYaw) * 6,
        );
      } else {
        this.camPosCur.set(
          pl.x - Math.cos(this.lookYaw) * this.thirdZoomCur,
          pl.y + 2.5,
          pl.z - Math.sin(this.lookYaw) * this.thirdZoomCur,
        );
        this.camLookCur.set(pl.x, pl.y + 1.35, pl.z);
      }
    }
    this.setGameState('PLAYING');
    SFX.unlock();
    SFX.shiftStart();
  }

  public cycleCameraMode(): CameraMode {
    if (this.config.role === 'seeker') {
      this.config.cameraMode = 'first';
      return 'first';
    }
    const next: CameraMode = this.config.cameraMode === 'third' ? 'first' : 'third';
    this.setConfig({ cameraMode: next });
    SFX.uiClick();
    return next;
  }

  public adjustThirdPersonZoom(delta: number): void {
    if (this.config.role === 'seeker' || this.config.cameraMode !== 'third') return;
    this.thirdZoomTarget = Math.max(2.2, Math.min(12.5, this.thirdZoomTarget + delta));
  }

  public triggerJump(): void {
    if (this.gameState !== 'PLAYING' || !this.world) return;
    const pl = getPlayerEntity(this.world, this.config);
    if (!pl || pl.eliminated) return;
    if (pl.stunTimer > 0) return;
    if (pl.role === 'seeker' && this.world.graceTimer > 0) return;
    requestEntityJump(pl);
  }

  private clampLookPitch(nextPitch: number): number {
    const isFirstPerson = this.config.role === 'seeker' || this.config.cameraMode === 'first';
    return isFirstPerson
      ? Math.max(-1.18, Math.min(1.15, nextPitch))
      : Math.max(-0.85, Math.min(0.65, nextPitch));
  }

  public cycleSpectate(delta: number): void {
    if (this.gameState !== 'PLAYING' || !this.world) return;
    const target = cycleSpectateTarget(this.world, delta);
    if (target) {
      SFX.unlock();
      SFX.spectateSwitch();
      this.emitHudSnapshot();
    }
  }

  public takeOverSpectated(): void {
    if (this.gameState !== 'PLAYING' || !this.world) return;
    const taken = takeOverSpectatedTeammate(this.world, this.config);
    if (taken) {
      this.lookYaw = taken.facing;
      this.syncPlayerVisibility();
      SFX.unlock();
      SFX.takeControl();
      this.emitHudSnapshot();
    }
  }

  // Editor-only overhead build camera navigation
  public rotateEditorCamera(deltaSteps: number): void {
    this.config.camRot = (this.config.camRot + deltaSteps + 4) % 4;
    SFX.uiClick();
  }

  public panEditorCamera(screenRight: number, screenUp: number): void {
    const fx = -Math.cos(this.editorYaw);
    const fz = -Math.sin(this.editorYaw);
    const rx = -fz;
    const rz = fx;
    const step = 6.0 * this.editorZoom;
    this.editorTargetX = Math.max(4, Math.min(GRID - 4, this.editorTargetX + (fx * screenUp + rx * screenRight) * step));
    this.editorTargetZ = Math.max(4, Math.min(GRID - 4, this.editorTargetZ + (fz * screenUp + rz * screenRight) * step));
  }

  public zoomEditorCamera(delta: number): void {
    this.editorZoom = Math.max(0.45, Math.min(2.2, this.editorZoom + delta));
  }

  public setTouchMoveVector(x: number, z: number): void {
    this.touchMove.x = x;
    this.touchMove.z = z;
  }

  public performProximityInteract(): void {
    if (this.gameState !== 'PLAYING' || !this.world) return;
    const pl = getPlayerEntity(this.world, this.config);
    const preferred = this.getLookAtTile();
    const ctxAct = getContextInteraction(this.world, pl, preferred);
    if (!ctxAct || !pl) return;
    if (ctxAct.type === 'occupied') {
      if (ctxAct.vessel) tryEnterVessel(this.world, this.config, pl, ctxAct.vessel);
      return;
    }
    if (ctxAct.type === 'exit') exitVessel(this.world, pl);
    else if (ctxAct.type === 'hide' && ctxAct.vessel) tryEnterVessel(this.world, this.config, pl, ctxAct.vessel);
    else if (ctxAct.type === 'valve' && ctxAct.valve) tryPullValve(this.world, pl, ctxAct.valve, this.config);
    else if (ctxAct.type === 'knock' && ctxAct.vessel) tryKnockVessel(this.world, this.config, pl, ctxAct.vessel);
    else if (ctxAct.type === 'controller' && ctxAct.controller) {
      tryTriggerController(this.world, this.config, pl, ctxAct.controller);
    }
    this.syncPlayerVisibility();
  }

  public triggerPulse(): void {
    if (this.gameState !== 'PLAYING' || this.config.role !== 'seeker' || !this.world?.seeker) return;
    triggerThermalPulse(this.world, this.config, this.world.seeker);
  }

  public triggerStun(): void {
    if (this.gameState !== 'PLAYING' || this.config.role !== 'hider' || !this.world) return;
    const pl = getPlayerEntity(this.world, this.config);
    if (!pl || pl.eliminated) return;
    if (triggerHiderStun(this.world, this.config, pl)) {
      this.emitHudSnapshot();
    }
  }

  public triggerPerk(): void {
    if (this.gameState !== 'PLAYING' || !this.world) return;
    const pl = getPlayerEntity(this.world, this.config);
    if (!pl || pl.eliminated) return;
    if (triggerActivePerk(this.world, this.config, pl)) {
      this.emitHudSnapshot();
    }
  }

  public setEditorSpawnTool(role: Role | null): void {
    this.editorSpawnTool = role;
    if (role) this.editorFloor = 0;
  }

  public jumpEditorCameraTo(tx: number, tz: number): void {
    this.editorTargetX = Math.max(4, Math.min(GRID - 4, tx + 0.5));
    this.editorTargetZ = Math.max(4, Math.min(GRID - 4, tz + 0.5));
  }

  public getEditorCameraFocus(): { tx: number; tz: number } {
    return { tx: this.editorTargetX, tz: this.editorTargetZ };
  }

  public placeEditorSpawn(role: Role, tx: number, tz: number): boolean {
    if (tx <= 2 || tz <= 2 || tx >= GRID - 3 || tz >= GRID - 3) return false;
    const cm = this.progress.customMap;
    // Ensure 3x3 walkable pad around the new spawn so characters never spawn stuck inside solid machinery
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = tx + dx;
        const nz = tz + dz;
        if (isSolidTile(cm.tiles[nz][nx]) || isWaterDeep(cm.tiles[nz][nx])) {
          cm.tiles[nz][nx] = TileType.FLOOR;
        }
      }
    }
    if (role === 'seeker') {
      cm.seekerSpawn = { x: tx + 0.5, z: tz + 0.5 };
    } else {
      cm.hiderSpawn = { x: tx + 0.5, z: tz + 0.5 };
    }
    this.invalidateCustomMapThumbnail();
    this.world = createWorld('custom', this.progress);
    this.rebuildChunkAndNeighbors(tx, tz);
    SFX.paint(false);
    this.callbacks.onEditorValidation(validateMapConnectivity(cm.tiles, cm.seekerSpawn, cm.hiderSpawn));
    return true;
  }

  public applyEditorAtTile(tx: number, tz: number, payload: EditorDragPayload): boolean {
    if (payload.kind === 'spawn') {
      return this.placeEditorSpawn(payload.role, tx, tz);
    }
    const prevFloor = this.editorFloor;
    const prevBrush = this.editorBrush;
    const prevUpper = this.editorUpperBrush;
    const prevSpawn = this.editorSpawnTool;

    this.editorSpawnTool = null;
    if (payload.kind === 'ground') {
      this.editorFloor = 0;
      this.editorBrush = payload.tile;
    } else {
      this.editorFloor = 1;
      this.editorUpperBrush = payload.upperTile;
    }
    this.applyEditorBrush(tx, tz, false);
    this.flushEditorWorldSync();

    this.editorFloor = prevFloor;
    this.editorBrush = prevBrush;
    this.editorUpperBrush = prevUpper;
    this.editorSpawnTool = prevSpawn;
    return true;
  }

  public previewEditorDrag(
    clientX: number,
    clientY: number,
    payload: EditorDragPayload | null,
  ): { tx: number; tz: number } | null {
    this.activeDragPayload = payload;
    if (!payload || this.gameState !== 'EDITOR') {
      return null;
    }
    const now = performance.now();
    if (now - this.lastDragPreviewMs < 16 && this.hoverTile) {
      return this.hoverTile;
    }
    this.lastDragPreviewMs = now;
    const prevFloor = this.editorFloor;
    this.editorFloor = payload.kind === 'upper' ? 1 : 0;
    const hit = this.raycastTileFromClient(clientX, clientY);
    this.editorFloor = prevFloor;
    this.hoverTile = hit;
    return hit;
  }

  public dropEditorDrag(clientX: number, clientY: number, payload: EditorDragPayload): boolean {
    const prevFloor = this.editorFloor;
    this.editorFloor = payload.kind === 'upper' ? 1 : 0;
    const hit = this.raycastTileFromClient(clientX, clientY);
    this.editorFloor = prevFloor;
    this.activeDragPayload = null;
    if (!hit || this.gameState !== 'EDITOR') return false;
    this.hoverTile = hit;
    return this.applyEditorAtTile(hit.tx, hit.tz, payload);
  }

  public loadCustomBlueprint(bp: MapBlueprint): void {
    this.progress.customMap = cloneBlueprint(bp);
    this.invalidateCustomMapThumbnail();
    this.world = createWorld('custom', this.progress);
    this.rebuildAllChunks();
    this.callbacks.onEditorValidation(
      validateMapConnectivity(
        this.progress.customMap.tiles,
        this.progress.customMap.seekerSpawn,
        this.progress.customMap.hiderSpawn,
      ),
    );
  }

  public drawEditorOverview(
    canvas: HTMLCanvasElement,
    hoverTile?: { tx: number; tz: number } | null,
  ): void {
    if (!this.world) return;
    if (this.minimapDirty) this.updateMinimapCache();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#0c1218';
    ctx.fillRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.minimapCacheCanvas, 0, 0, GRID, GRID, 0, 0, cw, ch);

    // Subtle 8-tile engineering grid overlay
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    for (let i = 8; i < GRID; i += 8) {
      const p = (i / GRID) * cw;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, ch);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(cw, p);
      ctx.stroke();
    }

    const toPxX = (wx: number) => (wx / GRID) * cw;
    const toPxZ = (wz: number) => (wz / GRID) * ch;

    // Seeker & Hider spawn beacons
    const spS = this.progress.customMap.seekerSpawn;
    const spH = this.progress.customMap.hiderSpawn;
    ctx.fillStyle = '#ff4d4f';
    ctx.beginPath();
    ctx.arc(toPxX(spS.x), toPxZ(spS.z), 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd6d6';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#39e58c';
    ctx.beginPath();
    ctx.arc(toPxX(spH.x), toPxZ(spH.z), 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4fff0';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Camera viewport center crosshair
    const fx = toPxX(this.editorTargetX);
    const fz = toPxZ(this.editorTargetZ);
    const boxR = Math.max(8, 16 * this.editorZoom);
    ctx.strokeStyle = 'rgba(245,166,35,0.85)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(fx - boxR, fz - boxR, boxR * 2, boxR * 2);

    // Hover / drop preview cursor
    const ht = hoverTile || this.hoverTile;
    if (ht) {
      ctx.strokeStyle = '#5ce1e6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(toPxX(ht.tx), toPxZ(ht.tz), cw / GRID + 1, ch / GRID + 1);
    }
  }

  public setSprintHeld(held: boolean): void {
    this.keys.sprint = held;
  }

  public loadEditorTemplate(
    tpl: 'blank' | 'chem' | 'ammonia' | 'petrochem' | 'food' | 'noodle' | 'dairy',
  ): void {
    if (tpl === 'blank') {
      const tiles: number[][] = [];
      const meta: number[][] = [];
      const upperTiles: number[][] = [];
      const upperMeta: number[][] = [];
      for (let z = 0; z < GRID; z++) {
        const r: number[] = [];
        const mr: number[] = [];
        const ur: number[] = [];
        const umr: number[] = [];
        for (let x = 0; x < GRID; x++) {
          r.push(x === 0 || z === 0 || x === GRID - 1 || z === GRID - 1 ? TileType.WALL : TileType.FLOOR);
          mr.push(1);
          ur.push(UpperTileType.EMPTY);
          umr.push(0);
        }
        tiles.push(r);
        meta.push(mr);
        upperTiles.push(ur);
        upperMeta.push(umr);
      }
      this.progress.customMap = {
        tiles,
        meta,
        upperTiles,
        upperMeta,
        seekerSpawn: { ...DEFAULT_SEEKER_SPAWN },
        hiderSpawn: { ...DEFAULT_HIDER_SPAWN },
        style: 'chem',
        name: 'Custom Process Facility (64×64)',
      };
    } else {
      const src = createWorld(tpl, this.progress);
      this.progress.customMap = {
        tiles: src.tiles.map((r) => r.slice()),
        meta: src.meta.map((r) => r.slice()),
        upperTiles: src.upperTiles.map((r) => r.slice()),
        upperMeta: src.upperMeta.map((r) => r.slice()),
        seekerSpawn: { ...src.seekerSpawn },
        hiderSpawn: { ...src.hiderSpawn },
        style: src.style,
        name: `Custom ${src.name} (64×64)`,
      };
    }
    this.invalidateCustomMapThumbnail();
    this.world = createWorld('custom', this.progress);
    this.rebuildAllChunks();
    this.callbacks.onEditorValidation(
      validateMapConnectivity(
        this.progress.customMap.tiles,
        this.progress.customMap.seekerSpawn,
        this.progress.customMap.hiderSpawn,
      ),
    );
    SFX.uiClick();
  }

  private disposeObject(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        (obj as THREE.InstancedMesh).dispose();
      }
      const mesh = obj as THREE.Mesh;
      if (
        mesh.geometry &&
        !mesh.geometry.userData?.shared &&
        mesh.geometry.type !== 'BoxGeometry' &&
        !this.protectedGeos.has(mesh.geometry)
      ) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => {
            if (!m.userData?.shared && !this.protectedMaterials.has(m)) m.dispose();
          });
        } else if (!mesh.material.userData?.shared && !this.protectedMaterials.has(mesh.material)) {
          mesh.material.dispose();
        }
      }
    });
  }

  private clearEntityVisuals(): void {
    this.entityVisuals.forEach((v) => {
      this.entityGroup.remove(v.rig.group);
      this.entityGroup.remove(v.badgeSprite);
      this.disposeObject(v.rig.group);
      v.badgeMat.dispose();
    });
    this.entityVisuals.clear();
  }

  private rebuildEntityVisuals(): void {
    this.clearEntityVisuals();
    const list: Entity[] = [];
    if (this.world.seeker) list.push(this.world.seeker);
    list.push(...this.world.hiders);

    for (const ent of list) {
      const rig = buildVoxelCharacter(ent.role, ent.outfitId, ent.palette);
      rig.group.position.set(ent.x, ent.y, ent.z);
      this.entityGroup.add(rig.group);

      const badgeMat = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.scale.set(1.5, 0.35, 1);
      badgeSprite.renderOrder = 20;
      badgeSprite.visible = false;
      this.entityGroup.add(badgeSprite);

      this.entityVisuals.set(ent.id, { rig, badgeSprite, badgeMat });
    }
    this.syncPlayerVisibility();
  }

  private syncPlayerVisibility(): void {
    if (!this.world) return;
    const pl = getPlayerEntity(this.world, this.config);
    if (!pl) return;
    const vis = this.entityVisuals.get(pl.id);
    if (!vis) return;
    const hideSelfBody =
      pl.eliminated ||
      this.config.role === 'seeker' ||
      this.config.cameraMode === 'first' ||
      !!pl.hiddenVessel;
    vis.rig.bodyRoot.visible = !hideSelfBody;
  }

  // ---- 4x4 Chunked 128x128 Map Builder ----
  private rebuildChunkIndex(): void {
    this.dynamicFloors = [];
    this.equipRigs = [];
    this.vesselBadges.clear();
    for (let cz = 0; cz < CHUNKS_PER_SIDE; cz++) {
      for (let cx = 0; cx < CHUNKS_PER_SIDE; cx++) {
        const ch = this.chunkGrid[cz][cx];
        if (!ch) continue;
        for (const df of ch.dynamicFloors) this.dynamicFloors.push(df);
        for (const er of ch.equipRigs) this.equipRigs.push(er);
        for (const vb of ch.vesselBadges) this.vesselBadges.set(vb.key, vb.sprite);
      }
    }
  }

  private clearAmbientCows(): void {
    for (const cow of this.ambientCows) {
      this.ambientCowGroup.remove(cow.rig.group);
      this.disposeObject(cow.rig.group);
    }
    this.ambientCows = [];
  }

  private rebuildAmbientCows(): void {
    this.clearAmbientCows();
    const w = this.world;
    if (!w) return;

    // Collect open meadow GRASS tiles (with at least 3 GRASS neighbors so cows have comfy room to graze)
    const spots: Array<[number, number]> = [];
    for (let z = 3; z < GRID - 3; z++) {
      for (let x = 3; x < GRID - 3; x++) {
        if (w.tiles[z][x] !== TileType.GRASS) continue;
        let gCount = 0;
        if (w.tiles[z - 1][x] === TileType.GRASS) gCount++;
        if (w.tiles[z + 1][x] === TileType.GRASS) gCount++;
        if (w.tiles[z][x - 1] === TileType.GRASS) gCount++;
        if (w.tiles[z][x + 1] === TileType.GRASS) gCount++;
        if (gCount >= 3) spots.push([x, z]);
      }
    }
    if (spots.length < 4) return;

    // Pick up to 12 well-spaced pasture positions deterministically
    const chosen: Array<[number, number]> = [];
    const stride = Math.max(1, Math.floor(spots.length / 26));
    for (let i = 0; i < spots.length && chosen.length < 12; i += stride) {
      const [sx, sz] = spots[i];
      if (chosen.every(([cx, cz]) => Math.hypot(cx - sx, cz - sz) >= 3.2)) {
        chosen.push([sx, sz]);
      }
    }

    chosen.forEach(([sx, sz], idx) => {
      const variant: 'holstein' | 'brown' = idx % 4 === 3 ? 'brown' : 'holstein';
      const rig = buildVoxelCow(variant);
      const x = sx + 0.5;
      const z = sz + 0.5;
      const yaw = ((idx * 1.97) % (Math.PI * 2));
      rig.group.position.set(x, 0.02, z);
      rig.group.rotation.y = yaw;
      this.ambientCowGroup.add(rig.group);
      this.ambientCows.push({
        rig,
        x,
        z,
        homeX: x,
        homeZ: z,
        targetX: x,
        targetZ: z,
        yaw,
        state: idx % 2 === 0 ? 'graze' : 'walk',
        timer: 1.5 + (idx % 5) * 1.1,
        walkPhase: idx * 0.9,
        tailPhase: idx * 1.4,
      });
    });
  }

  private applyMapEnvironment(envTheme: MapEnvTheme): void {
    if (this.currentEnvTheme === envTheme && this.outdoorYardGroup) return;
    this.currentEnvTheme = envTheme;
    const prof = MAP_ENV_PROFILES[envTheme];

    // Update sky fallback, horizon-matched fog & 3-point lighting rig in-place
    this.scene.background = new THREE.Color(prof.fogColor);
    this.scene.fog = new THREE.FogExp2(prof.fogColor, prof.fogDensity);
    this.hemiLight.color.setHex(prof.hemiSky);
    this.hemiLight.groundColor.setHex(prof.hemiGround);
    this.hemiLight.intensity = prof.hemiIntensity;
    this.sunLight.color.setHex(prof.sunColor);
    this.sunLight.intensity = prof.sunIntensity;
    this.sunOffset = [...prof.sunOffset];
    this.sunLight.position.set(
      this.sunLight.target.position.x + this.sunOffset[0],
      this.sunOffset[1],
      this.sunLight.target.position.z + this.sunOffset[2],
    );
    this.rimLight.color.setHex(prof.rimColor);
    this.rimLight.intensity = prof.rimIntensity;

    // Cleanly dispose previous outdoor sky dome & horizon backdrop before building new theme
    if (this.outdoorYardGroup) {
      this.scene.remove(this.outdoorYardGroup);
      this.disposeObject(this.outdoorYardGroup);
      this.outdoorYardGroup = null;
    }

    const yard = buildOutdoorYard(this.tex, envTheme);
    batchStaticUnitBoxes(yard.group, [], [yard.clouds, ...yard.turbines, ...yard.flares]);
    this.outdoorYardGroup = yard.group;
    this.cloudsGroup = yard.clouds;
    this.turbineRotors = yard.turbines;
    this.flareMeshes = yard.flares;
    yard.group.visible = this.gameState !== 'LOCKER';
    this.scene.add(yard.group);
  }

  private rebuildAllChunks(): void {
    const envTheme = resolveMapEnvTheme(this.world.mapId, this.world.style);
    this.applyMapEnvironment(envTheme);

    this.baseFloorMat.map =
      this.world.style === 'ammonia'
        ? this.tiledAmmoniaFloor
        : this.world.style === 'dairy'
          ? this.tiledDairyFloor
          : this.world.style === 'food'
            ? this.tiledFoodFloor
            : this.tiledChemFloor;
    this.baseFloorMat.needsUpdate = true;

    for (let cz = 0; cz < CHUNKS_PER_SIDE; cz++) {
      for (let cx = 0; cx < CHUNKS_PER_SIDE; cx++) {
        this.rebuildChunk(cx, cz, false);
      }
    }
    this.rebuildChunkIndex();
    this.rebuildAmbientCows();
    this.minimapDirty = true;
  }

  private rebuildChunkAndNeighbors(tx: number, tz: number): void {
    const cx = Math.floor(tx / CHUNK_SIZE);
    const cz = Math.floor(tz / CHUNK_SIZE);
    const toRebuild = new Set<string>([`${cx},${cz}`]);
    const lx = tx % CHUNK_SIZE;
    const lz = tz % CHUNK_SIZE;
    if (lx === 0 && cx > 0) toRebuild.add(`${cx - 1},${cz}`);
    if (lx === CHUNK_SIZE - 1 && cx < CHUNKS_PER_SIDE - 1) toRebuild.add(`${cx + 1},${cz}`);
    if (lz === 0 && cz > 0) toRebuild.add(`${cx},${cz - 1}`);
    if (lz === CHUNK_SIZE - 1 && cz < CHUNKS_PER_SIDE - 1) toRebuild.add(`${cx},${cz + 1}`);

    toRebuild.forEach((key) => {
      const [rx, rz] = key.split(',').map(Number);
      this.rebuildChunk(rx, rz, false);
    });
    this.rebuildChunkIndex();
    this.minimapDirty = true;
  }

  private rebuildChunk(cx: number, cz: number, refreshIndex = true): void {
    const existing = this.chunkGrid[cz][cx];
    if (existing) {
      this.mapGroup.remove(existing.group);
      this.disposeObject(existing.group);
      this.chunkGrid[cz][cx] = null;
    }

    const w = this.world;
    const x0 = cx * CHUNK_SIZE;
    const z0 = cz * CHUNK_SIZE;
    const x1 = Math.min(GRID, x0 + CHUNK_SIZE);
    const z1 = Math.min(GRID, z0 + CHUNK_SIZE);

    const group = new THREE.Group();
    const equipRigs: EquipmentRig[] = [];
    const dynamicFloors: DynamicFloorVisual[] = [];
    const vesselBadges: Array<{ key: string; sprite: THREE.Sprite }> = [];

    // 1. Batched InstancedMesh static layer (Walls, Themed Perimeters, Roads, Assembly Plazas, Ponds, F1 Catwalks & Railings)
    const staticLayer = buildChunkStaticLayer(
      x0,
      z0,
      CHUNK_SIZE,
      w.tiles,
      w.meta,
      w.upperTiles,
      this.chunkSharedMats,
      this.isSoftwareGl,
      this.currentEnvTheme ?? resolveMapEnvTheme(w.mapId, w.style),
    );
    group.add(staticLayer.group);

    // 2. Chunk-local instanced tiles (Cryo racks, Conveyors, Spawn Pads, Vent Pads, Heat Auras, CIP Nozzles) + interactive composite rigs
    const cryoCoords: Array<[number, number]> = [];
    const controlCoords: Array<[number, number]> = [];
    const scatterCoords: Array<[number, number]> = [];
    const conveyorCoords: Array<[number, number, number]> = [];
    const ventPadCoords: Array<[number, number]> = [];
    const heatAuraCoords: Array<[number, number]> = [];
    const nozzleCoords: Array<[number, number]> = [];
    const pipeMats =
      w.style === 'ammonia'
        ? this.pipeBridgeMatsAmmonia
        : w.style === 'dairy'
          ? this.pipeBridgeMatsDairy
          : w.style === 'food'
            ? this.pipeBridgeMatsFood
            : this.pipeBridgeMatsChem;

    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const t = w.tiles[z][x] as TileType;
        const dir = w.meta[z][x] & 3;
        const ut = w.upperTiles[z][x] as UpperTileType;

        if (Math.abs(x - w.seekerSpawn.x) <= 1 && Math.abs(z - w.seekerSpawn.z) <= 1) {
          controlCoords.push([x, z]);
        } else if (Math.abs(x - w.hiderSpawn.x) <= 1 && Math.abs(z - w.hiderSpawn.z) <= 1) {
          scatterCoords.push([x, z]);
        }

        if (t === TileType.CRYO_RACK) {
          cryoCoords.push([x, z]);
        } else if (t === TileType.CONVEYOR) {
          conveyorCoords.push([x, z, dir]);
        } else if (t === TileType.PIPE_BRIDGE) {
          const bridge = buildPipeBridgeRig(x, z, w.tiles, w.style, pipeMats);
          group.add(bridge);
        } else if (t === TileType.STEAM_VENT) {
          ventPadCoords.push([x, z]);

          const steamCloud = new THREE.Mesh(this.sharedSteamGeo, this.sharedSteamMat);
          steamCloud.position.set(x + 0.5, 1.15, z + 0.5);
          steamCloud.visible = false;
          group.add(steamCloud);
          dynamicFloors.push({ steamMesh: steamCloud, tx: x, tz: z, floor: 0, type: t });
        } else if (t === TileType.VALVE) {
          const steamCloud = new THREE.Mesh(this.sharedSteamGeo, this.sharedValveSteamMat);
          steamCloud.position.set(x + 0.5, 1.15, z + 0.5);
          steamCloud.visible = false;
          group.add(steamCloud);
          dynamicFloors.push({ steamMesh: steamCloud, tx: x, tz: z, floor: 0, type: t });
        } else if (t === TileType.CIP_ZONE) {
          const cipPad = new THREE.Mesh(this.sharedTileGeo, this.sharedCipDryMat);
          cipPad.position.set(x + 0.5, 0.012, z + 0.5);
          cipPad.receiveShadow = true;
          group.add(cipPad);

          nozzleCoords.push([x, z]);

          const mist = new THREE.Mesh(this.sharedCipMistGeo, this.sharedCipMistMat);
          mist.position.set(x + 0.5, 1.24, z + 0.5);
          mist.visible = false;
          group.add(mist);
          dynamicFloors.push({ padMesh: cipPad, cipMistMesh: mist, tx: x, tz: z, floor: 0, type: t });
        }

        // Passive 1-tile Reactor / Cracker Furnace THERMAL MASK heat aura pad
        if (!isSolidTile(t) && !isWaterShallow(t)) {
          const nearHeat = w.heatSources.some((r) => Math.abs(r.x - x) <= 1 && Math.abs(r.z - z) <= 1);
          if (nearHeat) {
            heatAuraCoords.push([x, z]);
          }
        }

        // Composite 3D Ground Equipment, Stairs & HSE Accessories (Walls, Barn Walls, Fences & Ponds already batched!)
        if (
          t === TileType.STAIR ||
          (isSolidTile(t) &&
            t !== TileType.WALL &&
            t !== TileType.BARN_WALL &&
            t !== TileType.FENCE &&
            t !== TileType.POND_DEEP)
        ) {
          const rig = buildEquipmentRig(t, x, z, this.tex, dir, 0, 0);
          group.add(rig.group);
          equipRigs.push(rig);

          if (isHidingVessel(t)) {
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
            const badgeY =
              t === TileType.MIXER
                ? 4.05
                : t === TileType.SILO
                  ? 3.4
                  : t === TileType.CRYSTALLIZER
                    ? 3.25
                    : t === TileType.DRUM
                      ? 2.4
                      : 2.85;
            sp.position.set(x + 0.5, badgeY, z + 0.5);
            sp.scale.set(1.65, 0.42, 1);
            sp.renderOrder = 22;
            sp.visible = false;
            group.add(sp);
            vesselBadges.push({ key: `${x},${z}`, sprite: sp });
          }
        }

        // Floor 1 Interactive Fixtures (Catwalk DCS Controllers, Isolation Valves & Elevated Hazard Signs)
        if (
          ut === UpperTileType.UPPER_CONTROLLER ||
          ut === UpperTileType.UPPER_VALVE ||
          ut === UpperTileType.UPPER_SIGN
        ) {
          const uRig = buildUpperFixtureRig(ut, x, z, this.tex);
          if (uRig) {
            group.add(uRig.group);
            equipRigs.push(uRig);
          }
          if (ut === UpperTileType.UPPER_VALVE) {
            const steamCloud = new THREE.Mesh(this.sharedUpperSteamGeo, this.sharedValveSteamMat);
            steamCloud.position.set(x + 0.5, FLOOR_HEIGHT + 1.12, z + 0.5);
            steamCloud.visible = false;
            group.add(steamCloud);
            dynamicFloors.push({ steamMesh: steamCloud, tx: x, tz: z, floor: 1, type: TileType.VALVE });
          }
        }
      }
    }

    if (cryoCoords.length > 0) {
      const cryoInst = new THREE.InstancedMesh(this.sharedTileGeo, this.sharedCryoMat, cryoCoords.length);
      cryoInst.receiveShadow = true;
      cryoCoords.forEach(([px, pz], idx) => {
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.position.set(px + 0.5, 0.015, pz + 0.5);
        _dummyObj.updateMatrix();
        cryoInst.setMatrixAt(idx, _dummyObj.matrix);
      });
      cryoInst.computeBoundingSphere();
      group.add(cryoInst);
    }

    if (conveyorCoords.length > 0) {
      const beltInst = new THREE.InstancedMesh(this.sharedBeltGeo, this.sharedConveyorMat, conveyorCoords.length);
      beltInst.receiveShadow = true;
      const rots = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
      conveyorCoords.forEach(([bx, bz, dir], idx) => {
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.rotation.set(0, rots[dir], 0);
        _dummyObj.position.set(bx + 0.5, 0.04, bz + 0.5);
        _dummyObj.updateMatrix();
        beltInst.setMatrixAt(idx, _dummyObj.matrix);
      });
      beltInst.computeBoundingSphere();
      group.add(beltInst);
    }

    if (ventPadCoords.length > 0) {
      const ventInst = new THREE.InstancedMesh(this.sharedTileGeo, this.sharedVentFloorMat, ventPadCoords.length);
      ventInst.receiveShadow = true;
      ventPadCoords.forEach(([vx, vz], idx) => {
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.position.set(vx + 0.5, 0.012, vz + 0.5);
        _dummyObj.updateMatrix();
        ventInst.setMatrixAt(idx, _dummyObj.matrix);
      });
      ventInst.computeBoundingSphere();
      group.add(ventInst);
    }

    if (heatAuraCoords.length > 0) {
      const auraInst = new THREE.InstancedMesh(this.sharedTileGeo, this.sharedAuraMat, heatAuraCoords.length);
      heatAuraCoords.forEach(([ax, az], idx) => {
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.position.set(ax + 0.5, 0.022, az + 0.5);
        _dummyObj.updateMatrix();
        auraInst.setMatrixAt(idx, _dummyObj.matrix);
      });
      auraInst.computeBoundingSphere();
      group.add(auraInst);
    }

    if (nozzleCoords.length > 0) {
      const nozInst = new THREE.InstancedMesh(this.sharedNozzleGeo, this.sharedNozzleMat, nozzleCoords.length);
      nozzleCoords.forEach(([nx, nz], idx) => {
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.position.set(nx + 0.5, 2.55, nz + 0.5);
        _dummyObj.updateMatrix();
        nozInst.setMatrixAt(idx, _dummyObj.matrix);
      });
      nozInst.computeBoundingSphere();
      group.add(nozInst);
    }

    const addSpawnInst = (coords: Array<[number, number]>, mat: THREE.MeshStandardMaterial) => {
      if (coords.length === 0) return;
      const inst = new THREE.InstancedMesh(this.sharedTileGeo, mat, coords.length);
      inst.receiveShadow = true;
      coords.forEach(([sx, sz], idx) => {
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.position.set(sx + 0.5, 0.018, sz + 0.5);
        _dummyObj.updateMatrix();
        inst.setMatrixAt(idx, _dummyObj.matrix);
      });
      inst.computeBoundingSphere();
      group.add(inst);
    };
    addSpawnInst(controlCoords, this.sharedControlMat);
    addSpawnInst(scatterCoords, this.sharedScatterMat);

    // 3. Batch all static UNIT_BOX sub-meshes (equipment rigs, pipe bridges, upper fixtures) into chunk-local InstancedMeshes!
    batchStaticUnitBoxes(group, equipRigs);

    this.mapGroup.add(group);
    this.chunkGrid[cz][cx] = { cx, cz, group, equipRigs, dynamicFloors, vesselBadges };
    if (refreshIndex) {
      this.rebuildChunkIndex();
      this.minimapDirty = true;
    }
  }

  // ---- Offscreen 128x128 Minimap Cache + Fast Live Radar Renderer ----
  private updateMinimapCache(): void {
    const ctx = this.minimapCacheCtx;
    if (!ctx || !this.world) return;
    const w = this.world;
    const img = ctx.createImageData(GRID, GRID);
    const data = img.data;

    for (let z = 0; z < GRID; z++) {
      for (let x = 0; x < GRID; x++) {
        const t = w.tiles[z][x] as TileType;
        const ut = w.upperTiles[z][x] as UpperTileType;
        let r = 34;
        let g = 45;
        let b = 56;

        if (t === TileType.WALL) {
          r = 86;
          g = 102;
          b = 118;
        } else if (t === TileType.BARN_WALL) {
          r = 178;
          g = 56;
          b = 48;
        } else if (t === TileType.GRASS) {
          r = 74;
          g = 148;
          b = 64;
        } else if (t === TileType.FENCE) {
          r = 152;
          g = 104;
          b = 62;
        } else if (t === TileType.HAY_BALE) {
          r = 222;
          g = 176;
          b = 58;
        } else if (t === TileType.ELECTROLYZER) {
          r = 52;
          g = 204;
          b = 178;
        } else if (t === TileType.FURNACE) {
          r = 238;
          g = 102;
          b = 34;
        } else if (t === TileType.ROAD) {
          r = 52;
          g = 62;
          b = 72;
        } else if (t === TileType.ASSEMBLY_ZONE) {
          r = 32;
          g = 138;
          b = 84;
        } else if (t === TileType.POND_SHALLOW) {
          r = 46;
          g = 166;
          b = 186;
        } else if (t === TileType.POND_DEEP) {
          r = 18;
          g = 76;
          b = 116;
        } else if (t === TileType.STAIR) {
          r = 245;
          g = 184;
          b = 46;
        } else if (t === TileType.REACTOR) {
          r = 235;
          g = 112;
          b = 34;
        } else if (isHidingVessel(t)) {
          r = 92;
          g = 198;
          b = 158;
        } else if (t === TileType.COLUMN || t === TileType.ABSORBER || t === TileType.PUMP) {
          r = 138;
          g = 158;
          b = 178;
        } else if (t === TileType.CONTROLLER || t === TileType.VALVE) {
          r = 88;
          g = 224;
          b = 230;
        } else if (t === TileType.PIPE_BRIDGE) {
          r = 96;
          g = 84;
          b = 62;
        } else if (t === TileType.CONVEYOR) {
          r = 72;
          g = 86;
          b = 98;
        } else if (t === TileType.COLUMN_5F) {
          r = 245;
          g = 178;
          b = 56;
        } else if (t === TileType.COLUMN_10F) {
          r = 92;
          g = 232;
          b = 242;
        } else if (t === TileType.FLARE_STACK) {
          r = 255;
          g = 114;
          b = 32;
        } else if (t === TileType.WIND_TURBINE) {
          r = 228;
          g = 244;
          b = 248;
        } else if (t === TileType.SOLAR_PANEL) {
          r = 46;
          g = 114;
          b = 198;
        } else if (t === TileType.COFFEE_SACK || t === TileType.ROASTER_TRAY) {
          r = 186;
          g = 132;
          b = 76;
        } else if (t === TileType.BARREL_PALLET || t === TileType.WELLHEAD_SKID) {
          r = 66;
          g = 136;
          b = 186;
        } else if (t === TileType.NOODLE_CRATE || t === TileType.SPICE_HOPPER) {
          r = 224;
          g = 148;
          b = 72;
        } else if (t === TileType.MILK_CHURN) {
          r = 214;
          g = 228;
          b = 238;
        } else if (t === TileType.FARM_TRACTOR) {
          r = 214;
          g = 56;
          b = 48;
        } else if (t === TileType.CRYO_RACK || t === TileType.CIP_ZONE) {
          r = 48;
          g = 108;
          b = 128;
        }

        // Overlay elevated Floor 1 Catwalks or Multi-Floor Tower Catwalk Rings
        const hasTowerDeck = w.towerDecks && w.towerDecks.has(`${x},${z}`);
        if (hasTowerDeck) {
          r = Math.round(r * 0.25 + 240 * 0.75);
          g = Math.round(g * 0.25 + 194 * 0.75);
          b = Math.round(b * 0.25 + 88 * 0.75);
        } else if (hasUpperDeck(ut)) {
          if (ut === UpperTileType.UPPER_CONTROLLER || ut === UpperTileType.UPPER_VALVE) {
            r = 110;
            g = 242;
            b = 248;
          } else if (ut === UpperTileType.PLATFORM_OPEN) {
            r = 138;
            g = 210;
            b = 232;
          } else {
            r = Math.round(r * 0.35 + 148 * 0.65);
            g = Math.round(g * 0.35 + 188 * 0.65);
            b = Math.round(b * 0.35 + 210 * 0.65);
          }
        }

        const idx = (z * GRID + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    this.minimapDirty = false;
  }

  public drawMinimap(canvas: HTMLCanvasElement, fullPlant: boolean): void {
    if (!this.world) return;
    if (this.minimapDirty) this.updateMinimapCache();

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const w = this.world;
    const pl = getPlayerEntity(w, this.config);
    const focusEnt =
      this.config.role === 'hider' && pl && pl.eliminated ? getSpectateTarget(w) || pl : pl;

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#0c1218';
    ctx.fillRect(0, 0, cw, ch);

    let sx = 0;
    let sz = 0;
    let span = GRID;
    if (!fullPlant && focusEnt) {
      span = 36;
      sx = Math.max(0, Math.min(GRID - span, focusEnt.x - span / 2));
      sz = Math.max(0, Math.min(GRID - span, focusEnt.z - span / 2));
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.minimapCacheCanvas, sx, sz, span, span, 0, 0, cw, ch);

    const toPxX = (wx: number) => ((wx - sx) / span) * cw;
    const toPxZ = (wz: number) => ((wz - sz) / span) * ch;
    const scale = cw / span;

    // Active acoustic ripples
    for (const rp of w.ripples) {
      const rx = toPxX(rp.x);
      const rz = toPxZ(rp.z);
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0.15, (rp.life / rp.maxLife) * 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rx, rz, Math.max(2, rp.r * scale), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Thermal pulse sweep ring
    for (const p of w.pulses) {
      ctx.save();
      ctx.strokeStyle = '#5ce1e6';
      ctx.globalAlpha = Math.max(0.2, p.life / p.maxLife);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toPxX(p.x), toPxZ(p.z), Math.max(2, p.r * scale), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dynamic Shift Event: Toxic Gas Leak zone overlay
    if (w.shiftEvent.type === 'toxic_gas' && w.shiftEvent.phase !== 'idle') {
      const gx = toPxX(w.shiftEvent.centerX);
      const gz = toPxZ(w.shiftEvent.centerZ);
      const gr = Math.max(4, w.shiftEvent.radius * scale);
      ctx.save();
      if (w.shiftEvent.phase === 'active') {
        ctx.fillStyle = 'rgba(163, 230, 53, 0.24)';
        ctx.beginPath();
        ctx.arc(gx, gz, gr, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.setLineDash([4, 3]);
      }
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gx, gz, gr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active Decoy Flares
    for (const fl of w.decoyFlares) {
      const fx = toPxX(fl.x);
      const fz = toPxZ(fl.z);
      ctx.save();
      ctx.fillStyle = '#ff6b35';
      ctx.beginPath();
      ctx.arc(fx, fz, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    }

    // Allies (in Hider mode) or Revealed / Final-30s Endgame Pinged Hiders (in Seeker mode)
    const endgamePingActive = this.config.role === 'seeker' && w.endgameRevealTimer > 0;
    const pulseWave = 0.5 + 0.5 * Math.sin(this.simTime * 11.0);

    for (const h of w.hiders) {
      if (h.eliminated) continue;
      if (focusEnt && h.id === focusEnt.id) continue;
      if (this.config.role === 'hider') {
        const hx = toPxX(h.x);
        const hz = toPxZ(h.z);
        ctx.fillStyle = h.hiddenVessel ? '#5ce1e6' : '#39e58c';
        ctx.beginPath();
        ctx.arc(hx, hz, 3.0, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.thermalRevealTimer > 0 || h.revealedTimer > 0 || endgamePingActive) {
        const hx = toPxX(h.x);
        const hz = toPxZ(h.z);
        const inBounds = hx >= 4 && hx <= cw - 4 && hz >= 4 && hz <= ch - 4;

        if (inBounds) {
          if (endgamePingActive) {
            ctx.save();
            ctx.strokeStyle = h.hiddenVessel ? '#f5a623' : '#ff4d4f';
            ctx.globalAlpha = 0.45 + 0.5 * pulseWave;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(hx, hz, 5.2 + pulseWave * 3.8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (h.hiddenVessel) {
            // Distinct square vessel frame so Seeker can tell Hider is concealed inside equipment
            ctx.save();
            ctx.strokeStyle = '#f5a623';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(hx - 4.8, hz - 4.8, 9.6, 9.6);
            ctx.restore();
          }

          ctx.fillStyle = '#ff4d4f';
          ctx.beginPath();
          ctx.arc(hx, hz, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffd6d6';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else if (endgamePingActive) {
          // Off-radar directional edge chevron in zoomed LOCAL mode
          const cxMid = cw * 0.5;
          const czMid = ch * 0.5;
          const ang = Math.atan2(hz - czMid, hx - cxMid);
          const pad = 7;
          const ex = Math.max(pad, Math.min(cw - pad, hx));
          const ez = Math.max(pad, Math.min(ch - pad, hz));
          ctx.save();
          ctx.translate(ex, ez);
          ctx.rotate(ang);
          ctx.fillStyle = h.hiddenVessel ? '#f5a623' : '#ff4d4f';
          ctx.strokeStyle = '#0c1218';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(5.2, 0);
          ctx.lineTo(-3.4, -3.6);
          ctx.lineTo(-3.4, 3.6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Player / Spectated Teammate marker & directional heading wedge
    if (focusEnt && !focusEnt.eliminated) {
      const px = toPxX(focusEnt.x);
      const pz = toPxZ(focusEnt.z);

      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(this.lookYaw);
      ctx.fillStyle = this.config.role === 'seeker' ? 'rgba(245, 166, 35, 0.34)' : 'rgba(57, 229, 140, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, Math.min(24, 9 * scale), -0.48, 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = this.config.role === 'seeker' ? '#f5a623' : '#ffffff';
      ctx.beginPath();
      ctx.arc(px, pz, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0c1218';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  private getLookAtTile(): { tx: number; tz: number; floor?: 0 | 1 } | null {
    const pl = getPlayerEntity(this.world, this.config);
    if (!pl || pl.floor >= 2) return null;
    const fx = Math.cos(this.lookYaw);
    const fz = Math.sin(this.lookYaw);
    for (let d = 0.55; d <= 2.25; d += 0.22) {
      const tx = Math.floor(pl.x + fx * d);
      const tz = Math.floor(pl.z + fz * d);
      if (tx < 0 || tz < 0 || tx >= GRID || tz >= GRID) break;
      if (pl.floor === 1) {
        const ut = this.world.upperTiles[tz][tx];
        if (ut === UpperTileType.UPPER_VALVE || ut === UpperTileType.UPPER_CONTROLLER) {
          return { tx, tz, floor: 1 };
        }
      } else {
        const t = this.world.tiles[tz][tx];
        if (isHidingVessel(t) || t === TileType.VALVE || t === TileType.CONTROLLER) {
          return { tx, tz, floor: 0 };
        }
      }
    }
    return null;
  }

  private getMovementVector(): { x: number; z: number } {
    const keyRight = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const keyFwd = (this.keys.up ? 1 : 0) - (this.keys.down ? 1 : 0);
    const rightIn = Math.max(-1, Math.min(1, keyRight + this.touchMove.x));
    const fwdIn = Math.max(-1, Math.min(1, keyFwd + this.touchMove.z));
    if (Math.abs(rightIn) < 0.05 && Math.abs(fwdIn) < 0.05) return { x: 0, z: 0 };

    const fx = Math.cos(this.lookYaw);
    const fz = Math.sin(this.lookYaw);
    const rx = -fz;
    const rz = fx;
    const vx = fx * fwdIn + rx * rightIn;
    const vz = fz * fwdIn + rz * rightIn;
    const len = Math.hypot(vx, vz) || 1;
    return { x: vx / len, z: vz / len };
  }

  private updateSunShadowFocus(fx: number, fz: number): void {
    const snap = GRAPHICS_PRESETS[this.graphicsQuality].shadowSnapMeters;
    const sx = Math.round(fx / snap) * snap;
    const sz = Math.round(fz / snap) * snap;
    if (sx === this.lastSunSnapX && sz === this.lastSunSnapZ) return;
    this.lastSunSnapX = sx;
    this.lastSunSnapZ = sz;
    this.sunLight.target.position.set(sx, 0, sz);
    this.sunLight.position.set(sx + this.sunOffset[0], this.sunOffset[1], sz + this.sunOffset[2]);
  }

  private setCameraFov(nextFov: number): void {
    if (Math.abs(this.camera.fov - nextFov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateCamera(dt: number): void {
    const shakeX = this.world.shake > 0 ? (Math.random() - 0.5) * this.world.shake : 0;
    const shakeY = this.world.shake > 0 ? (Math.random() - 0.5) * this.world.shake : 0;

    if (this.gameState === 'LOCKER') {
      _v3a.set(-37.2, 1.85, -34.0);
      _v3b.set(-37.2, 1.18, -38.0);
      this.camPosCur.lerp(_v3a, 1 - Math.exp(-8 * dt));
      this.camLookCur.lerp(_v3b, 1 - Math.exp(-8 * dt));
      this.camera.position.copy(this.camPosCur);
      this.camera.lookAt(this.camLookCur);
      this.currentFov = THREE.MathUtils.damp(this.currentFov, 42, 8, dt);
      this.setCameraFov(this.currentFov);
      this.updateSunShadowFocus(-38, -38);
      return;
    }

    if (this.gameState === 'WELCOME') {
      // Minecraft-inspired rotating panoramic camera sweeping over the 64x64 two-floor industrial plant
      const orbitA = this.simTime * 0.085 + 0.55;
      const dist = 24.0;
      const cx = GRID / 2;
      const cz = GRID / 2;
      const camY = 13.5 + Math.sin(this.simTime * 0.22) * 1.4;
      _v3a.set(cx + Math.cos(orbitA) * dist, camY, cz + Math.sin(orbitA) * dist);
      _v3b.set(
        cx + Math.cos(orbitA + 1.05) * 4.5,
        2.6 + Math.sin(this.simTime * 0.17) * 0.6,
        cz + Math.sin(orbitA + 1.05) * 4.5,
      );
      this.camPosCur.lerp(_v3a, 1 - Math.exp(-4.5 * dt));
      this.camLookCur.lerp(_v3b, 1 - Math.exp(-4.5 * dt));
      this.camera.position.copy(this.camPosCur);
      this.camera.lookAt(this.camLookCur);
      this.currentFov = THREE.MathUtils.damp(this.currentFov, 54, 6, dt);
      this.setCameraFov(this.currentFov);
      this.updateSunShadowFocus(cx, cz);
      return;
    }

    if (this.gameState === 'SETUP') {
      // Elevated architectural overview over the 64x64 industrial facility
      const orbitA = this.simTime * 0.075 + Math.PI * 0.25;
      const dist = 30.5;
      const cx = GRID / 2;
      const cz = GRID / 2;
      _v3a.set(cx + Math.cos(orbitA) * dist, 20.5, cz + Math.sin(orbitA) * dist);
      _v3b.set(cx, 1.4, cz);
      this.camPosCur.lerp(_v3a, 1 - Math.exp(-5 * dt));
      this.camLookCur.lerp(_v3b, 1 - Math.exp(-5 * dt));
      this.camera.position.copy(this.camPosCur);
      this.camera.lookAt(this.camLookCur);
      this.currentFov = THREE.MathUtils.damp(this.currentFov, 48, 6, dt);
      this.setCameraFov(this.currentFov);
      this.updateSunShadowFocus(cx, cz);
      return;
    }

    if (this.gameState === 'EDITOR') {
      const targetYaw = Math.PI * 0.25 + this.config.camRot * (Math.PI / 2);
      let diff = targetYaw - this.editorYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.editorYaw += diff * (1 - Math.exp(-10 * dt));

      const panSpeed = 24 * dt * this.editorZoom;
      const keyRight = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const keyUp = (this.keys.up ? 1 : 0) - (this.keys.down ? 1 : 0);
      if (keyRight !== 0 || keyUp !== 0) {
        const fx = -Math.cos(this.editorYaw);
        const fz = -Math.sin(this.editorYaw);
        const rx = -fz;
        const rz = fx;
        this.editorTargetX = Math.max(4, Math.min(GRID - 4, this.editorTargetX + (fx * keyUp + rx * keyRight) * panSpeed));
        this.editorTargetZ = Math.max(4, Math.min(GRID - 4, this.editorTargetZ + (fz * keyUp + rz * keyRight) * panSpeed));
      }

      const fitDist = 30.0 * this.editorZoom;
      const baseTargetY = this.editorFloor === 1 ? FLOOR_HEIGHT + 0.3 : 0.3;
      const elevY = baseTargetY + fitDist * 0.92;
      const horizR = fitDist * 0.62;
      _v3a.set(
        this.editorTargetX + Math.cos(this.editorYaw) * horizR,
        elevY,
        this.editorTargetZ + Math.sin(this.editorYaw) * horizR,
      );
      _v3b.set(this.editorTargetX, baseTargetY, this.editorTargetZ);

      this.camPosCur.lerp(_v3a, 1 - Math.exp(-10 * dt));
      this.camLookCur.lerp(_v3b, 1 - Math.exp(-10 * dt));
      this.camera.position.copy(this.camPosCur);
      this.camera.lookAt(this.camLookCur);
      this.currentFov = THREE.MathUtils.damp(this.currentFov, 46, 8, dt);
      this.setCameraFov(this.currentFov);
      this.updateSunShadowFocus(this.editorTargetX, this.editorTargetZ);
      return;
    }

    const rawPl = getPlayerEntity(this.world, this.config);
    const isSpectating = this.config.role === 'hider' && Boolean(rawPl && rawPl.eliminated);
    const pl = isSpectating ? getSpectateTarget(this.world) || rawPl : rawPl;
    if (!pl) return;
    this.updateSunShadowFocus(pl.x, pl.z);

    if (!isSpectating && (this.config.role === 'seeker' || this.config.cameraMode === 'first')) {
      const fx = Math.cos(this.lookYaw);
      const fz = Math.sin(this.lookYaw);
      const bob = pl.walkAnim > 0 && pl.grounded && !pl.hiddenVessel ? Math.sin(pl.walkAnim * 2.1) * 0.055 : 0;

      if (pl.hiddenVessel) {
        _v3a.set(pl.x + fx * 0.56, pl.y + 1.38, pl.z + fz * 0.56);
      } else {
        _v3a.set(pl.x, pl.y + 1.54 + bob, pl.z);
      }
      const cp = Math.cos(this.lookPitch);
      const sp = Math.sin(this.lookPitch);
      _v3b.set(_v3a.x + fx * cp * 6, _v3a.y + sp * 6, _v3a.z + fz * cp * 6);

      this.camPosCur.lerp(_v3a, 1 - Math.exp(-24 * dt));
      this.camera.position.set(this.camPosCur.x + shakeX * 0.4, this.camPosCur.y + shakeY * 0.4, this.camPosCur.z);
      this.camera.lookAt(_v3b);

      const targetFov = (this.keys.sprint && pl.stamina > 5 && pl.walkAnim > 0) || pl.adrenalineTimer > 0 ? 82 : 74;
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 9, dt);
      this.setCameraFov(this.currentFov);
      return;
    }

    // 3rd-Person Zoomable Chase Camera (2.2m to 12.5m) with 3D Wall & Floor 1 Catwalk Collision Pull-In
    this.thirdZoomCur = THREE.MathUtils.damp(this.thirdZoomCur, this.thirdZoomTarget, 10, dt);
    const backX = -Math.cos(this.lookYaw);
    const backZ = -Math.sin(this.lookYaw);
    const zoomScale = this.thirdZoomCur / 4.8;
    const pivotY = pl.y + 1.42;
    const rawRelHeight = Math.max(0.6, Math.min(8.6, 1.15 * zoomScale - this.lookPitch * (1.8 + this.thirdZoomCur * 0.42)));
    const desiredCamY = pivotY + rawRelHeight;

    let actualDist = this.thirdZoomCur;
    let clampedCamY = desiredCamY;
    for (let d = 0.6; d <= this.thirdZoomCur; d += 0.25) {
      const tFrac = d / this.thirdZoomCur;
      const cx = pl.x + backX * d;
      const cz = pl.z + backZ * d;
      const cy = pivotY + rawRelHeight * tFrac;
      const tx = Math.floor(cx);
      const tz = Math.floor(cz);
      if (tx < 0 || tz < 0 || tx >= GRID || tz >= GRID) {
        actualDist = Math.max(1.1, d - 0.35);
        break;
      }
      const tile = this.world.tiles[tz][tx];
      const ut = this.world.upperTiles[tz][tx];

      // Block against tall ground obstacles / walls / climbable column shafts if ray passes below their top
      if (isSolidTile(tile) && !isWaterDeep(tile)) {
        const obsTop = getGroundObstacleTop(tile);
        if (cy < obsTop + 0.12) {
          actualDist = Math.max(1.1, d - 0.35);
          break;
        }
      }
      // Block against Floor 1 upper fixtures only at Floor 1 elevation band
      if (cy >= FLOOR_HEIGHT - 0.2 && cy < FLOOR_HEIGHT + 2.2 && isUpperSolidFixture(ut)) {
        actualDist = Math.max(1.1, d - 0.35);
        break;
      }
      // Prevent slicing directly inside a Floor 1 steel deck when walking underneath on Floor 0
      if (pl.y < FLOOR_HEIGHT - 0.6 && hasUpperDeck(ut) && cy >= FLOOR_HEIGHT - 0.24 && cy <= FLOOR_HEIGHT + 0.32) {
        clampedCamY = Math.min(clampedCamY, FLOOR_HEIGHT - 0.28);
      }
    }

    const finalFrac = actualDist / Math.max(0.01, this.thirdZoomCur);
    const finalY = Math.max(pl.y + 0.85, Math.min(clampedCamY, pivotY + rawRelHeight * finalFrac));
    _v3a.set(pl.x + backX * actualDist, finalY, pl.z + backZ * actualDist);
    _v3b.set(pl.x + Math.cos(this.lookYaw) * 1.5, pl.y + 1.35 + this.lookPitch * 1.6, pl.z + Math.sin(this.lookYaw) * 1.5);

    this.camPosCur.lerp(_v3a, 1 - Math.exp(-14 * dt));
    this.camLookCur.lerp(_v3b, 1 - Math.exp(-15 * dt));
    this.camera.position.set(this.camPosCur.x + shakeX * 0.6, this.camPosCur.y + shakeY * 0.6, this.camPosCur.z);
    this.camera.lookAt(this.camLookCur);
    this.currentFov = THREE.MathUtils.damp(this.currentFov, 64, 8, dt);
    this.setCameraFov(this.currentFov);
  }

  private sync3DSceneVisuals(dt: number): void {
    const w = this.world;

    // 1. Scroll Conveyor UV texture, drift clouds, spin Green Ammonia wind turbines, flicker flare stacks & shimmer ponds
    this.tex.conveyor.offset.y = (this.simTime * 1.45) % 1;
    this.cloudsGroup.position.x = ((this.simTime * 0.55) % 88) - 44;
    for (let i = 0; i < this.turbineRotors.length; i++) {
      this.turbineRotors[i].rotation.z = this.simTime * 1.15 + i * 1.05;
    }
    for (let i = 0; i < this.flareMeshes.length; i++) {
      const flick = 0.85 + 0.3 * Math.sin(this.simTime * 12 + i * 2.1);
      this.flareMeshes[i].scale.set(0.92 + 0.12 * flick, flick, 0.92 + 0.12 * flick);
    }
    this.chunkSharedMats.pondWater.opacity = 0.64 + 0.08 * Math.sin(this.simTime * 2.4);
    this.chunkSharedMats.pondWater.emissiveIntensity = 0.3 + 0.1 * Math.sin(this.simTime * 1.9 + 0.8);
    this.sharedAuraMat.opacity = 0.13 + 0.06 * Math.sin(this.simTime * 3.8);

    // 2. Locker avatar gentle animation (early-out when in Locker — plant scene is hidden!)
    if (this.gameState === 'LOCKER') {
      if (this.lockerAvatar) {
        if (this.lockerAutoSpin) this.lockerYaw += dt * 0.7;
        this.lockerAvatar.group.rotation.y = this.lockerYaw;
        const sw = Math.sin(this.simTime * 4.5) * 0.42;
        this.lockerAvatar.leftArm.rotation.x = sw;
        this.lockerAvatar.rightArm.rotation.x = -sw;
        this.lockerAvatar.leftLeg.rotation.x = -sw;
        this.lockerAvatar.rightLeg.rotation.x = sw;
      }
      return;
    }

    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const qSpec = GRAPHICS_PRESETS[this.graphicsQuality];

    // 3. Dynamic Floor Hazards (Steam Vents, Valves, CIP mist & wet epoxy via shared material swap)
    for (const fv of this.dynamicFloors) {
      if (fv.type === TileType.STEAM_VENT && fv.steamMesh) {
        const v = getVentAt(w, fv.tx, fv.tz);
        fv.steamMesh.visible = !!(v && v.active);
        if (fv.steamMesh.visible) {
          fv.steamMesh.scale.y = 0.92 + 0.14 * Math.sin(this.simTime * 7 + fv.tx);
        }
      }
      if (fv.type === TileType.VALVE && fv.steamMesh) {
        const vl = getValveAt(w, fv.tx, fv.tz, fv.floor);
        fv.steamMesh.visible = !!(vl && vl.activeTimer > 0);
      }
      if (fv.type === TileType.CIP_ZONE && fv.padMesh) {
        const c = getCipAt(w, fv.tx, fv.tz);
        if (fv.cipMistMesh) fv.cipMistMesh.visible = !!(c && c.active);
        const wet = !!(c && (c.active || c.wetTimer > 0));
        const desiredMat = wet ? this.sharedCipWetMat : this.sharedCipDryMat;
        if (fv.padMesh.material !== desiredMat) {
          fv.padMesh.material = desiredMat;
        }
      }
    }

    // 4. Equipment Animations, Wind Socks & Vessel Status Badges (distance-culled by Quality preset)
    const animCullDistSq = qSpec.animCullDistSq;
    for (const rig of this.equipRigs) {
      const dx = rig.x - camX;
      const dz = rig.z - camZ;
      const distSq = dx * dx + dz * dz;
      const nearby = distSq < animCullDistSq;

      if (nearby) {
        if (rig.beaconMat && rig.type !== TileType.CONTROLLER) {
          rig.beaconMat.emissiveIntensity = Math.sin(this.simTime * 5 + rig.x + rig.z) > 0 ? 1.8 : 0.25;
        }

        if (rig.spinMesh) {
          if (rig.type === TileType.PUMP) {
            rig.spinMesh.rotation.x += dt * 14.0;
          } else if (rig.type === TileType.MIXER) {
            rig.spinMesh.rotation.y += dt * 3.8;
          } else if (rig.type === TileType.ROASTER_TRAY) {
            rig.spinMesh.rotation.y += dt * 1.65;
          }
        }

        if (rig.turbineRotor) {
          rig.turbineRotor.rotation.z = this.simTime * 1.45 + rig.x * 0.7 + rig.z * 0.3;
        }

        if (rig.flareMesh) {
          const flick = 0.84 + 0.32 * Math.sin(this.simTime * 13.5 + rig.x * 1.7 + rig.z);
          rig.flareMesh.scale.set(0.38 + 0.08 * flick, 0.82 * flick + 0.22, 0.38 + 0.08 * flick);
        }

        if (rig.windSockMesh) {
          rig.windSockMesh.rotation.y = Math.sin(this.simTime * 1.8 + rig.x * 0.2) * 0.28;
          rig.windSockMesh.rotation.z = -0.14 + Math.sin(this.simTime * 3.6 + rig.z * 0.3) * 0.09;
        }

        if (rig.crystalMat) {
          rig.crystalMat.emissiveIntensity = 0.72 + 0.35 * Math.sin(this.simTime * 3.2 + rig.x);
        }

        if (rig.type === TileType.CONTROLLER && rig.screenMat && rig.beaconMat) {
          const ctrl = getControllerAt(w, rig.x, rig.z, rig.floor);
          if (ctrl && ctrl.activeTimer > 0) {
            const pulse = Math.sin(this.simTime * 16) > 0 ? 1.9 : 0.5;
            const colHex = ctrl.mode === 'scan' ? 0x5ce1e6 : 0xf5a623;
            rig.screenMat.emissive.setHex(colHex);
            rig.screenMat.emissiveIntensity = pulse * 0.75;
            rig.beaconMat.color.setHex(colHex);
            rig.beaconMat.emissive.setHex(colHex);
            rig.beaconMat.emissiveIntensity = pulse;
          } else if (ctrl && ctrl.cooldown > 0) {
            rig.screenMat.emissive.setHex(0x283645);
            rig.screenMat.emissiveIntensity = 0.25;
            rig.beaconMat.color.setHex(0x637587);
            rig.beaconMat.emissive.setHex(0x26313d);
            rig.beaconMat.emissiveIntensity = 0.3;
          } else {
            rig.screenMat.emissive.setHex(0x28b873);
            rig.screenMat.emissiveIntensity = 0.65 + 0.15 * Math.sin(this.simTime * 3 + rig.x);
            rig.beaconMat.color.setHex(0x39e58c);
            rig.beaconMat.emissive.setHex(0x1db868);
            rig.beaconMat.emissiveIntensity = 1.1;
          }
        }

        if (rig.type === TileType.INSTRUMENT && rig.screenMat) {
          const disturbed =
            w.valves.some((vl) => vl.activeTimer > 0 && Math.hypot(vl.x - rig.x, vl.z - rig.z) <= 5.5) ||
            w.controllers.some((c) => c.activeTimer > 0 && Math.hypot(c.x - rig.x, c.z - rig.z) <= 5.5);
          if (disturbed) {
            rig.screenMat.color.setHex(0xf5a623);
            rig.screenMat.emissive.setHex(0xe68a00);
            rig.screenMat.emissiveIntensity = Math.sin(this.simTime * 12) > 0 ? 1.5 : 0.5;
          } else {
            rig.screenMat.color.setHex(0x5ce1e6);
            rig.screenMat.emissive.setHex(0x22a6b3);
            rig.screenMat.emissiveIntensity = 0.9;
          }
        }

        if (rig.type === TileType.VALVE && rig.wheelMat && rig.wheelMesh) {
          const vl = getValveAt(w, rig.x, rig.z, rig.floor);
          if (vl && vl.activeTimer > 0) {
            rig.wheelMesh.rotation.y += dt * 7.5;
            rig.wheelMat.color.setHex(0xf5a623);
            rig.wheelMat.emissive.setHex(0x9c5d0c);
          } else if (vl && vl.cooldown > 0) {
            rig.wheelMat.color.setHex(0x637587);
            rig.wheelMat.emissive.setHex(0x1e2730);
          } else {
            rig.wheelMat.color.setHex(0x39e58c);
            rig.wheelMat.emissive.setHex(0x168049);
          }
        }
      }

      if (rig.floor === 0) {
        const vessel = getVesselAt(w, rig.x, rig.z);
        if (vessel) {
          if (nearby && rig.knockMat) {
            rig.knockMat.emissive.setHex(vessel.knockFlash > 0 ? 0xffae38 : 0x000000);
            rig.knockMat.emissiveIntensity = vessel.knockFlash > 0 ? 0.65 : 0;
          }
          if (nearby && rig.ledMat) {
            if (vessel.defrostTimer > 0) {
              rig.ledMat.color.setHex(0xff7a33);
              rig.ledMat.emissive.setHex(0xcc4400);
            } else if (vessel.occupant) {
              rig.ledMat.color.setHex(0x39e58c);
              rig.ledMat.emissive.setHex(0x18a35a);
            } else {
              rig.ledMat.color.setHex(0x5ce1e6);
              rig.ledMat.emissive.setHex(0x289da6);
            }
          }
          const vsp = this.vesselBadges.get(`${vessel.x},${vessel.z}`);
          if (vsp) {
            let vBadgeArgs: [string, string, string, string, number?] | null = null;
            if (isColdVessel(vessel.type) && vessel.defrostTimer > 0) {
              vBadgeArgs = [`DEFROST ${Math.ceil(vessel.defrostTimer)}s`, '#261812', '#ff7a33', '#ffbe99'];
            } else if (
              vessel.occupant &&
              (vessel.occupant.isPlayer ||
                vessel.occupant.thermalRevealTimer > 0 ||
                this.config.role === 'hider')
            ) {
              if (vessel.occupant.thermalRevealTimer > 0) {
                vBadgeArgs = ['THERMAL!', '#4a1114', '#ff4d4f', '#ffd6d6'];
              } else if (isColdVessel(vessel.type) && vessel.occupant.isPlayer) {
                const lim = getColdVesselLimits(vessel.type);
                const frac = Math.round((vessel.occupant.shiverMeter / lim.shiverLimit) * 20) / 20;
                vBadgeArgs = ['SHIVERING', '#102330', '#5ce1e6', '#d6fbff', frac];
              } else if (!vessel.occupant.isPlayer && this.config.role === 'hider') {
                vBadgeArgs = ['ALLY HIDING', '#11241c', '#39e58c', '#c4ffe0'];
              } else {
                const mask = vessel.type === TileType.REACTOR;
                vBadgeArgs = [mask ? 'THERMAL MASK' : 'CONCEALED', '#11241c', '#39e58c', '#c4ffe0'];
              }
            }
            if (vBadgeArgs) {
              const bKey = `${vBadgeArgs[0]}|${vBadgeArgs[1]}|${vBadgeArgs[2]}|${vBadgeArgs[4] ?? -1}`;
              if (vsp.userData.badgeKey !== bKey) {
                vsp.userData.badgeKey = bKey;
                vsp.material.map = getBadgeTexture(vBadgeArgs[0], vBadgeArgs[1], vBadgeArgs[2], vBadgeArgs[3], vBadgeArgs[4]);
              }
              vsp.visible = true;
            } else {
              vsp.visible = false;
            }
          }
        }
      }
    }

    // 4b. Animate Pasture Grazing Voxel Cows (Dairy Farm & custom pastures)
    for (const cow of this.ambientCows) {
      cow.timer -= dt;
      cow.rig.tail.rotation.z = Math.sin(this.simTime * 2.5 + cow.tailPhase) * 0.28;

      if (cow.state === 'walk') {
        const dx = cow.targetX - cow.x;
        const dz = cow.targetZ - cow.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25 || cow.timer <= 0) {
          cow.state = 'graze';
          cow.timer = 3.2 + ((cow.tailPhase * 1.7 + this.simTime) % 4.0);
        } else {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - cow.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          cow.yaw += diff * Math.min(1, dt * 3.5);

          const step = 0.62 * dt;
          const nx = cow.x + Math.sin(cow.yaw) * step;
          const nz = cow.z + Math.cos(cow.yaw) * step;
          const ntx = Math.floor(nx);
          const ntz = Math.floor(nz);
          if (ntx > 1 && ntz > 1 && ntx < GRID - 2 && ntz < GRID - 2 && w.tiles[ntz][ntx] === TileType.GRASS) {
            cow.x = nx;
            cow.z = nz;
          } else {
            cow.state = 'graze';
            cow.timer = 2.6;
          }
          cow.walkPhase += dt * 5.2;
          const swing = Math.sin(cow.walkPhase) * 0.38;
          cow.rig.legs[0].rotation.x = swing;
          cow.rig.legs[3].rotation.x = swing;
          cow.rig.legs[1].rotation.x = -swing;
          cow.rig.legs[2].rotation.x = -swing;
          cow.rig.headGroup.rotation.x += (0.06 - cow.rig.headGroup.rotation.x) * Math.min(1, dt * 5);
        }
      } else {
        // Grazing pause: lower head to nibble grass & settle legs
        const grazePitch = 0.72 + Math.sin(this.simTime * 3.8 + cow.tailPhase) * 0.1;
        cow.rig.headGroup.rotation.x += (grazePitch - cow.rig.headGroup.rotation.x) * Math.min(1, dt * 3.8);
        for (const leg of cow.rig.legs) {
          leg.rotation.x *= Math.max(0, 1 - dt * 6);
        }
        if (cow.timer <= 0) {
          // Pick a nearby GRASS tile within 3.5 tiles of pasture home
          let picked = false;
          for (let attempt = 0; attempt < 6; attempt++) {
            const ang = ((this.simTime * 3.7 + cow.tailPhase * 2.3 + attempt * 1.1) % (Math.PI * 2));
            const rad = 1.4 + ((attempt * 0.7 + cow.walkPhase) % 2.4);
            const cx = cow.homeX + Math.cos(ang) * rad;
            const cz = cow.homeZ + Math.sin(ang) * rad;
            const tx = Math.floor(cx);
            const tz = Math.floor(cz);
            if (tx > 1 && tz > 1 && tx < GRID - 2 && tz < GRID - 2 && w.tiles[tz][tx] === TileType.GRASS) {
              cow.targetX = cx;
              cow.targetZ = cz;
              picked = true;
              break;
            }
          }
          if (picked) {
            cow.state = 'walk';
            cow.timer = 5.5;
          } else {
            cow.timer = 3.0;
          }
        }
      }
      cow.rig.group.position.set(cow.x, 0.02, cow.z);
      cow.rig.group.rotation.y = cow.yaw;
    }

    // 5. Update Always-Visible Seeker FOV Floor Cone Mesh (Zero-GC dynamic BufferAttribute in-place!)
    if ((this.gameState === 'PLAYING' || this.gameState === 'PAUSED') && w.fovPoly.length > 2 && w.seeker) {
      const p0 = w.fovPoly[0];
      const triCount = Math.min(MAX_FOV_TRIANGLES, w.fovPoly.length - 2);
      const arr = this.fovPositions;
      let o = 0;
      for (let i = 1; i <= triCount; i++) {
        const p1 = w.fovPoly[i];
        const p2 = w.fovPoly[i + 1];
        arr[o++] = p0.x;
        arr[o++] = 0;
        arr[o++] = p0.z;
        arr[o++] = p1.x;
        arr[o++] = 0;
        arr[o++] = p1.z;
        arr[o++] = p2.x;
        arr[o++] = 0;
        arr[o++] = p2.z;
      }
      this.fovMesh.geometry.setDrawRange(0, triCount * 3);
      this.fovPosAttr.needsUpdate = true;
      this.fovMesh.position.y = w.seeker.y + 0.045;
      const fovMat = this.fovMesh.material as THREE.MeshBasicMaterial;
      const seekerStunned = w.seeker.stunTimer > 0;
      const fovAlerting =
        !seekerStunned &&
        w.graceTimer <= 0 &&
        (w.revealedInFov || (w.spotLockActive && w.spotLockTimer >= SPOT_LOCK_DURATION));
      const fovLocking = !seekerStunned && w.graceTimer <= 0 && w.spotLockActive && w.spotLockTimer < SPOT_LOCK_DURATION;
      fovMat.color.setHex(
        seekerStunned ? 0x5ce1e6 : w.graceTimer > 0 ? 0x5ce1e6 : fovAlerting ? 0xff4d4f : fovLocking ? 0xff9f1a : 0xf5a623,
      );
      fovMat.opacity = seekerStunned
        ? 0.09 + 0.05 * Math.sin(this.simTime * 18)
        : w.graceTimer > 0
          ? 0.16
          : fovAlerting
            ? 0.4
            : fovLocking
              ? 0.34
              : 0.25;
      this.fovMesh.visible = true;
    } else {
      this.fovMesh.visible = false;
    }

    // 6. Articulated Minecraft Entities (with 3D jumping, stair elevation & wading animation!)
    const allEnts = this.scratchAllEnts;
    allEnts.length = 0;
    if (w.seeker) allEnts.push(w.seeker);
    for (let i = 0; i < w.hiders.length; i++) allEnts.push(w.hiders[i]);

    for (const ent of allEnts) {
      const vis = this.entityVisuals.get(ent.id);
      if (!vis) continue;

      if (ent.eliminated) {
        vis.rig.bodyRoot.visible = false;
        vis.rig.thermalOutline.visible = false;
        vis.badgeSprite.visible = false;
        continue;
      }

      const concealedFromPlayer =
        this.config.role === 'seeker' &&
        ent.role === 'hider' &&
        !ent.hiddenVessel &&
        ent.thermalRevealTimer <= 0 &&
        ent.revealedTimer <= 0 &&
        w.seeker &&
        ent.floor === 0 &&
        isTileMisted(w, Math.floor(ent.x), Math.floor(ent.z)) &&
        Math.hypot(ent.x - w.seeker.x, ent.z - w.seeker.z) > 1.8;

      const waterSink = ent.inWater && ent.grounded ? -0.14 : 0;
      vis.rig.group.position.set(ent.x, ent.y + waterSink, ent.z);
      vis.rig.group.rotation.y = Math.PI / 2 - ent.facing;

      if (ent.stunTimer > 0) {
        // Stunned jitter recoil pose
        const jolt = Math.sin(this.simTime * 28) * 0.26;
        vis.rig.leftArm.rotation.x = -0.85 + jolt;
        vis.rig.rightArm.rotation.x = -0.85 - jolt;
        vis.rig.leftLeg.rotation.x = 0.08;
        vis.rig.rightLeg.rotation.x = -0.08;
        vis.rig.bodyRoot.position.y = Math.abs(Math.sin(this.simTime * 24)) * 0.035;
      } else if (!ent.grounded) {
        // Dynamic mid-air jump tuck pose
        vis.rig.leftArm.rotation.x = -0.55;
        vis.rig.rightArm.rotation.x = 0.45;
        vis.rig.leftLeg.rotation.x = 0.48;
        vis.rig.rightLeg.rotation.x = -0.35;
        vis.rig.bodyRoot.position.y = 0.04;
      } else {
        const swing = ent.walkAnim > 0 ? Math.sin(ent.walkAnim * 2.0) * 0.62 : 0;
        vis.rig.leftArm.rotation.x = swing;
        vis.rig.rightArm.rotation.x = -swing;
        vis.rig.leftLeg.rotation.x = -swing;
        vis.rig.rightLeg.rotation.x = swing;
        vis.rig.bodyRoot.position.y = ent.walkAnim > 0 ? Math.abs(Math.sin(ent.walkAnim * 2.0)) * 0.05 : 0;
      }

      // Tilt Seeker head vertically when looking up/down toward Hiders on another height
      vis.rig.headGroup.rotation.x = ent.role === 'seeker' ? -ent.lookPitch : 0;

      // Smooth fading white emissive flash on stunned Seeker body (visible to Hiders)
      if (ent.role === 'seeker') {
        const stunFrac = ent.stunTimer > 0 ? Math.max(0, Math.min(1, ent.stunTimer / STUN_DURATION)) : 0;
        if (stunFrac > 0 || vis.rig.bodyRoot.userData.wasStunFlashed) {
          vis.rig.bodyRoot.userData.wasStunFlashed = stunFrac > 0;
          vis.rig.bodyRoot.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh)) return;
            const mat = obj.material;
            if (!(mat instanceof THREE.MeshStandardMaterial)) return;
            if (mat.userData.baseEmissiveHex === undefined) {
              mat.userData.baseEmissiveHex = mat.emissive.getHex();
              mat.userData.baseEmissiveIntensity = mat.emissiveIntensity;
            }
            if (stunFrac > 0) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = Math.max(mat.userData.baseEmissiveIntensity as number, stunFrac * 1.15);
            } else {
              mat.emissive.setHex(mat.userData.baseEmissiveHex as number);
              mat.emissiveIntensity = mat.userData.baseEmissiveIntensity as number;
            }
          });
        }
      }

      const hideBody =
        !!ent.hiddenVessel ||
        concealedFromPlayer ||
        (ent.isPlayer && this.config.cameraMode === 'first');
      vis.rig.bodyRoot.visible = !hideBody;
      vis.rig.thermalOutline.visible = ent.thermalRevealTimer > 0 || ent.revealedTimer > 0;

      let badge: [string, string, string, string] | null = null;
      if (!hideBody && (this.gameState === 'PLAYING' || this.gameState === 'PAUSED')) {
        if (ent.stunTimer > 0) {
          badge = [`STUNNED ${ent.stunTimer.toFixed(1)}s`, '#0e2430', '#5ce1e6', '#d8fcff'];
        } else if (ent.thermalRevealTimer > 0 || ent.revealedTimer > 0) {
          badge = ['REVEALED!', '#4a1114', '#ff4d4f', '#ffd6d6'];
        } else if (ent.badgeTimer > 0 && ent.alertBadge) {
          const excl = ent.alertBadge === '!';
          badge = [ent.alertBadge, excl ? '#5c1214' : '#2e2410', excl ? '#ff4d4f' : '#f5a623', '#ffffff'];
        } else if (ent.role === 'hider') {
          if (ent.adrenalineTimer > 0) badge = ['ADRENALINE', '#38240d', '#f5a623', '#ffe6b3'];
          else if (ent.chilledTimer > 0) badge = ['CHILLED', '#102836', '#5ce1e6', '#b8f4ff'];
          else if (ent.inWater) badge = ['WADING', '#0e2836', '#5ce1e6', '#d6fbff'];
          else {
            const cip = ent.floor === 0 ? getCipAt(w, Math.floor(ent.x), Math.floor(ent.z)) : null;
            if (cip && cip.active) badge = ['CIP MIST', '#112b30', '#5ce1e6', '#d9fdff'];
            else if (isThermalMasked(w, ent) && (ent.isPlayer || this.config.role === 'hider')) {
              badge = ['THERMAL MASK', '#11261c', '#39e58c', '#c8ffe2'];
            } else if (!ent.isPlayer && this.config.role === 'hider') {
              badge = [ent.name.toUpperCase(), '#12241d', '#39e58c', '#c8ffe2'];
            }
          }
        }
      }

      if (badge) {
        const bKey = `${badge[0]}|${badge[1]}|${badge[2]}`;
        if (vis.badgeSprite.userData.badgeKey !== bKey) {
          vis.badgeSprite.userData.badgeKey = bKey;
          vis.badgeMat.map = getBadgeTexture(badge[0], badge[1], badge[2], badge[3]);
        }
        vis.badgeSprite.position.set(ent.x, ent.y + 2.15, ent.z);
        vis.badgeSprite.visible = true;
      } else {
        vis.badgeSprite.visible = false;
      }
    }

    // 7. Expanding Sound-Ripple Rings (positioned on Ground OR Floor 1 Catwalk!)
    while (this.rippleMeshes.length < w.ripples.length) {
      const rg = new THREE.RingGeometry(0.86, 1.0, 24);
      rg.rotateX(-Math.PI / 2);
      const rm = new THREE.Mesh(
        rg,
        new THREE.MeshBasicMaterial({ color: 0xf5a623, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
      );
      rm.position.y = 0.06;
      this.fxGroup.add(rm);
      this.rippleMeshes.push(rm);
    }
    for (let i = 0; i < this.rippleMeshes.length; i++) {
      const rm = this.rippleMeshes[i];
      if (i < w.ripples.length) {
        const rp = w.ripples[i];
        rm.visible = true;
        rm.position.set(rp.x, rp.y + 0.06, rp.z);
        rm.scale.set(Math.max(0.1, rp.r), 1, Math.max(0.1, rp.r));
        const mat = rm.material as THREE.MeshBasicMaterial;
        mat.color.set(rp.color);
        mat.opacity = Math.max(0, rp.life / rp.maxLife) * 0.82;
      } else {
        rm.visible = false;
      }
    }

    // 8. Thermal Pulse Sonar Sweep Ring + Dome
    if (w.pulses.length > 0) {
      const p = w.pulses[w.pulses.length - 1];
      const a = Math.max(0, p.life / p.maxLife);
      this.pulseRingMesh.visible = true;
      this.pulseRingMesh.position.set(p.x, p.y + 0.08, p.z);
      this.pulseRingMesh.scale.set(p.r, 1, p.r);
      (this.pulseRingMesh.material as THREE.MeshBasicMaterial).opacity = a * 0.9;

      this.pulseDomeMesh.visible = true;
      this.pulseDomeMesh.position.set(p.x, p.y + 0.02, p.z);
      this.pulseDomeMesh.scale.set(p.r, p.r * 0.35, p.r);
      (this.pulseDomeMesh.material as THREE.MeshBasicMaterial).opacity = a * 0.24;
    } else {
      this.pulseRingMesh.visible = false;
      this.pulseDomeMesh.visible = false;
    }

    // 9. Pooled 3D Voxel Particles (zero GC, capped by Quality preset)
    const pCount = Math.min(qSpec.maxParticles, w.particles.length);
    this.particleMesh.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const pt = w.particles[i];
      const sc = pt.size * Math.max(0.25, pt.life / pt.maxLife);
      _dummyObj.rotation.set(0, 0, 0);
      _dummyObj.position.set(pt.x, pt.y, pt.z);
      _dummyObj.scale.set(sc, sc, sc);
      _dummyObj.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummyObj.matrix);
      _tmpCol.set(pt.color);
      this.particleMesh.setColorAt(i, _tmpCol);
    }
    if (pCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 10. Floating Feedback Sprites (reuses scratch Set)
    const activeIds = this.scratchActiveFloaterIds;
    activeIds.clear();
    for (const fl of w.floaters) {
      activeIds.add(fl.id);
      let sp = this.floaterSprites.get(fl.id);
      if (!sp) {
        const mat = new THREE.SpriteMaterial({
          map: getBadgeTexture(fl.text, '#0e141b', fl.color, '#ffffff'),
          transparent: true,
          depthTest: false,
        });
        sp = new THREE.Sprite(mat);
        sp.scale.set(1.85, 0.38, 1);
        sp.renderOrder = 30;
        this.fxGroup.add(sp);
        this.floaterSprites.set(fl.id, sp);
      }
      sp.position.set(fl.x, fl.y, fl.z);
      (sp.material as THREE.SpriteMaterial).opacity = Math.min(1, (fl.life / fl.maxLife) * 1.4);
    }
    this.floaterSprites.forEach((sp, id) => {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(sp);
        (sp.material as THREE.SpriteMaterial).dispose();
        this.floaterSprites.delete(id);
      }
    });

    // 10b. Dynamic Shift Events 3D Atmosphere & Hazard Visuals
    const ev = w.shiftEvent;
    const prof = this.currentEnvTheme ? MAP_ENV_PROFILES[this.currentEnvTheme] : null;
    const isPlayingOrPaused = this.gameState === 'PLAYING' || this.gameState === 'PAUSED';
    const brownoutTarget =
      isPlayingOrPaused && ev.type === 'power_brownout'
        ? ev.phase === 'active'
          ? 1.0
          : ev.phase === 'warning'
            ? 0.28 + 0.14 * Math.sin(this.simTime * 18)
            : 0
        : 0;
    this.brownoutFade += (brownoutTarget - this.brownoutFade) * Math.min(1, dt * 4.5);

    if (prof) {
      const dim = 1 - this.brownoutFade * 0.72;
      this.hemiLight.intensity = prof.hemiIntensity * dim;
      this.sunLight.intensity = prof.sunIntensity * (1 - this.brownoutFade * 0.78);
      this.rimLight.intensity = prof.rimIntensity * (1 - this.brownoutFade * 0.55);
      if (this.scene.fog instanceof THREE.FogExp2) {
        const steamBoost = isPlayingOrPaused && isSteamBlowoutActive(w) ? 0.0046 : 0;
        const brownoutBoost = this.brownoutFade * 0.0125;
        this.scene.fog.density = prof.fogDensity + steamBoost + brownoutBoost;
        _tmpCol.setHex(prof.fogColor).lerp(_brownoutBgCol, this.brownoutFade * 0.82);
        this.scene.fog.color.copy(_tmpCol);
        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.copy(_tmpCol);
        }
      }
    }

    if (this.brownoutFade > 0.05 && w.seeker && isPlayingOrPaused) {
      this.brownoutSeekerLight.intensity = this.brownoutFade * 4.2;
      this.brownoutSeekerLight.position.set(w.seeker.x, w.seeker.y + 1.9, w.seeker.z);
    } else {
      this.brownoutSeekerLight.intensity = 0;
    }

    if (isPlayingOrPaused && ev.type === 'toxic_gas' && ev.phase !== 'idle') {
      this.toxicGasGroup.visible = true;
      this.toxicGasGroup.position.set(ev.centerX, 0, ev.centerZ);
      const pulse = 1 + Math.sin(this.simTime * 5.2) * 0.03;
      this.toxicGasRingMesh.scale.set(ev.radius * pulse, 1, ev.radius * pulse);
      const rMat = this.toxicGasRingMesh.material as THREE.MeshBasicMaterial;
      rMat.opacity = ev.phase === 'warning' ? 0.35 + 0.45 * Math.abs(Math.sin(this.simTime * 9)) : 0.74;
      this.toxicGasCloudGroup.visible = ev.phase === 'active';
      if (ev.phase === 'active') {
        this.toxicGasCloudGroup.scale.set(ev.radius, ev.radius * 0.85, ev.radius);
        this.toxicGasCloudGroup.rotation.y += dt * 0.28;
      }
    } else {
      this.toxicGasGroup.visible = false;
    }

    // 10c. Active Decoy Flare 3D Meshes (reuses scratch Set)
    const activeFlareIds = this.scratchActiveFlareIds;
    activeFlareIds.clear();
    for (const fl of w.decoyFlares) {
      activeFlareIds.add(fl.id);
      let fg = this.flareMeshes3D.get(fl.id);
      if (!fg) {
        fg = new THREE.Group();
        const rod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.09, 0.36, 8),
          new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff5722, emissiveIntensity: 0.9, roughness: 0.3 }),
        );
        rod.position.y = 0.18;
        fg.add(rod);
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xfde047 }),
        );
        core.position.y = 0.42;
        core.name = 'flareCore';
        fg.add(core);
        const haloGeo = new THREE.RingGeometry(0.32, 0.48, 20);
        haloGeo.rotateX(-Math.PI / 2);
        const halo = new THREE.Mesh(
          haloGeo,
          new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
        );
        halo.position.y = 0.06;
        halo.name = 'flareHalo';
        fg.add(halo);
        this.fxGroup.add(fg);
        this.flareMeshes3D.set(fl.id, fg);
      }
      fg.position.set(fl.x, fl.y, fl.z);
      const flicker = 0.85 + Math.sin(this.simTime * 24 + fl.id) * 0.25;
      const coreObj = fg.getObjectByName('flareCore');
      if (coreObj) coreObj.scale.setScalar(flicker);
      const haloObj = fg.getObjectByName('flareHalo');
      if (haloObj) {
        const hs = 1 + Math.sin(this.simTime * 9 + fl.id) * 0.22;
        haloObj.scale.set(hs, 1, hs);
      }
    }
    this.flareMeshes3D.forEach((fg, id) => {
      if (!activeFlareIds.has(id)) {
        this.fxGroup.remove(fg);
        this.disposeObject(fg);
        this.flareMeshes3D.delete(id);
      }
    });

    // 10d. Level Editor 3D Spawn Beacons
    if (this.gameState === 'EDITOR') {
      const spS = this.progress.customMap.seekerSpawn;
      const spH = this.progress.customMap.hiderSpawn;
      this.editorSpawnSeekerBeacon.visible = true;
      this.editorSpawnHiderBeacon.visible = true;
      this.editorSpawnSeekerBeacon.position.set(spS.x, 0, spS.z);
      this.editorSpawnHiderBeacon.position.set(spH.x, 0, spH.z);
      const bob = Math.sin(this.simTime * 3.8) * 0.16;
      const orbS = this.editorSpawnSeekerBeacon.getObjectByName('beaconOrb');
      if (orbS) {
        orbS.position.y = 3.15 + bob;
        orbS.rotation.y += dt * 1.9;
      }
      const orbH = this.editorSpawnHiderBeacon.getObjectByName('beaconOrb');
      if (orbH) {
        orbH.position.y = 3.15 - bob;
        orbH.rotation.y -= dt * 1.9;
      }
    } else {
      this.editorSpawnSeekerBeacon.visible = false;
      this.editorSpawnHiderBeacon.visible = false;
    }

    // 11. 2-Floor Level Editor 3D Placement Ghost (supports active drag-and-drop & spawn tools)
    if (this.gameState === 'EDITOR' && this.hoverTile) {
      const { tx, tz } = this.hoverTile;
      this.editorGhost.visible = true;
      const dragP = this.activeDragPayload;
      const activeSpawn = dragP?.kind === 'spawn' ? dragP.role : !dragP ? this.editorSpawnTool : null;
      const activeFloor: 0 | 1 = dragP ? (dragP.kind === 'upper' ? 1 : 0) : this.editorFloor;
      const activeGroundBrush = dragP?.kind === 'ground' ? dragP.tile : this.editorBrush;
      const activeUpperBrush = dragP?.kind === 'upper' ? dragP.upperTile : this.editorUpperBrush;

      if (activeSpawn) {
        const blocked = tx <= 2 || tz <= 2 || tx >= GRID - 3 || tz >= GRID - 3;
        this.editorGhost.scale.set(1.2, 3.0 / 1.8, 1.2);
        this.editorGhost.position.set(tx + 0.5, 1.5, tz + 0.5);
        (this.editorGhost.material as THREE.MeshStandardMaterial).color.setHex(
          blocked ? 0xff4d4f : activeSpawn === 'seeker' ? 0xf5a623 : 0x39e58c,
        );
      } else if (activeFloor === 1) {
        const blocked =
          activeUpperBrush !== UpperTileType.EMPTY && isTallThroughUpper(this.progress.customMap.tiles[tz][tx]);
        const h =
          activeUpperBrush === UpperTileType.UPPER_CONTROLLER ||
          activeUpperBrush === UpperTileType.UPPER_VALVE ||
          activeUpperBrush === UpperTileType.UPPER_SIGN
            ? 1.65
            : 0.24;
        this.editorGhost.scale.set(1, h / 1.8, 1);
        this.editorGhost.position.set(tx + 0.5, FLOOR_HEIGHT + h / 2 - 0.08, tz + 0.5);
        (this.editorGhost.material as THREE.MeshStandardMaterial).color.setHex(blocked ? 0xff4d4f : 0x5ce1e6);
      } else {
        const locked =
          isSpawnProtected(tx, tz, this.progress.customMap.seekerSpawn, this.progress.customMap.hiderSpawn) &&
          isSolidTile(activeGroundBrush);
        const isTowerBrush =
          activeGroundBrush === TileType.COLUMN_5F || activeGroundBrush === TileType.COLUMN_10F;
        const h =
          activeGroundBrush === TileType.COLUMN_10F
            ? 10 * FLOOR_HEIGHT
            : activeGroundBrush === TileType.COLUMN_5F
              ? 5 * FLOOR_HEIGHT
              : activeGroundBrush === TileType.WIND_TURBINE
                ? 15.5
                : activeGroundBrush === TileType.FLARE_STACK
                  ? 10.6
                  : activeGroundBrush === TileType.COLUMN
                    ? 5.0
                    : activeGroundBrush === TileType.ABSORBER || activeGroundBrush === TileType.LIGHT_POST
                      ? 4.5
                      : activeGroundBrush === TileType.FURNACE
                        ? 4.0
                        : activeGroundBrush === TileType.MIXER || activeGroundBrush === TileType.WIND_SOCK
                          ? 3.8
                          : activeGroundBrush === TileType.CRYSTALLIZER || activeGroundBrush === TileType.ELECTROLYZER
                            ? 3.0
                            : activeGroundBrush === TileType.PIPE_BRIDGE
                              ? 2.9
                              : activeGroundBrush === TileType.STAIR
                                ? FLOOR_HEIGHT
                                : activeGroundBrush === TileType.PUMP ||
                                    activeGroundBrush === TileType.BOLLARD ||
                                    activeGroundBrush === TileType.FIRE_HYDRANT ||
                                    activeGroundBrush === TileType.FENCE ||
                                    activeGroundBrush === TileType.HAY_BALE ||
                                    activeGroundBrush === TileType.COFFEE_SACK ||
                                    activeGroundBrush === TileType.ROASTER_TRAY ||
                                    activeGroundBrush === TileType.SOLAR_PANEL ||
                                    activeGroundBrush === TileType.BARREL_PALLET ||
                                    activeGroundBrush === TileType.WELLHEAD_SKID ||
                                    activeGroundBrush === TileType.NOODLE_CRATE ||
                                    activeGroundBrush === TileType.SPICE_HOPPER ||
                                    activeGroundBrush === TileType.MILK_CHURN
                                  ? 1.05
                                  : activeGroundBrush === TileType.INSTRUMENT
                                    ? 1.4
                                    : isSolidTile(activeGroundBrush) && activeGroundBrush !== TileType.POND_DEEP
                                      ? 2.1
                                      : 0.14;
        const fp = isTowerBrush ? 3.0 : 1.0;
        this.editorGhost.scale.set(fp, h / 1.8, fp);
        this.editorGhost.position.set(tx + 0.5, h / 2, tz + 0.5);
        (this.editorGhost.material as THREE.MeshStandardMaterial).color.setHex(locked ? 0xff4d4f : 0x39e58c);
      }
    } else {
      this.editorGhost.visible = false;
    }
  }

  private emitHudSnapshot(): void {
    const w = this.world;
    const rawPl = getPlayerEntity(w, this.config);
    const playerEliminated = Boolean(this.config.role === 'hider' && rawPl && rawPl.eliminated);
    const spec = playerEliminated ? getSpectateTarget(w) : null;
    const pl = playerEliminated ? spec : rawPl;

    const preferred = playerEliminated ? null : this.getLookAtTile();
    const ctxAct = playerEliminated ? null : getContextInteraction(w, rawPl, preferred);

    const hoverTag = this.gameState === 'PLAYING' && ctxAct ? `[R] ${ctxAct.label}` : '';

    const statusTags: string[] = [];
    if (pl && !pl.eliminated) {
      if (pl.stunTimer > 0) statusTags.push('STUNNED');
      if (pl.inGasCloud) statusTags.push('TOXIC GAS');
      if (pl.activePerkTimer > 0) {
        statusTags.push(this.config.activePerk === 'acoustic_shroud' ? 'SHROUD' : 'OVERDRIVE');
      }
      if (pl.inWater) statusTags.push('WADING');
      if (pl.role === 'hider') {
        if (pl.revealedTimer > 0 || pl.thermalRevealTimer > 0) statusTags.push('REVEALED');
        if (pl.adrenalineTimer > 0) statusTags.push('ADRENALINE');
        if (pl.chilledTimer > 0) statusTags.push('CHILLED');
        const cip = pl.floor === 0 ? getCipAt(w, Math.floor(pl.x), Math.floor(pl.z)) : null;
        if (cip && cip.active) statusTags.push('CIP MIST');
        else if (isThermalMasked(w, pl)) statusTags.push('THERMAL MASK');
        if (isAcousticHumMasked(w, pl.x, pl.z)) statusTags.push('HUM MASKED');
      }
    }

    const inCold = !!(pl && !playerEliminated && pl.hiddenVessel && isColdVessel(pl.hiddenVessel.type));
    const coldLim =
      pl && !playerEliminated && pl.hiddenVessel && isColdVessel(pl.hiddenVessel.type)
        ? getColdVesselLimits(pl.hiddenVessel.type)
        : null;

    const aliveCount = getAliveHiders(w).length;
    const seekerStunTimer = w.seeker ? w.seeker.stunTimer : 0;
    const seekerDist =
      this.config.role === 'hider' && rawPl && !playerEliminated && w.seeker
        ? Math.hypot(w.seeker.x - rawPl.x, w.seeker.z - rawPl.z)
        : 99;
    const seekerDy =
      this.config.role === 'hider' && rawPl && !playerEliminated && w.seeker
        ? Math.abs(w.seeker.y - rawPl.y)
        : 99;
    const stunCd = this.config.role === 'hider' && rawPl && !playerEliminated ? rawPl.stunCooldown : 0;
    const stunInRange = Boolean(
      this.config.role === 'hider' &&
        rawPl &&
        !playerEliminated &&
        !rawPl.hiddenVessel &&
        w.seeker &&
        seekerDist <= STUN_RANGE &&
        seekerDy <= 2.0,
    );
    const stunReady = Boolean(stunInRange && w.graceTimer <= 0 && stunCd <= 0 && seekerStunTimer <= 0);

    const activeSpec = getActivePerkSpec(this.config.activePerk);
    const passiveSpec = getPassivePerkSpec(this.config.passivePerk);
    const activePerkTimer = rawPl && !playerEliminated ? rawPl.activePerkTimer : 0;
    const activePerkCooldown = rawPl && !playerEliminated ? rawPl.activePerkCooldown : 0;
    const activePerkReady = Boolean(
      rawPl &&
        !playerEliminated &&
        activePerkCooldown <= 0 &&
        !(this.config.role === 'seeker' && (w.graceTimer > 0 || seekerStunTimer > 0)),
    );
    const ev = w.shiftEvent;
    const inToxicGas = Boolean(pl && !pl.eliminated && isPointInToxicGas(w, pl.x, pl.z));

    const snap: HudSnapshot = {
      shiftTimer: w.shiftTimer,
      graceTimer: w.graceTimer,
      meter: Math.round(w.meter),
      stamina: pl ? Math.round(pl.stamina) : 100,
      cameraMode: this.config.cameraMode,
      thirdZoomDist: Number(this.thirdZoomTarget.toFixed(1)),
      playerFloor: pl ? pl.floor : 0,
      airborne: !!(pl && !pl.grounded),
      inWater: !!(pl && pl.inWater),
      pointerLocked: this.pointerLocked,
      isHidden: !!(pl && !playerEliminated && pl.hiddenVessel),
      hiddenInChiller: inCold,
      coldVesselName: coldLim ? coldLim.label : '',
      shiverFrac: pl && coldLim ? Math.min(1, pl.shiverMeter / coldLim.shiverLimit) : 0,
      interactLabel: ctxAct
        ? ctxAct.label
        : this.config.role === 'seeker' && seekerStunTimer > 0
          ? `Stunned ${seekerStunTimer.toFixed(1)}s`
          : this.config.role === 'seeker' && w.seeker && w.seeker.knockCooldown > 0
            ? `Inspect ${w.seeker.knockCooldown.toFixed(1)}s`
            : 'Standby',
      interactReady: !!(ctxAct && ctxAct.type !== 'occupied' && !(this.config.role === 'seeker' && seekerStunTimer > 0)),
      interactDisabled:
        playerEliminated ||
        !ctxAct ||
        ctxAct.type === 'occupied' ||
        (this.config.role === 'seeker' &&
          (seekerStunTimer > 0 || (w.seeker?.knockCooldown || 0) > 0 || (w.graceTimer > 0 && ctxAct.type === 'knock'))),
      sprintingNow: !!(
        rawPl &&
        !playerEliminated &&
        !(this.config.role === 'seeker' && (seekerStunTimer > 0 || w.graceTimer > 0)) &&
        this.keys.sprint &&
        rawPl.stamina > 3
      ),
      pulseCd: w.seeker ? w.seeker.pulseCooldown : 0,
      pulseReady: !!(w.seeker && w.seeker.pulseCooldown <= 0 && w.graceTimer <= 0 && seekerStunTimer <= 0),
      knockCd: w.seeker ? w.seeker.knockCooldown : 0,
      stunCd,
      stunReady,
      stunInRange,
      seekerDist: Number(seekerDist.toFixed(1)),
      seekerStunTimer: Number(seekerStunTimer.toFixed(3)),
      endgameRevealTimer: Number(w.endgameRevealTimer.toFixed(1)),
      hoverTag,
      hoverCoord: this.hoverTile ? `F${this.editorFloor} (${this.hoverTile.tx}, ${this.hoverTile.tz})` : `F${this.editorFloor} --`,
      statusTags,
      zoneLabel: pl ? getZoneLabel(w.mapId, w.style, pl.x, pl.z, pl.floor) : '',
      spotLockFrac: Math.min(1, w.spotLockTimer / SPOT_LOCK_DURATION),
      spotLockSeconds: Number(w.spotLockTimer.toFixed(1)),
      spotLockActive: w.spotLockActive,
      spotLockRate: Number(w.spotLockRate.toFixed(2)),
      spotLocked: w.spotLockActive && w.spotLockTimer >= SPOT_LOCK_DURATION,
      revealedInFov: w.revealedInFov,
      aliveHiders: aliveCount,
      totalHiders: w.hiders.length || 5,
      playerEliminated,
      spectatingName: spec ? spec.name : '',
      canTakeControl: Boolean(playerEliminated && spec),
      activePerkId: this.config.activePerk,
      activePerkName: activeSpec.name,
      activePerkShort: activeSpec.shortLabel,
      activePerkTimer: Number(activePerkTimer.toFixed(1)),
      activePerkDuration: activeSpec.duration || 5,
      activePerkCd: Number(activePerkCooldown.toFixed(1)),
      activePerkReady,
      passivePerkId: this.config.passivePerk,
      passivePerkName: passiveSpec.name,
      passivePerkShort: passiveSpec.shortLabel,
      eventPhase: ev.phase,
      eventType: ev.type,
      eventSector: ev.sectorName,
      eventTimer: Number(Math.max(0, ev.timer).toFixed(1)),
      inToxicGas,
      inSteamBlowout: isSteamBlowoutActive(w),
      inPowerBrownout: isPowerBrownoutActive(w),
    };
    this.callbacks.onHudUpdate(snap);
  }

  private finishShift(playerWon: boolean): void {
    this.clearKeys();
    this.touchMove.x = 0;
    this.touchMove.z = 0;
    this.exitPointerLock();
    const diff = DIFFS[this.config.diff];
    const payout = calculateShiftCredits(this.world, this.config, playerWon);

    if (playerWon) SFX.victory();
    else SFX.defeat();

    if (payout.creditsEarned > 0) {
      this.progress.ap += payout.creditsEarned;
      this.callbacks.onProgressMutated();
    }

    const report: ReportData = {
      playerWon,
      role: this.config.role,
      mapName: this.world.name,
      diffLabel: diff.label,
      apEarned: payout.creditsEarned,
      apParts: payout.parts,
      totalAp: this.progress.ap,
      peakMeter: Math.round(this.world.peakMeter),
      stats: { ...this.world.stats },
      fromEditor: this.returnToEditor,
      survivalSeconds: payout.survivalSeconds,
      tagsScored: payout.tagsScored,
    };
    this.setGameState('REPORT');
    this.callbacks.onShiftFinish(report);
  }

  private getSeekerCameraSight(): SeekerCameraSight {
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov || 74);
    const aspect = Math.max(0.6, this.camera.aspect || 16 / 9);
    const horizHalfFov = Math.atan(Math.tan(vFovRad * 0.5) * aspect);
    return {
      horizHalfFov,
      vertHalfFov: vFovRad * 0.5,
      pitch: this.lookPitch,
      maxRange: 48.0,
    };
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawFrameMs = Math.max(0.1, now - this.lastFrameMs);
    const dt = Math.min(rawFrameMs / 1000, 0.05);
    this.lastFrameMs = now;
    this.simTime += dt;

    if (!this.contextLost) {
      // Flush coalesced Level Editor chunk rebuilds at most once per frame
      if (this.dirtyEditorChunks.size > 0) {
        this.dirtyEditorChunks.forEach((key) => {
          const [rx, rz] = key.split(',').map(Number);
          this.rebuildChunk(rx, rz, false);
        });
        this.dirtyEditorChunks.clear();
        this.rebuildChunkIndex();
        this.minimapDirty = true;
      }

      if (this.gameState === 'PLAYING') {
        const moveVec = this.getMovementVector();
        const camSight = this.config.role === 'seeker' ? this.getSeekerCameraSight() : undefined;
        const res = stepSimulation(this.world, this.config, dt, moveVec, this.keys.sprint, this.lookYaw, camSight);
        if (res === 'win') this.finishShift(true);
        else if (res === 'loss') this.finishShift(false);
      } else if (this.gameState !== 'LOCKER') {
        updateWorldHazards(this.world, this.config, dt, false);
        updateVisualFX(this.world, dt);
      }

      this.updateCamera(dt);
      this.sync3DSceneVisuals(dt);
      this.renderer.render(this.scene, this.camera);

      // State-gated HUD snapshot updates (zero 15Hz React re-render churn on Welcome/Setup/Locker/Report!)
      if (this.gameState === 'PLAYING') {
        if (now - this.lastHudMs > 65) {
          this.lastHudMs = now;
          this.emitHudSnapshot();
        }
      } else if (this.gameState === 'EDITOR') {
        const curHoverCoord = this.hoverTile
          ? `F${this.editorFloor} (${this.hoverTile.tx}, ${this.hoverTile.tz})`
          : `F${this.editorFloor} --`;
        if (curHoverCoord !== this.lastEditorHoverCoord && now - this.lastHudMs > 50) {
          this.lastEditorHoverCoord = curHoverCoord;
          this.lastHudMs = now;
          this.emitHudSnapshot();
        }
      }

      // Optional rolling FPS / draw-call readout (4Hz, zero overhead when showFps is off)
      if (this.config.showFps && this.callbacks.onPerfUpdate) {
        if (this.perfWindowStartMs === 0) this.perfWindowStartMs = now;
        this.perfFrameCount++;
        this.perfAccumFrameMs += rawFrameMs;
        const elapsed = now - this.perfWindowStartMs;
        if (elapsed >= 250) {
          const fps = Math.round((this.perfFrameCount * 1000) / elapsed);
          const frameMs = Number((this.perfAccumFrameMs / this.perfFrameCount).toFixed(1));
          this.callbacks.onPerfUpdate({
            fps,
            frameMs,
            drawCalls: this.renderer.info.render.calls,
            triangles: this.renderer.info.render.triangles,
          });
          this.perfFrameCount = 0;
          this.perfAccumFrameMs = 0;
          this.perfWindowStartMs = now;
        }
      } else if (this.perfWindowStartMs !== 0) {
        this.perfFrameCount = 0;
        this.perfAccumFrameMs = 0;
        this.perfWindowStartMs = 0;
      }
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(this.tick, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
        return;
      }
      this.frameId = window.setTimeout(this.tick, 80);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private handleResize(): void {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private exitPointerLock(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  private clearKeys = (): void => {
    this.keys.up = this.keys.down = this.keys.left = this.keys.right = this.keys.sprint = false;
  };

  private raycastTileFromClient(clientX: number, clientY: number): { tx: number; tz: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _groundPlane.constant = this.editorFloor === 1 ? -FLOOR_HEIGHT : 0;
    _raycaster.setFromCamera(_mouseNdc, this.camera);
    if (_raycaster.ray.intersectPlane(_groundPlane, _v3a)) {
      const tx = Math.floor(_v3a.x);
      const tz = Math.floor(_v3a.z);
      if (tx >= 0 && tz >= 0 && tx < GRID && tz < GRID) return { tx, tz };
    }
    return null;
  }

  private queueDirtyEditorChunk(tx: number, tz: number): void {
    const cx = Math.floor(tx / CHUNK_SIZE);
    const cz = Math.floor(tz / CHUNK_SIZE);
    this.dirtyEditorChunks.add(`${cx},${cz}`);
    const lx = tx % CHUNK_SIZE;
    const lz = tz % CHUNK_SIZE;
    if (lx === 0 && cx > 0) this.dirtyEditorChunks.add(`${cx - 1},${cz}`);
    if (lx === CHUNK_SIZE - 1 && cx < CHUNKS_PER_SIDE - 1) this.dirtyEditorChunks.add(`${cx + 1},${cz}`);
    if (lz === 0 && cz > 0) this.dirtyEditorChunks.add(`${cx},${cz - 1}`);
    if (lz === CHUNK_SIZE - 1 && cz < CHUNKS_PER_SIDE - 1) this.dirtyEditorChunks.add(`${cx},${cz + 1}`);
  }

  private scheduleEditorWorldSync(): void {
    if (this.editorSyncTimer !== null) {
      window.clearTimeout(this.editorSyncTimer);
    }
    this.editorSyncTimer = window.setTimeout(() => {
      this.flushEditorWorldSync();
    }, 160);
  }

  private flushEditorWorldSync(): void {
    if (this.editorSyncTimer !== null) {
      window.clearTimeout(this.editorSyncTimer);
      this.editorSyncTimer = null;
    }
    this.invalidateCustomMapThumbnail();
    this.world = createWorld('custom', this.progress);
    this.callbacks.onEditorValidation(
      validateMapConnectivity(
        this.progress.customMap.tiles,
        this.progress.customMap.seekerSpawn,
        this.progress.customMap.hiderSpawn,
      ),
    );
  }

  private applyEditorBrush(tx: number, tz: number, erase: boolean): void {
    if (tx <= 0 || tz <= 0 || tx >= GRID - 1 || tz >= GRID - 1) return;

    if (!erase && this.editorSpawnTool) {
      this.placeEditorSpawn(this.editorSpawnTool, tx, tz);
      return;
    }

    if (this.editorFloor === 1) {
      const newUt = erase ? UpperTileType.EMPTY : this.editorUpperBrush;
      if (newUt !== UpperTileType.EMPTY && isTallThroughUpper(this.progress.customMap.tiles[tz][tx])) return;
      if (this.progress.customMap.upperTiles[tz][tx] === newUt) return;
      this.progress.customMap.upperTiles[tz][tx] = newUt;
      this.world.upperTiles[tz][tx] = newUt;
    } else {
      const newTile = erase ? TileType.FLOOR : this.editorBrush;
      if (
        isSpawnProtected(tx, tz, this.progress.customMap.seekerSpawn, this.progress.customMap.hiderSpawn) &&
        isSolidTile(newTile)
      ) {
        return;
      }
      const isDirTile = newTile === TileType.CONVEYOR || newTile === TileType.STAIR;
      if (
        this.progress.customMap.tiles[tz][tx] === newTile &&
        (!isDirTile || this.progress.customMap.meta[tz][tx] === this.editorBeltDir)
      ) {
        return;
      }
      this.progress.customMap.tiles[tz][tx] = newTile;
      this.world.tiles[tz][tx] = newTile;
      if (isDirTile) {
        this.progress.customMap.meta[tz][tx] = this.editorBeltDir;
        this.world.meta[tz][tx] = this.editorBeltDir;
      }
      // Clear conflicting upper deck if placing a tall tower underneath
      if (isTallThroughUpper(newTile)) {
        this.progress.customMap.upperTiles[tz][tx] = UpperTileType.EMPTY;
        this.world.upperTiles[tz][tx] = UpperTileType.EMPTY;
      }
      // For climbable 5F/10F towers, clear surrounding 3x3 upper deck conflicts so switchback stairs stay unobstructed
      if (newTile === TileType.COLUMN_5F || newTile === TileType.COLUMN_10F) {
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = tx + dx;
            const nz = tz + dz;
            if (nx > 0 && nz > 0 && nx < GRID - 1 && nz < GRID - 1) {
              this.progress.customMap.upperTiles[nz][nx] = UpperTileType.EMPTY;
              this.world.upperTiles[nz][nx] = UpperTileType.EMPTY;
            }
          }
        }
      }
    }

    this.queueDirtyEditorChunk(tx, tz);
    this.scheduleEditorWorldSync();
    SFX.paint(erase);
  }

  // Event bindings
  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
    ) {
      return;
    }

    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'f5'].includes(k)) {
      if (this.gameState === 'PLAYING' || this.gameState === 'EDITOR') e.preventDefault();
    }

    if (this.gameState === 'EDITOR') {
      if (k === 'w' || k === 'arrowup') this.keys.up = true;
      else if (k === 's' || k === 'arrowdown') this.keys.down = true;
      else if (k === 'a' || k === 'arrowleft') this.keys.left = true;
      else if (k === 'd' || k === 'arrowright') this.keys.right = true;
      else if (k === 'q') this.rotateEditorCamera(-1);
      else if (k === 'e') this.rotateEditorCamera(1);
      else if (k === '=' || k === '+') this.zoomEditorCamera(-0.18);
      else if (k === '-') this.zoomEditorCamera(0.18);
      else if (k === 'escape') this.callbacks.onGameStateRequest('SETUP');
      return;
    }

    if (this.gameState === 'PAUSED') {
      if (k === 'escape' || k === 'p') {
        SFX.pauseToggle(false);
        this.callbacks.onGameStateRequest('PLAYING');
      }
      return;
    }

    if (this.gameState !== 'PLAYING') return;

    if (k === 'w' || k === 'arrowup') this.keys.up = true;
    else if (k === 's' || k === 'arrowdown') this.keys.down = true;
    else if (k === 'a' || k === 'arrowleft') this.keys.left = true;
    else if (k === 'd' || k === 'arrowright') this.keys.right = true;
    else if (k === 'shift') this.keys.sprint = true;
    else if (k === ' ') {
      if (!e.repeat) this.triggerJump();
    } else if (k === 'q') this.lookYaw -= Math.PI / 4;
    else if (k === 'e') this.lookYaw += Math.PI / 4;
    else if ((k === 'v' || k === 'f5') && this.config.role === 'hider') this.cycleCameraMode();
    else if ((k === '=' || k === '+' || k === ']') && this.config.role === 'hider') this.adjustThirdPersonZoom(-0.85);
    else if ((k === '-' || k === '[') && this.config.role === 'hider') this.adjustThirdPersonZoom(0.85);
    else if (k === 'r') this.performProximityInteract();
    else if (k === 'g' && !e.repeat) this.triggerPerk();
    else if (k === 'f') {
      if (this.config.role === 'seeker') this.triggerPulse();
      else if (this.config.role === 'hider' && !e.repeat) this.triggerStun();
    }
    else if (k === 'escape' || k === 'p') {
      this.clearKeys();
      SFX.pauseToggle(true);
      this.callbacks.onGameStateRequest('PAUSED');
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') this.keys.up = false;
    else if (k === 's' || k === 'arrowdown') this.keys.down = false;
    else if (k === 'a' || k === 'arrowleft') this.keys.left = false;
    else if (k === 'd' || k === 'arrowright') this.keys.right = false;
    else if (k === 'shift') this.keys.sprint = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.gameState === 'EDITOR') {
      e.preventDefault();
      this.zoomEditorCamera(e.deltaY > 0 ? 0.16 : -0.16);
    } else if (this.gameState === 'PLAYING' && this.config.role === 'hider' && this.config.cameraMode === 'third') {
      e.preventDefault();
      this.adjustThirdPersonZoom(e.deltaY > 0 ? 0.65 : -0.65);
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.gameState === 'PLAYING') {
      if (e.pointerType === 'touch') {
        if (this.touchPointers.has(e.pointerId)) {
          this.touchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }
        // Stabilized two-finger pinch zoom for 3rd-person Hider camera
        if (this.touchPointers.size >= 2) {
          this.pinchActive = true;
          this.activeLookPointerId = null;
          if (this.config.role === 'hider' && this.config.cameraMode === 'third') {
            const pts = Array.from(this.touchPointers.values());
            const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (this.lastPinchDist > 0) {
              const delta = dist - this.lastPinchDist;
              this.adjustThirdPersonZoom(-delta * 0.028);
            }
            this.lastPinchDist = dist;
          }
          return;
        }

        if (!this.pinchActive && this.activeLookPointerId === e.pointerId) {
          const dx = e.clientX - this.lastPointerX;
          const dy = e.clientY - this.lastPointerY;
          this.lastPointerX = e.clientX;
          this.lastPointerY = e.clientY;
          this.lookYaw += dx * 0.0068;
          this.lookPitch = this.clampLookPitch(this.lookPitch - dy * 0.0052);
        }
        return;
      }

      if (this.pointerLocked) {
        this.lookYaw += e.movementX * 0.0028;
        this.lookPitch = this.clampLookPitch(this.lookPitch - e.movementY * 0.0024);
        return;
      }
      if (this.dragLooking) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.lookYaw += dx * 0.0055;
        this.lookPitch = this.clampLookPitch(this.lookPitch - dy * 0.0045);
        return;
      }
      return;
    }

    if (this.gameState === 'EDITOR') {
      const now = performance.now();
      if (now - this.lastRaycastMs < 35 && !this.editorPainting) return;
      this.lastRaycastMs = now;
      this.hoverTile = this.raycastTileFromClient(e.clientX, e.clientY);
      if (this.editorPainting && this.hoverTile) {
        this.applyEditorBrush(this.hoverTile.tx, this.hoverTile.tz, this.editorEraseDrag);
      }
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    SFX.unlock();

    if (this.gameState === 'EDITOR') {
      this.hoverTile = this.raycastTileFromClient(e.clientX, e.clientY);
      this.editorPainting = true;
      this.editorEraseDrag = e.button === 2;
      if (this.hoverTile) this.applyEditorBrush(this.hoverTile.tx, this.hoverTile.tz, this.editorEraseDrag);
      return;
    }

    if (this.gameState !== 'PLAYING') return;

    if (e.pointerType === 'touch') {
      this.touchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPointers.size >= 2) {
        this.pinchActive = true;
        this.activeLookPointerId = null;
        const pts = Array.from(this.touchPointers.values());
        this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      } else if (!this.pinchActive && this.activeLookPointerId === null) {
        this.activeLookPointerId = e.pointerId;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      return;
    }

    if (e.button === 2) {
      this.dragLooking = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }
    if (!this.pointerLocked) {
      this.dragLooking = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Graceful drag-look fallback if iframe blocks pointer lock
      }
    } else {
      this.performProximityInteract();
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const wasEditorPainting = this.editorPainting;
    this.editorPainting = false;
    this.editorEraseDrag = false;
    if (wasEditorPainting && this.gameState === 'EDITOR' && this.editorSyncTimer !== null) {
      this.flushEditorWorldSync();
    }
    if (e.pointerType === 'touch') {
      this.touchPointers.delete(e.pointerId);
      if (this.touchPointers.size < 2) this.lastPinchDist = 0;
      if (this.touchPointers.size === 0) {
        this.pinchActive = false;
        this.activeLookPointerId = null;
      } else if (this.activeLookPointerId === e.pointerId) {
        this.activeLookPointerId = null;
      }
    } else {
      this.dragLooking = false;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearKeys);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.editorSyncTimer !== null) {
      window.clearTimeout(this.editorSyncTimer);
      this.editorSyncTimer = null;
    }
    this.resizeObserver.disconnect();
    this.exitPointerLock();

    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearKeys);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearAmbientCows();
    this.tiledChemFloor.dispose();
    this.tiledAmmoniaFloor.dispose();
    this.tiledFoodFloor.dispose();
    this.tiledDairyFloor.dispose();
    this.chunkSharedMats.dispose();
    this.protectedMaterials.forEach((m) => m.dispose());
    this.protectedGeos.forEach((g) => g.dispose());
    this.tex.dispose();
    this.disposeObject(this.scene);
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
