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

// Hard rewards clearing the boss instead of punishing the player with a stingier economy.
export const DIFFICULTY_MODES = {
  easy: {
    id: 'easy',
    label: 'EASY',
    desc: 'Relaxed pace • No gun jam • Bigger gate boosts',
    scrollMult: 0.8,
    enemyHpMult: 0.55,
    hordeCountMult: 0.68,
    bossHpMult: 0.52,
    gateRampMult: 1.8,
    gateCap: 20,
    startSquadBonus: 4,
    penaltyMult: 0.45,
    jamScale: 0,
    allowDivGates: false,
    tireCrashPct: 0.14,
    tireCrashMin: 1,
    lockedMulKeep: 0.82,
    bruteDmg: 1,
    coinMult: 0.75,
    bossCoinMult: 0.85,
  },
  medium: {
    id: 'medium',
    label: 'MEDIUM',
    desc: 'Balanced challenge • Short jam • Fair waves',
    scrollMult: 0.9,
    enemyHpMult: 0.76,
    hordeCountMult: 0.82,
    bossHpMult: 0.72,
    gateRampMult: 1.35,
    gateCap: 16,
    startSquadBonus: 2,
    penaltyMult: 0.7,
    jamScale: 0.5,
    allowDivGates: false,
    tireCrashPct: 0.22,
    tireCrashMin: 2,
    lockedMulKeep: 0.68,
    bruteDmg: 2,
    coinMult: 1.0,
    bossCoinMult: 1.15,
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    desc: 'Brutal v3 • ÷2 gates • Gun jams • 1.6× Boss Bonus',
    scrollMult: 1.0,
    enemyHpMult: 1.0,
    hordeCountMult: 1.0,
    bossHpMult: 1.0,
    gateRampMult: 1.0,
    gateCap: 12,
    startSquadBonus: 0,
    penaltyMult: 1.0,
    jamScale: 1.0,
    allowDivGates: true,
    tireCrashPct: 0.35,
    tireCrashMin: 4,
    lockedMulKeep: 0.5,
    bruteDmg: 4,
    coinMult: 0.85,
    bossCoinMult: 1.6,
  },
};

export const ARMORY_ITEMS = [
  {
    id: 'damage',
    name: 'Firepower',
    desc: '+16% bullet damage per level',
    baseCost: 55,
  },
  {
    id: 'fireRate',
    name: 'Fire Rate',
    desc: '+10% speed/lv (+5% after Lv.10)',
    baseCost: 60,
  },
  {
    id: 'startSquad',
    name: 'Start Squad',
    desc: '+2 up to Lv.5, +1 after (max +20)',
    baseCost: 75,
  },
  {
    id: 'gateBonus',
    name: 'Gate Hack',
    desc: '+1 bonus on Red→Blue flip (max +12)',
    baseCost: 60,
  },
];

// Soft dynamic cap: unlocks with stage progress while leaving room (+2, min 3) to power past walls.
export function armoryCapForStage(stage) {
  return Math.max(3, (stage || 1) + 2);
}

// Curved cost growth so late levels stay rewarding and give 2× Coins ads real value.
export function armoryCost(item, level) {
  const raw = item.baseCost * Math.pow(1.25, level) + level * 35;
  return Math.max(10, Math.round(raw / 5) * 5);
}

export function armoryDamageMult(level) {
  return 1 + (level || 0) * 0.16;
}

export function armoryFireRateMult(level) {
  const l = level || 0;
  return 1 + Math.min(l, 10) * 0.1 + Math.max(0, l - 10) * 0.05;
}

export function armoryStartSquadBonus(level) {
  const l = level || 0;
  return Math.min(20, Math.min(l, 5) * 2 + Math.max(0, l - 5));
}

export function armoryGateBonus(level) {
  return Math.min(12, level || 0);
}
