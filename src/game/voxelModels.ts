import * as THREE from 'three';
import { DIRS, FLOOR_HEIGHT, GRID, MapId, MapStyle, PaletteSpec, Role, TileType, UpperTileType } from './types';
import { hasUpperDeck, isSolidTile } from './maps';
import { VoxelTextureSet } from './textures';

export type MapEnvTheme = 'chem' | 'ammonia' | 'petrochem' | 'food' | 'noodle' | 'dairy';

export function resolveMapEnvTheme(mapId: MapId, style: MapStyle): MapEnvTheme {
  if (mapId !== 'custom') return mapId;
  if (style === 'ammonia') return 'ammonia';
  if (style === 'dairy') return 'dairy';
  if (style === 'food') return 'food';
  return 'chem';
}

export interface MapEnvProfile {
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunOffset: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  cloudColor: number;
  sunDiscColor: number;
  curbColor: number;
}

export const MAP_ENV_PROFILES: Record<MapEnvTheme, MapEnvProfile> = {
  chem: {
    skyTop: 0x5c8db8,
    skyHorizon: 0xc2d3df,
    fogColor: 0xb2c5d4,
    fogDensity: 0.0076,
    hemiSky: 0xd4eafc,
    hemiGround: 0x454f59,
    hemiIntensity: 0.92,
    sunColor: 0xffe8c2,
    sunIntensity: 2.15,
    sunOffset: [34, 42, 26],
    rimColor: 0x9ec5e6,
    rimIntensity: 0.55,
    cloudColor: 0xf4f7fa,
    sunDiscColor: 0xfff2cf,
    curbColor: 0x3b4854,
  },
  ammonia: {
    skyTop: 0x2a92db,
    skyHorizon: 0xabe0fa,
    fogColor: 0xa2daf5,
    fogDensity: 0.0062,
    hemiSky: 0xdaf4ff,
    hemiGround: 0x4b6e57,
    hemiIntensity: 1.0,
    sunColor: 0xfff8e6,
    sunIntensity: 2.25,
    sunOffset: [28, 52, 24],
    rimColor: 0x8be2e8,
    rimIntensity: 0.6,
    cloudColor: 0xffffff,
    sunDiscColor: 0xfffbe0,
    curbColor: 0x485e6b,
  },
  petrochem: {
    skyTop: 0x2b3659,
    skyHorizon: 0xd98354,
    fogColor: 0xb87252,
    fogDensity: 0.0082,
    hemiSky: 0xd99b7e,
    hemiGround: 0x2d2a33,
    hemiIntensity: 0.88,
    sunColor: 0xff9e54,
    sunIntensity: 2.15,
    sunOffset: [46, 22, 18],
    rimColor: 0x7685b8,
    rimIntensity: 0.68,
    cloudColor: 0xf0b592,
    sunDiscColor: 0xffad42,
    curbColor: 0x282d33,
  },
  food: {
    skyTop: 0x5ca7d9,
    skyHorizon: 0xd4e8dc,
    fogColor: 0xc5dfd6,
    fogDensity: 0.007,
    hemiSky: 0xe3f4fc,
    hemiGround: 0x4d6b3f,
    hemiIntensity: 0.98,
    sunColor: 0xfff0cc,
    sunIntensity: 2.15,
    sunOffset: [-34, 40, 26],
    rimColor: 0xaed9c5,
    rimIntensity: 0.52,
    cloudColor: 0xf7fbf8,
    sunDiscColor: 0xfff4c2,
    curbColor: 0x5c4738,
  },
  noodle: {
    skyTop: 0x4ba0e3,
    skyHorizon: 0xc2e2f7,
    fogColor: 0xb8dbf2,
    fogDensity: 0.0066,
    hemiSky: 0xdbf0ff,
    hemiGround: 0x5a646e,
    hemiIntensity: 0.96,
    sunColor: 0xfff7e3,
    sunIntensity: 2.2,
    sunOffset: [26, 50, -28],
    rimColor: 0xa8cceb,
    rimIntensity: 0.55,
    cloudColor: 0xffffff,
    sunDiscColor: 0xfff6d1,
    curbColor: 0x525d66,
  },
  dairy: {
    skyTop: 0x3b9ce8,
    skyHorizon: 0xbce6fc,
    fogColor: 0xb2e0f7,
    fogDensity: 0.0056,
    hemiSky: 0xdcf4ff,
    hemiGround: 0x4d823b,
    hemiIntensity: 1.05,
    sunColor: 0xfff2c9,
    sunIntensity: 2.3,
    sunOffset: [32, 48, 28],
    rimColor: 0x9bd9ff,
    rimIntensity: 0.52,
    cloudColor: 0xffffff,
    sunDiscColor: 0xfff5ba,
    curbColor: 0x4b873d,
  },
};

export interface XRayUniformRef {
  value: number;
}

// Kept as lightweight stub for interface compatibility (gameplay uses 1st/3rd-person cameras)
export function applyBayerXRayShader(_mat: THREE.MeshStandardMaterial, _uXray: XRayUniformRef): void {
  // No-op in 1st/3rd-person build for faster mobile shader compilation
}

export interface EquipmentRig {
  group: THREE.Group;
  x: number;
  z: number;
  floor: 0 | 1;
  type: TileType;
  uXray: XRayUniformRef;
  wheelMesh?: THREE.Object3D;
  wheelMat?: THREE.MeshStandardMaterial;
  spinMesh?: THREE.Object3D;
  turbineRotor?: THREE.Object3D;
  flareMesh?: THREE.Mesh;
  windSockMesh?: THREE.Object3D;
  ledMat?: THREE.MeshStandardMaterial;
  beaconMat?: THREE.MeshStandardMaterial;
  knockMat?: THREE.MeshStandardMaterial;
  screenMat?: THREE.MeshStandardMaterial;
  crystalMat?: THREE.MeshStandardMaterial;
}

// Shared reusable unit box geometry to minimize allocations
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
UNIT_BOX.userData.shared = true;

function makeBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material | THREE.Material[],
  px: number,
  py: number,
  pz: number,
  cast = true,
  receive = true,
): THREE.Mesh {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.scale.set(w, h, d);
  m.position.set(px, py, pz);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// Helper: attach crisp mounted P&ID analog pressure gauge (PI) + brass stem onto any vessel/pipe
function attachPidGauge(
  parent: THREE.Group,
  px: number,
  py: number,
  pz: number,
  dialMat: THREE.Material,
  stemMat: THREE.Material,
): void {
  parent.add(makeBox(0.06, 0.14, 0.06, stemMat, px, py - 0.09, pz, false, false));
  parent.add(makeBox(0.18, 0.18, 0.07, dialMat, px, py + 0.02, pz, false, false));
}

// Composite 5-12 part procedural Minecraft-style industrial equipment grounded at y = baseY
export function buildEquipmentRig(
  type: TileType,
  tx: number,
  tz: number,
  tex: VoxelTextureSet,
  metaVal = 0,
  baseY = 0,
  floor: 0 | 1 = 0,
): EquipmentRig {
  const group = new THREE.Group();
  group.position.set(tx + 0.5, baseY, tz + 0.5);
  const uXray: XRayUniformRef = { value: 0 };

  const rig: EquipmentRig = { group, x: tx, z: tz, floor, type, uXray };

  const makeMat = (opts: THREE.MeshStandardMaterialParameters, xrayable = true) => {
    const m = new THREE.MeshStandardMaterial(opts);
    if (xrayable) applyBayerXRayShader(m, uXray);
    return m;
  };

  const dialMat = makeMat({ map: tex.instrumentDial, roughness: 0.35, metalness: 0.3 }, false);
  const brassMat = makeMat({ color: 0xd4a244, roughness: 0.32, metalness: 0.78 }, false);

  if (type === TileType.WALL) {
    // 4-part corrugated steel bulkhead wall with footing & riveted cap
    const baseMat = makeMat({ color: 0x26313c, roughness: 0.85, metalness: 0.25 });
    const bodySide = makeMat({ map: tex.wallSide, roughness: 0.62, metalness: 0.45 });
    const bodyTop = makeMat({ map: tex.wallTop, roughness: 0.5, metalness: 0.55 });
    const trimMat = makeMat({ color: 0x3b4b5c, roughness: 0.42, metalness: 0.72 });

    group.add(makeBox(1.0, 0.24, 1.0, baseMat, 0, 0.12, 0));
    group.add(
      makeBox(
        0.96,
        1.78,
        0.96,
        [bodySide, bodySide, bodyTop, bodyTop, bodySide, bodySide],
        0,
        1.13,
        0,
      ),
    );
    group.add(makeBox(1.0, 0.16, 1.0, trimMat, 0, 2.08, 0));
    group.add(makeBox(0.86, 0.08, 0.86, bodyTop, 0, 2.2, 0));
  } else if (type === TileType.REACTOR) {
    // 10-part Catalytic Exothermic Hydrotreater Reactor + mounted PT/TT P&ID instrumentation
    const plinthMat = makeMat({ color: 0x2b2522, roughness: 0.88, metalness: 0.18 });
    const hullMat = makeMat({ map: tex.reactorSide, roughness: 0.48, metalness: 0.65 });
    const metalDark = makeMat({ color: 0x2e3b47, roughness: 0.35, metalness: 0.82 });
    const coreMat = makeMat({
      map: tex.reactorCore,
      emissive: new THREE.Color(0xff7b1c),
      emissiveIntensity: 1.15,
      roughness: 0.25,
      metalness: 0.2,
    });
    const handleMat = makeMat({ color: 0xf5a623, roughness: 0.3, metalness: 0.75 });
    const pipeMat = makeMat({ color: 0xd96826, roughness: 0.4, metalness: 0.68 });

    rig.knockMat = hullMat;

    group.add(makeBox(0.96, 0.22, 0.96, plinthMat, 0, 0.11, 0));
    group.add(makeBox(0.84, 0.92, 0.84, hullMat, 0, 0.68, 0));
    group.add(makeBox(0.88, 0.34, 0.88, coreMat, 0, 1.31, 0));
    group.add(makeBox(0.82, 0.72, 0.82, hullMat, 0, 1.84, 0));
    group.add(makeBox(0.58, 0.26, 0.58, metalDark, 0, 2.33, 0));
    group.add(makeBox(0.24, 0.22, 0.24, coreMat, 0, 2.57, 0));
    // Front bolted hiding hatch + amber latch
    group.add(makeBox(0.46, 0.74, 0.1, metalDark, 0, 0.62, 0.43));
    group.add(makeBox(0.1, 0.18, 0.14, handleMat, 0.12, 0.62, 0.45));
    // Mounted side discharge manifold & pressure gauge (PI) + top thermocouple (TT)
    group.add(makeBox(0.14, 1.65, 0.14, pipeMat, -0.44, 1.55, 0.12));
    attachPidGauge(group, -0.44, 1.72, 0.24, dialMat, brassMat);
  } else if (type === TileType.COLUMN) {
    // 12-part Towering Oil & Gas Crude Distillation Column (5.2 blocks high) with tray collars, reflux riser, PI/TT & red beacon
    const baseMat = makeMat({ color: 0x26313d, roughness: 0.82, metalness: 0.3 });
    const colMat = makeMat({ map: tex.columnSide, roughness: 0.36, metalness: 0.78 });
    const collarMat = makeMat({ color: 0x334454, roughness: 0.52, metalness: 0.65 });
    const pipeMat = makeMat({ color: 0x9bb2c7, roughness: 0.26, metalness: 0.88 });
    const beaconMat = makeMat({
      color: 0xff4d4f,
      emissive: new THREE.Color(0xff2e30),
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1,
    });
    rig.beaconMat = beaconMat;

    group.add(makeBox(0.94, 0.28, 0.94, baseMat, 0, 0.14, 0));
    group.add(makeBox(0.76, 4.5, 0.76, colMat, 0, 2.53, 0));
    // Fractionation tray catwalk collars
    [1.25, 2.35, 3.45, 4.45].forEach((cy) => {
      group.add(makeBox(0.9, 0.14, 0.9, collarMat, 0, cy, 0));
    });
    // External overhead vapor reflux riser + reboiler flange stub
    group.add(makeBox(0.14, 4.1, 0.14, pipeMat, 0.43, 2.35, 0));
    group.add(makeBox(0.32, 0.14, 0.14, pipeMat, 0.28, 4.35, 0));
    // Mounted P&ID pressure gauge (PI) & pneumatic reflux actuator
    attachPidGauge(group, 0.43, 1.55, 0.12, dialMat, brassMat);
    // Condenser dome + aviation warning beacon
    group.add(makeBox(0.58, 0.24, 0.58, collarMat, 0, 4.9, 0));
    group.add(makeBox(0.16, 0.22, 0.16, beaconMat, 0, 5.13, 0));
  } else if (type === TileType.ABSORBER) {
    // 11-part Tall Oil & Gas Amine Gas-Sweetening Absorber Column (4.6 blocks high) with sight glass, scrubber pipe & amber beacon
    const baseMat = makeMat({ color: 0x203238, roughness: 0.85, metalness: 0.28 });
    const bodyMat = makeMat({ map: tex.absorberSide, roughness: 0.4, metalness: 0.72 });
    const collarMat = makeMat({ color: 0x294852, roughness: 0.55, metalness: 0.62 });
    const pipeMat = makeMat({ color: 0xe6b822, roughness: 0.38, metalness: 0.65 }); // yellow sweet-gas header
    const sightMat = makeMat({
      color: 0x4ee8d8,
      emissive: new THREE.Color(0x1db5a6),
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.1,
    });
    const beaconMat = makeMat({
      color: 0xf5a623,
      emissive: new THREE.Color(0xe68a00),
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.1,
    });
    rig.beaconMat = beaconMat;

    group.add(makeBox(0.94, 0.26, 0.94, baseMat, 0, 0.13, 0));
    group.add(makeBox(0.74, 3.95, 0.74, bodyMat, 0, 2.23, 0));
    [1.3, 2.55, 3.75].forEach((cy) => {
      group.add(makeBox(0.86, 0.14, 0.86, collarMat, 0, cy, 0));
    });
    // Vertical amine level sight glass (LG)
    group.add(makeBox(0.12, 1.45, 0.08, sightMat, 0, 1.9, 0.4, false, false));
    // Overhead sour/sweet gas side pipe + mounted flow/pressure gauge
    group.add(makeBox(0.14, 3.45, 0.14, pipeMat, -0.43, 2.05, 0));
    attachPidGauge(group, -0.43, 1.48, 0.12, dialMat, brassMat);
    // Scrubber dome + amber beacon
    group.add(makeBox(0.54, 0.22, 0.54, collarMat, 0, 4.32, 0));
    group.add(makeBox(0.16, 0.2, 0.16, beaconMat, 0, 4.53, 0));
  } else if (type === TileType.PUMP) {
    // 9-part Low-Profile Centrifugal Process Pump Skid (1.05 blocks high, peek-over + spinning coupler + acoustic hum!)
    const skidMat = makeMat({ color: 0x26313c, roughness: 0.88, metalness: 0.25 }, false);
    const motorMat = makeMat({ map: tex.pumpBody, roughness: 0.45, metalness: 0.62 }, false);
    const voluteMat = makeMat({ color: 0x3a6e8f, roughness: 0.38, metalness: 0.76 }, false);
    const shaftMat = makeMat({ color: 0xd0dce6, roughness: 0.22, metalness: 0.92 }, false);
    const pipeMat = makeMat({ color: 0x7b92a6, roughness: 0.34, metalness: 0.82 }, false);

    // Concrete & steel skid frame
    group.add(makeBox(0.94, 0.16, 0.84, skidMat, 0, 0.08, 0));
    // Electric motor body (left side)
    group.add(makeBox(0.42, 0.42, 0.42, motorMat, -0.22, 0.37, 0));
    group.add(makeBox(0.14, 0.14, 0.18, skidMat, -0.22, 0.63, 0)); // terminal junction box
    // Centrifugal volute casing (right side)
    group.add(makeBox(0.28, 0.48, 0.48, voluteMat, 0.24, 0.4, 0));
    // Exposed spinning coupler shaft between motor & volute
    const coupler = new THREE.Group();
    coupler.position.set(0.04, 0.38, 0);
    coupler.add(makeBox(0.18, 0.12, 0.12, shaftMat, 0, 0, 0, false, false));
    coupler.add(makeBox(0.06, 0.2, 0.06, brassMat, 0, 0, 0, false, false));
    group.add(coupler);
    rig.spinMesh = coupler;
    // Vertical discharge manifold riser + flange + mounted discharge Pressure Gauge (PI)
    group.add(makeBox(0.16, 0.42, 0.16, pipeMat, 0.24, 0.82, 0));
    group.add(makeBox(0.26, 0.07, 0.26, skidMat, 0.24, 0.99, 0));
    attachPidGauge(group, 0.24, 0.86, 0.16, dialMat, brassMat);
  } else if (type === TileType.DRUM) {
    // 9-part Horizontal Refinery Knockout / Separator Drum (2.1 blocks high, 1-cap hiding vessel!)
    const saddleMat = makeMat({ color: 0x2a3540, roughness: 0.84, metalness: 0.3 });
    const hullMat = makeMat({ map: tex.drumSide, roughness: 0.42, metalness: 0.72 });
    const capMat = makeMat({ color: 0x526475, roughness: 0.38, metalness: 0.78 });
    const hatchMat = makeMat({ color: 0x25303b, roughness: 0.4, metalness: 0.72 });
    const latchMat = makeMat({ color: 0xf5a623, roughness: 0.3, metalness: 0.75 });
    const sightMat = makeMat({
      color: 0x5ce1e6,
      emissive: new THREE.Color(0x2899a3),
      emissiveIntensity: 0.75,
      roughness: 0.18,
    });
    rig.knockMat = hullMat;

    // Twin structural steel cradle saddles
    group.add(makeBox(0.2, 0.56, 0.82, saddleMat, -0.32, 0.28, 0));
    group.add(makeBox(0.2, 0.56, 0.82, saddleMat, 0.32, 0.28, 0));
    // Horizontal pressure drum shell + end domes
    group.add(makeBox(0.84, 1.18, 0.84, hullMat, 0, 1.12, 0));
    group.add(makeBox(0.94, 0.94, 0.68, capMat, 0, 1.12, 0));
    // Top mist-eliminator vapor outlet + mounted pressure gauge
    group.add(makeBox(0.24, 0.34, 0.24, capMat, 0, 1.88, 0));
    attachPidGauge(group, 0.24, 1.88, 0.22, dialMat, brassMat);
    // Front bolted hiding manway hatch + amber wheel latch + side level sight glass (LG)
    group.add(makeBox(0.46, 0.68, 0.08, hatchMat, 0, 1.05, 0.43));
    group.add(makeBox(0.12, 0.16, 0.12, latchMat, 0.12, 1.05, 0.45));
    group.add(makeBox(0.08, 0.64, 0.08, sightMat, -0.34, 1.12, 0.42, false, false));
  } else if (type === TileType.MIXER) {
    // 10-part Tall Instant-Coffee Agitator Mixer (3.85 blocks high, 1-cap hiding vessel + spinning top impeller + hum!)
    const plinthMat = makeMat({ color: 0x26333d, roughness: 0.84, metalness: 0.28 });
    const tankMat = makeMat({ map: tex.mixerSide, roughness: 0.3, metalness: 0.82 });
    const bronzeMat = makeMat({ color: 0x9e5e2b, roughness: 0.42, metalness: 0.68 });
    const motorMat = makeMat({ color: 0x2e3f4f, roughness: 0.48, metalness: 0.65 });
    const hatchMat = makeMat({ color: 0x233340, roughness: 0.38, metalness: 0.72 });
    const sealMat = makeMat({ color: 0x39e58c, emissive: new THREE.Color(0x168049), emissiveIntensity: 0.8 });
    rig.knockMat = tankMat;

    group.add(makeBox(0.94, 0.22, 0.94, plinthMat, 0, 0.11, 0));
    group.add(makeBox(0.84, 2.75, 0.84, tankMat, 0, 1.6, 0));
    // Coffee-bronze thermal jacket rings
    group.add(makeBox(0.9, 0.16, 0.9, bronzeMat, 0, 1.15, 0));
    group.add(makeBox(0.9, 0.16, 0.9, bronzeMat, 0, 2.35, 0));
    // Conical top deck + motorized agitator gearbox housing
    group.add(makeBox(0.68, 0.2, 0.68, motorMat, 0, 3.08, 0));
    group.add(makeBox(0.36, 0.4, 0.36, bronzeMat, 0, 3.38, 0));
    // Exposed spinning top agitator drive indicator
    const impeller = new THREE.Group();
    impeller.position.set(0, 3.68, 0);
    impeller.add(makeBox(0.62, 0.08, 0.1, brassMat, 0, 0, 0, false, false));
    impeller.add(makeBox(0.1, 0.08, 0.62, brassMat, 0, 0, 0, false, false));
    group.add(impeller);
    rig.spinMesh = impeller;
    // Sanitary hiding hatch + mounted P&ID pressure/temperature dial
    group.add(makeBox(0.46, 0.72, 0.08, hatchMat, 0, 0.62, 0.43));
    group.add(makeBox(0.09, 0.18, 0.12, sealMat, 0.14, 0.62, 0.45));
    attachPidGauge(group, -0.34, 1.55, 0.45, dialMat, brassMat);
  } else if (type === TileType.CRYSTALLIZER) {
    // 10-part Instant-Coffee Freeze-Concentration Crystallizer (3.05 blocks high, cold hiding vessel!)
    const plinthMat = makeMat({ color: 0x223644, roughness: 0.82, metalness: 0.28 });
    const bodyMat = makeMat({ map: tex.crystallizerSide, roughness: 0.32, metalness: 0.62 });
    const coilMat = makeMat({ color: 0xb0e8f5, roughness: 0.25, metalness: 0.7 });
    const crystalMat = makeMat({
      color: 0x6be8f0,
      emissive: new THREE.Color(0x2899b5),
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.2,
    });
    const hatchMat = makeMat({ color: 0x1d3847, roughness: 0.35, metalness: 0.65 });
    const ledMat = makeMat({
      color: 0x5ce1e6,
      emissive: new THREE.Color(0x3ad1d9),
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    rig.knockMat = bodyMat;
    rig.ledMat = ledMat;
    rig.crystalMat = crystalMat;

    group.add(makeBox(0.94, 0.2, 0.94, plinthMat, 0, 0.1, 0));
    group.add(makeBox(0.84, 2.25, 0.84, bodyMat, 0, 1.32, 0));
    // Glowing freeze-concentration crystal growth belt
    group.add(makeBox(0.88, 0.36, 0.88, crystalMat, 0, 1.62, 0));
    // Helical glycol cooling coil collars
    group.add(makeBox(0.92, 0.11, 0.92, coilMat, 0, 1.18, 0));
    group.add(makeBox(0.92, 0.11, 0.92, coilMat, 0, 2.08, 0));
    // Top ice-separator condenser & cryo LED strip
    group.add(makeBox(0.66, 0.36, 0.66, plinthMat, 0, 2.63, 0));
    group.add(makeBox(0.46, 0.12, 0.12, ledMat, 0, 2.66, 0.34));
    group.add(makeBox(0.32, 0.2, 0.32, coilMat, 0, 2.91, 0));
    // Frost hiding hatch + mounted temperature gauge
    group.add(makeBox(0.46, 0.7, 0.08, hatchMat, 0, 0.6, 0.43));
    attachPidGauge(group, 0.34, 1.28, 0.45, dialMat, brassMat);
  } else if (type === TileType.CONTROLLER) {
    // 8-part Interactive PLC / DCS Field Control Cabinet (2.15 blocks high) with glowing SCADA screen & beacon
    const baseMat = makeMat({ color: 0x1e2832, roughness: 0.86, metalness: 0.25 });
    const cabMat = makeMat({ color: 0x354656, roughness: 0.48, metalness: 0.68 });
    const screenMat = makeMat({
      map: tex.controllerFront,
      emissive: new THREE.Color(0x28b873),
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.2,
    });
    const beaconMat = makeMat({
      color: 0x39e58c,
      emissive: new THREE.Color(0x1db868),
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const conduitMat = makeMat({ color: 0x738799, roughness: 0.35, metalness: 0.8 });
    rig.screenMat = screenMat;
    rig.beaconMat = beaconMat;

    group.add(makeBox(0.9, 0.18, 0.74, baseMat, 0, 0.09, 0));
    group.add(
      makeBox(
        0.84,
        1.64,
        0.66,
        [cabMat, cabMat, cabMat, cabMat, screenMat, screenMat],
        0,
        1.0,
        0,
      ),
    );
    // Top weather hood & status light tower
    group.add(makeBox(0.9, 0.1, 0.74, baseMat, 0, 1.87, 0));
    group.add(makeBox(0.14, 0.22, 0.14, beaconMat, 0, 2.03, 0));
    // Armored instrumentation conduit riser up toward overhead pipeways
    group.add(makeBox(0.1, 0.85, 0.1, conduitMat, 0.34, 2.25, -0.2));
  } else if (type === TileType.INSTRUMENT) {
    // 8-part Standalone Field P&ID Instrument Stand (1.45 blocks high — low cover, peek over!)
    const postMat = makeMat({ color: 0x45586b, roughness: 0.55, metalness: 0.72 }, false);
    const boxMat = makeMat({ color: 0x263542, roughness: 0.45, metalness: 0.65 }, false);
    const screenMat = makeMat({
      color: 0x5ce1e6,
      emissive: new THREE.Color(0x22a6b3),
      emissiveIntensity: 0.95,
      roughness: 0.2,
    }, false);
    rig.screenMat = screenMat;

    // Floor baseplate + twin stanchion posts + cross manifold bar
    group.add(makeBox(0.76, 0.1, 0.44, postMat, 0, 0.05, 0));
    group.add(makeBox(0.1, 1.12, 0.1, postMat, -0.26, 0.61, 0));
    group.add(makeBox(0.1, 1.12, 0.1, postMat, 0.26, 0.61, 0));
    group.add(makeBox(0.68, 0.12, 0.14, brassMat, 0, 0.94, 0));
    // Large Analog Pressure Gauge (PI) on left
    group.add(makeBox(0.28, 0.28, 0.14, dialMat, -0.18, 1.24, 0));
    // Digital Magnetic Flowmeter Transmitter (FT) on right with glowing readout
    group.add(makeBox(0.28, 0.26, 0.18, boxMat, 0.18, 1.23, 0));
    group.add(makeBox(0.2, 0.12, 0.2, screenMat, 0.18, 1.24, 0, false, false));
    // Bottom P&ID tag plate
    group.add(makeBox(0.36, 0.14, 0.06, brassMat, 0, 0.62, 0.06, false, false));
  } else if (type === TileType.VALVE) {
    // 9-part Manual & Pneumatic Pressure-Relief / Control Valve with rotatable wheel + mounted pressure dial
    const baseMat = makeMat({ color: 0x2c3947, roughness: 0.8, metalness: 0.4 }, false);
    const pipeMat = makeMat({ color: 0x6f8599, roughness: 0.32, metalness: 0.82 }, false);
    const wheelMat = makeMat({
      color: 0x39e58c,
      emissive: new THREE.Color(0x168049),
      emissiveIntensity: 0.5,
      roughness: 0.35,
      metalness: 0.5,
    }, false);
    rig.wheelMat = wheelMat;

    group.add(makeBox(0.72, 0.18, 0.72, baseMat, 0, 0.09, 0));
    group.add(makeBox(0.32, 0.88, 0.32, pipeMat, 0, 0.62, 0));
    group.add(makeBox(0.46, 0.14, 0.46, baseMat, 0, 1.08, 0));
    // Side pneumatic control actuator bonnet + pressure gauge (PI)
    group.add(makeBox(0.22, 0.16, 0.22, brassMat, 0.24, 0.62, 0));
    attachPidGauge(group, -0.24, 0.76, 0.12, dialMat, brassMat);

    // Wheel sub-group so we can spin it when venting!
    const wheel = new THREE.Group();
    wheel.position.set(0, 1.26, 0);
    wheel.add(makeBox(0.68, 0.1, 0.1, wheelMat, 0, 0, 0.28));
    wheel.add(makeBox(0.68, 0.1, 0.1, wheelMat, 0, 0, -0.28));
    wheel.add(makeBox(0.1, 0.1, 0.68, wheelMat, 0.28, 0, 0));
    wheel.add(makeBox(0.1, 0.1, 0.68, wheelMat, -0.28, 0, 0));
    wheel.add(makeBox(0.56, 0.07, 0.08, wheelMat, 0, 0, 0));
    wheel.add(makeBox(0.08, 0.07, 0.56, wheelMat, 0, 0, 0));
    group.add(wheel);
    rig.wheelMesh = wheel;
  } else if (type === TileType.CHILLER) {
    // 7-part Blast Chiller freezer unit with frost door, compressor top, temperature dial & LED bar
    const sideMat = makeMat({ map: tex.chillerSide, roughness: 0.42, metalness: 0.62 });
    const doorMat = makeMat({ map: tex.chillerDoor, roughness: 0.3, metalness: 0.55 });
    const darkMat = makeMat({ color: 0x263847, roughness: 0.72, metalness: 0.35 });
    const ledMat = makeMat({
      color: 0x5ce1e6,
      emissive: new THREE.Color(0x3ad1d9),
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.1,
    });
    rig.ledMat = ledMat;
    rig.knockMat = sideMat;

    group.add(makeBox(0.94, 0.16, 0.94, darkMat, 0, 0.08, 0));
    group.add(
      makeBox(
        0.9,
        1.86,
        0.9,
        [sideMat, sideMat, sideMat, sideMat, doorMat, sideMat],
        0,
        1.09,
        0,
      ),
    );
    group.add(makeBox(0.76, 0.28, 0.72, darkMat, 0, 2.16, 0));
    group.add(makeBox(0.56, 0.12, 0.12, ledMat, 0, 2.16, 0.38));
    group.add(makeBox(0.56, 0.12, 0.12, ledMat, 0, 2.16, -0.38));
    attachPidGauge(group, -0.36, 1.56, 0.47, dialMat, brassMat);
  } else if (type === TileType.SILO) {
    // 9-part Tall Sanitary Percolator / Coffee Extraction Silo with stepped dome, hatch & mounted gauge
    const plinthMat = makeMat({ color: 0x263542, roughness: 0.8, metalness: 0.3 });
    const siloMat = makeMat({ map: tex.siloSide, roughness: 0.26, metalness: 0.85 });
    const bandMat = makeMat({ color: 0x3b4f63, roughness: 0.45, metalness: 0.72 });
    const capMat = makeMat({ color: 0xc8daeb, roughness: 0.22, metalness: 0.88 });
    const hatchMat = makeMat({ color: 0x263847, roughness: 0.4, metalness: 0.7 });
    const greenSeal = makeMat({ color: 0x39e58c, emissive: new THREE.Color(0x168049), emissiveIntensity: 0.8 });
    rig.knockMat = siloMat;

    group.add(makeBox(0.94, 0.22, 0.94, plinthMat, 0, 0.11, 0));
    group.add(makeBox(0.84, 2.46, 0.84, siloMat, 0, 1.45, 0));
    group.add(makeBox(0.9, 0.12, 0.9, bandMat, 0, 1.28, 0));
    group.add(makeBox(0.9, 0.12, 0.9, bandMat, 0, 2.25, 0));
    group.add(makeBox(0.68, 0.24, 0.68, capMat, 0, 2.8, 0));
    group.add(makeBox(0.46, 0.22, 0.46, capMat, 0, 3.03, 0));
    group.add(makeBox(0.22, 0.18, 0.22, capMat, 0, 3.23, 0));
    group.add(makeBox(0.46, 0.72, 0.08, hatchMat, 0, 0.62, 0.43));
    group.add(makeBox(0.08, 0.18, 0.12, greenSeal, 0.14, 0.62, 0.45));
    attachPidGauge(group, 0.34, 1.56, 0.45, dialMat, brassMat);
  } else if (type === TileType.STAIR) {
    // 8-step Industrial Steel Staircase rising 0.0 -> FLOOR_HEIGHT (2.6) with twin stringers & yellow safety handrails
    const stairGroup = new THREE.Group();
    const treadMat = makeMat({ map: tex.stairTread, roughness: 0.52, metalness: 0.68 }, false);
    const steelMat = makeMat({ color: 0x354554, roughness: 0.55, metalness: 0.72 }, false);
    const railMat = makeMat({ color: 0xf5b82e, roughness: 0.38, metalness: 0.35 }, false);

    // Build along local -Z (North = dir 0: entry at +Z/+0.5 at y=0, top exit at -Z/-0.5 at y=FLOOR_HEIGHT)
    const steps = 8;
    const stepH = FLOOR_HEIGHT / steps;
    const stepD = 1.0 / steps;
    for (let i = 0; i < steps; i++) {
      const sy = (i + 0.5) * stepH;
      const sz = 0.5 - (i + 0.5) * stepD;
      stairGroup.add(makeBox(0.86, stepH * 0.65, stepD + 0.04, treadMat, 0, sy, sz, true, true));
    }
    // Side stringer beams + yellow safety handrails on left/right
    const rampLen = Math.hypot(1.0, FLOOR_HEIGHT);
    const rampTilt = Math.atan2(FLOOR_HEIGHT, 1.0);
    for (const sx of [-0.45, 0.45]) {
      const stringer = makeBox(0.08, 0.16, rampLen, steelMat, sx, FLOOR_HEIGHT * 0.5 - 0.05, 0, true, false);
      stringer.rotation.x = rampTilt;
      stairGroup.add(stringer);
      const handrail = makeBox(0.055, 0.06, rampLen, railMat, sx, FLOOR_HEIGHT * 0.5 + 0.78, 0, false, false);
      handrail.rotation.x = rampTilt;
      stairGroup.add(handrail);
      // Bottom, mid, top handrail stanchions
      stairGroup.add(makeBox(0.05, 0.84, 0.05, railMat, sx, 0.44, 0.42, false, false));
      stairGroup.add(makeBox(0.05, 0.84, 0.05, railMat, sx, FLOOR_HEIGHT * 0.5 + 0.38, 0, false, false));
      stairGroup.add(makeBox(0.05, 0.84, 0.05, railMat, sx, FLOOR_HEIGHT + 0.36, -0.44, false, false));
    }
    // Rotate to match DIRS[metaVal & 3]: 0=N (0), 1=E (-PI/2), 2=S (PI), 3=W (+PI/2)
    const dir = metaVal & 3;
    stairGroup.rotation.y = dir === 1 ? -Math.PI / 2 : dir === 2 ? Math.PI : dir === 3 ? Math.PI / 2 : 0;
    group.add(stairGroup);
  } else if (type === TileType.SIGN_HAZARD) {
    // 4-part Industrial Hazard Warning Sign (CAUTION / High-Vis Yellow-Black)
    const baseMat = makeMat({ color: 0x3b4856, roughness: 0.85, metalness: 0.2 }, false);
    const poleMat = makeMat({ color: 0x7d8f9f, roughness: 0.35, metalness: 0.78 }, false);
    const signMat = makeMat({ map: tex.signHazard, roughness: 0.38, metalness: 0.15 }, false);
    const capMat = makeMat({ color: 0xf5b81d, roughness: 0.32, metalness: 0.25 }, false);

    group.add(makeBox(0.36, 0.14, 0.36, baseMat, 0, 0.07, 0, true, true));
    group.add(makeBox(0.09, 1.38, 0.09, poleMat, 0, 0.78, 0, true, false));
    group.add(makeBox(0.68, 0.68, 0.07, signMat, 0, 1.35, 0, true, false));
    group.add(makeBox(0.14, 0.08, 0.14, capMat, 0, 1.72, 0, false, false));
  } else if (type === TileType.SIGN_ASSEMBLY) {
    // 6-part Tall ISO 7010 Green Emergency Assembly Point Signboard
    const baseMat = makeMat({ color: 0x2c3b34, roughness: 0.85, metalness: 0.2 }, false);
    const poleMat = makeMat({ color: 0x8ea3b5, roughness: 0.32, metalness: 0.8 }, false);
    const signMat = makeMat({ map: tex.signAssembly, roughness: 0.32, metalness: 0.12 }, false);
    const glowMat = makeMat(
      {
        color: 0x39e58c,
        emissive: new THREE.Color(0x1db866),
        emissiveIntensity: 1.0,
        roughness: 0.2,
      },
      false,
    );

    group.add(makeBox(0.86, 0.16, 0.36, baseMat, 0, 0.08, 0, true, true));
    group.add(makeBox(0.09, 2.35, 0.09, poleMat, -0.34, 1.24, 0, true, false));
    group.add(makeBox(0.09, 2.35, 0.09, poleMat, 0.34, 1.24, 0, true, false));
    group.add(makeBox(0.92, 0.92, 0.09, signMat, 0, 1.88, 0, true, false));
    group.add(makeBox(0.84, 0.1, 0.12, glowMat, 0, 2.4, 0, false, false));
  } else if (type === TileType.SAFETY_SHOWER) {
    // 7-part High-Vis Emerald Emergency Safety Drench Shower & Eyewash Station
    const baseMat = makeMat({ color: 0x2b3c33, roughness: 0.84, metalness: 0.2 }, false);
    const greenPipe = makeMat({ color: 0x28b86a, roughness: 0.35, metalness: 0.55 }, false);
    const steelMat = makeMat({ color: 0xc2d4e3, roughness: 0.24, metalness: 0.88 }, false);
    const yellowMat = makeMat({ color: 0xf5b81d, roughness: 0.35, metalness: 0.3 }, false);
    const signMat = makeMat({ map: tex.signAssembly, roughness: 0.35, metalness: 0.1 }, false);

    group.add(makeBox(0.84, 0.1, 0.84, baseMat, 0, 0.05, 0, false, true));
    group.add(makeBox(0.11, 2.35, 0.11, greenPipe, -0.26, 1.22, 0, true, false));
    group.add(makeBox(0.56, 0.1, 0.1, greenPipe, -0.02, 2.34, 0, false, false));
    // Overhead drench showerhead cone
    group.add(makeBox(0.32, 0.12, 0.32, yellowMat, 0.18, 2.22, 0, false, false));
    // Triangular pull-rod
    group.add(makeBox(0.04, 0.72, 0.04, yellowMat, -0.02, 1.9, 0.14, false, false));
    group.add(makeBox(0.18, 0.05, 0.05, yellowMat, -0.02, 1.54, 0.14, false, false));
    // Eyewash bowl at waist height
    group.add(makeBox(0.34, 0.14, 0.34, steelMat, 0.06, 1.02, 0.1, true, false));
    group.add(makeBox(0.28, 0.28, 0.06, signMat, -0.26, 1.85, 0.08, false, false));
  } else if (type === TileType.FIRE_HYDRANT) {
    // 6-part Low-Profile Cast-Iron Crimson Fire Hydrant + Hose Valve (0.88m tall — jumpable!)
    const baseMat = makeMat({ color: 0x35404a, roughness: 0.86, metalness: 0.25 }, false);
    const redMat = makeMat({ color: 0xd92e2e, roughness: 0.36, metalness: 0.45 }, false);
    const capMat = makeMat({ color: 0xcfdbe6, roughness: 0.26, metalness: 0.86 }, false);

    group.add(makeBox(0.46, 0.1, 0.46, baseMat, 0, 0.05, 0, false, true));
    group.add(makeBox(0.28, 0.62, 0.28, redMat, 0, 0.41, 0, true, true));
    group.add(makeBox(0.34, 0.1, 0.34, redMat, 0, 0.74, 0, true, false));
    group.add(makeBox(0.14, 0.1, 0.14, capMat, 0, 0.84, 0, false, false));
    // Twin side brass/chrome discharge nozzles
    group.add(makeBox(0.46, 0.14, 0.14, capMat, 0, 0.56, 0, false, false));
    group.add(makeBox(0.16, 0.16, 0.36, redMat, 0, 0.52, 0.06, false, false));
  } else if (type === TileType.WIND_SOCK) {
    // 5-part Tall Industrial Wind Sock Mast (4.4m) with gently swaying orange/white cone
    const baseMat = makeMat({ color: 0x384552, roughness: 0.86, metalness: 0.22 }, false);
    const poleMat = makeMat({ color: 0x9aaebc, roughness: 0.34, metalness: 0.8 }, false);
    const sockMat = makeMat({ map: tex.windSockStripe, roughness: 0.65, metalness: 0.05 }, false);

    group.add(makeBox(0.44, 0.22, 0.44, baseMat, 0, 0.11, 0, true, true));
    group.add(makeBox(0.1, 4.15, 0.1, poleMat, 0, 2.28, 0, true, false));
    const sockPivot = new THREE.Group();
    sockPivot.position.set(0, 4.18, 0);
    sockPivot.add(makeBox(0.16, 0.05, 0.05, poleMat, 0.1, 0, 0, false, false));
    sockPivot.add(makeBox(0.44, 0.28, 0.28, sockMat, 0.38, -0.03, 0, true, false));
    sockPivot.add(makeBox(0.42, 0.2, 0.2, sockMat, 0.78, -0.07, 0, true, false));
    sockPivot.add(makeBox(0.32, 0.13, 0.13, sockMat, 1.12, -0.1, 0, false, false));
    group.add(sockPivot);
    rig.windSockMesh = sockPivot;
  } else if (type === TileType.BOLLARD) {
    // 3-part Low-Profile Yellow/Black Striped Safety Bollard (0.78m — jumpable!)
    const baseMat = makeMat({ color: 0x2c3640, roughness: 0.85, metalness: 0.35 }, false);
    const bodyMat = makeMat({ map: tex.bollardStripe, roughness: 0.42, metalness: 0.35 }, false);
    const capMat = makeMat({ color: 0xf5b81d, roughness: 0.35, metalness: 0.3 }, false);

    group.add(makeBox(0.34, 0.08, 0.34, baseMat, 0, 0.04, 0, false, true));
    group.add(makeBox(0.22, 0.62, 0.22, bodyMat, 0, 0.39, 0, true, true));
    group.add(makeBox(0.24, 0.08, 0.24, capMat, 0, 0.74, 0, false, false));
  } else if (type === TileType.LIGHT_POST) {
    // 5-part Tall Industrial Floodlight Yard Mast (4.6m) with warm LED fixtures
    const baseMat = makeMat({ color: 0x34404d, roughness: 0.85, metalness: 0.25 }, false);
    const poleMat = makeMat({ color: 0x677b8c, roughness: 0.42, metalness: 0.78 }, false);
    const lampMat = makeMat(
      {
        color: 0xfff3c4,
        emissive: new THREE.Color(0xffe08a),
        emissiveIntensity: 1.45,
        roughness: 0.18,
      },
      false,
    );

    group.add(makeBox(0.42, 0.3, 0.42, baseMat, 0, 0.15, 0, true, true));
    group.add(makeBox(0.14, 4.25, 0.14, poleMat, 0, 2.38, 0, true, false));
    group.add(makeBox(0.95, 0.1, 0.14, poleMat, 0, 4.46, 0, false, false));
    group.add(makeBox(0.32, 0.14, 0.22, lampMat, -0.34, 4.38, 0, false, false));
    group.add(makeBox(0.32, 0.14, 0.22, lampMat, 0.34, 4.38, 0, false, false));
  } else if (type === TileType.HAY_BALE) {
    // 3-part Stacked Golden Farm Hay Bale Cover (1.05m high, jumpable farm cover)
    const sideMat = makeMat({ map: tex.hayBaleSide, roughness: 0.9, metalness: 0.0 }, false);
    const topMat = makeMat({ map: tex.hayBaleTop, roughness: 0.92, metalness: 0.0 }, false);
    const baleMats = [sideMat, sideMat, topMat, topMat, sideMat, sideMat];
    group.add(makeBox(0.92, 0.56, 0.9, baleMats, 0, 0.28, 0, true, true));
    const upperBale = makeBox(0.84, 0.48, 0.78, baleMats, 0.02, 0.8, -0.02, true, true);
    upperBale.rotation.y = 0.08;
    group.add(upperBale);
  } else if (type === TileType.ELECTROLYZER) {
    // 9-part Green-Hydrogen PEM Electrolyzer Stack + Tilted Photovoltaic Solar Canopy (3.1m high)
    const baseMat = makeMat({ color: 0x2a3b42, roughness: 0.82, metalness: 0.28 });
    const stackMat = makeMat({ map: tex.electrolyzerSide, roughness: 0.36, metalness: 0.58 });
    const solarMat = makeMat({ map: tex.solarPanel, roughness: 0.22, metalness: 0.72 });
    const frameMat = makeMat({ color: 0xb8cdd9, roughness: 0.32, metalness: 0.78 });
    const ledMat = makeMat({
      color: 0x34d399,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const h2PipeMat = makeMat({ color: 0x22d3ee, roughness: 0.3, metalness: 0.65 });
    rig.ledMat = ledMat;

    group.add(makeBox(0.94, 0.18, 0.94, baseMat, 0, 0.09, 0));
    group.add(makeBox(0.86, 1.88, 0.84, stackMat, 0, 1.12, 0));
    // Glowing emerald H2 purity indicator strip on front & back
    group.add(makeBox(0.58, 0.14, 0.88, ledMat, 0, 1.64, 0, false, false));
    // External cyan green-hydrogen riser manifold + pressure gauge
    group.add(makeBox(0.14, 1.95, 0.14, h2PipeMat, 0.44, 1.16, 0.1));
    attachPidGauge(group, 0.44, 1.52, 0.22, dialMat, brassMat);
    // Support struts + tilted blue photovoltaic solar cell array canopy
    group.add(makeBox(0.1, 0.48, 0.1, frameMat, -0.32, 2.26, -0.22));
    group.add(makeBox(0.1, 0.48, 0.1, frameMat, 0.32, 2.26, -0.22));
    const panel = new THREE.Group();
    panel.position.set(0, 2.52, 0);
    panel.rotation.x = 0.32;
    panel.add(makeBox(0.96, 0.07, 0.96, frameMat, 0, 0, 0, true, true));
    panel.add(makeBox(0.88, 0.05, 0.88, solarMat, 0, 0.04, 0, false, true));
    group.add(panel);
  } else if (type === TileType.FURNACE) {
    // 9-part Petrochemical Steam Cracker / Noodle Fryer Thermal Furnace + Tall Flue Stack (4.1m high)
    const baseMat = makeMat({ color: 0x262b30, roughness: 0.88, metalness: 0.28 });
    const fireboxMat = makeMat({ map: tex.furnaceSide, roughness: 0.56, metalness: 0.45 });
    const stackMat = makeMat({ color: 0x3b454f, roughness: 0.52, metalness: 0.65 });
    const emberMat = makeMat({
      color: 0xff8c24,
      emissive: new THREE.Color(0xf25c19),
      emissiveIntensity: 1.35,
      roughness: 0.25,
    });
    const bandMat = makeMat({ color: 0xd96826, roughness: 0.38, metalness: 0.7 });

    group.add(makeBox(0.96, 0.2, 0.96, baseMat, 0, 0.1, 0));
    group.add(makeBox(0.88, 1.72, 0.88, fireboxMat, 0, 1.06, 0));
    // Glowing radiant firebox band
    group.add(makeBox(0.91, 0.22, 0.91, emberMat, 0, 1.02, 0, false, false));
    // Tapered convection hood + tall smokestack chimney
    group.add(makeBox(0.74, 0.4, 0.74, stackMat, 0, 2.12, 0));
    group.add(makeBox(0.46, 1.48, 0.46, stackMat, 0, 3.06, 0));
    group.add(makeBox(0.54, 0.14, 0.54, bandMat, 0, 3.58, 0));
    group.add(makeBox(0.52, 0.12, 0.52, baseMat, 0, 3.86, 0));
    // Side burner fuel header + thermal dial
    group.add(makeBox(0.14, 1.42, 0.14, bandMat, -0.45, 0.95, 0.15));
    attachPidGauge(group, -0.45, 1.56, 0.26, dialMat, brassMat);
  } else if (type === TileType.COFFEE_SACK) {
    // Stacked woven burlap coffee sacks with an open top sack overflowing with roasted coffee beans (~1.04m jumpable cover)
    const palletMat = makeMat({ color: 0x7a5430, roughness: 0.92, metalness: 0.02 }, false);
    const sackMat = makeMat({ map: tex.coffeeSackSide, roughness: 0.9, metalness: 0.0 }, false);
    const beansMat = makeMat({ map: tex.coffeeBeansTop, roughness: 0.72, metalness: 0.08 }, false);
    const tieMat = makeMat({ color: 0x5c3620, roughness: 0.85, metalness: 0.0 }, false);

    // Low wooden shipping pallet base
    group.add(makeBox(0.94, 0.1, 0.94, palletMat, 0, 0.05, 0, true, true));
    // Two plump lower burlap sacks side-by-side
    const sackA = makeBox(0.44, 0.44, 0.78, sackMat, -0.22, 0.32, 0.02, true, true);
    sackA.rotation.y = 0.05;
    group.add(sackA);
    const sackB = makeBox(0.44, 0.44, 0.78, sackMat, 0.23, 0.32, -0.02, true, true);
    sackB.rotation.y = -0.06;
    group.add(sackB);
    // Open top burlap sack brimming with dark roasted coffee beans
    group.add(makeBox(0.68, 0.46, 0.62, [sackMat, sackMat, beansMat, sackMat, sackMat, sackMat], 0, 0.77, 0, true, true));
    // Rolled burlap cuff & mounded coffee beans peeking over the rim
    group.add(makeBox(0.56, 0.09, 0.5, beansMat, 0, 1.02, 0, false, true));
    group.add(makeBox(0.72, 0.08, 0.08, tieMat, 0, 0.96, 0.31, false, false));
    group.add(makeBox(0.72, 0.08, 0.08, tieMat, 0, 0.96, -0.31, false, false));
  } else if (type === TileType.ROASTER_TRAY) {
    // Copper & steel rotary coffee bean cooling tray (~0.95m jumpable cover + spinning cooling paddle + warm thermal glow)
    const legMat = makeMat({ color: 0x2e3945, roughness: 0.78, metalness: 0.45 }, false);
    const copperMat = makeMat({ color: 0xc26e34, roughness: 0.34, metalness: 0.74 }, false);
    const beansMat = makeMat({ map: tex.coffeeBeansTop, roughness: 0.65, metalness: 0.1 }, false);
    const glowMat = makeMat(
      {
        color: 0xff9d38,
        emissive: new THREE.Color(0xd96114),
        emissiveIntensity: 0.85,
        roughness: 0.3,
      },
      false,
    );

    group.add(makeBox(0.92, 0.14, 0.92, legMat, 0, 0.07, 0, true, true));
    group.add(makeBox(0.56, 0.42, 0.56, legMat, 0, 0.35, 0, true, true));
    // Wide copper cooling pan + warm thermal vent ring
    group.add(makeBox(0.96, 0.28, 0.96, copperMat, 0, 0.7, 0, true, true));
    group.add(makeBox(0.98, 0.06, 0.98, glowMat, 0, 0.58, 0, false, false));
    // Bed of freshly roasted coffee beans inside the pan
    group.add(makeBox(0.84, 0.1, 0.84, beansMat, 0, 0.85, 0, false, true));
    // Rotating brass agitator cooling arms
    const paddle = new THREE.Group();
    paddle.position.set(0, 0.94, 0);
    paddle.add(makeBox(0.76, 0.06, 0.08, brassMat, 0, 0, 0, false, false));
    paddle.add(makeBox(0.08, 0.06, 0.76, brassMat, 0, 0, 0, false, false));
    paddle.add(makeBox(0.16, 0.14, 0.16, copperMat, 0, 0.03, 0, false, false));
    group.add(paddle);
    rig.spinMesh = paddle;
  } else if (type === TileType.WIND_TURBINE) {
    // Monumental 16m In-Map Green Energy Wind Turbine with spinning 3-blade rotor & red aviation beacon
    const plinthMat = makeMat({ color: 0x3b4954, roughness: 0.86, metalness: 0.2 });
    const towerMat = makeMat({ color: 0xeaf1f5, roughness: 0.38, metalness: 0.22 });
    const stripeMat = makeMat({ color: 0x34d399, roughness: 0.42, metalness: 0.2 });
    const bladeMat = makeMat({ color: 0xf7fbfd, roughness: 0.3, metalness: 0.12 });
    const beaconMat = makeMat({
      color: 0xff4d4f,
      emissive: new THREE.Color(0xff2e30),
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    rig.beaconMat = beaconMat;

    // Concrete foundation pad + access door + tapered 15m tubular steel mast
    group.add(makeBox(0.96, 0.36, 0.96, plinthMat, 0, 0.18, 0));
    group.add(makeBox(0.78, 4.8, 0.78, towerMat, 0, 2.76, 0));
    group.add(makeBox(0.82, 0.35, 0.82, stripeMat, 0, 2.1, 0, false, false));
    group.add(makeBox(0.64, 5.2, 0.64, towerMat, 0, 7.76, 0));
    group.add(makeBox(0.5, 4.8, 0.5, towerMat, 0, 12.76, 0));
    // Nacelle housing + aviation warning beacon
    group.add(makeBox(0.74, 0.78, 1.56, towerMat, 0, 15.42, -0.1));
    group.add(makeBox(0.78, 0.18, 1.2, stripeMat, 0, 15.42, -0.1, false, false));
    group.add(makeBox(0.18, 0.24, 0.18, beaconMat, 0, 15.92, -0.45, false, false));
    // Spinning 3-blade rotor assembly
    const rotor = new THREE.Group();
    rotor.position.set(0, 15.42, 0.8);
    rotor.add(makeBox(0.48, 0.48, 0.46, towerMat, 0, 0, 0.08, false, false));
    for (let b = 0; b < 3; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI * 2) / 3;
      arm.add(makeBox(0.24, 4.4, 0.1, bladeMat, 0, 2.35, 0.14, false, false));
      arm.add(makeBox(0.16, 0.55, 0.11, stripeMat, 0, 4.35, 0.14, false, false));
      rotor.add(arm);
    }
    group.add(rotor);
    rig.turbineRotor = rotor;
  } else if (type === TileType.SOLAR_PANEL) {
    // Ground-Mounted Tilted Photovoltaic Solar Panel Rack (~1.15m jumpable cover)
    const baseMat = makeMat({ color: 0x384652, roughness: 0.84, metalness: 0.3 }, false);
    const frameMat = makeMat({ color: 0xb8cdd9, roughness: 0.34, metalness: 0.78 }, false);
    const panelMat = makeMat({ map: tex.solarPanel, roughness: 0.2, metalness: 0.72 }, false);
    const boxMat = makeMat({ color: 0x263542, roughness: 0.5, metalness: 0.6 }, false);

    group.add(makeBox(0.86, 0.1, 0.82, baseMat, 0, 0.05, 0, false, true));
    // Twin A-frame galvanized steel stanchions
    group.add(makeBox(0.1, 0.78, 0.1, frameMat, -0.3, 0.44, -0.22, true, false));
    group.add(makeBox(0.1, 0.78, 0.1, frameMat, 0.3, 0.44, -0.22, true, false));
    group.add(makeBox(0.1, 0.46, 0.1, frameMat, -0.3, 0.28, 0.24, true, false));
    group.add(makeBox(0.1, 0.46, 0.1, frameMat, 0.3, 0.28, 0.24, true, false));
    // Inverter junction box tucked beneath the rack
    group.add(makeBox(0.32, 0.28, 0.22, boxMat, 0, 0.34, -0.1, false, false));
    // Tilted photovoltaic cell panel
    const panel = new THREE.Group();
    panel.position.set(0, 0.88, 0);
    panel.rotation.x = 0.42;
    panel.add(makeBox(0.96, 0.07, 0.94, frameMat, 0, 0, 0, true, true));
    panel.add(makeBox(0.88, 0.04, 0.86, panelMat, 0, 0.04, 0, false, true));
    group.add(panel);
  } else if (type === TileType.COLUMN_5F || type === TileType.COLUMN_10F) {
    // Fully Climbable 5-Floor (15.4m) or 10-Floor (28.4m) Petrochemical Distillation Column with 180-deg Switchback Catwalks & Stairs
    const maxFloor = type === TileType.COLUMN_10F ? 10 : 5;
    const shaftH = maxFloor * FLOOR_HEIGHT + 2.0;

    const baseMat = makeMat({ color: 0x26313d, roughness: 0.82, metalness: 0.3 });
    const colMat = makeMat({ map: tex.columnSide, roughness: 0.36, metalness: 0.78 });
    const collarMat = makeMat({ color: 0x334454, roughness: 0.52, metalness: 0.65 });
    const pipeMat = makeMat({ color: 0xa4bad0, roughness: 0.28, metalness: 0.86 });
    const deckMat = makeMat({ map: tex.catwalkGrate, roughness: 0.48, metalness: 0.68 }, false);
    const treadMat = makeMat({ map: tex.stairTread, roughness: 0.52, metalness: 0.68 }, false);
    const steelMat = makeMat({ color: 0x344454, roughness: 0.55, metalness: 0.74 }, false);
    const railMat = makeMat({ color: 0xf5b82e, roughness: 0.38, metalness: 0.32 }, false);
    const beaconMat = makeMat({
      color: 0xff4d4f,
      emissive: new THREE.Color(0xff2e30),
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    rig.beaconMat = beaconMat;

    // Central high-pressure distillation column shaft + reflux risers + tray collars + aviation beacon
    group.add(makeBox(0.96, 0.32, 0.96, baseMat, 0, 0.16, 0));
    group.add(makeBox(0.84, shaftH, 0.84, colMat, 0, 0.32 + shaftH * 0.5, 0));
    group.add(makeBox(0.14, shaftH - 0.6, 0.14, pipeMat, 0.46, 0.32 + (shaftH - 0.6) * 0.5, 0.14, false, false));
    group.add(makeBox(0.14, shaftH - 0.6, 0.14, pipeMat, -0.46, 0.32 + (shaftH - 0.6) * 0.5, -0.14, false, false));
    for (let fl = 1; fl <= maxFloor; fl++) {
      group.add(makeBox(0.96, 0.16, 0.96, collarMat, 0, fl * FLOOR_HEIGHT, 0, false, false));
    }
    attachPidGauge(group, 0.46, 1.55, 0.26, dialMat, brassMat);
    // Condenser dome + dual flashing beacons on top
    const domeY = 0.32 + shaftH;
    group.add(makeBox(0.64, 0.36, 0.64, collarMat, 0, domeY + 0.18, 0));
    group.add(makeBox(0.22, 0.34, 0.22, beaconMat, 0, domeY + 0.52, 0, false, false));

    // Four vertical corner structural steel columns supporting the entire 3x3 catwalk tower
    const trussH = maxFloor * FLOOR_HEIGHT;
    for (const sx of [-1.45, 1.45]) {
      for (const sz of [-1.45, 1.45]) {
        group.add(makeBox(0.11, trussH, 0.11, steelMat, sx, trussH * 0.5, sz, false, false));
      }
    }

    // Helper: add a yellow safety handrail along one edge of a 1x1 deck tile at (dx, dz, y)
    const addDeckRail = (dx: number, dz: number, y: number, side: 'N' | 'S' | 'E' | 'W') => {
      if (side === 'N') {
        group.add(makeBox(1.0, 0.06, 0.055, railMat, dx, y + 0.86, dz - 0.46, false, false));
        group.add(makeBox(1.0, 0.045, 0.045, railMat, dx, y + 0.44, dz - 0.46, false, false));
        group.add(makeBox(0.055, 0.88, 0.055, railMat, dx - 0.45, y + 0.44, dz - 0.46, false, false));
        group.add(makeBox(0.055, 0.88, 0.055, railMat, dx + 0.45, y + 0.44, dz - 0.46, false, false));
      } else if (side === 'S') {
        group.add(makeBox(1.0, 0.06, 0.055, railMat, dx, y + 0.86, dz + 0.46, false, false));
        group.add(makeBox(1.0, 0.045, 0.045, railMat, dx, y + 0.44, dz + 0.46, false, false));
        group.add(makeBox(0.055, 0.88, 0.055, railMat, dx - 0.45, y + 0.44, dz + 0.46, false, false));
        group.add(makeBox(0.055, 0.88, 0.055, railMat, dx + 0.45, y + 0.44, dz + 0.46, false, false));
      } else if (side === 'E') {
        group.add(makeBox(0.055, 0.06, 1.0, railMat, dx + 0.46, y + 0.86, dz, false, false));
        group.add(makeBox(0.045, 0.045, 1.0, railMat, dx + 0.46, y + 0.44, dz, false, false));
        group.add(makeBox(0.055, 0.88, 0.055, railMat, dx + 0.46, y + 0.44, dz - 0.45, false, false));
        group.add(makeBox(0.055, 0.88, 0.055, railMat, dx + 0.46, y + 0.44, dz + 0.45, false, false));
      } else {
        group.add(makeBox(0.055, 0.06, 1.0, railMat, dx - 0.46, y + 0.86, dz, false, false));
        group.add(makeBox(0.045, 0.045, 1.0, railMat, dx - 0.46, y + 0.44, dz, false, false));
        group.add(makeBox(0.055, 0.88, 0.055, railMat, dx - 0.46, y + 0.44, dz - 0.45, false, false));
        group.add(makeBox(0.055, 0.88, 0.055, railMat, dx - 0.46, y + 0.44, dz + 0.45, false, false));
      }
    };

    // Build 180-deg Switchback Stair Flights for L = 0 .. maxFloor - 1 (exact 1:1 match with buildTowerDecks!)
    const stairSteps = 6;
    const stepH = FLOOR_HEIGHT / stairSteps;
    const stepD = 1.0 / stairSteps;
    const rampLen = Math.hypot(1.0, FLOOR_HEIGHT);
    const rampTilt = Math.atan2(FLOOR_HEIGHT, 1.0);

    for (let fl = 0; fl < maxFloor; fl++) {
      const even = fl % 2 === 0;
      const stairSub = new THREE.Group();
      stairSub.position.set(0, fl * FLOOR_HEIGHT, even ? -1 : 1);
      // dir 1 (+X East) => -PI/2; dir 3 (-X West) => +PI/2
      stairSub.rotation.y = even ? -Math.PI / 2 : Math.PI / 2;

      for (let i = 0; i < stairSteps; i++) {
        const sy = (i + 0.5) * stepH;
        const sz = 0.5 - (i + 0.5) * stepD;
        stairSub.add(makeBox(0.86, stepH * 0.55, stepD + 0.04, treadMat, 0, sy, sz, false, true));
      }
      for (const sx of [-0.45, 0.45]) {
        const str = makeBox(0.07, 0.14, rampLen, steelMat, sx, FLOOR_HEIGHT * 0.5 - 0.05, 0, false, false);
        str.rotation.x = rampTilt;
        stairSub.add(str);
        const hr = makeBox(0.05, 0.055, rampLen, railMat, sx, FLOOR_HEIGHT * 0.5 + 0.78, 0, false, false);
        hr.rotation.x = rampTilt;
        stairSub.add(hr);
      }
      group.add(stairSub);
    }

    // Build Intermediate Balcony Decks for L = 1 .. maxFloor - 1
    for (let fl = 1; fl < maxFloor; fl++) {
      const y = fl * FLOOR_HEIGHT;
      if (fl % 2 === 1) {
        // East balcony: (1,-1), (1,0), (1,1)
        for (const dz of [-1, 0, 1]) {
          group.add(makeBox(1.0, 0.16, 1.0, deckMat, 1, y - 0.08, dz, false, true));
          addDeckRail(1, dz, y, 'E');
        }
        addDeckRail(1, -1, y, 'N');
        addDeckRail(1, 1, y, 'S');
      } else {
        // West balcony: (-1,1), (-1,0), (-1,-1)
        for (const dz of [-1, 0, 1]) {
          group.add(makeBox(1.0, 0.16, 1.0, deckMat, -1, y - 0.08, dz, false, true));
          addDeckRail(-1, dz, y, 'W');
        }
        addDeckRail(-1, -1, y, 'N');
        addDeckRail(-1, 1, y, 'S');
      }
    }

    // Build Top Panoramic U-Shaped Observation Deck at L = maxFloor
    const topY = maxFloor * FLOOR_HEIGHT;
    const stairHoleZ = maxFloor % 2 === 1 ? -1 : 1; // incoming top stair is at (0, -1) for odd maxFloor (5F) or (0, +1) for even (10F)
    const topTiles: Array<[number, number]> = [
      [-1, -1], [0, -1], [1, -1],
      [-1, 0], [1, 0],
      [-1, 1], [0, 1], [1, 1],
    ];
    for (const [dx, dz] of topTiles) {
      if (dx === 0 && dz === stairHoleZ) continue; // keep stairwell opening clear
      group.add(makeBox(1.0, 0.18, 1.0, deckMat, dx, topY - 0.09, dz, false, true));
      if (dz === -1) addDeckRail(dx, dz, topY, 'N');
      if (dz === 1) addDeckRail(dx, dz, topY, 'S');
      if (dx === 1) addDeckRail(dx, dz, topY, 'E');
      if (dx === -1) addDeckRail(dx, dz, topY, 'W');
    }
    // Safety guard rail on the non-entry side of the stairwell opening on top deck
    if (stairHoleZ === -1) {
      // 5F: stair enters NE (1,-1), so guard NW (-1,-1) East edge facing the hole
      addDeckRail(-1, -1, topY, 'E');
    } else {
      // 10F: stair enters SW (-1,1), so guard SE (1,1) West edge facing the hole
      addDeckRail(1, 1, topY, 'W');
    }
  } else if (type === TileType.FLARE_STACK) {
    // Tall 10.8m Petrochemical Safety Flare Stack with flickering orange-gold combustion flame
    const baseMat = makeMat({ color: 0x262c33, roughness: 0.88, metalness: 0.25 });
    const pipeMat = makeMat({ color: 0x4b5866, roughness: 0.52, metalness: 0.72 });
    const collarMat = makeMat({ color: 0xd96826, roughness: 0.42, metalness: 0.65 });
    const tipMat = makeMat({ color: 0x22272e, roughness: 0.4, metalness: 0.8 });
    const flameMat = makeMat(
      {
        color: 0xffa629,
        emissive: new THREE.Color(0xff5500),
        emissiveIntensity: 2.2,
        roughness: 0.2,
      },
      false,
    );

    group.add(makeBox(0.94, 0.28, 0.94, baseMat, 0, 0.14, 0));
    // Structural tripod flare legs
    group.add(makeBox(0.14, 2.8, 0.14, baseMat, -0.34, 1.54, -0.34, true, false));
    group.add(makeBox(0.14, 2.8, 0.14, baseMat, 0.34, 1.54, -0.34, true, false));
    group.add(makeBox(0.14, 2.8, 0.14, baseMat, 0, 1.54, 0.38, true, false));
    // Central high-temperature vent stack + thermal collars
    group.add(makeBox(0.38, 9.8, 0.38, pipeMat, 0, 5.18, 0));
    [3.0, 5.6, 8.2].forEach((cy) => {
      group.add(makeBox(0.54, 0.14, 0.54, collarMat, 0, cy, 0, false, false));
    });
    group.add(makeBox(0.5, 0.32, 0.5, tipMat, 0, 10.16, 0, false, false));
    // Animated combustion flame
    const flame = makeBox(0.42, 0.96, 0.42, flameMat, 0, 10.78, 0, false, false);
    group.add(flame);
    rig.flareMesh = flame;
    attachPidGauge(group, 0.3, 1.5, 0.3, dialMat, brassMat);
  } else if (type === TileType.BARREL_PALLET) {
    // Stacked 55-Gallon Oil Drums on Wooden Shipping Pallet (~1.05m jumpable cover)
    const palletMat = makeMat({ color: 0x7d5733, roughness: 0.9, metalness: 0.02 }, false);
    const blueDrum = makeMat({ map: tex.barrelPalletSide, roughness: 0.44, metalness: 0.62 }, false);
    const yellowDrum = makeMat({ color: 0xe6a822, roughness: 0.46, metalness: 0.55 }, false);
    const lidMat = makeMat({ color: 0x263340, roughness: 0.45, metalness: 0.72 }, false);

    group.add(makeBox(0.96, 0.12, 0.96, palletMat, 0, 0.06, 0, true, true));
    const coords: Array<[number, number, THREE.Material]> = [
      [-0.23, -0.23, blueDrum],
      [0.23, -0.23, yellowDrum],
      [-0.23, 0.23, yellowDrum],
      [0.23, 0.23, blueDrum],
    ];
    for (const [bx, bz, dMat] of coords) {
      group.add(makeBox(0.38, 0.88, 0.38, [dMat, dMat, lidMat, lidMat, dMat, dMat], bx, 0.56, bz, true, true));
      group.add(makeBox(0.41, 0.05, 0.41, lidMat, bx, 0.99, bz, false, false));
    }
  } else if (type === TileType.WELLHEAD_SKID) {
    // Oilfield Christmas-Tree Pressure Valve Manifold Skid (~1.18m jumpable cover)
    const skidMat = makeMat({ color: 0x29333d, roughness: 0.85, metalness: 0.35 }, false);
    const redValve = makeMat({ color: 0xc9322c, roughness: 0.36, metalness: 0.62 }, false);
    const flangeMat = makeMat({ color: 0x5c6e80, roughness: 0.42, metalness: 0.78 }, false);

    group.add(makeBox(0.92, 0.16, 0.92, skidMat, 0, 0.08, 0, true, true));
    // Vertical master Christmas-tree body + bolted flanges
    group.add(makeBox(0.3, 0.94, 0.3, redValve, 0, 0.63, 0, true, true));
    group.add(makeBox(0.42, 0.08, 0.42, flangeMat, 0, 0.36, 0, false, false));
    group.add(makeBox(0.42, 0.08, 0.42, flangeMat, 0, 0.88, 0, false, false));
    // Horizontal wing choke manifolds + brass handwheels
    group.add(makeBox(0.84, 0.2, 0.2, redValve, 0, 0.62, 0, true, false));
    group.add(makeBox(0.08, 0.34, 0.34, brassMat, -0.44, 0.62, 0, false, false));
    group.add(makeBox(0.08, 0.34, 0.34, brassMat, 0.44, 0.62, 0, false, false));
    // Top crown pressure gauge
    attachPidGauge(group, 0, 1.12, 0, dialMat, brassMat);
  } else if (type === TileType.NOODLE_CRATE) {
    // Ramen Carton Shipping Pallet Stack (~1.08m jumpable cover)
    const palletMat = makeMat({ color: 0x26659e, roughness: 0.62, metalness: 0.15 }, false);
    const boxMat = makeMat({ map: tex.noodleCrateSide, roughness: 0.86, metalness: 0.02 }, false);
    const tapeMat = makeMat({ color: 0xe6c896, roughness: 0.75, metalness: 0.02 }, false);

    // Blue hygienic plastic food-grade pallet
    group.add(makeBox(0.96, 0.12, 0.96, palletMat, 0, 0.06, 0, true, true));
    // Lower tier cartons
    group.add(makeBox(0.45, 0.46, 0.88, boxMat, -0.23, 0.35, 0, true, true));
    group.add(makeBox(0.45, 0.46, 0.88, boxMat, 0.23, 0.35, 0, true, true));
    // Upper tier cartons (rotated slightly for hand-stacked charm)
    const topA = makeBox(0.84, 0.46, 0.42, boxMat, 0, 0.81, -0.21, true, true);
    topA.rotation.y = 0.04;
    group.add(topA);
    const topB = makeBox(0.82, 0.44, 0.4, boxMat, 0.02, 0.8, 0.22, true, true);
    topB.rotation.y = -0.05;
    group.add(topB);
    group.add(makeBox(0.84, 0.03, 0.08, tapeMat, 0, 1.05, -0.21, false, false));
  } else if (type === TileType.SPICE_HOPPER) {
    // Stainless Seasoning Powder Hopper Bin (~1.12m jumpable cover)
    const steelMat = makeMat({ color: 0x9eb2c2, roughness: 0.28, metalness: 0.84 }, false);
    const frameMat = makeMat({ color: 0x415261, roughness: 0.5, metalness: 0.7 }, false);
    const spiceMat = makeMat({ color: 0xf28c28, roughness: 0.88, metalness: 0.02 }, false);

    // Four stainless legs + bottom discharge chute
    for (const lx of [-0.36, 0.36]) {
      for (const lz of [-0.36, 0.36]) {
        group.add(makeBox(0.08, 0.62, 0.08, frameMat, lx, 0.31, lz, true, false));
      }
    }
    group.add(makeBox(0.32, 0.26, 0.32, steelMat, 0, 0.34, 0, true, false));
    // Stepped conical stainless hopper body
    group.add(makeBox(0.62, 0.24, 0.62, steelMat, 0, 0.58, 0, true, true));
    group.add(makeBox(0.88, 0.36, 0.88, steelMat, 0, 0.88, 0, true, true));
    // Mound of vibrant golden-orange ramen seasoning powder
    group.add(makeBox(0.76, 0.1, 0.76, spiceMat, 0, 1.08, 0, false, true));
    group.add(makeBox(0.48, 0.07, 0.48, spiceMat, 0, 1.13, 0, false, false));
  } else if (type === TileType.MILK_CHURN) {
    // Cluster of Polished Stainless Dairy Milk Churns + Blue Bottle Crate (~0.92m jumpable cover)
    const steelMat = makeMat({ color: 0xdbe6ee, roughness: 0.22, metalness: 0.88 }, false);
    const crateMat = makeMat({ color: 0x2b74b8, roughness: 0.58, metalness: 0.15 }, false);
    const milkMat = makeMat({ color: 0xf7fbff, roughness: 0.32, metalness: 0.05 }, false);

    // Two tall polished dairy milk churns with brass side handles & domed lids
    const churnPos: Array<[number, number]> = [[-0.22, -0.18], [0.22, -0.14]];
    for (const [cx, cz] of churnPos) {
      group.add(makeBox(0.34, 0.62, 0.34, steelMat, cx, 0.31, cz, true, true));
      group.add(makeBox(0.24, 0.18, 0.24, steelMat, cx, 0.71, cz, true, false));
      group.add(makeBox(0.28, 0.08, 0.28, brassMat, cx, 0.84, cz, false, false));
      group.add(makeBox(0.42, 0.07, 0.07, brassMat, cx, 0.52, cz, false, false));
    }
    // Front blue dairy milk-bottle crate
    group.add(makeBox(0.56, 0.34, 0.38, crateMat, 0.04, 0.17, 0.26, true, true));
    group.add(makeBox(0.44, 0.12, 0.26, milkMat, 0.04, 0.36, 0.26, false, false));
  } else if (type === TileType.FARM_TRACTOR) {
    // Classic Red & Yellow Voxel Farm Utility Tractor (~1.95m tall landmark cover)
    const hoodMat = makeMat({ map: tex.tractorSide, roughness: 0.42, metalness: 0.38 });
    const redMat = makeMat({ color: 0xc92e28, roughness: 0.42, metalness: 0.38 });
    const yellowMat = makeMat({ color: 0xf5c22e, roughness: 0.38, metalness: 0.25 });
    const tireMat = makeMat({ color: 0x1c2126, roughness: 0.9, metalness: 0.05 });
    const darkMat = makeMat({ color: 0x2d3640, roughness: 0.6, metalness: 0.55 });
    const glassMat = makeMat({ color: 0x99d9f2, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.65 });

    // Big chunky rear tractor tires + yellow rims
    group.add(makeBox(0.24, 0.76, 0.76, tireMat, -0.4, 0.38, -0.14));
    group.add(makeBox(0.24, 0.76, 0.76, tireMat, 0.4, 0.38, -0.14));
    group.add(makeBox(0.28, 0.36, 0.36, yellowMat, -0.4, 0.38, -0.14, false, false));
    group.add(makeBox(0.28, 0.36, 0.36, yellowMat, 0.4, 0.38, -0.14, false, false));
    // Smaller front steering wheels
    group.add(makeBox(0.18, 0.46, 0.46, tireMat, -0.36, 0.23, 0.34));
    group.add(makeBox(0.18, 0.46, 0.46, tireMat, 0.36, 0.23, 0.34));
    group.add(makeBox(0.22, 0.2, 0.2, yellowMat, -0.36, 0.23, 0.34, false, false));
    group.add(makeBox(0.22, 0.2, 0.2, yellowMat, 0.36, 0.23, 0.34, false, false));
    // Engine chassis & red-and-yellow louvered hood
    group.add(makeBox(0.56, 0.36, 0.88, darkMat, 0, 0.42, 0.04));
    group.add(makeBox(0.52, 0.52, 0.62, hoodMat, 0, 0.82, 0.16));
    // Tall black exhaust chimney stack
    group.add(makeBox(0.1, 0.78, 0.1, darkMat, 0.22, 1.38, 0.28, true, false));
    // Elevated operator roll-cage cab & red roof
    group.add(makeBox(0.68, 0.74, 0.5, glassMat, 0, 1.32, -0.16, false, false));
    group.add(makeBox(0.08, 0.82, 0.08, darkMat, -0.32, 1.34, -0.38, false, false));
    group.add(makeBox(0.08, 0.82, 0.08, darkMat, 0.32, 1.34, -0.38, false, false));
    group.add(makeBox(0.08, 0.82, 0.08, darkMat, -0.32, 1.34, 0.08, false, false));
    group.add(makeBox(0.08, 0.82, 0.08, darkMat, 0.32, 1.34, 0.08, false, false));
    group.add(makeBox(0.78, 0.14, 0.64, redMat, 0, 1.82, -0.15));
  }

  return rig;
}

// Build interactive fixtures mounted on Floor 1 Elevated Catwalks (y = FLOOR_HEIGHT)
export function buildUpperFixtureRig(
  ut: UpperTileType,
  tx: number,
  tz: number,
  tex: VoxelTextureSet,
): EquipmentRig | null {
  if (ut === UpperTileType.UPPER_CONTROLLER) {
    return buildEquipmentRig(TileType.CONTROLLER, tx, tz, tex, 0, FLOOR_HEIGHT, 1);
  }
  if (ut === UpperTileType.UPPER_VALVE) {
    return buildEquipmentRig(TileType.VALVE, tx, tz, tex, 0, FLOOR_HEIGHT, 1);
  }
  if (ut === UpperTileType.UPPER_SIGN) {
    return buildEquipmentRig(TileType.SIGN_HAZARD, tx, tz, tex, 0, FLOOR_HEIGHT, 1);
  }
  return null;
}

export interface ChunkSharedMaterials {
  wallBase: THREE.MeshStandardMaterial;
  wallBody: THREE.MeshStandardMaterial[];
  wallCap: THREE.MeshStandardMaterial;
  barnBase: THREE.MeshStandardMaterial;
  barnBody: THREE.MeshStandardMaterial[];
  barnCap: THREE.MeshStandardMaterial;
  perimChemCap: THREE.MeshStandardMaterial;
  perimPetroBody: THREE.MeshStandardMaterial[];
  perimPetroCap: THREE.MeshStandardMaterial;
  perimFoodBody: THREE.MeshStandardMaterial[];
  perimFoodCap: THREE.MeshStandardMaterial;
  perimNoodleBody: THREE.MeshStandardMaterial[];
  perimNoodleCap: THREE.MeshStandardMaterial;
  perimSecurityPost: THREE.MeshStandardMaterial;
  perimSecurityMesh: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  fenceWood: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
  assembly: THREE.MeshStandardMaterial;
  pondShallowBed: THREE.MeshStandardMaterial;
  pondDeepBed: THREE.MeshStandardMaterial;
  pondWater: THREE.MeshStandardMaterial;
  catwalkDeck: THREE.MeshStandardMaterial;
  catwalkOpenDeck: THREE.MeshStandardMaterial;
  catwalkLeg: THREE.MeshStandardMaterial;
  catwalkRail: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createChunkSharedMaterials(tex: VoxelTextureSet): ChunkSharedMaterials {
  const wallSide = new THREE.MeshStandardMaterial({ map: tex.wallSide, roughness: 0.62, metalness: 0.45 });
  const wallTop = new THREE.MeshStandardMaterial({ map: tex.wallTop, roughness: 0.5, metalness: 0.55 });
  const barnSide = new THREE.MeshStandardMaterial({ map: tex.barnWallSide, roughness: 0.78, metalness: 0.08 });
  const barnTop = new THREE.MeshStandardMaterial({ map: tex.barnWallTop, roughness: 0.82, metalness: 0.08 });
  const petroSide = new THREE.MeshStandardMaterial({ map: tex.perimeterDarkSteel, roughness: 0.52, metalness: 0.64 });
  const foodSide = new THREE.MeshStandardMaterial({ map: tex.perimeterCleanPanel, roughness: 0.48, metalness: 0.14 });
  const noodleSide = new THREE.MeshStandardMaterial({ map: tex.perimeterBrick, roughness: 0.76, metalness: 0.12 });
  const mats: ChunkSharedMaterials = {
    wallBase: new THREE.MeshStandardMaterial({ color: 0x26313c, roughness: 0.85, metalness: 0.25 }),
    wallBody: [wallSide, wallSide, wallTop, wallTop, wallSide, wallSide],
    wallCap: new THREE.MeshStandardMaterial({ color: 0x3b4b5c, roughness: 0.42, metalness: 0.72 }),
    barnBase: new THREE.MeshStandardMaterial({ color: 0x5c5e5c, roughness: 0.9, metalness: 0.05 }),
    barnBody: [barnSide, barnSide, barnTop, barnTop, barnSide, barnSide],
    barnCap: new THREE.MeshStandardMaterial({ color: 0x593a2b, roughness: 0.84, metalness: 0.06 }),
    perimChemCap: new THREE.MeshStandardMaterial({ color: 0xd9a12b, roughness: 0.46, metalness: 0.35 }),
    perimPetroBody: [petroSide, petroSide, wallTop, wallTop, petroSide, petroSide],
    perimPetroCap: new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.42, metalness: 0.75 }),
    perimFoodBody: [foodSide, foodSide, wallTop, wallTop, foodSide, foodSide],
    perimFoodCap: new THREE.MeshStandardMaterial({ color: 0x6b472f, roughness: 0.66, metalness: 0.12 }),
    perimNoodleBody: [noodleSide, noodleSide, wallTop, wallTop, noodleSide, noodleSide],
    perimNoodleCap: new THREE.MeshStandardMaterial({ color: 0xe07524, roughness: 0.52, metalness: 0.2 }),
    perimSecurityPost: new THREE.MeshStandardMaterial({ color: 0x8ea4b5, roughness: 0.38, metalness: 0.78 }),
    perimSecurityMesh: new THREE.MeshStandardMaterial({
      map: tex.securityMesh,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.42,
      metalness: 0.68,
    }),
    grass: new THREE.MeshStandardMaterial({
      map: tex.grassTile,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    fenceWood: new THREE.MeshStandardMaterial({
      map: tex.timberFence,
      roughness: 0.84,
      metalness: 0.04,
    }),
    road: new THREE.MeshStandardMaterial({
      map: tex.roadTile,
      roughness: 0.88,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    assembly: new THREE.MeshStandardMaterial({
      map: tex.assemblyFloor,
      roughness: 0.72,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    pondShallowBed: new THREE.MeshStandardMaterial({
      map: tex.pondShallow,
      roughness: 0.5,
      metalness: 0.15,
    }),
    pondDeepBed: new THREE.MeshStandardMaterial({
      map: tex.pondDeep,
      roughness: 0.45,
      metalness: 0.2,
    }),
    pondWater: new THREE.MeshStandardMaterial({
      color: 0x3ac3d6,
      emissive: new THREE.Color(0x0c4959),
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.45,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
    catwalkDeck: new THREE.MeshStandardMaterial({
      map: tex.catwalkGrate,
      roughness: 0.48,
      metalness: 0.68,
    }),
    catwalkOpenDeck: new THREE.MeshStandardMaterial({
      map: tex.catwalkGrate,
      color: 0xc2f2ff,
      roughness: 0.44,
      metalness: 0.68,
    }),
    catwalkLeg: new THREE.MeshStandardMaterial({ color: 0x344454, roughness: 0.55, metalness: 0.74 }),
    catwalkRail: new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.38, metalness: 0.32 }),
    dispose: () => {
      mats.wallBase.dispose();
      wallSide.dispose();
      wallTop.dispose();
      mats.wallCap.dispose();
      mats.barnBase.dispose();
      barnSide.dispose();
      barnTop.dispose();
      mats.barnCap.dispose();
      petroSide.dispose();
      foodSide.dispose();
      noodleSide.dispose();
      mats.perimChemCap.dispose();
      mats.perimPetroCap.dispose();
      mats.perimFoodCap.dispose();
      mats.perimNoodleCap.dispose();
      mats.perimSecurityPost.dispose();
      mats.perimSecurityMesh.dispose();
      mats.grass.dispose();
      mats.fenceWood.dispose();
      mats.road.dispose();
      mats.assembly.dispose();
      mats.pondShallowBed.dispose();
      mats.pondDeepBed.dispose();
      mats.pondWater.dispose();
      mats.catwalkDeck.dispose();
      mats.catwalkOpenDeck.dispose();
      mats.catwalkLeg.dispose();
      mats.catwalkRail.dispose();
    },
  };
  return mats;
}

const _instDummy = new THREE.Object3D();

// Batched InstancedMesh builder for one 32x32 spatial chunk (walls, themed perimeters, roads, assembly pads, ponds, Floor 1 catwalks & railings)
export function buildChunkStaticLayer(
  x0: number,
  z0: number,
  chunkSize: number,
  tiles: number[][],
  meta: number[][],
  upperTiles: number[][],
  mats: ChunkSharedMaterials,
  isSoftwareGl: boolean,
  envTheme: MapEnvTheme = 'chem',
): { group: THREE.Group; waterMeshes: THREE.InstancedMesh[] } {
  const group = new THREE.Group();
  const x1 = Math.min(GRID, x0 + chunkSize);
  const z1 = Math.min(GRID, z0 + chunkSize);

  const wallCoords: Array<[number, number]> = [];
  const perimWallCoords: Array<[number, number]> = [];
  const barnWallCoords: Array<[number, number]> = [];
  const grassCoords: Array<[number, number]> = [];
  const fenceTransforms: Array<[number, number, number, number, number, number]> = [];
  const secPostTransforms: Array<[number, number, number, number, number, number]> = [];
  const secMeshTransforms: Array<[number, number, number, number, number, number]> = [];
  const roadCoords: Array<[number, number]> = [];
  const assemblyCoords: Array<[number, number]> = [];
  const pondShallowCoords: Array<[number, number]> = [];
  const pondDeepCoords: Array<[number, number]> = [];
  const deckCoords: Array<[number, number]> = [];
  const openDeckCoords: Array<[number, number]> = [];
  const legTransforms: Array<[number, number, number, number, number, number]> = [];
  const railTransforms: Array<[number, number, number, number, number, number]> = [];

  const isFenceConn = (fx: number, fz: number): boolean => {
    if (fx < 0 || fz < 0 || fx >= GRID || fz >= GRID) return false;
    const ft = tiles[fz][fx];
    return ft === TileType.FENCE || ft === TileType.BARN_WALL || ft === TileType.WALL;
  };

  const isOuterPerimeter = (px: number, pz: number): boolean =>
    px === 0 || px === GRID - 1 || pz === 0 || pz === GRID - 1;

  const isOuterBorderWall = (px: number, pz: number): boolean =>
    px >= 0 && pz >= 0 && px < GRID && pz < GRID && isOuterPerimeter(px, pz) && tiles[pz][px] === TileType.WALL;

  const isStairLandingFrom = (ux: number, uz: number, dx: number, dz: number): boolean => {
    const sx = ux + dx;
    const sz = uz + dz;
    if (sx < 0 || sz < 0 || sx >= GRID || sz >= GRID) return false;
    if (tiles[sz][sx] !== TileType.STAIR) return false;
    const sd = DIRS[meta[sz][sx] & 3];
    return sx + sd.dx === ux && sz + sd.dz === uz;
  };

  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const t = tiles[z][x];
      if (t === TileType.WALL) {
        if (isOuterPerimeter(x, z)) {
          if (envTheme === 'dairy') {
            // Tall impassable 2.2m 4-rail wooden ranch fence over sunlit meadow grass!
            grassCoords.push([x, z]);
            fenceTransforms.push([x + 0.5, 1.1, z + 0.5, 0.28, 2.2, 0.28]);
            const cN = isOuterBorderWall(x, z - 1);
            const cS = isOuterBorderWall(x, z + 1);
            const cE = isOuterBorderWall(x + 1, z);
            const cW = isOuterBorderWall(x - 1, z);
            const railYs = [0.38, 0.88, 1.38, 1.88];
            for (const ry of railYs) {
              if (cE) fenceTransforms.push([x + 0.75, ry, z + 0.5, 0.54, 0.14, 0.11]);
              if (cW) fenceTransforms.push([x + 0.25, ry, z + 0.5, 0.54, 0.14, 0.11]);
              if (cS) fenceTransforms.push([x + 0.5, ry, z + 0.75, 0.11, 0.14, 0.54]);
              if (cN) fenceTransforms.push([x + 0.5, ry, z + 0.25, 0.11, 0.14, 0.54]);
            }
          } else if (envTheme === 'ammonia') {
            // Tall 2.2m galvanized steel industrial security fence with see-through mesh
            const cN = isOuterBorderWall(x, z - 1);
            const cS = isOuterBorderWall(x, z + 1);
            const cE = isOuterBorderWall(x + 1, z);
            const cW = isOuterBorderWall(x - 1, z);
            secPostTransforms.push([x + 0.5, 0.14, z + 0.5, 0.96, 0.28, 0.96]); // Low curb
            secPostTransforms.push([x + 0.5, 1.15, z + 0.5, 0.16, 2.2, 0.16]); // Main post
            if (cE) {
              secPostTransforms.push([x + 0.75, 2.16, z + 0.5, 0.52, 0.08, 0.08]);
              secPostTransforms.push([x + 0.75, 1.16, z + 0.5, 0.52, 0.06, 0.06]);
              secMeshTransforms.push([x + 0.75, 1.2, z + 0.5, 0.5, 1.85, 0.04]);
            }
            if (cW) {
              secPostTransforms.push([x + 0.25, 2.16, z + 0.5, 0.52, 0.08, 0.08]);
              secPostTransforms.push([x + 0.25, 1.16, z + 0.5, 0.52, 0.06, 0.06]);
              secMeshTransforms.push([x + 0.25, 1.2, z + 0.5, 0.5, 1.85, 0.04]);
            }
            if (cS) {
              secPostTransforms.push([x + 0.5, 2.16, z + 0.75, 0.08, 0.08, 0.52]);
              secPostTransforms.push([x + 0.5, 1.16, z + 0.75, 0.06, 0.06, 0.52]);
              secMeshTransforms.push([x + 0.5, 1.2, z + 0.75, 0.04, 1.85, 0.5]);
            }
            if (cN) {
              secPostTransforms.push([x + 0.5, 2.16, z + 0.25, 0.08, 0.08, 0.52]);
              secPostTransforms.push([x + 0.5, 1.16, z + 0.25, 0.06, 0.06, 0.52]);
              secMeshTransforms.push([x + 0.5, 1.2, z + 0.25, 0.04, 1.85, 0.5]);
            }
          } else {
            perimWallCoords.push([x, z]);
          }
        } else {
          wallCoords.push([x, z]);
        }
      }
      else if (t === TileType.BARN_WALL) barnWallCoords.push([x, z]);
      else if (t === TileType.GRASS) grassCoords.push([x, z]);
      else if (t === TileType.FENCE) {
        // Always lay meadow grass under pasture fences when adjacent to grass
        const nearGrass =
          (x > 0 && tiles[z][x - 1] === TileType.GRASS) ||
          (x < GRID - 1 && tiles[z][x + 1] === TileType.GRASS) ||
          (z > 0 && tiles[z - 1][x] === TileType.GRASS) ||
          (z < GRID - 1 && tiles[z + 1][x] === TileType.GRASS);
        if (nearGrass) grassCoords.push([x, z]);
        // Center timber fence post (0.85m high — jumpable!)
        fenceTransforms.push([x + 0.5, 0.43, z + 0.5, 0.22, 0.86, 0.22]);
        const cN = isFenceConn(x, z - 1);
        const cS = isFenceConn(x, z + 1);
        const cE = isFenceConn(x + 1, z);
        const cW = isFenceConn(x - 1, z);
        if (cE) {
          fenceTransforms.push([x + 0.75, 0.66, z + 0.5, 0.52, 0.11, 0.09]);
          fenceTransforms.push([x + 0.75, 0.32, z + 0.5, 0.52, 0.11, 0.09]);
        }
        if (cW) {
          fenceTransforms.push([x + 0.25, 0.66, z + 0.5, 0.52, 0.11, 0.09]);
          fenceTransforms.push([x + 0.25, 0.32, z + 0.5, 0.52, 0.11, 0.09]);
        }
        if (cS) {
          fenceTransforms.push([x + 0.5, 0.66, z + 0.75, 0.09, 0.11, 0.52]);
          fenceTransforms.push([x + 0.5, 0.32, z + 0.75, 0.09, 0.11, 0.52]);
        }
        if (cN) {
          fenceTransforms.push([x + 0.5, 0.66, z + 0.25, 0.09, 0.11, 0.52]);
          fenceTransforms.push([x + 0.5, 0.32, z + 0.25, 0.09, 0.11, 0.52]);
        }
        if (!cN && !cS && !cE && !cW) {
          fenceTransforms.push([x + 0.5, 0.66, z + 0.5, 0.88, 0.11, 0.09]);
          fenceTransforms.push([x + 0.5, 0.32, z + 0.5, 0.88, 0.11, 0.09]);
        }
      } else if (t === TileType.HAY_BALE) {
        // Also place meadow grass underneath hay bales placed in farm pastures
        const nearGrass =
          (x > 0 && tiles[z][x - 1] === TileType.GRASS) ||
          (x < GRID - 1 && tiles[z][x + 1] === TileType.GRASS) ||
          (z > 0 && tiles[z - 1][x] === TileType.GRASS) ||
          (z < GRID - 1 && tiles[z + 1][x] === TileType.GRASS);
        if (nearGrass) grassCoords.push([x, z]);
      } else if (t === TileType.ROAD) roadCoords.push([x, z]);
      else if (t === TileType.ASSEMBLY_ZONE) assemblyCoords.push([x, z]);
      else if (t === TileType.POND_SHALLOW) pondShallowCoords.push([x, z]);
      else if (t === TileType.POND_DEEP) pondDeepCoords.push([x, z]);

      const ut = upperTiles[z][x];
      if (hasUpperDeck(ut)) {
        if (ut === UpperTileType.PLATFORM_OPEN) openDeckCoords.push([x, z]);
        else deckCoords.push([x, z]);

        // Periodic structural steel support columns down to ground (kept on corners & clear tiles so paths stay open)
        if ((x % 4 === 0 && z % 4 === 0) && !isSolidTile(t) && t !== TileType.STAIR) {
          legTransforms.push([x + 0.08, FLOOR_HEIGHT * 0.5 - 0.04, z + 0.08, 0.11, FLOOR_HEIGHT - 0.08, 0.11]);
          legTransforms.push([x + 0.92, FLOOR_HEIGHT * 0.5 - 0.04, z + 0.92, 0.11, FLOOR_HEIGHT - 0.08, 0.11]);
        }

        // Auto yellow safety handrails along exposed edges of PLATFORM (skipped on PLATFORM_OPEN for clean jump-downs!)
        if (ut !== UpperTileType.PLATFORM_OPEN) {
          const edges: Array<[number, number, number, number, boolean]> = [
            [0, -1, 0, -0.46, true], // North edge
            [0, 1, 0, 0.46, true], // South edge
            [1, 0, 0.46, 0, false], // East edge
            [-1, 0, -0.46, 0, false], // West edge
          ];
          for (const [dx, dz, ox, oz, horizX] of edges) {
            const nx = x + dx;
            const nz = z + dz;
            const hasNeighborDeck =
              nx >= 0 && nz >= 0 && nx < GRID && nz < GRID && hasUpperDeck(upperTiles[nz][nx]);
            if (hasNeighborDeck) continue;
            if (isStairLandingFrom(x, z, dx, dz)) continue; // Leave stair top opening clear!

            const cx = x + 0.5 + ox;
            const cz = z + 0.5 + oz;
            // Top bar + mid bar + corner posts
            railTransforms.push([cx, FLOOR_HEIGHT + 0.84, cz, horizX ? 1.0 : 0.055, 0.06, horizX ? 0.055 : 1.0]);
            railTransforms.push([cx, FLOOR_HEIGHT + 0.44, cz, horizX ? 1.0 : 0.045, 0.045, horizX ? 0.045 : 1.0]);
            if (horizX) {
              railTransforms.push([cx - 0.45, FLOOR_HEIGHT + 0.44, cz, 0.055, 0.86, 0.055]);
              railTransforms.push([cx + 0.45, FLOOR_HEIGHT + 0.44, cz, 0.055, 0.86, 0.055]);
            } else {
              railTransforms.push([cx, FLOOR_HEIGHT + 0.44, cz - 0.45, 0.055, 0.86, 0.055]);
              railTransforms.push([cx, FLOOR_HEIGHT + 0.44, cz + 0.45, 0.055, 0.86, 0.055]);
            }
          }
        }
      }
    }
  }

  const addInstancedBoxes = (
    items: Array<[number, number, number, number, number, number]>,
    mat: THREE.Material | THREE.Material[],
    cast = false,
    receive = true,
  ): THREE.InstancedMesh | null => {
    if (items.length === 0) return null;
    const im = new THREE.InstancedMesh(UNIT_BOX, mat, items.length);
    im.castShadow = cast && !isSoftwareGl;
    im.receiveShadow = receive;
    for (let i = 0; i < items.length; i++) {
      const [px, py, pz, sx, sy, sz] = items[i];
      _instDummy.position.set(px, py, pz);
      _instDummy.rotation.set(0, 0, 0);
      _instDummy.scale.set(sx, sy, sz);
      _instDummy.updateMatrix();
      im.setMatrixAt(i, _instDummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
    return im;
  };

  // 1. Batched Interior Walls, Themed Outer Perimeters & Red Timber Dairy Barn Walls
  if (wallCoords.length > 0) {
    addInstancedBoxes(
      wallCoords.map(([x, z]) => [x + 0.5, 0.12, z + 0.5, 1.0, 0.24, 1.0]),
      mats.wallBase,
      true,
      true,
    );
    addInstancedBoxes(
      wallCoords.map(([x, z]) => [x + 0.5, 1.13, z + 0.5, 0.96, 1.78, 0.96]),
      mats.wallBody,
      true,
      true,
    );
    addInstancedBoxes(
      wallCoords.map(([x, z]) => [x + 0.5, 2.09, z + 0.5, 1.0, 0.16, 1.0]),
      mats.wallCap,
      true,
      true,
    );
  }
  if (perimWallCoords.length > 0) {
    const pBody =
      envTheme === 'petrochem'
        ? mats.perimPetroBody
        : envTheme === 'food'
          ? mats.perimFoodBody
          : envTheme === 'noodle'
            ? mats.perimNoodleBody
            : mats.wallBody;
    const pCap =
      envTheme === 'petrochem'
        ? mats.perimPetroCap
        : envTheme === 'food'
          ? mats.perimFoodCap
          : envTheme === 'noodle'
            ? mats.perimNoodleCap
            : mats.perimChemCap;
    const pBase = envTheme === 'food' ? mats.perimFoodCap : mats.wallBase;
    addInstancedBoxes(
      perimWallCoords.map(([x, z]) => [x + 0.5, 0.12, z + 0.5, 1.0, 0.24, 1.0]),
      pBase,
      true,
      true,
    );
    addInstancedBoxes(
      perimWallCoords.map(([x, z]) => [x + 0.5, 1.13, z + 0.5, 0.96, 1.78, 0.96]),
      pBody,
      true,
      true,
    );
    addInstancedBoxes(
      perimWallCoords.map(([x, z]) => [x + 0.5, 2.09, z + 0.5, 1.0, 0.16, 1.0]),
      pCap,
      true,
      true,
    );
  }
  if (secPostTransforms.length > 0) {
    addInstancedBoxes(secPostTransforms, mats.perimSecurityPost, true, true);
  }
  if (secMeshTransforms.length > 0) {
    addInstancedBoxes(secMeshTransforms, mats.perimSecurityMesh, false, true);
  }
  if (barnWallCoords.length > 0) {
    addInstancedBoxes(
      barnWallCoords.map(([x, z]) => [x + 0.5, 0.14, z + 0.5, 1.0, 0.28, 1.0]),
      mats.barnBase,
      true,
      true,
    );
    addInstancedBoxes(
      barnWallCoords.map(([x, z]) => [x + 0.5, 1.24, z + 0.5, 0.96, 1.92, 0.96]),
      mats.barnBody,
      true,
      true,
    );
    addInstancedBoxes(
      barnWallCoords.map(([x, z]) => [x + 0.5, 2.28, z + 0.5, 1.02, 0.18, 1.02]),
      mats.barnCap,
      true,
      true,
    );
  }

  // 1b. Batched Sunlit Pasture Grass & Auto-Connecting Timber Pasture Fences
  if (grassCoords.length > 0) {
    addInstancedBoxes(
      grassCoords.map(([x, z]) => [x + 0.5, 0.014, z + 0.5, 1.0, 0.028, 1.0]),
      mats.grass,
      false,
      true,
    );
  }
  if (fenceTransforms.length > 0) {
    addInstancedBoxes(fenceTransforms, mats.fenceWood, true, true);
  }

  // 2. Batched Plant Roads & Emergency Assembly Point Plazas
  if (roadCoords.length > 0) {
    addInstancedBoxes(
      roadCoords.map(([x, z]) => [x + 0.5, 0.012, z + 0.5, 1.0, 0.024, 1.0]),
      mats.road,
      false,
      true,
    );
  }
  if (assemblyCoords.length > 0) {
    addInstancedBoxes(
      assemblyCoords.map(([x, z]) => [x + 0.5, 0.015, z + 0.5, 1.0, 0.03, 1.0]),
      mats.assembly,
      false,
      true,
    );
  }

  // 3. Batched Retention / Cooling Ponds (shallow bank + deep center + shimmering translucent water surface)
  const waterMeshes: THREE.InstancedMesh[] = [];
  if (pondShallowCoords.length > 0) {
    addInstancedBoxes(
      pondShallowCoords.map(([x, z]) => [x + 0.5, -0.02, z + 0.5, 1.0, 0.05, 1.0]),
      mats.pondShallowBed,
      false,
      true,
    );
  }
  if (pondDeepCoords.length > 0) {
    addInstancedBoxes(
      pondDeepCoords.map(([x, z]) => [x + 0.5, -0.025, z + 0.5, 1.0, 0.05, 1.0]),
      mats.pondDeepBed,
      false,
      true,
    );
  }
  const allPondCoords = pondShallowCoords.concat(pondDeepCoords);
  if (allPondCoords.length > 0) {
    const wm = addInstancedBoxes(
      allPondCoords.map(([x, z]) => [x + 0.5, 0.028, z + 0.5, 1.0, 0.02, 1.0]),
      mats.pondWater,
      false,
      false,
    );
    if (wm) {
      wm.renderOrder = 2;
      waterMeshes.push(wm);
    }
  }

  // 4. Batched Floor 1 Elevated Steel Catwalk Decks, Support Legs & Yellow Safety Handrails
  if (deckCoords.length > 0) {
    addInstancedBoxes(
      deckCoords.map(([x, z]) => [x + 0.5, FLOOR_HEIGHT - 0.06, z + 0.5, 1.0, 0.12, 1.0]),
      mats.catwalkDeck,
      true,
      true,
    );
  }
  if (openDeckCoords.length > 0) {
    addInstancedBoxes(
      openDeckCoords.map(([x, z]) => [x + 0.5, FLOOR_HEIGHT - 0.06, z + 0.5, 1.0, 0.12, 1.0]),
      mats.catwalkOpenDeck,
      true,
      true,
    );
  }
  addInstancedBoxes(legTransforms, mats.catwalkLeg, false, true);
  addInstancedBoxes(railTransforms, mats.catwalkRail, false, false);

  return { group, waterMeshes };
}

// Auto-connecting Walkable Overhead Pipe Bridge (headroom y = 0..2.52 completely clear for walking!)
export function buildPipeBridgeRig(
  tx: number,
  tz: number,
  tiles: number[][],
  style: MapStyle,
  mats: {
    steel: THREE.MeshStandardMaterial;
    pipeA: THREE.MeshStandardMaterial;
    pipeB: THREE.MeshStandardMaterial;
    pipeC: THREE.MeshStandardMaterial;
    flange: THREE.MeshStandardMaterial;
  },
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(tx + 0.5, 0, tz + 0.5);

  const isPipeConn = (x: number, z: number): boolean => {
    if (x < 0 || z < 0 || x >= GRID || z >= GRID) return false;
    const t = tiles[z][x];
    return t === TileType.PIPE_BRIDGE;
  };
  const isEquipDrop = (x: number, z: number): boolean => {
    if (x < 0 || z < 0 || x >= GRID || z >= GRID) return false;
    const t = tiles[z][x];
    return (
      t === TileType.REACTOR ||
      t === TileType.COLUMN ||
      t === TileType.ABSORBER ||
      t === TileType.DRUM ||
      t === TileType.PUMP ||
      t === TileType.MIXER ||
      t === TileType.CRYSTALLIZER ||
      t === TileType.SILO ||
      t === TileType.ELECTROLYZER ||
      t === TileType.FURNACE ||
      t === TileType.CONTROLLER
    );
  };

  const connE = isPipeConn(tx + 1, tz);
  const connW = isPipeConn(tx - 1, tz);
  const connN = isPipeConn(tx, tz - 1);
  const connS = isPipeConn(tx, tz + 1);
  const runEW = connE || connW || (!connN && !connS);
  const runNS = connN || connS;

  // Overhead steel cross-beam rack sitting at y = 2.62 (high above 1st-person eye height 1.54!)
  group.add(makeBox(0.98, 0.1, 0.14, mats.steel, 0, 2.62, 0, false, false));
  group.add(makeBox(0.14, 0.1, 0.98, mats.steel, 0, 2.62, 0, false, false));

  // Periodic slender steel support columns on every 3rd tile at outer corners so corridors stay wide open
  if ((tx + tz) % 3 === 0) {
    const legX = runEW && !runNS ? 0 : 0.44;
    const legZ = runEW && !runNS ? 0.44 : 0;
    group.add(makeBox(0.08, 2.68, 0.08, mats.steel, legX, 1.34, legZ, false, true));
    group.add(makeBox(0.08, 2.68, 0.08, mats.steel, -legX, 1.34, -legZ, false, true));
  }

  // Color-coded 3-header P&ID Overhead Process Pipes (Oil & Gas: yellow/amber/cyan; Coffee: steel/bronze/glycol)
  if (runEW) {
    group.add(makeBox(1.02, 0.13, 0.13, mats.pipeA, 0, 2.8, -0.26, false, false));
    group.add(makeBox(1.02, 0.15, 0.15, mats.pipeB, 0, 2.82, 0, false, false));
    group.add(makeBox(1.02, 0.13, 0.13, mats.pipeC, 0, 2.8, 0.26, false, false));
    if (tx % 2 === 0) {
      group.add(makeBox(0.07, 0.21, 0.74, mats.flange, 0, 2.81, 0, false, false));
    }
  }
  if (runNS) {
    const yOff = runEW ? 0.22 : 0; // Double-deck crossing when pipes intersect!
    group.add(makeBox(0.13, 0.13, 1.02, mats.pipeA, -0.26, 2.8 + yOff, 0, false, false));
    group.add(makeBox(0.15, 0.15, 1.02, mats.pipeB, 0, 2.82 + yOff, 0, false, false));
    group.add(makeBox(0.13, 0.13, 1.02, mats.pipeC, 0.26, 2.8 + yOff, 0, false, false));
    if (tz % 2 === 0) {
      group.add(makeBox(0.74, 0.21, 0.07, mats.flange, 0, 2.81 + yOff, 0, false, false));
    }
  }

  // Overhead drop-riser elbow stubs visually linking the pipe bridge to adjacent reactors/towers/mixers/pumps!
  const dropMat = style === 'chem' ? mats.pipeB : mats.pipeA;
  const dirs: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dx, dz] of dirs) {
    if (isEquipDrop(tx + dx, tz + dz)) {
      group.add(
        makeBox(
          dx !== 0 ? 0.56 : 0.12,
          0.12,
          dz !== 0 ? 0.56 : 0.12,
          dropMat,
          dx * 0.36,
          2.72,
          dz * 0.36,
          false,
          false,
        ),
      );
    }
  }

  return group;
}

// Articulated Minecraft-style Voxel Character Builder (pivoting limbs, head & all 5 retro outfits)
export interface CharacterRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  thermalOutline: THREE.Mesh;
}

export function buildVoxelCharacter(role: Role, outfitId: string, pal: PaletteSpec): CharacterRig {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const matMain = new THREE.MeshStandardMaterial({ color: pal.main, roughness: 0.68, metalness: 0.15 });
  const matShade = new THREE.MeshStandardMaterial({ color: pal.shade, roughness: 0.75, metalness: 0.15 });
  const matTrim = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.48, metalness: 0.55 });
  const matVisor = new THREE.MeshStandardMaterial({
    color: pal.visor,
    emissive: new THREE.Color(pal.visor),
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.6,
  });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.82, metalness: 0.0 });
  const matBoot = new THREE.MeshStandardMaterial({ color: 0x1b232b, roughness: 0.85, metalness: 0.2 });
  const matHiVis = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: new THREE.Color(0x997a00),
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.2,
  });

  // Ground contact shadow disc (grounded at y = 0.02 so zero floating look)
  const shadowGeo = new THREE.CircleGeometry(0.36, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false }),
  );
  shadowMesh.position.y = 0.02;
  group.add(shadowMesh);

  // Left & Right Legs (pivoted at hip y = 0.62)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.62, 0);
  leftLeg.add(makeBox(0.2, 0.42, 0.22, matShade, 0, -0.21, 0));
  leftLeg.add(makeBox(0.22, 0.2, 0.26, matBoot, 0, -0.52, 0.02));
  bodyRoot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.62, 0);
  rightLeg.add(makeBox(0.2, 0.42, 0.22, matShade, 0, -0.21, 0));
  rightLeg.add(makeBox(0.22, 0.2, 0.26, matBoot, 0, -0.52, 0.02));
  bodyRoot.add(rightLeg);

  // Torso (y = 0.62 .. 1.24)
  bodyRoot.add(makeBox(0.5, 0.62, 0.3, matMain, 0, 0.93, 0));
  bodyRoot.add(makeBox(0.52, 0.09, 0.32, matTrim, 0, 0.72, 0)); // Utility harness belt

  // Outfit-specific torso voxel details
  if (outfitId === 'hazmat') {
    // Twin brushed-steel oxygen tanks on back (-Z is back, +Z is front)
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xb8cad9, roughness: 0.28, metalness: 0.8 });
    bodyRoot.add(makeBox(0.14, 0.46, 0.14, tankMat, -0.11, 0.96, -0.21));
    bodyRoot.add(makeBox(0.14, 0.46, 0.14, tankMat, 0.11, 0.96, -0.21));
    bodyRoot.add(makeBox(0.52, 0.07, 0.32, matShade, 0, 1.02, 0));
  } else if (outfitId === 'cryo') {
    // Puffy white thermal fur collar + insulated chest plate
    const furMat = new THREE.MeshStandardMaterial({ color: 0xdcf0f7, roughness: 0.95, metalness: 0.0 });
    bodyRoot.add(makeBox(0.56, 0.14, 0.38, furMat, 0, 1.21, 0));
    bodyRoot.add(makeBox(0.42, 0.38, 0.12, matShade, 0, 0.94, -0.18)); // thermal pack
  } else if (outfitId === 'farmer') {
    // Denim bib overalls with brass buckle buttons & red bandana neckerchief
    const denimMat = new THREE.MeshStandardMaterial({ color: 0x2c5282, roughness: 0.86, metalness: 0.04 });
    const brassBtn = new THREE.MeshStandardMaterial({ color: 0xe6b835, roughness: 0.32, metalness: 0.72 });
    const bandanaMat = new THREE.MeshStandardMaterial({ color: 0xc93b3b, roughness: 0.8 });
    bodyRoot.add(makeBox(0.44, 0.42, 0.33, denimMat, 0, 0.84, 0)); // bib front & waist
    bodyRoot.add(makeBox(0.09, 0.26, 0.33, denimMat, -0.14, 1.12, 0)); // left strap
    bodyRoot.add(makeBox(0.09, 0.26, 0.33, denimMat, 0.14, 1.12, 0)); // right strap
    bodyRoot.add(makeBox(0.06, 0.06, 0.04, brassBtn, -0.14, 1.02, 0.17));
    bodyRoot.add(makeBox(0.06, 0.06, 0.04, brassBtn, 0.14, 1.02, 0.17));
    bodyRoot.add(makeBox(0.38, 0.1, 0.34, bandanaMat, 0, 1.21, 0.02));
  } else if (outfitId === 'chef') {
    // Crisp white double-breasted sanitary chef coat + waist apron + front pocket
    const apronMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.84, metalness: 0.02 });
    const pocketMat = new THREE.MeshStandardMaterial({ color: 0xd9e3ec, roughness: 0.8 });
    bodyRoot.add(makeBox(0.46, 0.56, 0.33, apronMat, 0, 0.89, 0.01));
    bodyRoot.add(makeBox(0.32, 0.18, 0.04, pocketMat, 0, 0.78, 0.18));
    bodyRoot.add(makeBox(0.48, 0.24, 0.32, apronMat, 0, 0.56, 0.01)); // lower apron skirt
    // Double-breasted jacket buttons
    bodyRoot.add(makeBox(0.04, 0.04, 0.04, matTrim, -0.09, 1.09, 0.18));
    bodyRoot.add(makeBox(0.04, 0.04, 0.04, matTrim, 0.09, 1.09, 0.18));
    bodyRoot.add(makeBox(0.04, 0.04, 0.04, matTrim, -0.09, 0.99, 0.18));
    bodyRoot.add(makeBox(0.04, 0.04, 0.04, matTrim, 0.09, 0.99, 0.18));
  } else if (outfitId === 'solar') {
    // Photovoltaic blue solar-panel backpack pack + glowing emerald energy harness
    const pvMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.22, metalness: 0.72 });
    const pvFrame = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.3, metalness: 0.82 });
    const cellGlow = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const pack = new THREE.Group();
    pack.position.set(0, 0.98, -0.22);
    pack.rotation.x = -0.14;
    pack.add(makeBox(0.48, 0.56, 0.09, pvFrame, 0, 0, 0));
    pack.add(makeBox(0.42, 0.48, 0.06, pvMat, 0, 0, -0.04));
    pack.add(makeBox(0.42, 0.04, 0.08, pvFrame, 0, 0, -0.04));
    pack.add(makeBox(0.04, 0.48, 0.08, pvFrame, 0, 0, -0.04));
    bodyRoot.add(pack);
    bodyRoot.add(makeBox(0.42, 0.12, 0.33, cellGlow, 0, 1.02, 0));
  } else if (outfitId === 'cleanroom') {
    // Glowing air-scrubber belt strip & sterile chest panel
    bodyRoot.add(makeBox(0.36, 0.38, 0.32, matShade, 0, 0.95, 0));
    bodyRoot.add(makeBox(0.46, 0.07, 0.34, matVisor, 0, 0.72, 0));
  } else if (outfitId === 'firerig') {
    // Aluminized proximity thermal suit with bright lime/amber reflective bands & SCBA pack
    const alumMat = new THREE.MeshStandardMaterial({ color: 0xdce4ed, roughness: 0.26, metalness: 0.85 });
    const scbaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.5 });
    bodyRoot.add(makeBox(0.54, 0.6, 0.34, alumMat, 0, 0.93, 0));
    bodyRoot.add(makeBox(0.56, 0.08, 0.36, matHiVis, 0, 0.78, 0));
    bodyRoot.add(makeBox(0.56, 0.08, 0.36, matHiVis, 0, 1.06, 0));
    bodyRoot.add(makeBox(0.16, 0.48, 0.16, scbaMat, -0.12, 0.96, -0.23));
    bodyRoot.add(makeBox(0.16, 0.48, 0.16, scbaMat, 0.12, 0.96, -0.23));
  } else if (outfitId === 'chief') {
    // Armored shoulder pauldrons + trench coat coattails + gold buckle
    bodyRoot.add(makeBox(0.18, 0.16, 0.34, matTrim, -0.32, 1.18, 0));
    bodyRoot.add(makeBox(0.18, 0.16, 0.34, matTrim, 0.32, 1.18, 0));
    bodyRoot.add(makeBox(0.52, 0.24, 0.32, matShade, 0, 0.56, -0.02));
    bodyRoot.add(makeBox(0.14, 0.1, 0.34, matHiVis, 0, 0.72, 0.01));
  }

  // Seeker role visual distinction: Hi-vis reflective stripes + red shoulder beacon
  if (role === 'seeker') {
    bodyRoot.add(makeBox(0.53, 0.07, 0.33, matHiVis, 0, 1.06, 0));
    bodyRoot.add(makeBox(0.53, 0.07, 0.33, matHiVis, 0, 0.86, 0));
    const redBeacon = new THREE.MeshStandardMaterial({
      color: 0xff4d4f,
      emissive: new THREE.Color(0xff2e30),
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    bodyRoot.add(makeBox(0.12, 0.16, 0.12, redBeacon, 0.28, 1.32, 0));
  }

  // Left & Right Arms (pivoted at shoulder y = 1.18)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.18, 0);
  leftArm.add(makeBox(0.18, 0.54, 0.2, matShade, 0, -0.22, 0));
  leftArm.add(makeBox(0.18, 0.12, 0.2, matBoot, 0, -0.52, 0));
  bodyRoot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.18, 0);
  rightArm.add(makeBox(0.18, 0.54, 0.2, matShade, 0, -0.22, 0));
  rightArm.add(makeBox(0.18, 0.12, 0.2, matBoot, 0, -0.52, 0));
  bodyRoot.add(rightArm);

  // Head & Helmet Group (pivoted at neck y = 1.24, facing +Z)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0);
  bodyRoot.add(headGroup);

  if (outfitId === 'hazmat' || outfitId === 'cleanroom') {
    // Full sealed blocky containment helmet + glowing visor face
    headGroup.add(makeBox(0.48, 0.46, 0.48, matMain, 0, 0.23, 0));
    headGroup.add(makeBox(0.38, 0.2, 0.06, matVisor, 0, 0.25, 0.23));
    headGroup.add(makeBox(0.42, 0.08, 0.42, matTrim, 0, 0.48, 0));
  } else if (outfitId === 'cryo') {
    // Insulated hood + dark snow goggles with bright visor
    const hoodTrim = new THREE.MeshStandardMaterial({ color: 0xdcf0f7, roughness: 0.92 });
    headGroup.add(makeBox(0.5, 0.48, 0.5, matMain, 0, 0.24, 0));
    headGroup.add(makeBox(0.44, 0.4, 0.06, hoodTrim, 0, 0.24, 0.24));
    headGroup.add(makeBox(0.36, 0.16, 0.08, matBoot, 0, 0.26, 0.26));
    headGroup.add(makeBox(0.3, 0.1, 0.09, matVisor, 0, 0.26, 0.27));
  } else if (outfitId === 'farmer') {
    // Friendly farmer head + wide sunlit straw hat with crimson ribbon band
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xe3b954, roughness: 0.9, metalness: 0.0 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xc93b3b, roughness: 0.78 });
    headGroup.add(makeBox(0.42, 0.42, 0.42, matSkin, 0, 0.21, 0));
    headGroup.add(makeBox(0.08, 0.08, 0.04, matBoot, -0.1, 0.24, 0.21));
    headGroup.add(makeBox(0.08, 0.08, 0.04, matBoot, 0.1, 0.24, 0.21));
    headGroup.add(makeBox(0.76, 0.07, 0.76, strawMat, 0, 0.41, 0)); // wide brim
    headGroup.add(makeBox(0.48, 0.08, 0.48, ribbonMat, 0, 0.47, 0)); // red hatband
    headGroup.add(makeBox(0.44, 0.16, 0.44, strawMat, 0, 0.57, 0)); // crown
  } else if (outfitId === 'chef') {
    // Blocky head + tall pleated white voxel chef toque hat
    const toqueMat = new THREE.MeshStandardMaterial({ color: 0xf7fafc, roughness: 0.88, metalness: 0.0 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xd9e2ec, roughness: 0.8 });
    headGroup.add(makeBox(0.42, 0.42, 0.42, matSkin, 0, 0.21, 0));
    headGroup.add(makeBox(0.34, 0.09, 0.05, matBoot, 0, 0.24, 0.21));
    headGroup.add(makeBox(0.28, 0.05, 0.06, matVisor, 0, 0.24, 0.22));
    headGroup.add(makeBox(0.46, 0.14, 0.46, bandMat, 0, 0.46, 0)); // toque base band
    headGroup.add(makeBox(0.54, 0.28, 0.54, toqueMat, 0, 0.65, 0)); // puffy toque crown
    headGroup.add(makeBox(0.44, 0.08, 0.44, toqueMat, 0, 0.82, 0)); // toque top tuft
  } else if (outfitId === 'solar') {
    // Sleek clean-energy aero helmet with wide panoramic glowing visor
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xe6f4f1, roughness: 0.34, metalness: 0.42 });
    headGroup.add(makeBox(0.44, 0.42, 0.44, matSkin, 0, 0.21, 0));
    headGroup.add(makeBox(0.5, 0.24, 0.52, shellMat, 0, 0.39, -0.02));
    headGroup.add(makeBox(0.48, 0.16, 0.16, matVisor, 0, 0.26, 0.2));
    headGroup.add(makeBox(0.18, 0.08, 0.38, matMain, 0, 0.53, -0.04)); // top fin
  } else if (outfitId === 'firerig') {
    // Heavy industrial firefighter proximity hood + gold heat-reflective visor + rear neck shroud
    const alumHood = new THREE.MeshStandardMaterial({ color: 0xdce4ed, roughness: 0.25, metalness: 0.85 });
    const goldVisor = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.92,
    });
    headGroup.add(makeBox(0.5, 0.48, 0.5, alumHood, 0, 0.24, 0));
    headGroup.add(makeBox(0.4, 0.22, 0.08, goldVisor, 0, 0.25, 0.24));
    headGroup.add(makeBox(0.56, 0.1, 0.62, matTrim, 0, 0.44, -0.04)); // wide rear firefighter brim
    headGroup.add(makeBox(0.16, 0.12, 0.44, matHiVis, 0, 0.53, -0.02)); // top crest ridge
  } else {
    // Classic blocky engineer head + safety hard hat
    headGroup.add(makeBox(0.42, 0.42, 0.42, matSkin, 0, 0.21, 0));
    // Eyes / Safety Glasses on +Z face
    headGroup.add(makeBox(0.36, 0.11, 0.05, matBoot, 0, 0.24, 0.21));
    headGroup.add(makeBox(0.3, 0.07, 0.06, matVisor, 0, 0.24, 0.22));
    // Hard hat shell & front brim
    const hatMat = role === 'seeker' ? matHiVis : matTrim;
    headGroup.add(makeBox(0.48, 0.18, 0.48, hatMat, 0, 0.44, 0));
    headGroup.add(makeBox(0.48, 0.05, 0.14, hatMat, 0, 0.36, 0.26));
    if (outfitId === 'chief') {
      const topBeacon = new THREE.MeshStandardMaterial({
        color: 0xff4d4f,
        emissive: new THREE.Color(0xff3336),
        emissiveIntensity: 1.5,
      });
      headGroup.add(makeBox(0.14, 0.14, 0.14, topBeacon, 0, 0.58, 0));
    }
  }

  // Through-wall Thermal Pulse Reveal Silhouette (visible strictly during thermalRevealTimer > 0)
  const thermalMat = new THREE.MeshBasicMaterial({
    color: 0xff4d4f,
    wireframe: true,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.9,
  });
  const thermalOutline = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.82, 0.68), thermalMat);
  thermalOutline.position.y = 0.92;
  thermalOutline.renderOrder = 999;
  thermalOutline.visible = false;
  group.add(thermalOutline);

  return { group, bodyRoot, headGroup, leftArm, rightArm, leftLeg, rightLeg, thermalOutline };
}

