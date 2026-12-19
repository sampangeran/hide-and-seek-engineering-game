import { MapId, TileType, UpperTileType } from '../game/types';

export const WELCOME_SPLASHES: string[] = [
  'ZERO LOST-TIME INCIDENTS!',
  'MIND THE ELEVATED CATWALK!',
  'STRICTLY 5 REACTORS!',
  'WEAR YOUR HARD HAT!',
  'CHECK THE P&ID GAUGES!',
  '64×64 TWO-FLOOR PLANTS!',
  'WADE THE SHALLOW BANKS!',
  'PINCH TO ZOOM ON TOUCH!',
  'PULL VALVES FOR STEAM COVER!',
  'PRESS SPACE TO VAULT BOLLARDS!',
  'WATCH FOR GRAZING DAIRY COWS!',
  'GREEN HYDROGEN ELECTROLYZERS!',
  'HOT CRACKER FURNACE MASK!',
  'TESTED BY CHIEF INSPECTORS!',
];

export type MapCategoryId = 'heavy' | 'food' | 'custom';

export interface MapCatalogItem {
  id: MapId;
  category: MapCategoryId;
  label: string;
  shortLabel: string;
  themeLabel: string;
  meta: string;
  perks: string[];
  fallbackBg: string;
}

export const MAP_CATEGORIES: Array<{ id: MapCategoryId; label: string }> = [
  { id: 'heavy', label: 'Heavy Process' },
  { id: 'food', label: 'Food & Farm' },
  { id: 'custom', label: 'Custom' },
];

export const MAP_CATALOG: MapCatalogItem[] = [
  {
    id: 'chem',
    category: 'heavy',
    label: 'Oil & Gas Refinery',
    shortLabel: 'Oil & Gas',
    themeLabel: 'Coastal Haze · Steel Yard',
    meta: '2 Floors · Ponds · 5 Reactors',
    perks: [
      '5 Exothermic Reactors with Thermal Mask',
      'Oil Drum Pallets & Wellhead Pressure Skids',
      'Tall Distillation Columns & Catwalk Rings',
    ],
    fallbackBg: 'linear-gradient(135deg, #243b4f 0%, #526e82 55%, #1d2c3a 100%)',
  },
  {
    id: 'ammonia',
    category: 'heavy',
    label: 'Green Ammonia Plant',
    shortLabel: 'Green Ammonia',
    themeLabel: 'Crisp Daylight · Wind & Solar',
    meta: '2 Floors · Turbines & Solar',
    perks: [
      '16m Spinning Wind Turbines & Solar Panel Racks',
      'Solar PEM Electrolyzer Decks & H2 Arrays',
      'Deionized Water Lagoon & Cryo Frost Lanes',
    ],
    fallbackBg: 'linear-gradient(135deg, #1b4d47 0%, #3d8f86 55%, #142f36 100%)',
  },
  {
    id: 'petrochem',
    category: 'heavy',
    label: 'Petrochemical Plant',
    shortLabel: 'Petrochem',
    themeLabel: 'Golden Sunset · 5F & 10F Towers',
    meta: 'Up to 10 Floors · Flare Stacks',
    perks: [
      'Climbable 5-Floor & 10-Floor Distillation Columns',
      'Radiant Cracker Furnaces & Flickering Flare Stacks',
      'Dense Overhead Ethylene Pipe Bridges & Steam',
    ],
    fallbackBg: 'linear-gradient(135deg, #4b2b1e 0%, #9b522c 55%, #231922 100%)',
  },
  {
    id: 'food',
    category: 'food',
    label: 'Instant Coffee Plant',
    shortLabel: 'Instant Coffee',
    themeLabel: 'Bright Daylight · Roaster Yard',
    meta: '2 Floors · Beans & Roasters',
    perks: [
      'Burlap Coffee Bean Sacks & Copper Roaster Trays',
      'Loud Agitator Mixers & Freeze Crystallizers (11s)',
      'Elevated F1 Mezzanines & Conveyor Shortcuts',
    ],
    fallbackBg: 'linear-gradient(135deg, #4b392b 0%, #826449 55%, #232c36 100%)',
  },
  {
    id: 'noodle',
    category: 'food',
    label: 'Instant Noodle Factory',
    shortLabel: 'Instant Noodle',
    themeLabel: 'Warm Morning · Culinary Hall',
    meta: '2 Floors · Crates & Hoppers',
    perks: [
      'Ramen Carton Pallets & Golden Spice Hoppers',
      'High-Speed Noodle Belts & Culinary Steam Tunnels',
      'Blast Chillers (9s) & F1 QA Overpasses',
    ],
    fallbackBg: 'linear-gradient(135deg, #543e21 0%, #a07330 55%, #252b34 100%)',
  },
  {
    id: 'dairy',
    category: 'food',
    label: 'Dairy Factory & Farm',
    shortLabel: 'Dairy & Farm',
    themeLabel: 'Sunny Meadow · Ranch Fence',
    meta: '2 Floors · Tractors & Cows',
    perks: [
      'Red Farm Tractors, Milk Churns & Grazing Cows',
      'Red Timber Dairy Barn with F1 Hay Loft',
      'Jumpable Pasture Fences & Hay Bale Cover',
    ],
    fallbackBg: 'linear-gradient(135deg, #2b5d34 0%, #649e52 55%, #396e94 100%)',
  },
  {
    id: 'custom',
    category: 'custom',
    label: 'Custom 64×64 Plant',
    shortLabel: 'Custom Plant',
    themeLabel: 'Player Blueprint · 2-Floor Sandbox',
    meta: 'Your Saved 2-Floor Layout',
    perks: [
      'Your Custom Ground (F0) & Catwalk (F1) Design',
      'Mix Equipment & Props from All 6 Facilities',
      'Edit Anytime in the 64×64 3D Level Editor',
    ],
    fallbackBg: 'linear-gradient(135deg, #1b2f42 0%, #345670 55%, #121c26 100%)',
  },
];

