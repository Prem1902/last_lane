// Central balance & configuration constants for LAST LANE 3D
export const GAME = {
  ROAD_HALF_W: 4.3,
  PLAYER_MAX_X: 3.55,
  PLAYER_Z: 0,
  SPAWN_Z: -68,
  BASE_SCROLL_SPEED: 11.2,
  MAX_VISIBLE_SOLDIERS: 34,
  MAX_BULLETS: 260,
  MAX_ZOMBIES: 170,
  MAX_PARTICLES: 140,
  STAGE_BASE_DIST: 205,
};

export const WEAPONS = {
  rifle: {
    id: 'rifle',
    label: 'RIFLE',
    color: '#8ef4ff',
    fireRate: 5.2,
    dmg: 1.0,
    pellets: 1,
    spread: 0.04,
    speed: 44,
    radius: 0.28,
    duration: Infinity,
    splash: 0,
  },
  shotgun: {
    id: 'shotgun',
    label: 'SHOTGUN',
    color: '#ff9c42',
    fireRate: 2.35,
    dmg: 0.92,
    pellets: 5,
    spread: 0.26,
    speed: 40,
    radius: 0.32,
    duration: 11,
    splash: 0,
  },
  minigun: {
    id: 'minigun',
    label: 'MINIGUN',
    color: '#b8faff',
    fireRate: 11.5,
    dmg: 0.72,
    pellets: 1,
    spread: 0.09,
    speed: 48,
    radius: 0.26,
    duration: 11,
    splash: 0,
  },
  rocket: {
    id: 'rocket',
    label: 'ROCKET',
    color: '#ff5252',
    fireRate: 1.65,
    dmg: 3.4,
    pellets: 1,
    spread: 0.02,
    speed: 32,
    radius: 0.42,
    duration: 10,
    splash: 2.55,
  },
};

export const ARMORY_ITEMS = [
  {
    id: 'damage',
    name: 'Firepower',
    desc: '+18% bullet damage per level',
    baseCost: 40,
    stepCost: 45,
    maxLevel: 6,
  },
  {
    id: 'fireRate',
    name: 'Fire Rate',
    desc: '+14% attack speed per level',
    baseCost: 45,
    stepCost: 50,
    maxLevel: 6,
  },
  {
    id: 'startSquad',
    name: 'Start Squad',
    desc: '+2 starting soldiers per level',
    baseCost: 60,
    stepCost: 70,
    maxLevel: 5,
  },
  {
    id: 'gateBonus',
    name: 'Gate Hack',
    desc: '+2 bonus when flipping Red→Blue',
    baseCost: 50,
    stepCost: 55,
    maxLevel: 5,
  },
];

export function armoryCost(item, level) {
  return item.baseCost + level * item.stepCost;
}