// Animated Minecraft-style Grazing Voxel Dairy Cow for Farm Pastures
export interface CowRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  tail: THREE.Group;
  legs: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
}

export function buildVoxelCow(variant: 'holstein' | 'brown' = 'holstein'): CowRig {
  const group = new THREE.Group();

  const coatColor = variant === 'holstein' ? 0xf2f5f7 : 0x8c5a36;
  const spotColor = variant === 'holstein' ? 0x222830 : 0x59341d;
  const matCoat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.88, metalness: 0.02 });
  const matSpot = new THREE.MeshStandardMaterial({ color: spotColor, roughness: 0.9, metalness: 0.02 });
  const matSnout = new THREE.MeshStandardMaterial({ color: 0xe8a8a8, roughness: 0.84, metalness: 0.0 });
  const matHoof = new THREE.MeshStandardMaterial({ color: 0x2a2d32, roughness: 0.9, metalness: 0.05 });
  const matHorn = new THREE.MeshStandardMaterial({ color: 0xd9d2be, roughness: 0.72, metalness: 0.05 });
  const matBell = new THREE.MeshStandardMaterial({ color: 0xe6b835, roughness: 0.32, metalness: 0.78 });
  const matCollar = new THREE.MeshStandardMaterial({ color: 0xc93b3b, roughness: 0.78 });

  // Ground contact shadow
  const shadowGeo = new THREE.CircleGeometry(0.62, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }),
  );
  shadowMesh.position.y = 0.025;
  group.add(shadowMesh);

  // Chunky Torso (aligned facing +Z)
  group.add(makeBox(0.66, 0.58, 1.12, matCoat, 0, 0.78, 0));
  // Characteristic dairy patches
  group.add(makeBox(0.69, 0.34, 0.42, matSpot, 0, 0.84, -0.18));
  group.add(makeBox(0.69, 0.24, 0.32, matSpot, 0, 0.9, 0.32));
  // Pink udder underneath
  group.add(makeBox(0.32, 0.14, 0.3, matSnout, 0, 0.45, -0.24, false, false));

  // 4 Articulated Legs (pivoted at hip/shoulder y = 0.5)
  const legOffsets: Array<[number, number]> = [
    [-0.21, 0.38], // front-left
    [0.21, 0.38], // front-right
    [-0.21, -0.38], // back-left
    [0.21, -0.38], // back-right
  ];
  const legs = legOffsets.map(([lx, lz], idx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.5, lz);
    leg.add(makeBox(0.18, 0.38, 0.18, idx % 2 === 0 ? matCoat : matSpot, 0, -0.19, 0));
    leg.add(makeBox(0.19, 0.12, 0.19, matHoof, 0, -0.44, 0));
    group.add(leg);
    return leg;
  }) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  // Articulated Head Group (pivoted at neck so it lowers cleanly to graze grass!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.95, 0.56);
  headGroup.add(makeBox(0.46, 0.44, 0.46, matCoat, 0, 0.02, 0.18));
  headGroup.add(makeBox(0.24, 0.22, 0.48, matSpot, -0.12, 0.12, 0.18));
  // Pink muzzle snout
  headGroup.add(makeBox(0.38, 0.2, 0.16, matSnout, 0, -0.09, 0.43));
  // Eyes
  headGroup.add(makeBox(0.06, 0.07, 0.05, matHoof, -0.16, 0.08, 0.41, false, false));
  headGroup.add(makeBox(0.06, 0.07, 0.05, matHoof, 0.16, 0.08, 0.41, false, false));
  // Ears & Horns
  headGroup.add(makeBox(0.16, 0.08, 0.1, matSpot, -0.29, 0.12, 0.16, false, false));
  headGroup.add(makeBox(0.16, 0.08, 0.1, matCoat, 0.29, 0.12, 0.16, false, false));
  headGroup.add(makeBox(0.07, 0.16, 0.07, matHorn, -0.17, 0.29, 0.12, false, false));
  headGroup.add(makeBox(0.07, 0.16, 0.07, matHorn, 0.17, 0.29, 0.12, false, false));
  // Red farm collar + tiny brass cowbell
  headGroup.add(makeBox(0.48, 0.09, 0.14, matCollar, 0, -0.14, 0.02, false, false));
  headGroup.add(makeBox(0.11, 0.12, 0.1, matBell, 0, -0.25, 0.06, false, false));
  group.add(headGroup);

  // Swishing Tail Group
  const tail = new THREE.Group();
  tail.position.set(0, 0.94, -0.56);
  tail.add(makeBox(0.07, 0.36, 0.07, matCoat, 0, -0.18, -0.03, false, false));
  tail.add(makeBox(0.1, 0.12, 0.1, matSpot, 0, -0.38, -0.04, false, false));
  group.add(tail);

  return { group, headGroup, tail, legs };
}