export function getMapMeta(mapId: MapId): MapCatalogItem {
  return MAP_CATALOG.find((m) => m.id === mapId) ?? MAP_CATALOG[0];
}

export interface LegendEntry {
  tile: TileType;
  name: string;
  desc: string;
}

export const CHEM_LEGEND: LegendEntry[] = [
  { tile: TileType.COLUMN, name: 'Distillation & Absorbers', desc: 'Tall fractionators with F1 steel catwalk rings & stairs' },
  { tile: TileType.REACTOR, name: 'Exothermic Reactors (×5)', desc: '1-cap hide + THERMAL MASK · paired with knockout drums' },
  { tile: TileType.BARREL_PALLET, name: 'Oil Drums & Wellhead Skids', desc: 'Jumpable 55-gal barrel pallets & Christmas-tree valve skids' },
  { tile: TileType.POND_SHALLOW, name: 'Retention Ponds & Bridge', desc: 'Wadeable splashy banks · deep basin blocked · F1 bridge' },
  { tile: TileType.CONTROLLER, name: 'PLC/DCS, Valves & HSE Gear', desc: '2-floor SCADA decoys/scans · showers, hydrants & signs' },
];

export const AMMONIA_LEGEND: LegendEntry[] = [
  { tile: TileType.WIND_TURBINE, name: 'Wind Turbines & Solar Racks', desc: '16m spinning wind turbines & jumpable tilted solar panel rows' },
  { tile: TileType.ELECTROLYZER, name: 'Solar PEM Electrolyzers', desc: 'Emerald H2 stacks with tilted PV canopies & F1 service decks' },
  { tile: TileType.REACTOR, name: 'Haber-Bosch Converters', desc: 'High-pressure synthesis hiding vessels with THERMAL MASK' },
  { tile: TileType.POND_SHALLOW, name: 'Deionized Water Lagoon', desc: 'Central wadeable basin with F1 catwalk span & deep center' },
  { tile: TileType.CONTROLLER, name: 'Green SCADA & HSE Yard', desc: '2-floor DCS decoys, safety showers, wind socks & muster plazas' },
];

export const PETROCHEM_LEGEND: LegendEntry[] = [
  { tile: TileType.COLUMN_10F, name: '5F & 10F Climbable Columns', desc: 'Multi-floor spiral catwalks & switchback stairs up to 26m!' },
  { tile: TileType.FLARE_STACK, name: 'Safety Flare Stacks & Furnaces', desc: 'Flickering combustion stacks & cracker fireboxes (Thermal Mask)' },
  { tile: TileType.STEAM_VENT, name: 'Quench & Flare Steam Vents', desc: 'Timed plume cover + relief valves & pressurized knockout drums' },
  { tile: TileType.POND_SHALLOW, name: 'API Separator & Fire Pond', desc: 'Dual process ponds with splash edges & F1 bridge crossings' },
  { tile: TileType.PIPE_BRIDGE, name: 'Walkable Pipe Racks & DCS', desc: 'Overhead ethylene headers, hydrants, bollards & SCADA rooms' },
];

