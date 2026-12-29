// Central balance & configuration constants for LAST LANE 3D
export const GAME = {
  ROAD_HALF_W: 4.3,
  PLAYER_MAX_X: 3.55,
  PLAYER_Z: 0,
  SPAWN_Z: -78,
  BASE_SCROLL_SPEED: 13.0,
  MAX_VISIBLE_SOLDIERS: 34,
  MAX_BULLETS: 260,
  MAX_ZOMBIES: 185,
  MAX_PARTICLES: 160,
  MAX_SHELLS: 90,
  STAGE_BASE_DIST: 430,
};

export const WEAPONS = {
  rifle: {
    id: 'rifle',
    label: 'RIFLE',
    color: '#ffae2b',
    fireRate: 5.0,
    dmg: 0.95,
    pellets: 1,
    spread: 0.04,
    speed: 48,
    radius: 0.28,
    duration: Infinity,
    splash: 0,
  },
  shotgun: {
    id: 'shotgun',
    label: 'SHOTGUN',
    color: '#ff6a1a',
    fireRate: 2.25,
    dmg: 0.9,
    pellets: 5,
    spread: 0.27,
    speed: 43,
    radius: 0.32,
    duration: 12,
    splash: 0,
  },
  minigun: {
    id: 'minigun',
    label: 'MINIGUN',
    color: '#ffd642',
    fireRate: 11.2,
    dmg: 0.68,
    pellets: 1,
    spread: 0.095,
    speed: 52,
    radius: 0.26,
    duration: 12,
    splash: 0,
  },
  rocket: {
    id: 'rocket',
    label: 'ROCKET',
    color: '#ff3b30',
    fireRate: 1.6,
    dmg: 3.5,
    pellets: 1,
    spread: 0.02,
    speed: 35,
    radius: 0.44,
    duration: 11,
    splash: 2.75,
  },
};

export const SPEED_MODES = [
  { mult: 1.0, label: '1×', coinMult: 1.0 },
  { mult: 1.45, label: '1.5×', coinMult: 1.3 },
  { mult: 0.78, label: '0.8×', coinMult: 0.9 },
];

export const ARMORY_ITEMS = [
  {
    id: 'damage',
    name: 'Firepower',
    desc: '+16% bullet damage per level',
    baseCost: 50,
    stepCost: 55,
    maxLevel: 6,
  },
  {
    id: 'fireRate',
    name: 'Fire Rate',
    desc: '+13% attack speed per level',
    baseCost: 55,
    stepCost: 60,
    maxLevel: 6,
  },
  {
    id: 'startSquad',
    name: 'Start Squad',
    desc: '+2 starting soldiers per level',
    baseCost: 75,
    stepCost: 85,
    maxLevel: 5,
  },
  {
    id: 'gateBonus',
    name: 'Gate Hack',
    desc: '+1 bonus when flipping Red→Blue',
    baseCost: 60,
    stepCost: 65,
    maxLevel: 5,
  },
];

export function armoryCost(item, level) {
  return item.baseCost + level * item.stepCost;
}