export interface OutdoorYardRig {
  group: THREE.Group;
  clouds: THREE.Group;
  turbines: THREE.Group[];
  flares: THREE.Mesh[];
}

// Procedural Vertex-Colored Sky Dome + Blocky Voxel Sun + Themed Horizon Scenery for all 6 Facilities
export function buildOutdoorYard(tex: VoxelTextureSet, envTheme: MapEnvTheme = 'chem'): OutdoorYardRig {
  const group = new THREE.Group();
  const turbines: THREE.Group[] = [];
  const flares: THREE.Mesh[] = [];
  const prof = MAP_ENV_PROFILES[envTheme];

  // 1. Procedural Vertex-Colored Gradient Sky Dome (Horizon fog color smoothly blending into sky zenith)
  const skyGeo = new THREE.SphereGeometry(185, 24, 14);
  const posAttr = skyGeo.attributes.position;
  const colArray = new Float32Array(posAttr.count * 3);
  const topCol = new THREE.Color(prof.skyTop);
  const horCol = new THREE.Color(prof.skyHorizon);
  const tmpCol = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const ny = Math.max(0, posAttr.getY(i) / 185);
    const t = Math.pow(ny, 0.58);
    tmpCol.copy(horCol).lerp(topCol, t);
    colArray[i * 3] = tmpCol.r;
    colArray[i * 3 + 1] = tmpCol.g;
    colArray[i * 3 + 2] = tmpCol.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colArray, 3));
  const skyDome = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  skyDome.position.set(GRID / 2, -6, GRID / 2);
  skyDome.renderOrder = -10;
  group.add(skyDome);

  // Glowing Voxel Sun Disc aligned with directional light angle
  const sunDir = new THREE.Vector3(...prof.sunOffset).normalize();
  const sunDisc = new THREE.Mesh(
    new THREE.BoxGeometry(11, 11, 11),
    new THREE.MeshBasicMaterial({ color: prof.sunDiscColor, fog: false }),
  );
  sunDisc.position.set(
    GRID / 2 + sunDir.x * 148,
    Math.max(22, sunDir.y * 148),
    GRID / 2 + sunDir.z * 148,
  );
  sunDisc.lookAt(GRID / 2, 0, GRID / 2);
  group.add(sunDisc);

  // 2. Vast Themed Outer Ground Apron (320x320)
  const yardMap =
    envTheme === 'dairy'
      ? tex.yardDairy
      : envTheme === 'ammonia'
        ? tex.yardAmmonia
        : envTheme === 'petrochem'
          ? tex.yardPetrochem
          : envTheme === 'food'
            ? tex.yardFood
            : envTheme === 'noodle'
              ? tex.yardNoodle
              : tex.yardGround;

  const apronGeo = new THREE.PlaneGeometry(320, 320);
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = new THREE.MeshStandardMaterial({
    map: yardMap,
    roughness: envTheme === 'dairy' || envTheme === 'food' ? 0.96 : 0.9,
    metalness: 0.04,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(GRID / 2, -0.08, GRID / 2);
  apron.receiveShadow = true;
  group.add(apron);

  // Grounded foundation curb framing the 64x64 slab (grass-blended on Dairy!)
  const curbMat = new THREE.MeshStandardMaterial({
    color: prof.curbColor,
    roughness: 0.88,
    metalness: envTheme === 'dairy' ? 0.02 : 0.14,
  });
  group.add(makeBox(GRID + 1.4, 0.14, GRID + 1.4, curbMat, GRID / 2, -0.07, GRID / 2, false, true));

  // Helper for composite voxel trees (used on Dairy, Coffee, Noodle & Ammonia eco-verges)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b472d, roughness: 0.92, metalness: 0.02 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2f7030, roughness: 0.9, metalness: 0.02 });
  const leafBright = new THREE.MeshStandardMaterial({ color: 0x4ca644, roughness: 0.88, metalness: 0.02 });
  const addVoxelTree = (tx: number, tz: number, scale = 1, pine = false) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, -0.08, tz);
    tGroup.add(makeBox(0.75 * scale, 3.2 * scale, 0.75 * scale, trunkMat, 0, 1.6 * scale, 0, false, false));
    if (pine) {
      tGroup.add(makeBox(3.4 * scale, 2.2 * scale, 3.4 * scale, leafDark, 0, 3.3 * scale, 0, false, false));
      tGroup.add(makeBox(2.4 * scale, 2.0 * scale, 2.4 * scale, leafBright, 0, 5.1 * scale, 0, false, false));
      tGroup.add(makeBox(1.3 * scale, 1.6 * scale, 1.3 * scale, leafBright, 0, 6.6 * scale, 0, false, false));
    } else {
      tGroup.add(makeBox(3.8 * scale, 2.4 * scale, 3.8 * scale, leafDark, 0, 4.0 * scale, 0, false, false));
      tGroup.add(makeBox(2.8 * scale, 1.8 * scale, 2.8 * scale, leafBright, 0.3 * scale, 5.6 * scale, -0.2 * scale, false, false));
    }
    group.add(tGroup);
  };

  // 3. Facility-Specific Horizon Landmarks & Scenery
  if (envTheme === 'dairy') {
    // Lush Rolling Stepped Countryside Hills around all 4 sides
    const hillLow = new THREE.MeshStandardMaterial({ color: 0x4b8f3e, roughness: 0.95, metalness: 0.02 });
    const hillTop = new THREE.MeshStandardMaterial({ color: 0x61ab50, roughness: 0.94, metalness: 0.02 });
    const hillSpecs: Array<[number, number, number, number, number]> = [
      [-26, 16, 26, 6.5, 34],
      [-32, 52, 32, 9.0, 36],
      [GRID + 28, 12, 28, 7.5, 32],
      [GRID + 30, 50, 30, 8.5, 38],
      [14, -26, 36, 7.0, 24],
      [52, -30, 38, 9.5, 28],
      [16, GRID + 28, 34, 8.0, 26],
      [54, GRID + 26, 36, 6.5, 24],
    ];
    for (const [hx, hz, hw, hh, hd] of hillSpecs) {
      group.add(makeBox(hw, hh, hd, hillLow, hx, hh / 2 - 0.08, hz, false, false));
      group.add(makeBox(hw * 0.68, hh * 0.55, hd * 0.68, hillTop, hx, hh + hh * 0.25 - 0.08, hz, false, false));
    }

    // Distant Red Timber Countryside Barns & White Farm Grain Silos
    const redBarn = new THREE.MeshStandardMaterial({ color: 0xa8322d, roughness: 0.82, metalness: 0.06 });
    const barnRoof = new THREE.MeshStandardMaterial({ color: 0x5c3c2a, roughness: 0.86, metalness: 0.05 });
    const whiteTrim = new THREE.MeshStandardMaterial({ color: 0xf0f4f5, roughness: 0.65, metalness: 0.08 });
    const hayMat = new THREE.MeshStandardMaterial({ color: 0xd9a538, roughness: 0.92, metalness: 0.02 });
    const farmBarns: Array<[number, number, number]> = [
      [-15, 28, 0],
      [GRID + 16, 34, Math.PI],
      [34, -16, Math.PI / 2],
      [26, GRID + 16, -Math.PI / 2],
    ];
    for (const [bx, bz, rot] of farmBarns) {
      const b = new THREE.Group();
      b.position.set(bx, -0.08, bz);
      b.rotation.y = rot;
      b.add(makeBox(8.5, 5.4, 12.0, redBarn, 0, 2.7, 0, false, false));
      b.add(makeBox(9.2, 1.4, 12.6, barnRoof, 0, 6.0, 0, false, false));
      b.add(makeBox(6.2, 1.4, 12.4, barnRoof, 0, 7.3, 0, false, false));
      b.add(makeBox(3.4, 1.2, 12.2, barnRoof, 0, 8.5, 0, false, false));
      b.add(makeBox(2.6, 3.2, 0.25, whiteTrim, 0, 1.6, 6.05, false, false));
      // Adjacent tall white grain silo
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 11.5, 10), whiteTrim);
      silo.position.set(6.2, 5.75, -2.5);
      b.add(silo);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.0, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), barnRoof);
      dome.position.set(6.2, 11.5, -2.5);
      b.add(dome);
      // Golden hay bales beside barn
      b.add(makeBox(1.8, 1.3, 1.8, hayMat, -5.8, 0.65, 2.0, false, false));
      b.add(makeBox(1.8, 1.3, 1.8, hayMat, -5.8, 0.65, 4.1, false, false));
      b.add(makeBox(1.8, 1.3, 1.8, hayMat, -5.8, 1.95, 3.0, false, false));
      group.add(b);
    }

    // Ring of Voxel Oak & Pine Trees surrounding the Dairy Meadow
    const treeCoords: Array<[number, number, number, boolean]> = [
      [-10, 6, 1.15, false], [-14, 16, 1.0, true], [-11, 44, 1.25, false], [-16, 56, 1.1, true],
      [GRID + 10, 8, 1.2, true], [GRID + 14, 20, 1.05, false], [GRID + 11, 48, 1.3, false], [GRID + 15, 58, 1.0, true],
      [6, -11, 1.1, false], [18, -14, 1.25, true], [48, -12, 1.15, false], [58, -15, 1.05, true],
      [8, GRID + 11, 1.2, true], [40, GRID + 13, 1.15, false], [52, GRID + 11, 1.25, false], [60, GRID + 15, 1.0, true],
      [-20, -14, 1.35, true], [GRID + 20, -12, 1.3, false], [-18, GRID + 18, 1.3, false], [GRID + 18, GRID + 18, 1.35, true],
    ];
    for (const [tx, tz, sc, pine] of treeCoords) addVoxelTree(tx, tz, sc, pine);
  } else if (envTheme === 'ammonia') {
    // Animated White Wind Turbines + Solar PV Farms + White Spherical Liquid-H2 Tanks
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xeef5f8, roughness: 0.35, metalness: 0.32 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.35, metalness: 0.4 });
    const solarMat = new THREE.MeshStandardMaterial({ map: tex.solarPanel, roughness: 0.25, metalness: 0.55 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x5c7280, roughness: 0.5, metalness: 0.72 });

    const turbineSpecs: Array<[number, number, number]> = [
      [-18, 12, Math.PI / 2],
      [-20, 48, Math.PI / 2],
      [GRID + 19, 16, -Math.PI / 2],
      [GRID + 20, 50, -Math.PI / 2],
      [18, -19, 0],
      [48, GRID + 19, Math.PI],
    ];
    for (const [wx, wz, yaw] of turbineSpecs) {
      const tRig = new THREE.Group();
      tRig.position.set(wx, -0.08, wz);
      tRig.rotation.y = yaw;
      tRig.add(makeBox(1.3, 21.0, 1.3, towerMat, 0, 10.5, 0, false, false));
      tRig.add(makeBox(1.7, 1.5, 3.2, towerMat, 0, 21.2, 0.3, false, false));
      const rotor = new THREE.Group();
      rotor.position.set(0, 21.2, 2.0);
      rotor.add(makeBox(0.9, 0.9, 0.9, hubMat, 0, 0, 0, false, false));
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Group();
        blade.rotation.z = (b * Math.PI * 2) / 3;
        blade.add(makeBox(0.42, 7.6, 0.16, towerMat, 0, 3.9, 0, false, false));
        rotor.add(blade);
      }
      tRig.add(rotor);
      turbines.push(rotor);
      group.add(tRig);
    }

    // Tilted Solar PV Array Rows outside the North & South Security Fences
    for (const sz of [-11, GRID + 11]) {
      for (let sx = 8; sx <= 56; sx += 8) {
        group.add(makeBox(0.35, 1.6, 0.35, frameMat, sx, 0.8, sz, false, false));
        const panel = makeBox(5.6, 0.16, 2.8, solarMat, sx, 1.75, sz, false, false);
        panel.rotation.x = sz < 0 ? 0.38 : -0.38;
        group.add(panel);
      }
    }

    // Gleaming Spherical Liquid-Hydrogen & Green Ammonia Storage Tanks
    for (const [hx, hz] of [[-13, 30], [GRID + 13, 32], [32, -16]] as Array<[number, number]>) {
      const sph = new THREE.Mesh(new THREE.SphereGeometry(4.2, 12, 8), towerMat);
      sph.position.set(hx, 5.2, hz);
      group.add(sph);
      group.add(makeBox(0.55, 4.6, 0.55, frameMat, hx - 2.4, 2.2, hz - 2.4, false, false));
      group.add(makeBox(0.55, 4.6, 0.55, frameMat, hx + 2.4, 2.2, hz - 2.4, false, false));
      group.add(makeBox(0.55, 4.6, 0.55, frameMat, hx - 2.4, 2.2, hz + 2.4, false, false));
      group.add(makeBox(0.55, 4.6, 0.55, frameMat, hx + 2.4, 2.2, hz + 2.4, false, false));
    }

    // Scattered coastal eco-campus trees
    for (const [tx, tz] of [[-12, 5], [GRID + 12, 58], [6, GRID + 12], [58, -11]] as Array<[number, number]>) {
      addVoxelTree(tx, tz, 0.95, true);
    }
  } else if (envTheme === 'petrochem') {
    // Dramatic Dusk Petrochemical Horizon: Cracker Silhouettes, Cooling Towers & Glowing Flare Stacks
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x2c343e, roughness: 0.62, metalness: 0.68 });
    const coolingConcrete = new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.85, metalness: 0.12 });
    const steamCapMat = new THREE.MeshStandardMaterial({
      color: 0xe8c4b0,
      transparent: true,
      opacity: 0.52,
      roughness: 0.95,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8c24 });

    // Twin Stepped Cooling Towers
    for (const [cx, cz] of [[-18, 22], [-18, 44], [GRID + 18, 26], [GRID + 18, 46]] as Array<[number, number]>) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.8, 12, 12), coolingConcrete);
      base.position.set(cx, 6.0, cz);
      group.add(base);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.2, 6, 12), coolingConcrete);
      top.position.set(cx, 15.0, cz);
      group.add(top);
      group.add(makeBox(7.2, 3.0, 7.2, steamCapMat, cx, 19.8, cz, false, false));
    }

    // Distant Ethylene Cracker Columns & Glowing Flare Stacks
    const flareCoords: Array<[number, number, number]> = [
      [16, -15, 25],
      [50, -14, 28],
      [20, GRID + 16, 24],
      [48, GRID + 15, 27],
    ];
    for (const [fx, fz, fh] of flareCoords) {
      group.add(makeBox(1.4, fh, 1.4, darkSteel, fx, fh / 2 - 0.08, fz, false, false));
      group.add(makeBox(5.0, fh * 0.62, 4.2, darkSteel, fx + 5.5, fh * 0.31 - 0.08, fz, false, false));
      const flame = makeBox(1.8, 2.8, 1.8, flameMat, fx, fh + 1.2, fz, false, false);
      flares.push(flame);
      group.add(flame);
    }
  } else if (envTheme === 'food') {
    // Tropical Highland Coffee Plantation Hills, Shade Trees & Terracotta Roastery Warehouses
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3f7339, roughness: 0.94, metalness: 0.02 });
    const hillRidge = new THREE.MeshStandardMaterial({ color: 0x528a46, roughness: 0.92, metalness: 0.02 });
    const wallCream = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.78, metalness: 0.06 });
    const terracotta = new THREE.MeshStandardMaterial({ color: 0xb35434, roughness: 0.82, metalness: 0.08 });

    for (const [hx, hz, hw, hh, hd] of [
      [-26, 20, 26, 9, 44],
      [GRID + 26, 40, 28, 10, 44],
      [24, -26, 46, 8, 24],
      [40, GRID + 26, 46, 9, 24],
    ] as Array<[number, number, number, number, number]>) {
      group.add(makeBox(hw, hh, hd, hillMat, hx, hh / 2 - 0.08, hz, false, false));
      group.add(makeBox(hw * 0.7, hh * 0.5, hd * 0.7, hillRidge, hx, hh + hh * 0.22 - 0.08, hz, false, false));
    }

    // Warm Terracotta-Roof Roastery Annexes
    for (const [wx, wz] of [[-14, 48], [GRID + 14, 16], [48, -14], [16, GRID + 14]] as Array<[number, number]>) {
      group.add(makeBox(11, 5.2, 8.5, wallCream, wx, 2.6, wz, false, false));
      group.add(makeBox(11.8, 1.6, 9.2, terracotta, wx, 5.8, wz, false, false));
      group.add(makeBox(8.0, 1.3, 6.2, terracotta, wx, 7.1, wz, false, false));
    }

    // Lush Highland Shade Trees
    for (const [tx, tz, sc] of [
      [-11, 12, 1.2], [-14, 28, 1.1], [GRID + 11, 34, 1.25], [GRID + 13, 52, 1.1],
      [12, -12, 1.15], [32, -14, 1.2], [36, GRID + 12, 1.15], [52, GRID + 13, 1.2],
    ] as Array<[number, number, number]>) {
      addVoxelTree(tx, tz, sc, false);
    }
  } else if (envTheme === 'noodle') {
    // Crisp Urban Industrial Food Park: Modern Branded Warehouses, Grain Silos & Distant City Skyline
    const whMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.65, metalness: 0.18 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe67222, roughness: 0.5, metalness: 0.15 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x586875, roughness: 0.7, metalness: 0.35 });
    const cityMat = new THREE.MeshStandardMaterial({ color: 0x7b8fa3, roughness: 0.72, metalness: 0.25 });

    // Clean Modern Food Park Warehouses
    for (const [wx, wz, ww, wd] of [
      [-15, 18, 10, 18],
      [-15, 48, 10, 14],
      [GRID + 15, 22, 10, 18],
      [GRID + 15, 50, 10, 14],
      [22, -14, 18, 9],
      [46, GRID + 14, 18, 9],
    ] as Array<[number, number, number, number]>) {
      group.add(makeBox(ww, 6.8, wd, whMat, wx, 3.4, wz, false, false));
      group.add(makeBox(ww + 0.3, 1.1, wd + 0.3, stripeMat, wx, 5.4, wz, false, false));
      group.add(makeBox(ww + 0.5, 0.8, wd + 0.5, roofMat, wx, 7.1, wz, false, false));
    }

    // Distant Urban Skyline Blocks & Flour Silo Clusters
    for (const [cx, cz, ch] of [
      [-34, 8, 22], [-36, 36, 28], [GRID + 36, 14, 24], [GRID + 34, 48, 30],
      [10, -34, 26], [52, -32, 22], [14, GRID + 34, 24], [54, GRID + 36, 28],
    ] as Array<[number, number, number]>) {
      group.add(makeBox(9, ch, 9, cityMat, cx, ch / 2 - 0.08, cz, false, false));
    }
    // Neat park verge trees
    for (const [tx, tz] of [[-8, 34], [GRID + 8, 36], [42, -9], [24, GRID + 9]] as Array<[number, number]>) {
      addVoxelTree(tx, tz, 0.9, false);
    }
  } else {
    // Oil & Gas Refinery ('chem'): Coastal Storage Tank Farms, Fractionators & Orange Flare Towers
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x4c6073, roughness: 0.55, metalness: 0.65 });
    const siloMat = new THREE.MeshStandardMaterial({ color: 0x7f96ab, roughness: 0.45, metalness: 0.68 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xd98b24, roughness: 0.6, metalness: 0.3 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9829 });

    const bgStructures: Array<[number, number, number, number, number, THREE.Material]> = [
      [-13, 14, 6.2, 16.0, 6.2, siloMat],
      [-12, 44, 4.4, 21.0, 4.4, steelMat],
      [GRID + 13, 14, 6.4, 15.0, 6.4, siloMat],
      [GRID + 14, 46, 4.6, 23.0, 4.6, steelMat],
      [18, -13, 18.0, 2.8, 2.6, accentMat],
      [48, -12, 6.2, 18.0, 6.2, siloMat],
      [18, GRID + 13, 6.8, 13.0, 6.2, siloMat],
      [46, GRID + 13, 20.0, 2.6, 2.4, accentMat],
    ];
    for (const [bx, bz, w, h, d, mat] of bgStructures) {
      group.add(makeBox(w, h, d, mat, bx, h / 2 - 0.08, bz, false, false));
    }
    // Twin Distant Refinery Flare Stacks
    for (const [fx, fz] of [[-14, 30], [GRID + 14, 30]] as Array<[number, number]>) {
      group.add(makeBox(1.2, 24.0, 1.2, steelMat, fx, 12.0, fz, false, false));
      const flame = makeBox(1.5, 2.2, 1.5, flameMat, fx, 25.0, fz, false, false);
      flares.push(flame);
      group.add(flame);
    }
  }

  // 4. Blocky Minecraft-Style Clouds tinted to match each facility's sky lighting
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: prof.cloudColor,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: envTheme === 'petrochem' ? 0.78 : 0.88,
  });
  const cloudSpecs: Array<[number, number, number, number, number]> = [
    [8, 30, 10, 18, 9],
    [42, 33, 8, 22, 10],
    [60, 29, 34, 16, 8],
    [14, 32, 52, 20, 10],
    [46, 35, 56, 20, 9],
    [30, 31, 30, 16, 8],
  ];
  for (const [cx, cy, cz, cw, cd] of cloudSpecs) {
    clouds.add(makeBox(cw, 1.8, cd, cloudMat, cx, cy, cz, false, false));
  }
  group.add(clouds);

  return { group, clouds, turbines, flares };
}

