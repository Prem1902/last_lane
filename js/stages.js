// Stage timeline generator: shoot-to-flip gates, weapon barrels, TNT, hordes, and Boss
import { GAME } from './config.js';

function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function buildStagePlan(stage) {
  const events = [];
  const scale = 1 + (stage - 1) * 0.34;
  const distGoal = GAME.STAGE_BASE_DIST + Math.min(110, (stage - 1) * 18);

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
      hp: Math.max(1, Math.round(hpMul * (1 + (stage - 1) * 0.42))),
      center,
      done: false,
    });
  };

  // Opening choice: immediately teaches shoot-to-flip red gate vs small blue gate!
  pushGates(18, { mode: 'add', val: -5 - stage }, { mode: 'add', val: 2 });

  // First bite-sized zombie pack
  pushHorde(36, 8 + stage * 2, 'shambler', 3.0, 1.1, 0.5);

  // Early weapon barrel (classic Last Z viral pull!)
  const firstWeapon = stage % 2 === 1 ? 'shotgun' : 'minigun';
  pushBarrel(54, -2.05, 'weapon', 16 + stage * 6, firstWeapon);
  pushBarrel(58, 2.1, 'tnt', 6);
  pushHorde(62, 11 + stage * 3, 'shambler', 2.4, 1.25, 1.4);

  // Risk/reward multiplier gate
  pushGates(84, { mode: 'add', val: -10 - stage * 2 }, { mode: 'mul', val: 2, hpToUnlock: 22 + stage * 7 });

  // Fast runner flank + Brute guard
  pushHorde(106, 10 + stage * 3, 'runner', 3.3, 1.15, -0.4);
  pushBarrel(116, 1.85, 'squad', 18 + stage * 7, 4 + stage);
  pushHorde(124, 2 + Math.floor(stage * 0.9), 'brute', 2.4, 5.2, 0);

  // Mid-late explosive payoff
  pushBarrel(140, -1.7, 'tnt', 6);
  pushHorde(142, 15 + stage * 3, 'shambler', 3.4, 1.45, -0.2);

  // Power weapon crate right before final wave
  const lateWeapon = stage >= 2 ? 'rocket' : 'minigun';
  pushBarrel(158, 0.0, 'weapon', 26 + stage * 8, lateWeapon);

  // Tough double-red gate trap! Both hurt if you don't shoot them!
  pushGates(
    176,
    { mode: 'add', val: -12 - stage * 2 },
    { mode: 'add', val: -6 - stage }
  );

  // Final escort horde leading into Boss
  pushHorde(194, 13 + stage * 3, 'runner', 3.4, 1.35, 0);

  if (distGoal > 218) {
    pushGates(
      212,
      { mode: 'add', val: 3 + stage },
      { mode: 'mul', val: 2, hpToUnlock: 26 + stage * 8 }
    );
    pushHorde(232, 16 + stage * 3, 'shambler', 3.3, 1.6, 0);
  }

  // Boss wave!
  const bossHp = Math.round(235 * scale * (1 + Math.max(0, stage - 1) * 0.32));
  events.push({
    dist: distGoal,
    type: 'boss',
    hp: bossHp,
    escortCount: 10 + stage * 2,
    done: false,
  });

  // Sort strictly by distance
  events.sort((a, b) => a.dist - b.dist);
  return { stage, distGoal, events, bossHp };
}

export function randomBetween(a, b) {
  return rand(a, b);
}