export const FOOD_LEGEND: LegendEntry[] = [
  { tile: TileType.COFFEE_SACK, name: 'Coffee Bean Sacks & Roasters', desc: 'Jumpable burlap coffee bean pallets & warm rotary cooling trays' },
  { tile: TileType.MIXER, name: 'Tall Agitator Mixers', desc: 'Blending towers + F1 mezzanine · 1-cap hide + HUM MASK' },
  { tile: TileType.CRYSTALLIZER, name: 'Freeze Crystallizer Hall', desc: '11s SHIVER cold hide + 8s defrost · overhead F1 walkways' },
  { tile: TileType.POND_SHALLOW, name: 'Cooling Ponds & Bridge', desc: 'Shallow splash banks · blocked deep center · F1 footbridge' },
  { tile: TileType.CONVEYOR, name: 'Conveyors, Silos & CIP', desc: 'Extraction silos, directional belts & washdown mist bays' },
];

export const NOODLE_LEGEND: LegendEntry[] = [
  { tile: TileType.NOODLE_CRATE, name: 'Ramen Crates & Spice Hoppers', desc: 'Jumpable ramen shipping pallets & stainless seasoning hoppers' },
  { tile: TileType.CONVEYOR, name: 'Long Noodle Belt Lines', desc: 'High-speed directional dough, wave-cut & seasoning conveyors' },
  { tile: TileType.STEAM_VENT, name: 'Steam Tunnel & Fryer Deck', desc: 'Dense culinary steam plumes + warm thermal fryer vessels' },
  { tile: TileType.SILO, name: 'Flour Silos & Dough Mixers', desc: 'Bulk grain silos + loud agitator mixers with HUM MASK cover' },
  { tile: TileType.CHILLER, name: 'Cooling Tunnels & CIP Bays', desc: '9s SHIVER blast chillers, washdown mist & F1 QA catwalks' },
];

export const DAIRY_LEGEND: LegendEntry[] = [
  { tile: TileType.FARM_TRACTOR, name: 'Farm Tractors & Milk Churns', desc: 'Red utility tractors & stainless dairy churns beside the barn' },
  { tile: TileType.GRASS, name: 'Grazing Cow Pastures', desc: 'Sunlit green meadows with animated Holstein & Brown Swiss cows' },
  { tile: TileType.FENCE, name: 'Timber Fences & Hay Bales', desc: 'Jumpable pasture fences (Space) & vaultable straw bales' },
  { tile: TileType.BARN_WALL, name: 'Red Dairy Barn & Milking Hall', desc: 'Timber barn loft with F1 hay catwalks, silos & cooling tanks' },
  { tile: TileType.CRYSTALLIZER, name: 'Pasteurizer & Cold Vaults', desc: 'Stainless milk silos, chillers, CIP wash bays & bottling belts' },
];

export const CUSTOM_LEGEND: LegendEntry[] = [
  { tile: TileType.STAIR, name: '2-Floor Catwalks & Stairs', desc: 'Paint Ground (F0) & Elevated Grated Catwalks (F1) freely' },
  { tile: TileType.POND_SHALLOW, name: 'Ponds, Pastures & Plazas', desc: 'Shallow water, deep ponds, grass pastures, fences & plazas' },
  { tile: TileType.ELECTROLYZER, name: 'All 6 Plant Equipment Sets', desc: 'Reactors, electrolyzers, furnaces, mixers, silos & barn walls' },
  { tile: TileType.PIPE_BRIDGE, name: 'Piping, PLC/DCS & Valves', desc: 'Walkable overhead pipe racks, SCADA panels & steam valves' },
  { tile: TileType.SIGN_HAZARD, name: 'HSE Signs & Yard Props', desc: 'Hazard/assembly signs, showers, hydrants, wind socks & lights' },
];

export function getMapLegend(mapId: MapId): LegendEntry[] {
  switch (mapId) {
    case 'chem':
      return CHEM_LEGEND;
    case 'ammonia':
      return AMMONIA_LEGEND;
    case 'petrochem':
      return PETROCHEM_LEGEND;
    case 'food':
      return FOOD_LEGEND;
    case 'noodle':
      return NOODLE_LEGEND;
    case 'dairy':
      return DAIRY_LEGEND;
    default:
      return CUSTOM_LEGEND;
  }
}