// Diegetic 3D Billboard Pixel Status Badge Builder
const badgeCache = new Map<string, THREE.CanvasTexture>();

export function getBadgeTexture(
  text: string,
  bg: string,
  border: string,
  fg: string,
  progressFrac?: number,
): THREE.CanvasTexture {
  const bucket = progressFrac !== undefined ? Math.round(progressFrac * 20) : -1;
  const key = `${text}|${bg}|${border}|${fg}|${bucket}`;
  const cached = badgeCache.get(key);
  if (cached) return cached;

  const w = 160;
  const h = progressFrac !== undefined ? 44 : 32;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;

  g.fillStyle = border;
  g.fillRect(4, 2, w - 8, h - 4);
  g.fillStyle = bg;
  g.fillRect(8, 6, w - 16, h - 12);

  g.fillStyle = fg;
  g.font = 'bold 16px "Courier New", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, progressFrac !== undefined ? 17 : h / 2);

  if (progressFrac !== undefined) {
    const bw = w - 28;
    g.fillStyle = '#0a0f14';
    g.fillRect(14, 28, bw, 8);
    g.fillStyle = progressFrac > 0.7 ? '#ff4d4f' : '#5ce1e6';
    g.fillRect(14, 28, Math.round(bw * Math.max(0, Math.min(1, progressFrac))), 8);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  if (badgeCache.size > 160) {
    const first = badgeCache.keys().next().value;
    if (first) {
      badgeCache.get(first)?.dispose();
      badgeCache.delete(first);
    }
  }
  badgeCache.set(key, tex);
  return tex;
}

// ---- Global Static PBR Material Pool & Chunk UNIT_BOX Auto-Batcher ----
// Collapses 2,000-3,500 individual static equipment/pipe/tower meshes per map into ~40-80 InstancedMesh draw calls
// while preserving 100% of voxel geometry, colors, textures, shadows, and animated sub-parts.
const staticColorMatPool = new Map<string, THREE.MeshStandardMaterial>();
const staticExactMatPool = new Map<string, THREE.MeshStandardMaterial>();
const staticMultiMatPool = new Map<string, THREE.MeshStandardMaterial[]>();

function quantizePbr(v: number, steps = 4): number {
  return Math.round(Math.max(0, Math.min(1, v)) * steps) / steps;
}

function getPooledColorInstMaterial(roughness: number, metalness: number): { key: string; mat: THREE.MeshStandardMaterial } {
  const r = quantizePbr(roughness, 4);
  const m = quantizePbr(metalness, 4);
  const key = `c|${r}|${m}`;
  let mat = staticColorMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: r, metalness: m });
    mat.userData.shared = true;
    staticColorMatPool.set(key, mat);
  }
  return { key, mat };
}

