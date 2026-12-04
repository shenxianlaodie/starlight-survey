// Starlight Survey: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical view into a larger star map; the renderer scales
// it to the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3200, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The survey ship: thrust, top speed, drag, fuel and hull. */
export const SHIP = {
  radius: 16,
  thrust: 300,
  maxSpeed: 340,
  drag: 0.35,
  fuelMax: 100,
  thrustBurn: 3.2,
  hullMax: 100,
  dockRefuel: 30,
  dockRepair: 6,
  invulnerable: 1.0,
};

/** The scanner: range, channel time, cooldown and fuel cost per scan. */
export const SCAN = {
  range: 280,
  channel: 1.2,
  cooldown: 2.5,
  fuelCost: 2,
};

/** Mission clock: seconds per sol, and the score bonus per fuel unit left at completion. */
export const MISSION = { secondsPerSol: 60, fuelBonus: 2, totalTargets: 9 };

/** Planets and sites worth reaching: name, position, size, palette and what they yield. */
export const BODIES = [
  { id: 'ember', kind: 'planet', name: 'Ember', sub: 'Lava world', x: 900, y: 480, radius: 72, value: 140, find: 'Magma crystals', body: '#c1440e', dark: '#5e1f04', light: '#ff8c42', glow: '#ff6a1a' },
  { id: 'verdant', kind: 'planet', name: 'Verdant', sub: 'Garden world', x: 1520, y: 360, radius: 82, value: 160, find: 'Bio samples', body: '#2e7d46', dark: '#123f22', light: '#7ddb8f', glow: '#4ade80' },
  { id: 'aurelia', kind: 'planet', name: 'Aurelia', sub: 'Ringed gas giant', x: 2320, y: 720, radius: 112, value: 220, find: 'Helium-3', body: '#c89b4a', dark: '#6b4d1c', light: '#f4d488', glow: '#e8b84b', rings: true },
  { id: 'glacies', kind: 'planet', name: 'Glacies', sub: 'Ice world', x: 2720, y: 1520, radius: 76, value: 150, find: 'Frozen methane', body: '#7fb8d9', dark: '#33566e', light: '#dff3ff', glow: '#9fd8f5' },
  { id: 'rust', kind: 'planet', name: 'Rust', sub: 'Desert world', x: 1820, y: 1830, radius: 86, value: 130, find: 'Ancient alloy', body: '#a85f33', dark: '#522a12', light: '#e8a06a', glow: '#d97b45' },
  { id: 'noctis', kind: 'planet', name: 'Noctis', sub: 'Storm world', x: 880, y: 2020, radius: 66, value: 180, find: 'Storm cores', body: '#6d4fa3', dark: '#2e1d52', light: '#b79df0', glow: '#9b7ede' },
  { id: 'wreck', kind: 'anomaly', name: 'Kestrel Wreck', sub: 'Derelict freighter', x: 1420, y: 1120, radius: 40, value: 120, find: 'Derelict logs', body: '#8a93a6', dark: '#3c4252', light: '#d5dbe8', glow: '#c7d2e8' },
  { id: 'comet', kind: 'anomaly', name: 'Comet Vela', sub: 'Long-period comet', x: 2520, y: 1240, radius: 34, value: 110, find: 'Comet ice', body: '#a8d8d0', dark: '#3f6b64', light: '#e6fff9', glow: '#8fe8d8' },
  { id: 'beacon', kind: 'anomaly', name: 'Signal Beacon', sub: 'Unknown signal', x: 2050, y: 960, radius: 30, value: 200, find: 'Alien signal', body: '#d9a0e8', dark: '#5e2a72', light: '#f6d8ff', glow: '#e08cff' },
];

/** Home base: the station the ship launches from and refuels at. */
export const STATION = { name: 'Haven Station', x: 500, y: 1200, radius: 58, dockRadius: 120 };

/** Drifting fuel pods: position is seeded, value is the fuel they restore. */
export const POD_COUNT = 6;
export const POD_FUEL = 25;

/** Asteroid belts: two clusters of tumbling rocks. */
export const BELTS = [
  { x: 1250, y: 1560, spread: 260, count: 14 },
  { x: 2620, y: 2050, spread: 220, count: 12 },
];
export const ROCK = { minRadius: 12, maxRadius: 28, hitDamage: 12 };

export const PALETTE = {
  space: '#04060f',
  nebulaA: '#2a1b4d',
  nebulaB: '#0d3b3a',
  panel: 'rgba(7, 12, 26, 0.78)',
  panelEdge: 'rgba(140, 170, 255, 0.28)',
  text: '#eef3ff',
  muted: '#9aa8c7',
  fuel: '#ffb020',
  hull: '#57e389',
  credits: '#ffd75e',
  scan: '#7fd4ff',
  danger: '#ff5d5d',
  ship: '#f2f5ff',
  shipAccent: '#ff8c42',
  trail: 'rgba(127, 212, 255, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-survey.best';
