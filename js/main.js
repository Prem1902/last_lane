import { LastLaneGame } from './engine3d.js?v=7';

const el = (id) => document.getElementById(id);

const ui = {
  hud: el('hud'),
  hudStage: el('hud-stage'),
  hudSquad: el('hud-squad'),
  hudCoins: el('hud-coins'),
  hudKills: el('hud-kills'),
  hudProgress: el('hud-progress'),
  hudWeapon: el('hud-weapon'),
  speedBtn: el('speed-btn'),
  toastBanner: el('toast-banner'),
  modePill: el('mode-pill'),
  dragHint: el('drag-hint'),
  bossHud: el('boss-hud'),
  bossHpFill: el('boss-hp-fill'),
  bossHpText: el('boss-hp-text'),
  redFlash: el('red-flash'),
  blueFlash: el('blue-flash'),
  gfxBtn: el('gfx-btn'),
  muteBtn: el('mute-btn'),
  homeBtn: el('home-btn'),

  menuOverlay: el('menu-overlay'),
  menuStage: el('menu-stage'),
  menuCoins: el('menu-coins'),
  menuKills: el('menu-kills'),
  diffDesc: el('diff-desc'),
  diffEasy: el('diff-easy'),
  diffMedium: el('diff-medium'),
  diffHard: el('diff-hard'),
  playBtn: el('play-btn'),
  playBtnLabel: el('play-btn-label'),
  playShotgunBtn: el('play-shotgun-btn'),
  armoryBtn: el('armory-btn'),

  armoryOverlay: el('armory-overlay'),
  armoryCoins: el('armory-coins'),
  armoryCapNote: el('armory-cap-note'),
  armoryList: el('armory-list'),
  armoryResetBtn: el('armory-reset-btn'),
  armoryCloseBtn: el('armory-close-btn'),

  reviveOverlay: el('revive-overlay'),
  reviveSub: el('revive-sub'),
  reviveAdBtn: el('revive-ad-btn'),
  reviveSkipBtn: el('revive-skip-btn'),

  resultOverlay: el('result-overlay'),
  resBadge: el('res-badge'),
  resTitle: el('res-title'),
  resSub: el('res-sub'),
  resHint: el('res-hint'),
  resKills: el('res-kills'),
  resSquad: el('res-squad'),
  resCoins: el('res-coins'),
  doubleCoinsBtn: el('double-coins-btn'),
  nextBtn: el('next-btn'),
  shareBtn: el('share-btn'),
  resArmoryBtn: el('res-armory-btn'),
  resMenuBtn: el('res-menu-btn'),

  adModal: {
    modal: el('ad-modal'),
    title: el('ad-title'),
    bar: el('ad-bar'),
    timer: el('ad-timer'),
    cancel: el('ad-cancel'),
  },
};

const canvas = el('game-canvas');
try {
  window.game = new LastLaneGame(canvas, ui);
} catch (err) {
  console.error('WebGL init failed:', err);
  el('menu-overlay').innerHTML = `<div class="card"><h2 style="margin:0;color:#ff7a85">WebGL Unavailable</h2><p class="menu-sub">Please enable hardware acceleration or use a modern mobile browser.</p></div>`;
}