export const FLOORS_PONDS_GUIDE = [
  {
    title: 'Ground Floor (F0) & Jumping',
    accent: '#39e58c',
    detail: 'Press Space (or Tap Jump) to vault safety bollards, fire hydrants, pasture fences, hay bales, pumps, and narrow 1-tile canals.',
  },
  {
    title: 'Elevated Catwalks (F1) & Stairs',
    accent: '#5ce1e6',
    detail: 'Climb yellow industrial staircases to reach grated F1 catwalks above equipment. Drop off open railing-free ledges for quick escapes.',
  },
  {
    title: 'Retention, Cooling & Farm Ponds',
    accent: '#38bdf8',
    detail: 'Shallow shoreline banks are wadeable (0.65× speed with splash ripples that alert Seekers). Deep pond centers block passage—cross via F1 footbridges.',
  },
  {
    title: 'Assembly Plazas & Pipe Bridges',
    accent: '#f5a623',
    detail: 'Wide open NW and SE Emergency Assembly Plazas offer long sightlines, while overhead pipe bridges remain walkable underneath.',
  },
];

export const SHIFT_RULES_GUIDE = [
  {
    title: '02:30 Shift & 10s Opening Grace',
    accent: '#f5a623',
    detail: 'Every shift runs 02:30 with a 10-second scatter grace window so the 5 Hiders can disperse before the Seeker begins hunting.',
  },
  {
    title: 'Hider Stun Ability ([F] · 2:00 Cooldown)',
    accent: '#5ce1e6',
    detail: 'Player and AI Hiders can stun the Seeker within 3.5m for 3.5 seconds—locking movement, tags, and sight while resetting the Lock-On bar.',
  },
  {
    title: 'Final-30s Seeker Boost & 5s Radar Ping',
    accent: '#ff4d4f',
    detail: 'In the final 30 seconds, the Seeker gains +15% speed and every surviving Hider (including hidden inside vessels) appears on the Seeker minimap for 5 seconds.',
  },
  {
    title: 'Camera Lock-On (Max 1.5×) & Instant Tag (+25%)',
    accent: '#39e58c',
    detail: 'Spotting fills the 5s Lock-On bar (up to 1.5× at close range). Direct tags eliminate Hiders (+25% Alert, zero CD); eliminated Hiders can spectate or take control of surviving allies.',
  },
];

