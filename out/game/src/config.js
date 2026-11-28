// Every tuning number of Skyfall Isle in one place: the floating island's size, the blocks and
// their colours, the collapse clock, the player's body and reach, and the starting supplies.
// A block is one world unit, a second is a second.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** Seconds between edge collapses. */
export const COLLAPSE_INTERVAL = 30;
/** The last seconds of each cycle, when the HUD warns. */
export const COLLAPSE_WARN = 5;
/** Sunstones needed to win. */
export const SUNSTONES_TOTAL = 12;
/** Main island footprint radius, in blocks. */
export const WORLD_RADIUS = 20;
/** How far above the sea of clouds the player falls before the run is lost. */
export const VOID_Y = -28;

export const AIR = 0;
export const MEADOW = 1;
export const LOAM = 2;
export const BASALT = 3;
export const AMBER = 4;
export const CLOUDSTONE = 5;
export const SUNSTONE = 6;

/**
 * Every block kind: its display name, its colour, whether it is solid, and whether it can be
 * mined into the player's pack. Sunstone is the goal, so it is never carried.
 */
export const BLOCKS = [
  { name: 'Air', color: 0x000000, solid: false, mineable: false },
  { name: 'Meadow', color: 0x9ad46b, solid: true, mineable: true },
  { name: 'Loam', color: 0xa97850, solid: true, mineable: true },
  { name: 'Basalt', color: 0x727d8b, solid: true, mineable: true },
  { name: 'Amber', color: 0xd3924f, solid: true, mineable: true },
  { name: 'Cloudstone', color: 0xdfe5e3, solid: true, mineable: true },
  { name: 'Sunstone', color: 0xffc83d, solid: true, mineable: false },
];

/** The placeable blocks, in hotbar order (keys 1 to 5). */
export const HOTBAR = [MEADOW, LOAM, BASALT, AMBER, CLOUDSTONE];

/** What the player starts with: enough cloudstone to try a bridge, and a little fill. */
export const START_CARRIED = {
  [MEADOW]: 0,
  [LOAM]: 6,
  [BASALT]: 4,
  [AMBER]: 0,
  [CLOUDSTONE]: 24,
};

export const PLAYER = {
  radius: 0.32,
  height: 1.72,
  eye: 1.58,
  walk: 5.4,
  sprint: 8,
  accel: 42,
  jump: 8.6,
  gravity: 26,
  reach: 6.5,
  mouseSensitivity: 0.0022,
};

/** The palette the sky and effects share with the CSS. */
export const SKY = {
  top: 0x22608f,
  mid: 0x8cc6e4,
  horizon: 0xffe0ae,
  below: 0xa8cde0,
  fog: 0xdfe9ea,
  sun: 0xfff1c4,
  cloud: 0xfff6e8,
};

export const BEST_KEY = 'skyfall-isle-best';