function getPooledExactMaterial(src: THREE.MeshStandardMaterial): { key: string; mat: THREE.MeshStandardMaterial } {
  const r = quantizePbr(src.roughness);
  const m = quantizePbr(src.metalness);
  const mapId = src.map ? src.map.uuid : 'none';
  const colHex = src.color.getHex();
  const emHex = src.emissive.getHex();
  const emInt = Math.round(src.emissiveIntensity * 20) / 20;
  const op = Math.round(src.opacity * 20) / 20;
  const key = `e|${mapId}|${colHex}|${emHex}|${emInt}|${r}|${m}|${src.transparent ? 1 : 0}|${op}|${src.side}|${src.depthWrite ? 1 : 0}`;
  let mat = staticExactMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: colHex,
      map: src.map ?? null,
      emissive: emHex,
      emissiveIntensity: emInt,
      roughness: r,
      metalness: m,
      transparent: src.transparent,
      opacity: op,
      side: src.side,
      depthWrite: src.depthWrite,
      polygonOffset: src.polygonOffset,
      polygonOffsetFactor: src.polygonOffsetFactor,
      polygonOffsetUnits: src.polygonOffsetUnits,
    });
    mat.userData.shared = true;
    staticExactMatPool.set(key, mat);
  }
  return { key, mat };
}

