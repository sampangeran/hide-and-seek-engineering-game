import * as THREE from 'three';
import { TileType } from './types';

function makePixelCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx, size);
  return c;
}

function toBlockTexture(canvas: HTMLCanvasElement, maxAniso: number, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = Math.min(8, maxAniso);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface VoxelTextureSet {
  floorChem: THREE.CanvasTexture;
  floorAmmonia: THREE.CanvasTexture;
  floorFood: THREE.CanvasTexture;
  floorDairy: THREE.CanvasTexture;
  floorControl: THREE.CanvasTexture;
  floorScatter: THREE.CanvasTexture;
  floorCryo: THREE.CanvasTexture;
  floorVent: THREE.CanvasTexture;
  floorCipDry: THREE.CanvasTexture;
  floorCipWet: THREE.CanvasTexture;
  conveyor: THREE.CanvasTexture;
  wallSide: THREE.CanvasTexture;
  wallTop: THREE.CanvasTexture;
  barnWallSide: THREE.CanvasTexture;
  barnWallTop: THREE.CanvasTexture;
  grassTile: THREE.CanvasTexture;
  hayBaleSide: THREE.CanvasTexture;
  hayBaleTop: THREE.CanvasTexture;
  timberFence: THREE.CanvasTexture;
  electrolyzerSide: THREE.CanvasTexture;
  solarPanel: THREE.CanvasTexture;
  furnaceSide: THREE.CanvasTexture;
  reactorSide: THREE.CanvasTexture;
  reactorCore: THREE.CanvasTexture;
  columnSide: THREE.CanvasTexture;
  siloSide: THREE.CanvasTexture;
  chillerSide: THREE.CanvasTexture;
  chillerDoor: THREE.CanvasTexture;
  absorberSide: THREE.CanvasTexture;
  pumpBody: THREE.CanvasTexture;
  drumSide: THREE.CanvasTexture;
  mixerSide: THREE.CanvasTexture;
  crystallizerSide: THREE.CanvasTexture;
  controllerFront: THREE.CanvasTexture;
  instrumentDial: THREE.CanvasTexture;
  roadTile: THREE.CanvasTexture;
  assemblyFloor: THREE.CanvasTexture;
  pondShallow: THREE.CanvasTexture;
  pondDeep: THREE.CanvasTexture;
  catwalkGrate: THREE.CanvasTexture;
  stairTread: THREE.CanvasTexture;
  signHazard: THREE.CanvasTexture;
  signAssembly: THREE.CanvasTexture;
  bollardStripe: THREE.CanvasTexture;
  windSockStripe: THREE.CanvasTexture;
  yardGround: THREE.CanvasTexture;
  yardAmmonia: THREE.CanvasTexture;
  yardPetrochem: THREE.CanvasTexture;
  yardFood: THREE.CanvasTexture;
  yardNoodle: THREE.CanvasTexture;
  yardDairy: THREE.CanvasTexture;
  perimeterDarkSteel: THREE.CanvasTexture;
  perimeterCleanPanel: THREE.CanvasTexture;
  perimeterBrick: THREE.CanvasTexture;
  securityMesh: THREE.CanvasTexture;
  coffeeSackSide: THREE.CanvasTexture;
  coffeeBeansTop: THREE.CanvasTexture;
  barrelPalletSide: THREE.CanvasTexture;
  noodleCrateSide: THREE.CanvasTexture;
  tractorSide: THREE.CanvasTexture;
  previewUrls: Record<number, string>;
  upperPreviewUrls: Record<number, string>;
  dispose: () => void;
}

export function createVoxelTextures(maxAniso: number): VoxelTextureSet {
  const created: THREE.CanvasTexture[] = [];
  const reg = (c: HTMLCanvasElement, repeat = false) => {
    const t = toBlockTexture(c, maxAniso, repeat);
    created.push(t);
    return t;
  };

  // 1. Industrial Steel Concrete Floor (Chem)
  const cFloorChem = makePixelCanvas(16, (g) => {
    g.fillStyle = '#3b4856';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#313d49';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillStyle = '#4a5a6b';
    g.fillRect(1, 1, 14, 1);
    g.fillRect(1, 1, 1, 14);
    // Corner rivets & subtle texture noise
    g.fillStyle = '#252f3a';
    g.fillRect(2, 2, 1, 1);
    g.fillRect(13, 2, 1, 1);
    g.fillRect(2, 13, 1, 1);
    g.fillRect(13, 13, 1, 1);
    g.fillStyle = '#445363';
    g.fillRect(5, 6, 2, 1);
    g.fillRect(9, 10, 2, 1);
  });

  // 2. Hygienic Epoxy Floor (Food / Noodle)
  const cFloorFood = makePixelCanvas(16, (g) => {
    g.fillStyle = '#435c6e';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#354b5c';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(8, 0, 1, 16);
    g.fillRect(0, 8, 16, 1);
    g.fillStyle = '#536f84';
    g.fillRect(2, 2, 5, 1);
    g.fillRect(10, 10, 5, 1);
  });

  // 2b. Clean-Energy Bright Concrete Floor (Green Ammonia)
  const cFloorAmmonia = makePixelCanvas(16, (g) => {
    g.fillStyle = '#4d6169';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#3d5058';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillStyle = '#5f7680';
    g.fillRect(1, 1, 14, 1);
    g.fillRect(1, 1, 1, 14);
    // Clean emerald alignment corner ticks
    g.fillStyle = '#34d399';
    g.fillRect(2, 2, 1, 1);
    g.fillRect(13, 13, 1, 1);
    g.fillStyle = '#566c75';
    g.fillRect(5, 7, 3, 1);
    g.fillRect(9, 4, 2, 1);
  });

  // 2c. Sanitary Cream-Slate Dairy Floor (Dairy Factory)
  const cFloorDairy = makePixelCanvas(16, (g) => {
    g.fillStyle = '#6f7e85';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#5b6970';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(8, 0, 1, 16);
    g.fillRect(0, 8, 16, 1);
    g.fillStyle = '#85969e';
    g.fillRect(2, 2, 5, 2);
    g.fillRect(10, 10, 5, 2);
    g.fillStyle = '#99aab3';
    g.fillRect(3, 2, 2, 1);
    g.fillRect(11, 10, 2, 1);
  });

  // 3. Control Bay Spawn (1, 1)
  const cControl = makePixelCanvas(16, (g) => {
    g.fillStyle = '#333e4a';
    g.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 16; i += 2) {
      g.fillStyle = (i / 2) % 2 === 0 ? '#f5a623' : '#1b222a';
      g.fillRect(i, 0, 2, 2);
      g.fillRect(i, 14, 2, 2);
      g.fillRect(0, i, 2, 2);
      g.fillRect(14, i, 2, 2);
    }
    g.fillStyle = '#f5a623';
    g.fillRect(6, 6, 4, 4);
    g.fillStyle = '#1b222a';
    g.fillRect(7, 7, 2, 2);
  });

  // 4. Hider Scatter Zone (13-14, 13-14)
  const cScatter = makePixelCanvas(16, (g) => {
    g.fillStyle = '#2b473d';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#39e58c';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(15, 0, 1, 16);
    g.fillStyle = '#386354';
    g.fillRect(3, 3, 10, 10);
    g.fillStyle = '#39e58c';
    g.fillRect(7, 5, 2, 6);
    g.fillRect(5, 7, 6, 2);
  });

  // 5. Cryogenic Pipe Rack Frost Floor
  const cCryo = makePixelCanvas(16, (g) => {
    g.fillStyle = '#2d5c73';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#5ce1e6';
    g.fillRect(0, 3, 16, 3);
    g.fillRect(0, 10, 16, 3);
    g.fillStyle = '#c4f9ff';
    g.fillRect(0, 4, 16, 1);
    g.fillRect(0, 11, 16, 1);
    // Frost crystals
    g.fillStyle = '#ffffff';
    g.fillRect(3, 1, 2, 2);
    g.fillRect(11, 7, 2, 2);
    g.fillRect(5, 14, 2, 1);
    g.fillStyle = '#1d3c4d';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
  });

  // 6. Steam Vent Grate
  const cVent = makePixelCanvas(16, (g) => {
    g.fillStyle = '#374452';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#141a21';
    g.fillRect(2, 2, 12, 12);
    g.fillStyle = '#536678';
    for (let x = 3; x <= 12; x += 2) g.fillRect(x, 2, 1, 12);
    g.fillStyle = '#e88b2a';
    g.fillRect(6, 6, 4, 4);
    g.fillStyle = '#ffd07a';
    g.fillRect(7, 7, 2, 2);
  });

  // 7. CIP Washdown Dry & Wet Floor
  const cCipDry = makePixelCanvas(16, (g) => {
    g.fillStyle = '#3c5568';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#213340';
    g.fillRect(4, 4, 8, 8);
    g.fillStyle = '#5ce1e6';
    g.fillRect(5, 5, 6, 1);
    g.fillRect(5, 10, 6, 1);
    g.fillRect(7, 7, 2, 2);
  });

  const cCipWet = makePixelCanvas(16, (g) => {
    g.fillStyle = '#2e6f8c';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#5ce1e6';
    g.fillRect(2, 3, 5, 2);
    g.fillRect(9, 10, 5, 2);
    g.fillRect(4, 12, 4, 1);
    g.fillStyle = '#d4fdff';
    g.fillRect(3, 3, 2, 1);
    g.fillRect(10, 10, 3, 1);
  });

  // 8. Directional Conveyor Belt (scrolls along +V / +Z locally)
  const cConveyor = makePixelCanvas(16, (g) => {
    g.fillStyle = '#222a33';
    g.fillRect(0, 0, 16, 16);
    // Steel side rails
    g.fillStyle = '#5c7084';
    g.fillRect(0, 0, 2, 16);
    g.fillRect(14, 0, 2, 16);
    // Tread bars
    g.fillStyle = '#2d3742';
    g.fillRect(2, 0, 12, 1);
    g.fillRect(2, 8, 12, 1);
    // Hazard-amber directional chevrons pointing toward -Y (north/forward in UV)
    g.fillStyle = '#f5a623';
    const drawChevron = (cy: number) => {
      g.fillRect(7, cy, 2, 2);
      g.fillRect(5, cy + 1, 2, 2);
      g.fillRect(9, cy + 1, 2, 2);
      g.fillRect(3, cy + 2, 2, 2);
      g.fillRect(11, cy + 2, 2, 2);
    };
    drawChevron(2);
    drawChevron(10);
  });

  // 9. Industrial Steel Bulkhead Wall
  const cWallSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#53677a';
    g.fillRect(0, 0, 16, 16);
    // Corrugated vertical ribs
    for (let x = 0; x < 16; x += 4) {
      g.fillStyle = '#405161';
      g.fillRect(x, 0, 1, 13);
      g.fillStyle = '#6b8299';
      g.fillRect(x + 1, 0, 1, 13);
    }
    // Hazard black/amber base stripe
    for (let x = 0; x < 16; x += 2) {
      g.fillStyle = (x / 2) % 2 === 0 ? '#f5a623' : '#1b222a';
      g.fillRect(x, 13, 2, 3);
    }
    // Top trim
    g.fillStyle = '#303f4d';
    g.fillRect(0, 0, 16, 2);
  });

  const cWallTop = makePixelCanvas(16, (g) => {
    g.fillStyle = '#637a90';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#465869';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(15, 0, 1, 16);
    g.fillStyle = '#849eb8';
    g.fillRect(2, 2, 2, 2);
    g.fillRect(12, 2, 2, 2);
    g.fillRect(2, 12, 2, 2);
    g.fillRect(12, 12, 2, 2);
  });

  // 10. Exothermic Reactor Steel + Glowing Core
  const cReactorSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#4f6275';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#334252';
    g.fillRect(0, 0, 16, 2);
    g.fillRect(0, 14, 16, 2);
    // Bolted steel seams
    g.fillStyle = '#73899e';
    g.fillRect(2, 3, 12, 1);
    g.fillRect(2, 12, 12, 1);
    // Glowing exothermic viewport slit
    g.fillStyle = '#c94c0e';
    g.fillRect(2, 5, 12, 6);
    g.fillStyle = '#ff9d2e';
    g.fillRect(3, 6, 10, 4);
    g.fillStyle = '#ffe699';
    g.fillRect(5, 7, 6, 2);
  });

  const cReactorCore = makePixelCanvas(16, (g) => {
    g.fillStyle = '#e86815';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#ffb338';
    g.fillRect(2, 2, 12, 12);
    g.fillStyle = '#fff0ad';
    g.fillRect(5, 5, 6, 6);
  });

  // 11. Distillation Column Fractionation Tower
  const cColumnSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#758b9e';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#9ab0c4';
    g.fillRect(2, 0, 4, 16);
    g.fillStyle = '#53677a';
    g.fillRect(12, 0, 4, 16);
    // Horizontal tray flanges
    g.fillStyle = '#2d3a47';
    g.fillRect(0, 3, 16, 2);
    g.fillRect(0, 11, 16, 2);
    g.fillStyle = '#c2d6e8';
    g.fillRect(0, 5, 16, 1);
    g.fillRect(0, 13, 16, 1);
  });

  // 12. Sanitary Pasteurizer / Silo
  const cSiloSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#9bb0c2';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#c5d7e8';
    g.fillRect(3, 0, 4, 16);
    g.fillStyle = '#6f8599';
    g.fillRect(12, 0, 4, 16);
    // Sanitary bands
    g.fillStyle = '#3f5366';
    g.fillRect(0, 2, 16, 1);
    g.fillRect(0, 13, 16, 1);
    // Green hatch seal accent
    g.fillStyle = '#2a3d4f';
    g.fillRect(5, 6, 6, 6);
    g.fillStyle = '#39e58c';
    g.fillRect(9, 8, 1, 2);
  });

  // 13. Blast Chiller Panels & Frost Door
  const cChillerSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#7591a8';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#9cb7cc';
    g.fillRect(1, 1, 14, 14);
    g.fillStyle = '#4e687d';
    g.fillRect(3, 3, 10, 2);
    g.fillRect(3, 7, 10, 2);
    g.fillRect(3, 11, 10, 2);
  });

  const cChillerDoor = makePixelCanvas(16, (g) => {
    g.fillStyle = '#89a7bf';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#5ce1e6';
    g.fillRect(2, 2, 12, 12);
    g.fillStyle = '#2d4b5e';
    g.fillRect(3, 3, 10, 10);
    // Frost rim + heavy handle
    g.fillStyle = '#d4fbff';
    g.fillRect(3, 3, 10, 1);
    g.fillRect(10, 6, 2, 5);
  });

  // 14. Outdoor Industrial Yard Gravel/Concrete Apron
  const cYard = makePixelCanvas(16, (g) => {
    g.fillStyle = '#5b6873';
    g.fillRect(0, 0, 16, 16);
    const specks = [
      [1, 2, '#697782'], [6, 4, '#4e5a63'], [11, 3, '#72808c'],
      [3, 9, '#4c5861'], [9, 11, '#6d7b87'], [14, 13, '#4e5a63'],
      [2, 14, '#707e8a'], [12, 7, '#505c66'], [7, 13, '#677580'],
    ] as const;
    for (const [x, y, col] of specks) {
      g.fillStyle = col;
      g.fillRect(x, y, 2, 2);
    }
    g.fillStyle = '#4f5b66';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 0, 1, 16);
  });

  // 15. Valve Icon preview
  const cValveIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#283542';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#6d8499';
    g.fillRect(6, 7, 4, 8);
    g.fillStyle = '#39e58c';
    g.fillRect(3, 3, 10, 2);
    g.fillRect(3, 9, 10, 2);
    g.fillRect(3, 3, 2, 8);
    g.fillRect(11, 3, 2, 8);
    g.fillStyle = '#b8ffdb';
    g.fillRect(7, 4, 2, 6);
    g.fillRect(4, 6, 8, 2);
  });

  // 16. Tall Amine Absorber Column (teal-slate packed tower + sight glass)
  const cAbsorberSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#3d636e';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#53828f';
    g.fillRect(2, 0, 4, 16);
    g.fillStyle = '#28454d';
    g.fillRect(12, 0, 4, 16);
    // Packing bed flanges
    g.fillStyle = '#1d3138';
    g.fillRect(0, 3, 16, 2);
    g.fillRect(0, 11, 16, 2);
    // Glowing amine level sight-glass slot
    g.fillStyle = '#15252b';
    g.fillRect(7, 5, 3, 6);
    g.fillStyle = '#4ee8d8';
    g.fillRect(8, 6, 1, 4);
  });

  // 17. Centrifugal Process Pump Skid
  const cPumpBody = makePixelCanvas(16, (g) => {
    g.fillStyle = '#2a5a78';
    g.fillRect(0, 0, 16, 16);
    // Motor cooling ribs
    for (let y = 2; y <= 12; y += 2) {
      g.fillStyle = '#1b3e54';
      g.fillRect(1, y, 14, 1);
      g.fillStyle = '#4786ab';
      g.fillRect(2, y + 1, 12, 1);
    }
    // Caution nameplate & flange bolt accents
    g.fillStyle = '#f5a623';
    g.fillRect(5, 6, 6, 3);
    g.fillStyle = '#141c24';
    g.fillRect(6, 7, 4, 1);
  });

  // 18. Horizontal Knockout / Separator Drum
  const cDrumSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#6c7c8c';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#8fa1b3';
    g.fillRect(0, 2, 16, 4);
    g.fillStyle = '#4a5866';
    g.fillRect(0, 11, 16, 5);
    // Riveted weld bands
    g.fillStyle = '#2c3742';
    g.fillRect(3, 0, 1, 16);
    g.fillRect(12, 0, 1, 16);
    // Amber manway ring
    g.fillStyle = '#252f38';
    g.fillRect(6, 5, 4, 6);
    g.fillStyle = '#f5a623';
    g.fillRect(7, 7, 2, 2);
  });

  // 19. Tall Instant-Coffee Agitator Mixer (brushed stainless + coffee bronze bands)
  const cMixerSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#a4b3bf';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#cedbe6';
    g.fillRect(3, 0, 4, 16);
    g.fillStyle = '#738391';
    g.fillRect(12, 0, 4, 16);
    // Roasted coffee-bronze thermal jacket bands
    g.fillStyle = '#8c5327';
    g.fillRect(0, 2, 16, 3);
    g.fillRect(0, 11, 16, 3);
    g.fillStyle = '#c98040';
    g.fillRect(2, 3, 12, 1);
    g.fillRect(2, 12, 12, 1);
  });

  // 20. Freeze-Concentration Coffee Crystallizer
  const cCrystallizerSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#6b94ad';
    g.fillRect(0, 0, 16, 16);
    // Helical frost jacket ribs
    g.fillStyle = '#b9f3ff';
    g.fillRect(0, 2, 16, 2);
    g.fillRect(0, 12, 16, 2);
    // Central icy-coffee crystal growth sight window
    g.fillStyle = '#264152';
    g.fillRect(2, 5, 12, 6);
    g.fillStyle = '#5ce1e6';
    g.fillRect(3, 6, 10, 4);
    g.fillStyle = '#f0b265';
    g.fillRect(4, 7, 3, 2);
    g.fillRect(9, 7, 3, 2);
    g.fillStyle = '#ffffff';
    g.fillRect(7, 6, 2, 2);
  });

  // 21. PLC / DCS Field Controller SCADA Cabinet Face
  const cControllerFront = makePixelCanvas(16, (g) => {
    g.fillStyle = '#283440';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#3b4c5c';
    g.fillRect(1, 1, 14, 14);
    // Glowing SCADA PID Screen
    g.fillStyle = '#0d1f1c';
    g.fillRect(2, 2, 12, 7);
    g.fillStyle = '#39e58c';
    g.fillRect(3, 6, 2, 1);
    g.fillRect(5, 5, 2, 1);
    g.fillRect(7, 4, 2, 2);
    g.fillRect(9, 5, 2, 1);
    g.fillRect(11, 3, 2, 2);
    g.fillStyle = '#5ce1e6';
    g.fillRect(3, 3, 4, 1);
    // Status LEDs & Red E-Stop button
    g.fillStyle = '#39e58c';
    g.fillRect(3, 11, 2, 2);
    g.fillStyle = '#f5a623';
    g.fillRect(6, 11, 2, 2);
    g.fillStyle = '#ff4d4f';
    g.fillRect(10, 11, 3, 3);
  });

  // 22. P&ID Analog Pressure Gauge Dial & Transmitter Face
  const cInstrumentDial = makePixelCanvas(16, (g) => {
    g.fillStyle = '#303e4d';
    g.fillRect(0, 0, 16, 16);
    // Brass bezel
    g.fillStyle = '#d9a441';
    g.fillRect(2, 2, 12, 12);
    // White dial face
    g.fillStyle = '#eef4f8';
    g.fillRect(3, 3, 10, 10);
    // Scale ticks & red high-pressure arc
    g.fillStyle = '#25313d';
    g.fillRect(4, 5, 1, 2);
    g.fillRect(7, 4, 2, 1);
    g.fillStyle = '#ff4d4f';
    g.fillRect(10, 4, 2, 3);
    // Gauge needle
    g.fillStyle = '#141a21';
    g.fillRect(7, 7, 2, 2);
    g.fillRect(8, 6, 2, 1);
    g.fillRect(9, 5, 2, 1);
  });

  // 23. Overhead Pipe Bridge Preview Icon
  const cPipeBridgeIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#24303c';
    g.fillRect(0, 0, 16, 16);
    // Twin steel portal stanchions
    g.fillStyle = '#5f7487';
    g.fillRect(1, 2, 2, 13);
    g.fillRect(13, 2, 2, 13);
    g.fillRect(1, 8, 14, 2);
    // 3 Color-coded P&ID overhead process headers
    g.fillStyle = '#f5c238'; // gas yellow
    g.fillRect(0, 2, 16, 2);
    g.fillStyle = '#e67829'; // hot process amber
    g.fillRect(0, 5, 16, 2);
    g.fillStyle = '#5ce1e6'; // cooling/cryo cyan
    g.fillRect(0, 11, 16, 2);
  });

  // 24. Industrial Asphalt Road Tile
  const cRoad = makePixelCanvas(16, (g) => {
    g.fillStyle = '#2c333b';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#252b32';
    g.fillRect(2, 3, 2, 1);
    g.fillRect(11, 11, 2, 1);
    g.fillStyle = '#363f48';
    g.fillRect(6, 1, 2, 1);
    g.fillRect(13, 6, 1, 2);
    // Crisp white/amber traffic edge ticks
    g.fillStyle = '#d4dde6';
    g.fillRect(0, 0, 16, 1);
    g.fillStyle = '#f5a623';
    g.fillRect(5, 7, 6, 2);
  });

  // 25. Emergency Assembly Point Plaza Concrete (Green HSE safety striping + white muster cross)
  const cAssemblyFloor = makePixelCanvas(16, (g) => {
    g.fillStyle = '#2d5942';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#39e58c';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(15, 0, 1, 16);
    g.fillStyle = '#244735';
    g.fillRect(2, 2, 12, 12);
    // Subtle white muster arrows pointing inward
    g.fillStyle = '#e8fff2';
    g.fillRect(7, 4, 2, 8);
    g.fillRect(4, 7, 8, 2);
  });

  // 26. Retention / Cooling Pond — Shallow Bank & Deep Basin
  const cPondShallow = makePixelCanvas(16, (g) => {
    g.fillStyle = '#278da1';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#3cb7cc';
    g.fillRect(1, 2, 6, 2);
    g.fillRect(8, 10, 6, 2);
    g.fillStyle = '#9af0f7';
    g.fillRect(2, 2, 3, 1);
    g.fillRect(10, 10, 3, 1);
    g.fillStyle = '#1f6c7d';
    g.fillRect(0, 14, 16, 2);
  });

  const cPondDeep = makePixelCanvas(16, (g) => {
    g.fillStyle = '#144c6b';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#1b648a';
    g.fillRect(2, 3, 5, 2);
    g.fillRect(9, 11, 5, 2);
    g.fillStyle = '#3a90b8';
    g.fillRect(3, 3, 2, 1);
    g.fillRect(10, 11, 2, 1);
    g.fillStyle = '#0e364d';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 0, 1, 16);
  });

  // 27. Elevated Steel Catwalk Grating (Floor 1)
  const cCatwalkGrate = makePixelCanvas(16, (g) => {
    g.fillStyle = '#3d4c59';
    g.fillRect(0, 0, 16, 16);
    // Diamond grating perforations
    g.fillStyle = '#1c242c';
    for (let y = 2; y < 14; y += 3) {
      for (let x = 2; x < 14; x += 3) {
        g.fillRect(x, y, 2, 2);
      }
    }
    // Yellow safety toe-board perimeter line
    g.fillStyle = '#f5b82e';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(15, 0, 1, 16);
  });

  // 28. Industrial Stair Tread (checkered steel + yellow anti-slip nosing)
  const cStairTread = makePixelCanvas(16, (g) => {
    g.fillStyle = '#485969';
    g.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y += 4) {
      g.fillStyle = '#25303b';
      g.fillRect(0, y, 16, 1);
      g.fillStyle = '#f5b82e';
      g.fillRect(1, y + 1, 14, 1);
      g.fillStyle = '#62768a';
      g.fillRect(1, y + 2, 14, 2);
    }
  });

  // 29. Crisp High-Contrast Hazard Warning Sign (64x64 procedural canvas sign)
  const cSignHazard = makePixelCanvas(64, (g) => {
    g.fillStyle = '#f5b81d';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#151a21';
    g.lineWidth = 4;
    g.strokeRect(3, 3, 58, 58);
    // Black top banner
    g.fillStyle = '#151a21';
    g.fillRect(4, 4, 56, 14);
    g.fillStyle = '#f5b81d';
    g.font = 'bold 10px monospace';
    g.textAlign = 'center';
    g.fillText('CAUTION', 32, 14);
    // Warning triangle
    g.fillStyle = '#151a21';
    g.beginPath();
    g.moveTo(32, 22);
    g.lineTo(50, 54);
    g.lineTo(14, 54);
    g.closePath();
    g.fill();
    g.fillStyle = '#f5b81d';
    g.beginPath();
    g.moveTo(32, 28);
    g.lineTo(44, 50);
    g.lineTo(20, 50);
    g.closePath();
    g.fill();
    // Exclamation mark
    g.fillStyle = '#151a21';
    g.fillRect(30, 34, 4, 9);
    g.fillRect(30, 45, 4, 4);
  });

  // 30. ISO 7010 Green Emergency Assembly Point Sign (64x64 procedural canvas sign)
  const cSignAssembly = makePixelCanvas(64, (g) => {
    g.fillStyle = '#157a43';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.strokeRect(3, 3, 58, 58);
    g.fillStyle = '#ffffff';
    // 4 inward corner arrows
    const drawCornerArrow = (cx: number, cy: number, dx: number, dy: number) => {
      g.fillRect(cx, cy, 4, 4);
      g.fillRect(cx + dx * 4, cy + dy * 4, 4, 4);
      g.fillRect(cx + dx * 8, cy + dy * 8, 5, 5);
    };
    drawCornerArrow(9, 9, 1, 1);
    drawCornerArrow(51, 9, -1, 1);
    drawCornerArrow(9, 43, 1, -1);
    drawCornerArrow(51, 43, -1, -1);
    // 3 stylized muster figures in center
    g.fillRect(29, 22, 6, 6);
    g.fillRect(28, 29, 8, 13);
    g.fillRect(20, 25, 5, 5);
    g.fillRect(19, 31, 6, 11);
    g.fillRect(39, 25, 5, 5);
    g.fillRect(39, 31, 6, 11);
    // Label bar
    g.fillStyle = '#0e522d';
    g.fillRect(5, 48, 54, 11);
    g.fillStyle = '#ffffff';
    g.font = 'bold 8px monospace';
    g.textAlign = 'center';
    g.fillText('ASSEMBLY', 32, 56);
  });

  // 31. Yellow/Black Safety Bollard Stripes
  const cBollardStripe = makePixelCanvas(16, (g) => {
    g.fillStyle = '#f5b81d';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#161c24';
    g.fillRect(0, 2, 16, 3);
    g.fillRect(0, 9, 16, 3);
  });

  // 32. Orange/White Refinery Wind Sock Fabric
  const cWindSockStripe = makePixelCanvas(16, (g) => {
    g.fillStyle = '#ff6a1a';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#f5f8fa';
    g.fillRect(4, 0, 4, 16);
    g.fillRect(11, 0, 3, 16);
  });

  // Preview icons for remaining accessories & Floor 1 tools
  const cShowerIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#1d2b36';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#39e58c';
    g.fillRect(7, 2, 2, 13);
    g.fillRect(3, 2, 10, 2);
    g.fillStyle = '#f5b81d';
    g.fillRect(4, 4, 4, 2);
    g.fillStyle = '#5ce1e6';
    g.fillRect(10, 8, 4, 3);
  });

  const cHydrantIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#1e2833';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#d93232';
    g.fillRect(5, 4, 6, 10);
    g.fillRect(3, 7, 10, 3);
    g.fillStyle = '#ff7070';
    g.fillRect(6, 2, 4, 2);
    g.fillStyle = '#cfd9e3';
    g.fillRect(6, 8, 4, 2);
  });

  const cLightIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#1b242e';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#7b8fa3';
    g.fillRect(7, 4, 2, 11);
    g.fillStyle = '#fff1b8';
    g.fillRect(3, 2, 10, 3);
  });

  const cPlatformOpenIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#3a4957';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#1c242c';
    for (let y = 2; y < 14; y += 3) {
      for (let x = 2; x < 14; x += 3) g.fillRect(x, y, 2, 2);
    }
    // Dashed cyan open jump-down arrow
    g.fillStyle = '#5ce1e6';
    g.fillRect(7, 3, 2, 8);
    g.fillRect(5, 9, 6, 2);
    g.fillRect(6, 11, 4, 2);
  });

  // 33. Sunlit Meadow Farm Pasture Grass (Dairy Farm)
  const cGrass = makePixelCanvas(16, (g) => {
    g.fillStyle = '#4e9143';
    g.fillRect(0, 0, 16, 16);
    const blades = [
      [1, 2, '#62ab52'], [5, 1, '#3e7834'], [10, 3, '#6db85a'],
      [3, 7, '#3f7a35'], [8, 6, '#5ea64e'], [13, 8, '#3b7331'],
      [2, 12, '#6db85a'], [7, 11, '#44823a'], [12, 13, '#62ab52'],
      [14, 2, '#5ca34d'], [6, 14, '#76c261'], [11, 9, '#44823a'],
    ] as const;
    for (const [x, y, col] of blades) {
      g.fillStyle = col;
      g.fillRect(x, y, 2, 2);
    }
    // Tiny clover wildflowers
    g.fillStyle = '#eef5c4';
    g.fillRect(4, 5, 1, 1);
    g.fillRect(12, 11, 1, 1);
  });

  // 34. Rustic Timber Pasture Fence
  const cTimberFence = makePixelCanvas(16, (g) => {
    g.fillStyle = '#8a5d3b';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#6b4528';
    for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 16, 1);
    g.fillStyle = '#a8754c';
    g.fillRect(0, 1, 16, 1);
    g.fillRect(0, 9, 16, 1);
    g.fillStyle = '#52331c';
    g.fillRect(3, 0, 1, 16);
    g.fillRect(11, 0, 1, 16);
  });

  const cFenceIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#3f7835';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#8a5d3b';
    g.fillRect(2, 2, 3, 12);
    g.fillRect(11, 2, 3, 12);
    g.fillStyle = '#a8754c';
    g.fillRect(0, 4, 16, 3);
    g.fillRect(0, 10, 16, 3);
    g.fillStyle = '#5c3a20';
    g.fillRect(3, 5, 1, 1);
    g.fillRect(12, 5, 1, 1);
    g.fillRect(3, 11, 1, 1);
    g.fillRect(12, 11, 1, 1);
  });

  // 35. Golden Stacked Farm Hay Bale
  const cHaySide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#d9a538';
    g.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y += 2) {
      g.fillStyle = y % 4 === 0 ? '#e8bd54' : '#bd8a24';
      g.fillRect(0, y, 16, 1);
    }
    // Twine binding bands
    g.fillStyle = '#9e3b24';
    g.fillRect(3, 0, 2, 16);
    g.fillRect(11, 0, 2, 16);
    g.fillStyle = '#f5d47a';
    g.fillRect(6, 3, 3, 1);
    g.fillRect(7, 11, 3, 1);
  });

  const cHayTop = makePixelCanvas(16, (g) => {
    g.fillStyle = '#e0af42';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#c49129';
    for (let x = 1; x < 16; x += 3) g.fillRect(x, 0, 1, 16);
    g.fillStyle = '#9e3b24';
    g.fillRect(3, 0, 2, 16);
    g.fillRect(11, 0, 2, 16);
  });

  // 36. Green Hydrogen PEM Electrolyzer & Solar Module
  const cElectrolyzer = makePixelCanvas(16, (g) => {
    g.fillStyle = '#d9e5eb';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#9cb3bf';
    g.fillRect(0, 0, 16, 2);
    g.fillRect(0, 14, 16, 2);
    // PEM stack cell louvers
    g.fillStyle = '#2d454f';
    for (let y = 3; y <= 11; y += 2) g.fillRect(2, y, 12, 1);
    // Glowing green-hydrogen status bar
    g.fillStyle = '#14532d';
    g.fillRect(3, 6, 10, 4);
    g.fillStyle = '#34d399';
    g.fillRect(4, 7, 5, 2);
    g.fillStyle = '#22d3ee';
    g.fillRect(10, 7, 2, 2);
  });

  const cSolarPanel = makePixelCanvas(16, (g) => {
    g.fillStyle = '#1b3d6e';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#295da3';
    g.fillRect(1, 1, 6, 6);
    g.fillRect(9, 1, 6, 6);
    g.fillRect(1, 9, 6, 6);
    g.fillRect(9, 9, 6, 6);
    // Silver photovoltaic grid lines
    g.fillStyle = '#9ec5e6';
    g.fillRect(7, 0, 2, 16);
    g.fillRect(0, 7, 16, 2);
    g.fillStyle = '#6cb4ee';
    g.fillRect(2, 2, 2, 1);
    g.fillRect(10, 10, 2, 1);
  });

  // 37. Petrochemical Steam Cracker / Noodle Fryer Thermal Furnace
  const cFurnace = makePixelCanvas(16, (g) => {
    g.fillStyle = '#474f57';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#2b3138';
    g.fillRect(0, 0, 16, 2);
    g.fillRect(0, 14, 16, 2);
    g.fillRect(0, 0, 2, 16);
    g.fillRect(14, 0, 2, 16);
    // Refractory firebox grate with glowing amber embers
    g.fillStyle = '#9e2a0e';
    g.fillRect(3, 5, 10, 7);
    g.fillStyle = '#f26b1d';
    g.fillRect(4, 6, 8, 5);
    g.fillStyle = '#ffd04d';
    g.fillRect(5, 7, 6, 3);
    // Iron firebox vertical bars
    g.fillStyle = '#262b30';
    g.fillRect(6, 5, 1, 7);
    g.fillRect(9, 5, 1, 7);
  });

  // 38. Classic Red Timber Dairy Barn Wall with White Trim
  const cBarnWallSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#a8322d';
    g.fillRect(0, 0, 16, 16);
    for (let x = 0; x < 16; x += 3) {
      g.fillStyle = '#872420';
      g.fillRect(x, 0, 1, 14);
      g.fillStyle = '#c4423b';
      g.fillRect(x + 1, 0, 1, 14);
    }
    // White farmhouse trim top & bottom sill
    g.fillStyle = '#eef3f5';
    g.fillRect(0, 0, 16, 2);
    g.fillRect(0, 14, 16, 2);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(15, 0, 1, 16);
  });

  const cBarnWallTop = makePixelCanvas(16, (g) => {
    g.fillStyle = '#6b4735';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#523425';
    for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 16, 1);
    g.fillStyle = '#eef3f5';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
  });

  // 38b. New Themed Facility Accessories (Coffee Sacks, Roaster, Wind Turbine, Columns 5F/10F, Flare, Barrels, Wellhead, Noodle Crate, Spice Hopper, Milk Churn, Tractor)
  const cCoffeeSackSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#a88356';
    g.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y += 2) {
      for (let x = 0; x < 16; x += 2) {
        g.fillStyle = (x + y) % 4 === 0 ? '#bd9666' : '#8f6c42';
        g.fillRect(x, y, 1, 1);
      }
    }
    // Red-brown burlap stripe + roasted coffee bean emblem
    g.fillStyle = '#733822';
    g.fillRect(0, 2, 16, 2);
    g.fillRect(0, 12, 16, 2);
    g.fillStyle = '#472617';
    g.fillRect(6, 5, 4, 6);
    g.fillStyle = '#d4aa78';
    g.fillRect(7, 6, 1, 4);
  });

  const cCoffeeBeansTop = makePixelCanvas(16, (g) => {
    g.fillStyle = '#422212';
    g.fillRect(0, 0, 16, 16);
    const beans = [
      [1, 1], [5, 2], [10, 1], [13, 3],
      [2, 5], [7, 6], [11, 6], [4, 9],
      [9, 10], [13, 10], [1, 12], [6, 13], [11, 13],
    ];
    for (const [bx, by] of beans) {
      g.fillStyle = '#6b3a1e';
      g.fillRect(bx, by, 3, 2);
      g.fillStyle = '#291208';
      g.fillRect(bx + 1, by, 1, 2);
    }
  });

  const cRoasterIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#242d36';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#b86c32';
    g.fillRect(2, 5, 12, 8);
    g.fillStyle = '#4f2814';
    g.fillRect(3, 4, 10, 4);
    g.fillStyle = '#7a4222';
    g.fillRect(4, 5, 3, 2);
    g.fillRect(9, 5, 3, 2);
    g.fillStyle = '#e0a24b';
    g.fillRect(7, 2, 2, 5);
    g.fillRect(4, 3, 8, 1);
  });

  const cTurbineIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#2d7fb8';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#4e9143';
    g.fillRect(0, 13, 16, 3);
    g.fillStyle = '#eef4f7';
    g.fillRect(7, 6, 2, 9);
    // 3 rotor blades
    g.fillRect(7, 1, 2, 5);
    g.fillRect(2, 7, 5, 2);
    g.fillRect(9, 8, 5, 2);
    g.fillStyle = '#34d399';
    g.fillRect(7, 5, 2, 2);
  });

  const cColumn5fIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#1f2b36';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#8aa1b5';
    g.fillRect(6, 2, 4, 13);
    // 5 amber catwalk decks
    g.fillStyle = '#f5b82e';
    for (let y = 3; y <= 13; y += 2) {
      g.fillRect(2, y, 12, 1);
    }
    g.fillStyle = '#ff4d4f';
    g.fillRect(7, 1, 2, 1);
  });

  const cColumn10fIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#17212b';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#a3bdd1';
    g.fillRect(6, 1, 4, 15);
    // Dense cyan + amber catwalk tiers
    for (let y = 2; y <= 14; y += 2) {
      g.fillStyle = y % 4 === 0 ? '#5ce1e6' : '#f5b82e';
      g.fillRect(1, y, 14, 1);
    }
    g.fillStyle = '#ff4d4f';
    g.fillRect(7, 0, 2, 1);
  });

  const cFlareIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#1d222b';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#627382';
    g.fillRect(7, 6, 2, 9);
    g.fillRect(4, 13, 8, 2);
    // Flickering combustion flame
    g.fillStyle = '#ff5912';
    g.fillRect(5, 2, 6, 4);
    g.fillStyle = '#ffbf2e';
    g.fillRect(6, 1, 4, 4);
    g.fillStyle = '#fff3ad';
    g.fillRect(7, 3, 2, 2);
  });

  const cBarrelPalletSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#245d8c';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#387cb3';
    g.fillRect(2, 0, 4, 16);
    g.fillStyle = '#194266';
    g.fillRect(12, 0, 4, 16);
    // Corrugated steel drum ribs & yellow hazard band
    g.fillStyle = '#142c42';
    g.fillRect(0, 4, 16, 1);
    g.fillRect(0, 11, 16, 1);
    g.fillStyle = '#f5b81d';
    g.fillRect(0, 6, 16, 4);
    g.fillStyle = '#1b222a';
    g.fillRect(6, 7, 4, 2);
  });

  const cWellheadIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#222d38';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#c9342c';
    g.fillRect(6, 3, 4, 11);
    g.fillRect(2, 6, 12, 3);
    g.fillStyle = '#f5b82e';
    g.fillRect(1, 5, 2, 5);
    g.fillRect(13, 5, 2, 5);
    g.fillStyle = '#eef4f8';
    g.fillRect(6, 1, 4, 3);
  });

  const cNoodleCrateSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#c99b63';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#a67b46';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(15, 0, 1, 16);
    // Bright ramen red/gold shipping label
    g.fillStyle = '#d9322c';
    g.fillRect(2, 3, 12, 9);
    g.fillStyle = '#ffd04d';
    g.fillRect(4, 5, 8, 5);
    g.fillStyle = '#ffffff';
    g.fillRect(5, 7, 6, 2);
  });

  const cSpiceHopperIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#243340';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#f28c28';
    g.fillRect(3, 3, 10, 3);
    g.fillStyle = '#b4c6d4';
    g.fillRect(2, 5, 12, 4);
    g.fillRect(4, 9, 8, 3);
    g.fillRect(6, 12, 4, 2);
    g.fillStyle = '#536778';
    g.fillRect(3, 9, 1, 6);
    g.fillRect(12, 9, 1, 6);
  });

  const cMilkChurnIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#3f6e49';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#d8e3eb';
    g.fillRect(4, 5, 8, 9);
    g.fillRect(5, 3, 6, 2);
    g.fillStyle = '#ffffff';
    g.fillRect(5, 6, 2, 7);
    g.fillStyle = '#d4a244';
    g.fillRect(3, 6, 1, 3);
    g.fillRect(12, 6, 1, 3);
  });

  const cTractorSide = makePixelCanvas(16, (g) => {
    g.fillStyle = '#c92e28';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#a3211c';
    g.fillRect(0, 0, 16, 2);
    g.fillRect(0, 14, 16, 2);
    // Yellow stripe + engine grille louvers
    g.fillStyle = '#f5c22e';
    g.fillRect(0, 7, 16, 2);
    g.fillStyle = '#24292e';
    for (let x = 2; x <= 12; x += 2) {
      g.fillRect(x, 3, 1, 3);
      g.fillRect(x, 10, 1, 3);
    }
  });

  const cTractorIcon = makePixelCanvas(16, (g) => {
    g.fillStyle = '#4e9143';
    g.fillRect(0, 0, 16, 16);
    // Red hood & cab
    g.fillStyle = '#c92e28';
    g.fillRect(2, 6, 8, 5);
    g.fillRect(8, 3, 5, 8);
    g.fillStyle = '#f5c22e';
    g.fillRect(2, 8, 11, 1);
    // Big rear wheel & small front wheel
    g.fillStyle = '#1d2228';
    g.fillRect(9, 9, 5, 5);
    g.fillRect(2, 10, 4, 4);
    g.fillStyle = '#f5c22e';
    g.fillRect(11, 11, 2, 2);
    g.fillRect(3, 11, 2, 2);
  });

  const previewUrls: Record<number, string> = {
    [TileType.FLOOR]: cFloorChem.toDataURL(),
    [TileType.WALL]: cWallSide.toDataURL(),
    [TileType.REACTOR]: cReactorSide.toDataURL(),
    [TileType.CRYO_RACK]: cCryo.toDataURL(),
    [TileType.COLUMN]: cColumnSide.toDataURL(),
    [TileType.STEAM_VENT]: cVent.toDataURL(),
    [TileType.VALVE]: cValveIcon.toDataURL(),
    [TileType.CONVEYOR]: cConveyor.toDataURL(),
    [TileType.CIP_ZONE]: cCipWet.toDataURL(),
    [TileType.CHILLER]: cChillerDoor.toDataURL(),
    [TileType.SILO]: cSiloSide.toDataURL(),
    [TileType.ABSORBER]: cAbsorberSide.toDataURL(),
    [TileType.PUMP]: cPumpBody.toDataURL(),
    [TileType.DRUM]: cDrumSide.toDataURL(),
    [TileType.MIXER]: cMixerSide.toDataURL(),
    [TileType.CRYSTALLIZER]: cCrystallizerSide.toDataURL(),
    [TileType.PIPE_BRIDGE]: cPipeBridgeIcon.toDataURL(),
    [TileType.CONTROLLER]: cControllerFront.toDataURL(),
    [TileType.INSTRUMENT]: cInstrumentDial.toDataURL(),
    [TileType.ROAD]: cRoad.toDataURL(),
    [TileType.ASSEMBLY_ZONE]: cAssemblyFloor.toDataURL(),
    [TileType.POND_SHALLOW]: cPondShallow.toDataURL(),
    [TileType.POND_DEEP]: cPondDeep.toDataURL(),
    [TileType.STAIR]: cStairTread.toDataURL(),
    [TileType.SIGN_HAZARD]: cSignHazard.toDataURL(),
    [TileType.SIGN_ASSEMBLY]: cSignAssembly.toDataURL(),
    [TileType.SAFETY_SHOWER]: cShowerIcon.toDataURL(),
    [TileType.FIRE_HYDRANT]: cHydrantIcon.toDataURL(),
    [TileType.WIND_SOCK]: cWindSockStripe.toDataURL(),
    [TileType.BOLLARD]: cBollardStripe.toDataURL(),
    [TileType.LIGHT_POST]: cLightIcon.toDataURL(),
    [TileType.GRASS]: cGrass.toDataURL(),
    [TileType.FENCE]: cFenceIcon.toDataURL(),
    [TileType.HAY_BALE]: cHaySide.toDataURL(),
    [TileType.ELECTROLYZER]: cElectrolyzer.toDataURL(),
    [TileType.FURNACE]: cFurnace.toDataURL(),
    [TileType.BARN_WALL]: cBarnWallSide.toDataURL(),
    [TileType.COFFEE_SACK]: cCoffeeSackSide.toDataURL(),
    [TileType.ROASTER_TRAY]: cRoasterIcon.toDataURL(),
    [TileType.WIND_TURBINE]: cTurbineIcon.toDataURL(),
    [TileType.SOLAR_PANEL]: cSolarPanel.toDataURL(),
    [TileType.COLUMN_5F]: cColumn5fIcon.toDataURL(),
    [TileType.COLUMN_10F]: cColumn10fIcon.toDataURL(),
    [TileType.FLARE_STACK]: cFlareIcon.toDataURL(),
    [TileType.BARREL_PALLET]: cBarrelPalletSide.toDataURL(),
    [TileType.WELLHEAD_SKID]: cWellheadIcon.toDataURL(),
    [TileType.NOODLE_CRATE]: cNoodleCrateSide.toDataURL(),
    [TileType.SPICE_HOPPER]: cSpiceHopperIcon.toDataURL(),
    [TileType.MILK_CHURN]: cMilkChurnIcon.toDataURL(),
    [TileType.FARM_TRACTOR]: cTractorIcon.toDataURL(),
  };

  const upperPreviewUrls: Record<number, string> = {
    0: cFloorChem.toDataURL(),
    1: cCatwalkGrate.toDataURL(),
    2: cPlatformOpenIcon.toDataURL(),
    3: cControllerFront.toDataURL(),
    4: cValveIcon.toDataURL(),
    5: cSignHazard.toDataURL(),
  };

  // 39. Themed Outer Horizon Ground Aprons (each facility gets its own landscape!)
  const cYardAmmonia = makePixelCanvas(32, (g) => {
    g.fillStyle = '#5a7e63';
    g.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 2) {
      for (let x = 0; x < 32; x += 2) {
        const h = (x * 17 + y * 31) % 13;
        g.fillStyle = h < 3 ? '#6b9474' : h < 6 ? '#4e7057' : h === 7 ? '#83998b' : '#5a7e63';
        g.fillRect(x, y, 2, 2);
      }
    }
  });

  const cYardPetrochem = makePixelCanvas(32, (g) => {
    g.fillStyle = '#33363b';
    g.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 2) {
      for (let x = 0; x < 32; x += 2) {
        const h = (x * 19 + y * 29) % 11;
        g.fillStyle = h < 3 ? '#3e4248' : h < 6 ? '#2a2d32' : h === 7 ? '#4a433d' : '#33363b';
        g.fillRect(x, y, 2, 2);
      }
    }
  });

  const cYardFood = makePixelCanvas(32, (g) => {
    g.fillStyle = '#4e7d44';
    g.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 2) {
      for (let x = 0; x < 32; x += 2) {
        const h = (x * 13 + y * 23) % 11;
        g.fillStyle = h < 3 ? '#5e9150' : h < 6 ? '#416b38' : h === 7 ? '#6e8c4c' : '#4e7d44';
        g.fillRect(x, y, 2, 2);
      }
    }
  });

  const cYardNoodle = makePixelCanvas(32, (g) => {
    g.fillStyle = '#6c7780';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#5c666e';
    g.fillRect(0, 0, 32, 1);
    g.fillRect(0, 16, 32, 1);
    g.fillRect(0, 0, 1, 32);
    g.fillRect(16, 0, 1, 32);
    for (let y = 2; y < 32; y += 4) {
      for (let x = 2; x < 32; x += 4) {
        g.fillStyle = (x + y) % 8 === 0 ? '#78848e' : '#636e77';
        g.fillRect(x, y, 2, 2);
      }
    }
  });

  const cYardDairy = makePixelCanvas(32, (g) => {
    g.fillStyle = '#539945';
    g.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 2) {
      for (let x = 0; x < 32; x += 2) {
        const h = (x * 11 + y * 37) % 15;
        g.fillStyle = h < 4 ? '#67b056' : h < 7 ? '#448238' : h === 8 ? '#78bf63' : '#539945';
        g.fillRect(x, y, 2, 2);
      }
    }
    // Tiny sunlit meadow wildflowers
    g.fillStyle = '#f5f2b8';
    g.fillRect(6, 8, 1, 1);
    g.fillRect(22, 18, 1, 1);
    g.fillStyle = '#ffffff';
    g.fillRect(14, 26, 1, 1);
    g.fillRect(28, 4, 1, 1);
  });

  // 40. Themed Perimeter Wall / Fence Textures
  const cPerimeterDarkSteel = makePixelCanvas(16, (g) => {
    g.fillStyle = '#333b44';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#252b32';
    g.fillRect(0, 0, 16, 2);
    g.fillRect(0, 14, 16, 2);
    g.fillRect(7, 0, 2, 16);
    // Rivets + amber hazard stripe
    g.fillStyle = '#525f6d';
    g.fillRect(2, 3, 1, 1);
    g.fillRect(13, 3, 1, 1);
    g.fillRect(2, 11, 1, 1);
    g.fillRect(13, 11, 1, 1);
    g.fillStyle = '#e07a1f';
    g.fillRect(0, 12, 16, 2);
    g.fillStyle = '#1d2228';
    for (let x = 0; x < 16; x += 4) g.fillRect(x, 12, 2, 2);
  });

  const cPerimeterCleanPanel = makePixelCanvas(16, (g) => {
    g.fillStyle = '#dce3e0';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#c2ccc8';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
    g.fillRect(7, 0, 1, 16);
    g.fillStyle = '#edf2f0';
    g.fillRect(1, 2, 5, 10);
    g.fillRect(9, 2, 6, 10);
    // Warm coffee-brown sanitary lower band
    g.fillStyle = '#6f4b32';
    g.fillRect(0, 12, 16, 3);
  });

  const cPerimeterBrick = makePixelCanvas(16, (g) => {
    g.fillStyle = '#c8cfd4';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#aeb8bf';
    for (let y = 0; y < 12; y += 4) {
      g.fillRect(0, y, 16, 1);
      const off = (y / 4) % 2 === 0 ? 0 : 4;
      for (let x = off; x < 16; x += 8) g.fillRect(x, y, 1, 4);
    }
    // Crisp factory safety-orange stripe
    g.fillStyle = '#e87624';
    g.fillRect(0, 12, 16, 2);
    g.fillStyle = '#6d7a85';
    g.fillRect(0, 14, 16, 2);
  });

  const cSecurityMesh = makePixelCanvas(16, (g) => {
    g.clearRect(0, 0, 16, 16);
    g.fillStyle = 'rgba(186, 212, 224, 0.72)';
    for (let i = 0; i < 16; i += 4) {
      for (let k = 0; k < 16; k++) {
        g.fillRect((i + k) % 16, k, 1, 1);
        g.fillRect((i - k + 16) % 16, k, 1, 1);
      }
    }
  });

  const makeYardTex = (canvas: HTMLCanvasElement) => {
    const t = reg(canvas, true);
    t.repeat.set(96, 96);
    return t;
  };
  const yardTex = makeYardTex(cYard);
  const yardAmmoniaTex = makeYardTex(cYardAmmonia);
  const yardPetrochemTex = makeYardTex(cYardPetrochem);
  const yardFoodTex = makeYardTex(cYardFood);
  const yardNoodleTex = makeYardTex(cYardNoodle);
  const yardDairyTex = makeYardTex(cYardDairy);

  return {
    floorChem: reg(cFloorChem),
    floorAmmonia: reg(cFloorAmmonia),
    floorFood: reg(cFloorFood),
    floorDairy: reg(cFloorDairy),
    floorControl: reg(cControl),
    floorScatter: reg(cScatter),
    floorCryo: reg(cCryo),
    floorVent: reg(cVent),
    floorCipDry: reg(cCipDry),
    floorCipWet: reg(cCipWet),
    conveyor: reg(cConveyor, true),
    wallSide: reg(cWallSide),
    wallTop: reg(cWallTop),
    barnWallSide: reg(cBarnWallSide),
    barnWallTop: reg(cBarnWallTop),
    grassTile: reg(cGrass),
    hayBaleSide: reg(cHaySide),
    hayBaleTop: reg(cHayTop),
    timberFence: reg(cTimberFence),
    electrolyzerSide: reg(cElectrolyzer),
    solarPanel: reg(cSolarPanel),
    furnaceSide: reg(cFurnace),
    reactorSide: reg(cReactorSide),
    reactorCore: reg(cReactorCore),
    columnSide: reg(cColumnSide),
    siloSide: reg(cSiloSide),
    chillerSide: reg(cChillerSide),
    chillerDoor: reg(cChillerDoor),
    absorberSide: reg(cAbsorberSide),
    pumpBody: reg(cPumpBody),
    drumSide: reg(cDrumSide),
    mixerSide: reg(cMixerSide),
    crystallizerSide: reg(cCrystallizerSide),
    controllerFront: reg(cControllerFront),
    instrumentDial: reg(cInstrumentDial),
    roadTile: reg(cRoad),
    assemblyFloor: reg(cAssemblyFloor),
    pondShallow: reg(cPondShallow),
    pondDeep: reg(cPondDeep),
    catwalkGrate: reg(cCatwalkGrate),
    stairTread: reg(cStairTread),
    signHazard: reg(cSignHazard),
    signAssembly: reg(cSignAssembly),
    bollardStripe: reg(cBollardStripe),
    windSockStripe: reg(cWindSockStripe),
    yardGround: yardTex,
    yardAmmonia: yardAmmoniaTex,
    yardPetrochem: yardPetrochemTex,
    yardFood: yardFoodTex,
    yardNoodle: yardNoodleTex,
    yardDairy: yardDairyTex,
    perimeterDarkSteel: reg(cPerimeterDarkSteel),
    perimeterCleanPanel: reg(cPerimeterCleanPanel),
    perimeterBrick: reg(cPerimeterBrick),
    securityMesh: reg(cSecurityMesh, true),
    coffeeSackSide: reg(cCoffeeSackSide),
    coffeeBeansTop: reg(cCoffeeBeansTop),
    barrelPalletSide: reg(cBarrelPalletSide),
    noodleCrateSide: reg(cNoodleCrateSide),
    tractorSide: reg(cTractorSide),
    previewUrls,
    upperPreviewUrls,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
