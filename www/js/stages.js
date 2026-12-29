// Multi-wave escalating stage timeline generator (3 waves + Bridge Boss)
import { GAME } from './config.js';

function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function buildStagePlan(stage) {
  const events = [];
  const scale = 1 + (stage - 1) * 0.36;
  const distGoal = GAME.STAGE_BASE_DIST + Math.min(220, (stage - 1) * 32);

  const pushGates = (dist, left, right) => {
    events.push({ dist, type: 'gates', left, right, done: false });
  };
  const pushBarrel = (dist, x, kind, hp, value = null) => {
    events.push({ dist, type: 'barrel', x, kind, hp: Math.round(hp), value, done: false });
  };
  const pushHorde = (dist, count, kind = 'shambler', spreadX = 3.2, hpMul = 1, center = 0) => {
    events.push({
      dist,
      type: 'horde',
      count: Math.round(count),
      kind,
      spreadX,
      hp: Math.max(1, Math.round(hpMul * (1 + (stage - 1) * 0.48))),
      center,
      done: false,
    });
  };
  const pushWaveBanner = (dist, label, speedMul = 1.0) => {
    events.push({ dist, type: 'wave', label, speedMul, done: false });
  };

  // === WAVE 1/3 — Opening Skirmish ===
  pushWaveBanner(4, 'WAVE 1 / 3', 1.0);
  pushGates(22, { mode: 'add', val: -6 - stage }, { mode: 'add', val: 2 });
  pushHorde(42, 10 + stage * 2, 'shambler', 3.1, 1.2, 0.4);
  const firstWeapon = stage % 2 === 1 ? 'shotgun' : 'minigun';
  pushBarrel(64, -2.0, 'weapon', 18 + stage * 7, firstWeapon);
  pushBarrel(68, 2.05, 'tnt', 6);
  pushHorde(72, 13 + stage * 3, 'shambler', 2.6, 1.35, 1.2);
  pushGates(98, { mode: 'add', val: -9 - stage * 2 }, { mode: 'add', val: 3 });
  pushHorde(118, 12 + stage * 3, 'runner', 3.2, 1.2, -0.3);
  pushBarrel(134, 1.85, 'squad', 20 + stage * 7, 4 + Math.min(8, stage));

  // === WAVE 2/3 — Speed Surge & Risky Gates ===
  pushWaveBanner(152, 'WAVE 2 / 3 • FAST!', 1.18);
  pushGates(
    168,
    stage >= 2 ? { mode: 'div', val: 2, hpToFlip: 14 + stage * 4 } : { mode: 'add', val: -12 - stage * 2 },
    { mode: 'mul', val: 2, hpToUnlock: 28 + stage * 8 }
  );
  pushHorde(190, 4 + Math.floor(stage * 0.9), 'brute', 2.7, 5.4, 0);
  pushBarrel(210, -1.8, 'tnt', 7);
  pushHorde(212, 18 + stage * 3, 'shambler', 3.5, 1.5, -0.2);
  pushGates(
    238,
    { mode: 'add', val: -14 - stage * 2 },
    { mode: 'add', val: -7 - stage }
  );
  pushBarrel(260, 0.0, 'weapon', 28 + stage * 9, stage >= 2 ? 'rocket' : 'minigun');
  pushHorde(276, 16 + stage * 3, 'runner', 3.5, 1.4, 0);

  // === WAVE 3/3 — Heavy Onslaught ===
  pushWaveBanner(298, 'WAVE 3 / 3 • HORDE!', 1.08);
  pushBarrel(316, -2.0, 'squad', 24 + stage * 8, 5 + Math.min(8, stage));
  pushBarrel(318, 2.0, 'tnt', 7);
  pushHorde(324, 20 + stage * 4, 'shambler', 3.6, 1.65, 0);
  pushGates(
    350,
    { mode: 'div', val: 2, hpToFlip: 18 + stage * 5 },
    { mode: 'add', val: -10 - stage * 2 }
  );
  pushHorde(372, 4 + Math.floor(stage * 1.1), 'brute', 3.0, 6.2, 0);
  pushHorde(390, 16 + stage * 3, 'runner', 3.4, 1.55, 0);
  pushBarrel(406, 1.4, 'weapon', 30 + stage * 9, 'minigun');

  // Extra marathon segment for higher stages
  let cursor = 432;
  while (cursor < distGoal - 30) {
    pushGates(
      cursor,
      { mode: 'add', val: -14 - stage * 2 },
      { mode: 'mul', val: 2, hpToUnlock: 34 + stage * 8 }
    );
    pushHorde(cursor + 24, 18 + stage * 3, 'runner', 3.5, 1.7, 0);
    pushBarrel(cursor + 40, -1.6, 'tnt', 7);
    pushHorde(cursor + 44, 3 + Math.floor(stage * 0.8), 'brute', 2.8, 6.5, 0.3);
    cursor += 66;
  }

  // === Boss Wave ===
  const bossHp = Math.round(310 * scale * (1 + Math.max(0, stage - 1) * 0.34));
  events.push({
    dist: distGoal,
    type: 'boss',
    hp: bossHp,
    escortCount: 14 + stage * 2,
    done: false,
  });

  events.sort((a, b) => a.dist - b.dist);
  return { stage, distGoal, events, bossHp };
}

export function randomBetween(a, b) {
  return rand(a, b);
}
