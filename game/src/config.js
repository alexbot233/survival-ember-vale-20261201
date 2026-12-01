// config.js — every tunable number, colour and data table for Ember Hollow.
// Data only: no imports, no side effects. Other modules read from here so balance lives in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 48;
export const WORLD_COLS = 64;
export const WORLD_ROWS = 64;
export const WORLD_W = WORLD_COLS * TILE;
export const WORLD_H = WORLD_ROWS * TILE;

export const DAY_CYCLE = 300; // seconds from dawn to dawn
export const START_TIME = 0.2; // a little after sunrise
export const NIGHT_START = 0.6;
export const NIGHT_END = 0.95;

export const PLAYER_SPEED = 178;
export const PLAYER_RADIUS = 13;
export const GATHER_RANGE = 58;
export const GATHER_COOLDOWN = 0.34;

export const WOLF_SPEED = 148;
export const WOLF_RADIUS = 15;
export const WOLF_MAX_HEALTH = 30;

export const MAX_HEALTH = 100;
export const MAX_HUNGER = 100;

export const FOOD = {
  berry: { hunger: 13, name: 'Emberberry' },
  mushroom: { hunger: 23, name: 'Ashcap' },
  roasted: { hunger: 45, name: 'Roasted Ashcap' },
};

// Tile ids. Kept as small integers for a compact map.
export const GRASS = 0;
export const MEADOW = 1;
export const DIRT = 2;
export const WATER = 3;
export const STONE = 4;

export const TILE_COLOURS = {
  [GRASS]: ['#314b36', '#34503a', '#2d4632', '#38543c'],
  [MEADOW]: ['#465f36', '#4b6639', '#425a33', '#506d3c'],
  [DIRT]: ['#5b4733', '#614b35', '#554231', '#66503a'],
  [WATER]: ['#203c46', '#1d3741', '#24414b', '#1b333d'],
  [STONE]: ['#4a4a44', '#50504a', '#45453f', '#55554e'],
};

export const PALETTE = {
  ink: '#17110f',
  inkSoft: '#2a1d18',
  panel: '#241a16',
  panelLight: '#33251d',
  panelDeep: '#170f0d',
  border: '#8a5a3c',
  borderLight: '#c58a58',
  text: '#f3e4cc',
  muted: '#b9a489',
  ember: '#ff8b3d',
  emberHot: '#ffd27a',
  flame: '#ff5f28',
  flameCore: '#ffe6a8',
  health: '#c9563f',
  healthDark: '#6d2c25',
  hunger: '#d8a23e',
  hungerDark: '#7a561f',
  night: '#070d20',
  moon: '#cfd9ff',
  wolfEye: '#ffcc66',
  good: '#9fc26b',
};

export const WEATHERS = ['clear', 'clear', 'mist', 'rain', 'ash'];
export const WEATHER_NAMES = { clear: 'Still air', mist: 'Low mist', rain: 'Cold rain', ash: 'Drifting ash' };

// Hotbar: tools equip, food is eaten. Number keys map to these slots.
export const HOTBAR = [
  { id: 'axe', kind: 'tool', label: 'Stone Axe' },
  { id: 'spear', kind: 'tool', label: 'Ash Spear' },
  { id: 'berry', kind: 'food', label: 'Emberberry' },
  { id: 'mushroom', kind: 'food', label: 'Ashcap' },
  { id: 'roasted', kind: 'food', label: 'Roasted Ashcap' },
];

export const CRAFT_RECIPES = [
  {
    id: 'axe',
    name: 'Stone Axe',
    cost: { wood: 3, stone: 2 },
    blurb: 'A hafted stone edge. Fell trees for +2 wood per swing.',
    needsWorkbench: true,
  },
  {
    id: 'spear',
    name: 'Ash Spear',
    cost: { wood: 4, stone: 3 },
    blurb: 'Reach and bite. The only honest answer to a wolf.',
    needsWorkbench: true,
  },
];

export const BUILD_RECIPES = [
  {
    id: 'workbench',
    name: 'Workbench',
    cost: { wood: 10, stone: 4 },
    blurb: 'Planks and pegs. Unlocks the axe and spear recipes.',
    radius: 24,
  },
  {
    id: 'campfire',
    name: 'Campfire',
    cost: { wood: 8, stone: 6 },
    blurb: 'Warm light that wolves refuse. Cook caps and feed it wood.',
    radius: 18,
  },
  {
    id: 'shelter',
    name: 'Lean-to Shelter',
    cost: { wood: 14, stone: 4 },
    blurb: 'A dry pocket. At night the wolves lose your scent here.',
    radius: 52,
  },
];

export const RESOURCE_INFO = {
  tree: { name: 'Ashwood Tree', verb: 'Gather wood', resource: 'wood', base: 2 },
  rock: { name: 'Grey Boulder', verb: 'Gather stone', resource: 'stone', base: 1 },
  bush: { name: 'Emberberry Bush', verb: 'Gather berries', resource: 'berry', base: 2 },
  mushroom: { name: 'Ashcap Ring', verb: 'Gather caps', resource: 'mushroom', base: 1 },
};

export const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Emberberries',
  mushroom: 'Ashcaps',
  roasted: 'Roasted Ashcaps',
  pelt: 'Wolf Pelts',
  axe: 'Stone Axe',
  spear: 'Ash Spear',
};

export const DAY_PHASES = [
  { at: 0.0, name: 'Dawn', icon: 'dawn' },
  { at: 0.16, name: 'Morning', icon: 'sun' },
  { at: 0.34, name: 'High Day', icon: 'sun' },
  { at: 0.52, name: 'Dusk', icon: 'dusk' },
  { at: 0.62, name: 'Nightfall', icon: 'moon' },
  { at: 0.86, name: 'Deep Night', icon: 'moon' },
  { at: 0.96, name: 'Dawn', icon: 'dawn' },
];

export const OBJECTIVES = [
  'Gather wood from the ashwoods',
  'Build a workbench (B)',
  'Craft an axe or a spear (C)',
  'Raise a campfire before dusk',
  'Survive the wolves of the night',
];