export const EDITOR_TOOL_GROUPS: Array<{
  title: string;
  items: Array<{ tile: TileType; label: string; short: string }>;
}> = [
  {
    title: 'Core Layout & Equipment',
    items: [
      { tile: TileType.WALL, label: 'Steel Bulkhead Wall', short: 'Solid block' },
      { tile: TileType.FLOOR, label: 'Floor / Erase', short: 'Clear tile' },
      { tile: TileType.REACTOR, label: 'Chemical Reactor', short: 'Hide + Mask' },
      { tile: TileType.COLUMN, label: 'Distillation Column', short: '5.2m LOS' },
      { tile: TileType.COLUMN_5F, label: '5F Climbable Column', short: '5-floor tower' },
      { tile: TileType.COLUMN_10F, label: '10F Climbable Column', short: '10-floor tower' },
      { tile: TileType.CONVEYOR, label: 'Conveyor Belt', short: 'Dir [T]' },
      { tile: TileType.STEAM_VENT, label: 'Steam Vent', short: 'Plume cover' },
      { tile: TileType.CRYO_RACK, label: 'Cryogenic Pipe Rack', short: 'Frost chill' },
      { tile: TileType.VALVE, label: 'Relief Valve', short: 'Steam lure' },
      { tile: TileType.STAIR, label: 'Steel Stairs', short: 'F0 → F1 [T]' },
    ],
  },
  {
    title: 'Terrain & Water',
    items: [
      { tile: TileType.ROAD, label: 'Plant Roadway', short: 'Open lane' },
      { tile: TileType.ASSEMBLY_ZONE, label: 'Assembly Plaza', short: 'Muster pad' },
      { tile: TileType.GRASS, label: 'Pasture Grass', short: 'Spawns cows' },
      { tile: TileType.POND_SHALLOW, label: 'Pond Shallow', short: 'Wade + splash' },
      { tile: TileType.POND_DEEP, label: 'Pond Deep', short: 'Blocked water' },
    ],
  },
  {
    title: 'Green, Petro & Farm',
    items: [
      { tile: TileType.FLARE_STACK, label: 'Safety Flare Stack', short: 'Flame + Mask' },
      { tile: TileType.WIND_TURBINE, label: 'Wind Turbine', short: '16m spinning' },
      { tile: TileType.SOLAR_PANEL, label: 'Solar Panel Rack', short: 'Jumpable PV' },
      { tile: TileType.ELECTROLYZER, label: 'Solar Electrolyzer', short: 'H2 + PV roof' },
      { tile: TileType.FURNACE, label: 'Cracker Furnace', short: 'Thermal Mask' },
      { tile: TileType.BARN_WALL, label: 'Timber Barn Wall', short: 'Red dairy wall' },
      { tile: TileType.FENCE, label: 'Timber Fence', short: 'Jumpable' },
      { tile: TileType.HAY_BALE, label: 'Farm Hay Bale', short: 'Jumpable cover' },
      { tile: TileType.FARM_TRACTOR, label: 'Farm Utility Tractor', short: 'Tall cover' },
    ],
  },
  {
    title: 'Safety & Accessories',
    items: [
      { tile: TileType.SIGN_HAZARD, label: 'Hazard Sign', short: 'Caution post' },
      { tile: TileType.SIGN_ASSEMBLY, label: 'Assembly Sign', short: 'ISO green' },
      { tile: TileType.SAFETY_SHOWER, label: 'Safety Shower', short: 'Eyewash rig' },
      { tile: TileType.FIRE_HYDRANT, label: 'Fire Hydrant', short: 'Jumpable' },
      { tile: TileType.WIND_SOCK, label: 'HSE Wind Sock', short: 'Swaying mast' },
      { tile: TileType.BOLLARD, label: 'Safety Bollard', short: 'Jumpable' },
      { tile: TileType.LIGHT_POST, label: 'Yard Floodlight', short: 'Tall mast' },
    ],
  },
  {
    title: 'Piping & Controls',
    items: [
      { tile: TileType.PIPE_BRIDGE, label: 'Overhead Pipe Bridge', short: 'Walk under' },
      { tile: TileType.CONTROLLER, label: 'PLC / DCS Panel', short: 'SCADA 18s' },
      { tile: TileType.INSTRUMENT, label: 'P&ID Gauge Stand', short: 'Low cover' },
      { tile: TileType.PUMP, label: 'Centrifugal Pump', short: 'Jump + Hum' },
      { tile: TileType.ABSORBER, label: 'Amine Absorber', short: '4.6m LOS' },
      { tile: TileType.DRUM, label: 'Knockout Drum', short: 'Vessel Hide' },
      { tile: TileType.BARREL_PALLET, label: 'Oil Drum Pallet', short: 'Jumpable cover' },
      { tile: TileType.WELLHEAD_SKID, label: 'Wellhead Manifold', short: 'Jumpable skid' },
    ],
  },
  {
    title: 'Food & Dairy',
    items: [
      { tile: TileType.COFFEE_SACK, label: 'Coffee Bean Sacks', short: 'Jumpable cover' },
      { tile: TileType.ROASTER_TRAY, label: 'Bean Roaster Tray', short: 'Warm + Jump' },
      { tile: TileType.NOODLE_CRATE, label: 'Ramen Crate Stack', short: 'Jumpable cover' },
      { tile: TileType.SPICE_HOPPER, label: 'Spice Hopper Bin', short: 'Jumpable cover' },
      { tile: TileType.MILK_CHURN, label: 'Dairy Milk Churns', short: 'Jumpable cover' },
      { tile: TileType.SILO, label: 'Process Silo', short: 'Tall Hide' },
      { tile: TileType.MIXER, label: 'Tall Agitator Mixer', short: 'Hide + Hum' },
      { tile: TileType.CRYSTALLIZER, label: 'Freeze Crystallizer', short: '11s Cold' },
      { tile: TileType.CHILLER, label: 'Blast Chiller', short: '9s Cold' },
      { tile: TileType.CIP_ZONE, label: 'CIP Washdown', short: 'Mist + Wet' },
    ],
  },
];

export const UPPER_EDITOR_TOOLS: Array<{ tile: UpperTileType; label: string; short: string }> = [
  { tile: UpperTileType.EMPTY, label: 'Clear Air / Erase', short: 'Remove F1' },
  { tile: UpperTileType.PLATFORM, label: 'Catwalk Grate', short: 'Auto railings' },
  { tile: UpperTileType.PLATFORM_OPEN, label: 'Open Drop Ledge', short: 'No railing' },
  { tile: UpperTileType.UPPER_CONTROLLER, label: 'F1 DCS Panel', short: 'Upper SCADA' },
  { tile: UpperTileType.UPPER_VALVE, label: 'F1 Steam Valve', short: 'Upper decoy' },
  { tile: UpperTileType.UPPER_SIGN, label: 'F1 Hazard Sign', short: 'Upper warning' },
];

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0),
  );
}

export function formatTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