interface StaticBoxBucket {
  mat: THREE.Material | THREE.Material[];
  useInstanceColor: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  matrices: THREE.Matrix4[];
  colors: number[]; // flat r,g,b floats when useInstanceColor is true
}

export function batchStaticUnitBoxes(
  rootGroup: THREE.Group,
  equipRigs: EquipmentRig[] = [],
  excludeRoots: THREE.Object3D[] = [],
): void {
  const dynamicObjs = new Set<THREE.Object3D>();
  const mutableMats = new Set<THREE.Material>();

  const markSubtreeDynamic = (obj: THREE.Object3D | undefined) => {
    if (!obj) return;
    obj.traverse((child) => dynamicObjs.add(child));
  };

  for (const ex of excludeRoots) {
    markSubtreeDynamic(ex);
  }

  for (const rig of equipRigs) {
    markSubtreeDynamic(rig.spinMesh);
    markSubtreeDynamic(rig.turbineRotor);
    markSubtreeDynamic(rig.flareMesh);
    markSubtreeDynamic(rig.windSockMesh);
    markSubtreeDynamic(rig.wheelMesh);
    if (rig.wheelMat) mutableMats.add(rig.wheelMat);
    if (rig.ledMat) mutableMats.add(rig.ledMat);
    if (rig.beaconMat) mutableMats.add(rig.beaconMat);
    if (rig.knockMat) mutableMats.add(rig.knockMat);
    if (rig.screenMat) mutableMats.add(rig.screenMat);
    if (rig.crystalMat) mutableMats.add(rig.crystalMat);
  }

  rootGroup.updateMatrixWorld(true);

  const buckets = new Map<string, StaticBoxBucket>();
  const toRemove: THREE.Mesh[] = [];
  const disposableTempMats = new Set<THREE.Material>();

  rootGroup.traverse((obj) => {
    if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
    if (!(obj as THREE.Mesh).isMesh) return;
    if (dynamicObjs.has(obj)) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry !== UNIT_BOX) return;
    if (!mesh.visible) return;

    const rawMat = mesh.material;
    if (Array.isArray(rawMat)) {
      if (rawMat.length !== 6) return;
      for (let i = 0; i < 6; i++) {
        const sub = rawMat[i];
        if (!(sub instanceof THREE.MeshStandardMaterial) || mutableMats.has(sub)) return;
      }
      const resolvedKeys: string[] = [];
      const resolvedMats: THREE.MeshStandardMaterial[] = [];
      for (let i = 0; i < 6; i++) {
        const sub = rawMat[i] as THREE.MeshStandardMaterial;
        const pooled = getPooledExactMaterial(sub);
        resolvedKeys.push(pooled.key);
        resolvedMats.push(pooled.mat);
        if (!sub.userData?.shared) disposableTempMats.add(sub);
      }
      const arrKey = resolvedKeys.join('#');
      let sharedArr = staticMultiMatPool.get(arrKey);
      if (!sharedArr) {
        sharedArr = resolvedMats;
        staticMultiMatPool.set(arrKey, sharedArr);
      }
      const bKey = `arr|${arrKey}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
      let bucket = buckets.get(bKey);
      if (!bucket) {
        bucket = {
          mat: sharedArr,
          useInstanceColor: false,
          castShadow: mesh.castShadow,
          receiveShadow: mesh.receiveShadow,
          matrices: [],
          colors: [],
        };
        buckets.set(bKey, bucket);
      }
      bucket.matrices.push(mesh.matrixWorld.clone());
      toRemove.push(mesh);
      return;
    }

    if (!(rawMat instanceof THREE.MeshStandardMaterial)) return;
    if (mutableMats.has(rawMat)) return;

    const canColorInstance =
      !rawMat.map &&
      !rawMat.transparent &&
      rawMat.emissive.getHex() === 0 &&
      rawMat.side === THREE.FrontSide &&
      rawMat.depthWrite &&
      !rawMat.polygonOffset;

    if (canColorInstance) {
      const pooled = getPooledColorInstMaterial(rawMat.roughness, rawMat.metalness);
      const bKey = `${pooled.key}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
      let bucket = buckets.get(bKey);
      if (!bucket) {
        bucket = {
          mat: pooled.mat,
          useInstanceColor: true,
          castShadow: mesh.castShadow,
          receiveShadow: mesh.receiveShadow,
          matrices: [],
          colors: [],
        };
        buckets.set(bKey, bucket);
      }
      bucket.matrices.push(mesh.matrixWorld.clone());
      bucket.colors.push(rawMat.color.r, rawMat.color.g, rawMat.color.b);
      if (!rawMat.userData?.shared) disposableTempMats.add(rawMat);
      toRemove.push(mesh);
    } else {
      const pooled = getPooledExactMaterial(rawMat);
      const bKey = `${pooled.key}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
      let bucket = buckets.get(bKey);
      if (!bucket) {
        bucket = {
          mat: pooled.mat,
          useInstanceColor: false,
          castShadow: mesh.castShadow,
          receiveShadow: mesh.receiveShadow,
          matrices: [],
          colors: [],
        };
        buckets.set(bKey, bucket);
      }
      bucket.matrices.push(mesh.matrixWorld.clone());
      if (!rawMat.userData?.shared) disposableTempMats.add(rawMat);
      toRemove.push(mesh);
    }
  });

  // Remove absorbed static meshes and prune empty parent groups
  const checkedParents = new Set<THREE.Object3D>();
  for (let i = 0; i < toRemove.length; i++) {
    const m = toRemove[i];
    const p = m.parent;
    if (p) {
      p.remove(m);
      checkedParents.add(p);
    }
  }
  checkedParents.forEach((p) => {
    let cur: THREE.Object3D | null = p;
    while (cur && cur !== rootGroup && cur.children.length === 0 && !dynamicObjs.has(cur)) {
      const up: THREE.Object3D | null = cur.parent;
      if (up) up.remove(cur);
      cur = up;
    }
  });

  // Dispose temporary materials that were superseded by the global shared pool
  disposableTempMats.forEach((m) => {
    if (!mutableMats.has(m)) m.dispose();
  });

  // Emit batched InstancedMesh objects directly into rootGroup
  const tmpColor = new THREE.Color();
  buckets.forEach((bucket) => {
    const count = bucket.matrices.length;
    if (count === 0) return;
    const inst = new THREE.InstancedMesh(UNIT_BOX, bucket.mat, count);
    inst.castShadow = bucket.castShadow;
    inst.receiveShadow = bucket.receiveShadow;
    for (let i = 0; i < count; i++) {
      inst.setMatrixAt(i, bucket.matrices[i]);
      if (bucket.useInstanceColor) {
        tmpColor.setRGB(bucket.colors[i * 3], bucket.colors[i * 3 + 1], bucket.colors[i * 3 + 2]);
        inst.setColorAt(i, tmpColor);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    rootGroup.add(inst);
  });
}

