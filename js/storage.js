const KEY = 'last_lane_save_v1';

const DEFAULTS = {
  coins: 0,
  bestStage: 1,
  bestKills: 0,
  muted: false,
  adsWatched: 0,
  lossStreak: 0,
  gfxQuality: 'high',
  difficulty: 'hard',
  armory: {
    damage: 0,
    fireRate: 0,
    startSquad: 0,
    gateBonus: 0,
  },
};

function cloneDefaults() {
  return {
    ...DEFAULTS,
    armory: { ...DEFAULTS.armory },
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return cloneDefaults();
    const data = JSON.parse(raw);
    return {
      ...DEFAULTS,
      ...data,
      armory: {
        ...DEFAULTS.armory,
        ...(data.armory || {}),
      },
    };
  } catch (_) {
    return cloneDefaults();
  }
}

export function persistSave(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch (_) {}
}

export function resetSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (_) {}
  const fresh = cloneDefaults();
  persistSave(fresh);
  return fresh;
}
