import * as THREE from '../vendor/three.module.js';
import {
  GAME,
  WEAPONS,
  SPEED_MODES,
  DIFFICULTY_MODES,
  ARMORY_ITEMS,
  armoryCapForStage,
  armoryCost,
  armoryDamageMult,
  armoryFireRateMult,
  armoryStartSquadBonus,
  armoryGateBonus,
} from './config.js?v=7';
import { buildStagePlan, randomBetween } from './stages.js?v=7';
import { sfx } from './audio.js?v=7';
import { loadSave, persistSave, resetSave } from './storage.js?v=7';
import { AdService } from './ads.js?v=7';

const ARMORY_ICONS = {
  damage: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>',
  fireRate: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  startSquad: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><circle cx="17" cy="8" r="2.4"/><path d="M21 20v-1.5a3.5 3.5 0 0 0-2.5-3.3"/></svg>',
  gateBonus: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 12h6M12 9v6"/></svg>',
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function makeTextTexture(w = 256, h = 128) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas: c, ctx, tex };
}

function drawGateCanvas(entry, gate) {
  const { ctx, canvas, tex } = entry;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const isGood =
    gate.mode === 'mul'
      ? !gate.locked
      : gate.mode === 'div'
      ? gate.val <= 1
      : gate.val > 0;
  const bg = isGood ? 'rgba(22, 128, 245, 0.9)' : 'rgba(208, 36, 44, 0.92)';
  const edge = isGood ? '#9be0ff' : '#ff9ca1';

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, h - 20, 22);
  ctx.fill();

  ctx.strokeStyle = edge;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (gate.mode === 'div') {
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.fillText(`÷${gate.val}`, w / 2, h / 2 - 14);
    ctx.fillStyle = '#ffe58f';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(`SHOOT: ${Math.ceil(gate.hpLeft)}`, w / 2, h / 2 + 30);
  } else if (gate.mode === 'mul') {
    if (gate.locked) {
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillText(`×${gate.val} LOCKED`, w / 2, h / 2 - 20);
      ctx.fillStyle = '#ffe58f';
      ctx.font = '800 26px system-ui, sans-serif';
      ctx.fillText(`SHOOT: ${Math.ceil(gate.hpLeft)}`, w / 2, h / 2 + 24);
    } else {
      ctx.font = '900 76px system-ui, sans-serif';
      ctx.fillText(`×${gate.val}`, w / 2, h / 2 + 2);
    }
  } else {
    const rounded = Math.round(gate.val);
    const label = rounded >= 0 ? `+${rounded}` : `${rounded}`;
    ctx.font = '900 74px system-ui, sans-serif';
    ctx.fillText(label, w / 2, h / 2 - 6);
    if (!isGood) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = '800 21px system-ui, sans-serif';
      ctx.fillText('AVOID / SHOOT', w / 2, h - 29);
    }
  }
  tex.needsUpdate = true;
}

function drawBarrelCanvas(entry, barrel) {
  const { ctx, canvas, tex } = entry;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  let topLabel = '';
  let accent = '#ffd166';
  if (barrel.kind === 'weapon') {
    topLabel = WEAPONS[barrel.value].label;
    accent = WEAPONS[barrel.value].color;
  } else if (barrel.kind === 'squad') {
    topLabel = `+${barrel.value} SQUAD`;
    accent = '#66c2ff';
  } else {
    topLabel = 'TNT BOOM';
    accent = '#ff7b6b';
  }

  ctx.fillStyle = 'rgba(14, 20, 28, 0.86)';
  ctx.beginPath();
  ctx.roundRect(10, 12, w - 20, h - 24, 18);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(topLabel, w / 2, h * 0.36);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`${Math.max(1, Math.ceil(barrel.hp))}`, w / 2, h * 0.7);
  tex.needsUpdate = true;
}

export class LastLaneGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;

    this.save = loadSave();
    sfx.setMuted(this.save.muted);

    this.adService = new AdService({
      onComplete: () => {
        this.save.adsWatched = (this.save.adsWatched || 0) + 1;
        persistSave(this.save);
      },
      modalEls: ui.adModal,
    });

    this.screen = 'menu'; // menu | play | revive | victory | gameover
    this.stage = 1;
    this.plan = null;
    this.dist = 0;
    this.scrollSpeed = GAME.BASE_SCROLL_SPEED;
    this.kills = 0;
    this.runCoins = 0;
    this.maxSquad = 5;
    this.squad = 5;
    this.playerX = 0;
    this.targetX = 0;
    this.weaponId = 'rifle';
    this.weaponTimer = 0;
    this.fireAccum = 0;
    this.shieldTimer = 0;
    this.reviveUsed = false;
    this.doubleUsed = false;
    this.starterShotgun = false;
    this.contactCooldown = 0;
    this.speedIdx = 0;
    this.difficultyId = DIFFICULTY_MODES[this.save.difficulty] ? this.save.difficulty : 'hard';
    this.gfxQuality = this.save.gfxQuality === 'low' ? 'low' : 'high';
    this.waveSpeedMul = 1.0;
    this.jamTimer = 0;
    this.toastTimer = 0;
    this.dragHintTimer = 0;

    this.gates = [];
    this.barrels = [];
    this.pickups = [];
    this.zombies = [];
    this.bullets = [];
    this.particles = [];
    this.shells = [];
    this.boss = null;

    this.time = 0;
    this.shake = 0;
    this.redFlash = 0;
    this.blueFlash = 0;
    this.keys = { left: false, right: false };
    this.dragging = false;
    this.dragStartX = 0;
    this.dragBasePlayerX = 0;

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this._initThree();
    this._initEnvironment();
    this._initPools();
    this._initBossModel();
    this._applyGfxQuality();
    this._bindEvents();
    this._syncMenu();
    this._syncMuteIcon();

    this._last = performance.now();
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = this.gfxQuality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#5a92c4');
    this.scene.fog = new THREE.Fog('#8eb4d1', 44, 114);

    // Balanced crisp daylight: cool sky fill + strong warm directional sun with soft shadows
    const hemi = new THREE.HemisphereLight('#cfe8ff', '#454b52', 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2d6', 1.68);
    sun.position.set(16, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 92;
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -46;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.sunLight = sun;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#7cc6ff', 0.36);
    rim.position.set(-14, 10, -10);
    this.scene.add(rim);

    // Camera framed behind and above squad for clean long sightlines
    this.camera = new THREE.PerspectiveCamera(48, 9 / 16, 0.5, 160);
    this.camera.position.set(0, 10.6, 13.8);
    this.camera.lookAt(0, 1.2, -14);

    this.gateGroup = new THREE.Group();
    this.barrelGroup = new THREE.Group();
    this.pickupGroup = new THREE.Group();
    this.scene.add(this.gateGroup);
    this.scene.add(this.barrelGroup);
    this.scene.add(this.pickupGroup);

    // Rich daytime sky gradient matching fog #8eb4d1 at horizon
    const skyC = document.createElement('canvas');
    skyC.width = 4;
    skyC.height = 256;
    const sc = skyC.getContext('2d');
    const sg = sc.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0.0, '#2a669f');
    sg.addColorStop(0.5, '#629bc9');
    sg.addColorStop(0.84, '#8eb4d1');
    sg.addColorStop(1.0, '#8eb4d1');
    sc.fillStyle = sg;
    sc.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyC);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 120),
      new THREE.MeshBasicMaterial({ map: skyTex, fog: false, depthWrite: false })
    );
    skyPlane.position.set(0, 24, -126);
    this.scene.add(skyPlane);

    this.recoil = 0;
    this.muzzleTimer = 0;

    this._resize();
  }

  _initEnvironment() {
    // Rich weathered charcoal PBR asphalt (albedo + roughness + bump maps) so shadows & bullets pop!
    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 512;
    roadCanvas.height = 512;
    const rc = roadCanvas.getContext('2d');

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = 512;
    roughCanvas.height = 512;
    const rgc = roughCanvas.getContext('2d');

    rc.fillStyle = '#3d4349';
    rc.fillRect(0, 0, 512, 512);
    rgc.fillStyle = '#d6d6d6';
    rgc.fillRect(0, 0, 512, 512);

    // Asphalt mineral aggregate grit
    for (let i = 0; i < 4200; i++) {
      const gx = Math.random() * 512;
      const gy = Math.random() * 512;
      const sz = Math.random() < 0.7 ? 2 : 3;
      const a = 0.04 + Math.random() * 0.09;
      rc.fillStyle = Math.random() < 0.5 ? `rgba(180,188,196,${a})` : `rgba(18,22,26,${a + 0.04})`;
      rc.fillRect(gx, gy, sz, sz);
      const rv = Math.random() < 0.5 ? 215 : 240;
      rgc.fillStyle = `rgb(${rv},${rv},${rv})`;
      rgc.fillRect(gx, gy, sz, sz);
    }
    // Tire wear darkened tracks (dual lanes, slightly glossier!)
    [98, 166, 312, 380].forEach((tx) => {
      const grad = rc.createLinearGradient(tx - 16, 0, tx + 38, 0);
      grad.addColorStop(0, 'rgba(18,20,24,0)');
      grad.addColorStop(0.5, 'rgba(18,20,24,0.28)');
      grad.addColorStop(1, 'rgba(18,20,24,0)');
      rc.fillStyle = grad;
      rc.fillRect(tx - 16, 0, 54, 512);
      rgc.fillStyle = 'rgba(150,150,150,0.45)';
      rgc.fillRect(tx - 6, 0, 34, 512);
    });
    // Subtle road cracks
    rc.strokeStyle = 'rgba(16,18,22,0.48)';
    rc.lineWidth = 1.6;
    for (let c = 0; c < 6; c++) {
      let cx = 60 + Math.random() * 392;
      let cy = Math.random() * 512;
      rc.beginPath();
      rc.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 26;
        cy += 10 + Math.random() * 20;
        rc.lineTo(cx, cy);
      }
      rc.stroke();
    }
    // Bridge expansion joint strips
    rc.fillStyle = 'rgba(20,24,28,0.68)';
    rc.fillRect(0, 0, 512, 6);
    rc.fillRect(0, 254, 512, 5);
    // Symmetric crisp amber shoulder lines
    rc.fillStyle = '#e5b02f';
    rc.fillRect(18, 0, 12, 512);
    rc.fillRect(482, 0, 12, 512);
    // Crisp white dashed center divider
    rc.fillStyle = 'rgba(232,238,244,0.92)';
    for (let y = 0; y < 512; y += 128) {
      rc.fillRect(250, y + 20, 12, 68);
    }

    const roadTex = new THREE.CanvasTexture(roadCanvas);
    roadTex.wrapS = THREE.RepeatWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 18);
    roadTex.colorSpace = THREE.SRGBColorSpace;
    roadTex.anisotropy = 4;
    this.roadTex = roadTex;

    const roughTex = new THREE.CanvasTexture(roughCanvas);
    roughTex.wrapS = THREE.RepeatWrapping;
    roughTex.wrapT = THREE.RepeatWrapping;
    roughTex.repeat.set(1, 18);
    this.roughTex = roughTex;

    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(GAME.ROAD_HALF_W * 2 + 0.9, 195),
      new THREE.MeshStandardMaterial({
        map: roadTex,
        roughnessMap: roughTex,
        bumpMap: roadTex,
        bumpScale: 0.045,
        roughness: 0.9,
        metalness: 0.04,
      })
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, -76);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Rich deep river/sea backdrop below elevated highway
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 260),
      new THREE.MeshBasicMaterial({ color: '#2b5d82' })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -14, -76);
    this.scene.add(water);

    // Panelled rough concrete guardrail texture
    const concC = document.createElement('canvas');
    concC.width = 256;
    concC.height = 128;
    const cc = concC.getContext('2d');
    cc.fillStyle = '#7b8288';
    cc.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 800; i++) {
      const a = 0.04 + Math.random() * 0.06;
      cc.fillStyle = Math.random() < 0.5 ? `rgba(220,224,228,${a})` : `rgba(38,42,46,${a})`;
      cc.fillRect(Math.random() * 256, Math.random() * 128, 3, 3);
    }
    cc.fillStyle = 'rgba(30,34,38,0.35)';
    cc.fillRect(0, 0, 4, 128);
    cc.fillRect(126, 0, 4, 128);
    const concTex = new THREE.CanvasTexture(concC);
    concTex.wrapS = THREE.RepeatWrapping;
    concTex.wrapT = THREE.RepeatWrapping;
    concTex.repeat.set(22, 1);
    concTex.colorSpace = THREE.SRGBColorSpace;

    // Clean symmetric concrete highway guardrails + coping cap on BOTH sides
    const railGeo = new THREE.BoxGeometry(0.62, 0.96, 195);
    const railMat = new THREE.MeshStandardMaterial({
      map: concTex,
      bumpMap: concTex,
      bumpScale: 0.03,
      roughness: 0.84,
    });
    const capGeo = new THREE.BoxGeometry(0.76, 0.16, 195);
    const capMat = new THREE.MeshStandardMaterial({ color: '#b9c0c7', roughness: 0.72 });
    [-GAME.ROAD_HALF_W - 0.55, GAME.ROAD_HALF_W + 0.55].forEach((x) => {
      const r = new THREE.Mesh(railGeo, railMat);
      r.position.set(x, 0.48, -76);
      r.castShadow = true;
      r.receiveShadow = true;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(x, 1.0, -76);
      cap.receiveShadow = true;
      this.scene.add(r, cap);
    });

    // Symmetric streetlights + clean distant city skyline (NO blue blocks, NO floating overpass!)
    this.scrollProps = [];
    const poleMat = new THREE.MeshStandardMaterial({ color: '#586169', roughness: 0.65 });
    const lampMat = new THREE.MeshBasicMaterial({ color: '#f8f3e2' });
    const bldColors = ['#7c90a1', '#8d9ba6', '#6b8091', '#9aa3ab'];
    for (let i = 0; i < 16; i++) {
      const z = -112 + i * 8.6;
      [-1, 1].forEach((side) => {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, 0.18), poleMat);
        pole.position.y = 2.2;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.14), poleMat);
        arm.position.set(-side * 0.45, 4.35, 0);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), lampMat);
        lamp.position.set(-side * 0.78, 4.24, 0);
        g.add(pole, arm, lamp);
        g.position.set(side * (GAME.ROAD_HALF_W + 0.68), 0, z);
        this.scene.add(g);
        this.scrollProps.push({ obj: g, zLimit: 18, zReset: -119 });
      });
    }

    for (let i = 0; i < 18; i++) {
      const z = -115 + i * 7.6;
      [-1, 1].forEach((side) => {
        const h = randomBetween(11, 32);
        const w = randomBetween(4, 9);
        const d = randomBetween(4, 9);
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          new THREE.MeshStandardMaterial({
            color: bldColors[Math.floor(Math.random() * bldColors.length)],
            roughness: 0.9,
          })
        );
        b.position.set(side * randomBetween(13, 28), h / 2 - 10, z);
        this.scene.add(b);
        this.scrollProps.push({ obj: b, zLimit: 20, zReset: -116 });
      });
    }
  }

  _initPools() {
    // Ground blob shadow shared pool
    const shadowGeo = new THREE.CircleGeometry(0.52, 12);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });

    // === SQUAD SOLDIERS (lime-olive exosuit + dark harness + electric cyan muzzle flash) ===
    const maxS = GAME.MAX_VISIBLE_SOLDIERS;
    // Legs + boots
    this.soldierLegL = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.15, 0.38, 0.16),
      new THREE.MeshStandardMaterial({ color: '#708c20', roughness: 0.62 }),
      maxS
    );
    this.soldierLegR = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.15, 0.38, 0.16),
      new THREE.MeshStandardMaterial({ color: '#708c20', roughness: 0.62 }),
      maxS
    );
    // Lime-olive armored chest rig
    this.soldierBodies = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.46, 0.48, 0.3),
      new THREE.MeshStandardMaterial({ color: '#99bf26', roughness: 0.4, metalness: 0.14 }),
      maxS
    );
    // Black tactical backpack / harness (pops hard from chase camera!)
    this.soldierPacks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.32, 0.36, 0.18),
      new THREE.MeshStandardMaterial({ color: '#1b2024', roughness: 0.52, metalness: 0.25 }),
      maxS
    );
    // Shoulder pauldrons / arms
    this.soldierShL = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.16, 0.3, 0.16),
      new THREE.MeshStandardMaterial({ color: '#a5cc2d', roughness: 0.42 }),
      maxS
    );
    this.soldierShR = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.16, 0.3, 0.18),
      new THREE.MeshStandardMaterial({ color: '#a5cc2d', roughness: 0.42 }),
      maxS
    );
    // Dark olive tactical helmet
    this.soldierHeads = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.21, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#3b471d', roughness: 0.42, metalness: 0.2 }),
      maxS
    );
    // Helmet brim / cyan comms visor
    this.soldierVisors = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.35, 0.08, 0.28),
      new THREE.MeshStandardMaterial({ color: '#7cf4ff', roughness: 0.2, metalness: 0.5, emissive: '#1e7894', emissiveIntensity: 0.65 }),
      maxS
    );
    // Heavy rotary gun / weapon barrel
    this.soldierGuns = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.15, 0.16, 0.84),
      new THREE.MeshStandardMaterial({ color: '#1f252b', roughness: 0.3, metalness: 0.68 }),
      maxS
    );
    // Crisp fiery amber-orange barrel muzzle spark (NO cloudy white blob covering soldiers!)
    const fC = document.createElement('canvas');
    fC.width = 64;
    fC.height = 64;
    const fc = fC.getContext('2d');
    const fg = fc.createRadialGradient(32, 32, 2, 32, 32, 26);
    fg.addColorStop(0.0, 'rgba(255,250,210,1)');
    fg.addColorStop(0.35, 'rgba(255,168,42,0.95)');
    fg.addColorStop(0.75, 'rgba(255,86,18,0.45)');
    fg.addColorStop(1.0, 'rgba(255,60,0,0)');
    fc.fillStyle = fg;
    fc.fillRect(0, 0, 64, 64);
    const fTex = new THREE.CanvasTexture(fC);
    fTex.colorSpace = THREE.SRGBColorSpace;
    const flashGeo = new THREE.PlaneGeometry(0.55, 0.55);
    this.soldierFlashes = new THREE.InstancedMesh(
      flashGeo,
      new THREE.MeshBasicMaterial({
        map: fTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      maxS
    );

    this.soldierShadows = new THREE.InstancedMesh(shadowGeo, shadowMat, maxS);

    const soldierPools = [
      this.soldierLegL,
      this.soldierLegR,
      this.soldierBodies,
      this.soldierPacks,
      this.soldierShL,
      this.soldierShR,
      this.soldierHeads,
      this.soldierVisors,
      this.soldierGuns,
      this.soldierFlashes,
      this.soldierShadows,
    ];
    soldierPools.forEach((m) => {
      m.count = 0;
      m.frustumCulled = false;
      if (m !== this.soldierFlashes && m !== this.soldierShadows) {
        m.castShadow = true;
      }
      this.scene.add(m);
    });

    // Shield ring visual for Revive invulnerability
    this.shieldRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.85, 32),
      new THREE.MeshBasicMaterial({ color: '#66e0ff', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    this.shieldRing.rotation.x = -Math.PI / 2;
    this.shieldRing.position.y = 0.08;
    this.shieldRing.visible = false;
    this.scene.add(this.shieldRing);

    // Tapered 3D metallic bullet slugs (brass nose + casing body — reads like REAL bullets!)
    const bulGeo = new THREE.CylinderGeometry(0.055, 0.095, 0.68, 7);
    bulGeo.rotateX(Math.PI / 2);
    const bulMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.25,
      metalness: 0.7,
      emissive: '#a85a00',
      emissiveIntensity: 0.55,
    });
    this.bulletMesh = new THREE.InstancedMesh(bulGeo, bulMat, GAME.MAX_BULLETS);
    this.bulletMesh.count = 0;
    this.bulletMesh.frustumCulled = false;
    this.scene.add(this.bulletMesh);

    // Flying ejected brass shell casings pool
    const shellGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.14, 5);
    const shellMat = new THREE.MeshStandardMaterial({ color: '#e5b842', roughness: 0.3, metalness: 0.85 });
    this.shellMesh = new THREE.InstancedMesh(shellGeo, shellMat, GAME.MAX_SHELLS);
    this.shellMesh.count = 0;
    this.shellMesh.frustumCulled = false;
    this.scene.add(this.shellMesh);

    // === ZOMBIES (hunched articulated shamblers / runners / armored brutes) ===
    const maxZ = GAME.MAX_ZOMBIES;
    this.zombieLegL = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.15, 0.36, 0.17),
      new THREE.MeshStandardMaterial({ color: '#272c30', roughness: 0.85 }),
      maxZ
    );
    this.zombieLegR = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.15, 0.36, 0.17),
      new THREE.MeshStandardMaterial({ color: '#272c30', roughness: 0.85 }),
      maxZ
    );
    this.zombieBodies = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.5, 0.54, 0.32),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.74 }),
      maxZ
    );
    // Outstretched grasping zombie arms!
    this.zombieArmL = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.13, 0.14, 0.54),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }),
      maxZ
    );
    this.zombieArmR = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.13, 0.14, 0.54),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }),
      maxZ
    );
    // Sculpted low-poly skull/head
    this.zombieHeads = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.22, 1),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.68 }),
      maxZ
    );
    // Glowing menace eyes facing the squad
    this.zombieEyes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.24, 0.06, 0.08),
      new THREE.MeshBasicMaterial({ color: '#ffe04d' }),
      maxZ
    );
    this.zombieShadows = new THREE.InstancedMesh(shadowGeo, shadowMat, maxZ);

    const zombiePools = [
      this.zombieLegL,
      this.zombieLegR,
      this.zombieBodies,
      this.zombieArmL,
      this.zombieArmR,
      this.zombieHeads,
      this.zombieEyes,
      this.zombieShadows,
    ];
    zombiePools.forEach((m) => {
      m.count = 0;
      m.frustumCulled = false;
      if (m !== this.zombieEyes && m !== this.zombieShadows) {
        m.castShadow = true;
      }
      this.scene.add(m);
    });

    // Chunk particles pool
    const ptGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const ptMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.particleMesh = new THREE.InstancedMesh(ptGeo, ptMat, GAME.MAX_PARTICLES);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
  }

  _initBossModel() {
    const g = new THREE.Group();
    this.bossSkinMat = new THREE.MeshStandardMaterial({
      color: '#c98a63',
      roughness: 0.62,
      metalness: 0.05,
      emissive: '#000000',
      emissiveIntensity: 0,
    });
    this.bossPantsMat = new THREE.MeshStandardMaterial({
      color: '#2d3136',
      roughness: 0.78,
      emissive: '#000000',
      emissiveIntensity: 0,
    });
    this.bossStrapMat = new THREE.MeshStandardMaterial({ color: '#1f1b18', roughness: 0.55 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffe078' });

    // Massive Muscular Shirtless Torso (sculpted rounded upper back, chest, pecs & abs!)
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 0.98, 1.56, 12), this.bossSkinMat);
    chest.scale.set(1.0, 1.0, 0.72);
    chest.position.y = 2.86;
    const pecL = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), this.bossSkinMat);
    pecL.scale.set(1.05, 0.78, 0.75);
    pecL.position.set(-0.56, 3.04, 0.56);
    const pecR = pecL.clone();
    pecR.position.x = 0.56;
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.92, 0.95, 10), this.bossSkinMat);
    waist.scale.set(1.0, 1.0, 0.78);
    waist.position.y = 1.98;

    // Dark Leather X-Chest Harness Straps (matches photo-1/3!)
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.95, 1.62), this.bossStrapMat);
    strapL.position.set(-0.52, 2.75, 0.02);
    strapL.rotation.z = -0.34;
    const strapR = strapL.clone();
    strapR.position.x = 0.52;
    strapR.rotation.z = 0.34;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.32, 1.44), this.bossStrapMat);
    belt.position.y = 1.58;

    // Sculpted Heavy Trapezius & Small Hunched Mutant Head
    const trap = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), this.bossSkinMat);
    trap.scale.set(1.18, 0.55, 0.85);
    trap.position.set(0, 3.58, -0.08);
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), this.bossSkinMat);
    head.position.set(0, 3.88, 0.44);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.12), eyeMat);
    eyeL.position.set(-0.2, 3.94, 0.98);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.2;

    // Massive Rounded Deltoid Shoulders & Tapered Muscular Arms
    const shGeo = new THREE.SphereGeometry(0.76, 12, 8);
    const shL = new THREE.Mesh(shGeo, this.bossSkinMat);
    shL.position.set(-1.58, 3.22, 0.05);
    const shR = shL.clone();
    shR.position.x = 1.58;

    this.bossArmL = new THREE.Group();
    this.bossArmL.position.set(-1.68, 3.06, 0.08);
    const bicepL = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.4, 1.2, 10), this.bossSkinMat);
    bicepL.position.y = -0.62;
    const bandL = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.2, 10), this.bossStrapMat);
    bandL.position.y = -0.58;
    const foreL = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.34, 1.18, 10), this.bossSkinMat);
    foreL.position.set(0, -1.62, 0.16);
    const fistL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 0), this.bossSkinMat);
    fistL.position.set(0, -2.26, 0.22);
    this.bossArmL.add(bicepL, bandL, foreL, fistL);

    this.bossArmR = this.bossArmL.clone();
    this.bossArmR.position.x = 1.68;

    // Dark Torn Cargo Pants + Knee Pads + Bare Feet
    this.bossLegL = new THREE.Group();
    this.bossLegL.position.set(-0.62, 1.5, 0);
    const thighL = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.15, 0.92), this.bossPantsMat);
    thighL.position.y = -0.56;
    const kneeL = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.28), this.bossStrapMat);
    kneeL.position.set(0, -0.92, 0.48);
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.28, 0.96), this.bossSkinMat);
    footL.position.set(0, -1.28, 0.18);
    this.bossLegL.add(thighL, kneeL, footL);

    this.bossLegR = this.bossLegL.clone();
    this.bossLegR.position.x = 0.62;

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.55, 22),
      new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.42, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;

    g.add(
      chest, pecL, pecR, waist, strapL, strapR, belt, trap, head, eyeL, eyeR,
      shL, shR, this.bossArmL, this.bossArmR, this.bossLegL, this.bossLegR, shadow
    );
    g.visible = false;
    this.bossMesh = g;
    this.bossMesh.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    this.scene.add(g);
  }

  _resize() {
    const parent = this.canvas.parentElement;
    const w = Math.max(260, parent.clientWidth);
    const h = Math.max(380, parent.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());

    this.canvas.addEventListener('pointerdown', (e) => {
      sfx.unlock();
      if (this.screen !== 'play') return;
      this.dragging = true;
      this.dragStartX = e.clientX;
      this.dragBasePlayerX = this.targetX;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging || this.screen !== 'play') return;
      const rect = this.canvas.getBoundingClientRect();
      const dx = (e.clientX - this.dragStartX) / Math.max(120, rect.width);
      this.targetX = clamp(this.dragBasePlayerX + dx * (GAME.PLAYER_MAX_X * 2.55), -GAME.PLAYER_MAX_X, GAME.PLAYER_MAX_X);
    });

    const endDrag = (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch (_) {}
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);

    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
      if (e.code === 'KeyR' && (this.screen === 'gameover' || this.screen === 'victory')) {
        this.startStage(this.stage);
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    });

    // Buttons
    ['easy', 'medium', 'hard'].forEach((id) => {
      const btn = id === 'easy' ? this.ui.diffEasy : id === 'medium' ? this.ui.diffMedium : this.ui.diffHard;
      if (!btn) return;
      btn.addEventListener('click', () => {
        sfx.unlock();
        sfx.click();
        this.difficultyId = id;
        this.save.difficulty = id;
        persistSave(this.save);
        this._syncMenu();
      });
    });

    this.ui.playBtn.addEventListener('click', () => {
      sfx.unlock();
      sfx.click();
      this.starterShotgun = false;
      this.startStage(this.save.bestStage || 1);
    });

    this.ui.playShotgunBtn.addEventListener('click', async () => {
      sfx.unlock();
      sfx.click();
      const ok = await this.adService.showRewarded('starter_shotgun', 'Start Stage with Shotgun');
      if (!ok) return;
      this.starterShotgun = true;
      this.startStage(this.save.bestStage || 1);
    });

    this.ui.armoryBtn.addEventListener('click', () => {
      sfx.unlock();
      sfx.click();
      this._armoryFromResult = false;
      this._openArmory();
    });
    if (this.ui.resArmoryBtn) {
      this.ui.resArmoryBtn.addEventListener('click', () => {
        sfx.unlock();
        sfx.click();
        this._armoryFromResult = true;
        this.ui.resultOverlay.classList.add('hidden');
        this._openArmory();
      });
    }
    const disarmReset = () => {
      clearTimeout(this._resetTimer);
      this._resetArmed = false;
      if (this.ui.armoryResetBtn) {
        this.ui.armoryResetBtn.textContent = 'Reset Progress';
        this.ui.armoryResetBtn.classList.remove('armed');
      }
    };
    this.ui.armoryCloseBtn.addEventListener('click', () => {
      sfx.click();
      this.ui.armoryOverlay.classList.add('hidden');
      disarmReset();
      if (this._armoryFromResult && (this.screen === 'victory' || this.screen === 'gameover')) {
        this._armoryFromResult = false;
        this._refreshResultHint();
        this.ui.resultOverlay.classList.remove('hidden');
      } else {
        this._syncMenu();
      }
    });
    if (this.ui.armoryResetBtn) {
      this.ui.armoryResetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sfx.unlock();
        sfx.click();
        if (!this._resetArmed) {
          this._resetArmed = true;
          this.ui.armoryResetBtn.textContent = '⚠ Tap Again to Confirm Reset';
          this.ui.armoryResetBtn.classList.add('armed');
          this._showToast('TAP AGAIN TO RESET', 'bad', 1.8);
          clearTimeout(this._resetTimer);
          this._resetTimer = setTimeout(disarmReset, 5000);
          return;
        }
        disarmReset();
        this.save = resetSave();
        this.difficultyId = this.save.difficulty || 'hard';
        this._armoryFromResult = false;
        this.ui.armoryOverlay.classList.add('hidden');
        this.returnToMenu();
        this._showToast('PROGRESS RESET!', 'good', 1.8);
      });
    }

    this.ui.muteBtn.addEventListener('click', () => {
      sfx.unlock();
      this.save.muted = !this.save.muted;
      sfx.setMuted(this.save.muted);
      persistSave(this.save);
      this._syncMuteIcon();
    });

    if (this.ui.gfxBtn) {
      this.ui.gfxBtn.addEventListener('click', () => {
        sfx.unlock();
        sfx.click();
        this.gfxQuality = this.gfxQuality === 'high' ? 'low' : 'high';
        this.save.gfxQuality = this.gfxQuality;
        persistSave(this.save);
        this._applyGfxQuality();
        this._showToast(this.gfxQuality === 'high' ? 'GRAPHICS: HD (SHADOWS ON)' : 'GRAPHICS: SD (FAST MODE)', 'wave', 1.2);
      });
    }

    this.ui.homeBtn.addEventListener('click', () => {
      sfx.click();
      this.returnToMenu();
    });

    if (this.ui.speedBtn) {
      this.ui.speedBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sfx.unlock();
        sfx.click();
        this.speedIdx = (this.speedIdx + 1) % SPEED_MODES.length;
        const m = SPEED_MODES[this.speedIdx];
        this.ui.speedBtn.textContent = m.label;
        this.ui.speedBtn.classList.toggle('fast', m.mult > 1.05);
        this.ui.speedBtn.classList.toggle('slow', m.mult < 0.95);
        const note = m.mult > 1.05 ? 'SPEED 1.5× • +30% Coins' : m.mult < 0.95 ? 'SPEED 0.8× • Tactical' : 'SPEED 1× • Normal';
        this._showToast(note, 'wave', 1.15);
      });
    }

    this.ui.reviveAdBtn.addEventListener('click', async () => {
      sfx.click();
      const ok = await this.adService.showRewarded('revive', '+10 Soldiers + 3s Shield');
      if (!ok) return;
      this.reviveUsed = true;
      this.squad = 10;
      this.maxSquad = Math.max(this.maxSquad, 10);
      this.shieldTimer = 3.0;
      this.screen = 'play';
      this.ui.reviveOverlay.classList.add('hidden');
      sfx.gateGood();
      this._syncHUD();
    });

    this.ui.reviveSkipBtn.addEventListener('click', () => {
      sfx.click();
      this.ui.reviveOverlay.classList.add('hidden');
      this._endStage(false);
    });

    this.ui.doubleCoinsBtn.addEventListener('click', async () => {
      if (this.doubleUsed || this.runCoins <= 0) return;
      sfx.click();
      const ok = await this.adService.showRewarded('double_coins', 'Double Stage Coins');
      if (!ok) return;
      this.doubleUsed = true;
      this.save.coins += this.runCoins;
      this.runCoins *= 2;
      persistSave(this.save);
      this.ui.resCoins.textContent = `+${this.runCoins}`;
      this.ui.doubleCoinsBtn.disabled = true;
      this.ui.doubleCoinsBtn.textContent = '2× Coins Claimed ✓';
      this._refreshResultHint();
      sfx.gateGood();
    });

    this.ui.nextBtn.addEventListener('click', () => {
      sfx.click();
      this.starterShotgun = false;
      this.startStage(this.lastWon ? this.stage + 1 : this.stage);
    });

    this.ui.shareBtn.addEventListener('click', () => {
      sfx.click();
      this._shareRun();
    });

    this.ui.resMenuBtn.addEventListener('click', () => {
      sfx.click();
      this.returnToMenu();
    });
  }

  _syncMuteIcon() {
    this.ui.muteBtn.innerHTML = this.save.muted
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
      : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>';
  }

  _applyGfxQuality() {
    const hi = this.gfxQuality === 'high';
    if (this.renderer) {
      this.renderer.shadowMap.enabled = hi;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, hi ? 1.75 : 1.0));
    }
    if (this.sunLight) {
      this.sunLight.castShadow = hi;
    }
    if (this.soldierShadows) this.soldierShadows.visible = !hi;
    if (this.zombieShadows) this.zombieShadows.visible = !hi;
    if (this.ui.gfxBtn) {
      this.ui.gfxBtn.textContent = hi ? 'HD' : 'SD';
      this.ui.gfxBtn.classList.toggle('hd', hi);
      this.ui.gfxBtn.title = hi ? 'Graphics: High (shadows ON)' : 'Graphics: Performance (shadows OFF)';
    }
  }

  _diff() {
    return DIFFICULTY_MODES[this.difficultyId] || DIFFICULTY_MODES.hard;
  }

  _armoryCap() {
    return armoryCapForStage(this.save.bestStage || 1);
  }

  _hasUpgradableSlot() {
    const cap = this._armoryCap();
    return ARMORY_ITEMS.some((item) => (this.save.armory[item.id] || 0) < cap);
  }

  _canAffordUpgrade() {
    const cap = this._armoryCap();
    return ARMORY_ITEMS.some((item) => {
      const lvl = this.save.armory[item.id] || 0;
      return lvl < cap && this.save.coins >= armoryCost(item, lvl);
    });
  }

  _syncMenu() {
    const diff = this._diff();
    const canBuy = this._canAffordUpgrade();
    const stuck = (this.save.lossStreak || 0) >= 2;
    this.ui.menuStage.textContent = `S${this.save.bestStage || 1}`;
    this.ui.menuCoins.textContent = `${this.save.coins}`;
    this.ui.menuKills.textContent = `${this.save.bestKills || 0}`;
    this.ui.playBtnLabel.textContent = `PLAY STAGE ${this.save.bestStage || 1} (${diff.label})`;
    this.ui.armoryBtn.textContent = canBuy ? 'Armory Upgrades • READY' : 'Armory Upgrades';
    this.ui.armoryBtn.classList.toggle('btn-pulse', canBuy && stuck);
    if (this.ui.diffDesc) this.ui.diffDesc.textContent = diff.desc;
    [
      ['easy', this.ui.diffEasy],
      ['medium', this.ui.diffMedium],
      ['hard', this.ui.diffHard],
    ].forEach(([id, btn]) => {
      if (!btn) return;
      btn.classList.toggle('active', id === diff.id);
      btn.classList.toggle(id, id === diff.id);
    });
  }

  returnToMenu() {
    this._clearEntities();
    this.screen = 'menu';
    this.squad = 5 + armoryStartSquadBonus(this.save.armory.startSquad || 0) + this._diff().startSquadBonus;
    this.playerX = 0;
    this.targetX = 0;
    this.weaponId = 'rifle';
    this.bossMesh.visible = false;
    this.ui.hud.classList.add('hidden');
    if (this.ui.modePill) this.ui.modePill.classList.add('hidden');
    this.ui.homeBtn.classList.add('hidden');
    this.ui.bossHud.classList.add('hidden');
    this.ui.reviveOverlay.classList.add('hidden');
    this.ui.resultOverlay.classList.add('hidden');
    this.ui.armoryOverlay.classList.add('hidden');
    this.ui.menuOverlay.classList.remove('hidden');
    this._syncMenu();
  }

  _clearEntities() {
    for (const g of this.gates) {
      this.gateGroup.remove(g.mesh);
      g.labelEntry.tex.dispose();
    }
    this.gates = [];
    for (const b of this.barrels) {
      this.barrelGroup.remove(b.mesh);
      b.labelEntry.tex.dispose();
    }
    this.barrels = [];
    for (const p of this.pickups) {
      this.pickupGroup.remove(p.mesh);
      if (p.labelTex) p.labelTex.dispose();
    }
    this.pickups = [];
    this.zombies = [];
    this.bullets = [];
    this.particles = [];
    this.shells = [];
    this.boss = null;
    this.bossMesh.visible = false;
    this.toastTimer = 0;
    this.dragHintTimer = 0;
    if (this.ui.toastBanner) this.ui.toastBanner.classList.add('hidden');
    if (this.ui.dragHint) this.ui.dragHint.classList.add('hidden');
  }

  _showToast(text, kind = 'wave', duration = 1.5) {
    if (!this.ui.toastBanner) return;
    this.ui.toastBanner.textContent = text;
    this.ui.toastBanner.className = `toast-banner ${kind}`;
    this.toastTimer = duration;
  }

  startStage(stageNum) {
    this._clearEntities();
    const diff = this._diff();
    this.stage = Math.max(1, stageNum);
    this.plan = buildStagePlan(this.stage, diff.id);
    this.dist = 0;
    this.scrollSpeed = (GAME.BASE_SCROLL_SPEED + Math.min(4.8, (this.stage - 1) * 0.52)) * diff.scrollMult;
    this.waveSpeedMul = 1.0;
    this.jamTimer = 0;
    this.kills = 0;
    this.runCoins = 0;
    this.squad = 5 + armoryStartSquadBonus(this.save.armory.startSquad || 0) + diff.startSquadBonus;
    this.maxSquad = this.squad;
    this.playerX = 0;
    this.targetX = 0;
    this.weaponId = this.starterShotgun ? 'shotgun' : 'rifle';
    this.weaponTimer = this.starterShotgun ? WEAPONS.shotgun.duration : 0;
    this.fireAccum = 0;
    this.shieldTimer = 0;
    this.reviveUsed = false;
    this.doubleUsed = false;
    this.contactCooldown = 0;
    this.dragHintTimer = 2.8;
    this.screen = 'play';

    this.ui.menuOverlay.classList.add('hidden');
    this.ui.resultOverlay.classList.add('hidden');
    this.ui.reviveOverlay.classList.add('hidden');
    this.ui.armoryOverlay.classList.add('hidden');
    this.ui.bossHud.classList.add('hidden');
    this.ui.hud.classList.remove('hidden');
    this.ui.homeBtn.classList.remove('hidden');
    if (this.ui.dragHint) {
      this.ui.dragHint.classList.remove('hidden');
      this.ui.dragHint.style.opacity = '1';
    }
    if (this.ui.modePill) {
      this.ui.modePill.textContent = diff.label;
      this.ui.modePill.className = `mode-pill ${diff.id}`;
    }
    this._syncHUD();
  }

  _spawnGatePair(ev) {
    const createHalf = (spec, side) => {
      const x = side < 0 ? -GAME.ROAD_HALF_W * 0.5 : GAME.ROAD_HALF_W * 0.5;
      const g = {
        side,
        x,
        z: GAME.SPAWN_Z,
        w: GAME.ROAD_HALF_W - 0.16,
        mode: spec.mode,
        val: spec.val,
        locked: spec.mode === 'mul' && spec.hpToUnlock > 0,
        hpLeft: spec.mode === 'div' ? spec.hpToFlip || 16 : spec.hpToUnlock || 0,
        triggered: false,
        pop: 0,
        labelEntry: makeTextTexture(256, 128),
        mesh: new THREE.Group(),
      };

      const panelMat = new THREE.MeshBasicMaterial({
        map: g.labelEntry.tex,
        transparent: true,
        side: THREE.DoubleSide,
      });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(g.w, 2.05), panelMat);
      panel.position.y = 1.55;

      const postMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.55 });
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.75, 0.26), postMat);
      postL.position.set(-g.w / 2, 1.37, 0);
      const postR = postL.clone();
      postR.position.x = g.w / 2;

      g.mesh.add(panel, postL, postR);
      g.mesh.position.set(x, 0, g.z);
      drawGateCanvas(g.labelEntry, g);
      this.gateGroup.add(g.mesh);
      return g;
    };

    const leftG = createHalf(ev.left, -1);
    const rightG = createHalf(ev.right, 1);
    leftG.pair = rightG;
    rightG.pair = leftG;
    this.gates.push(leftG, rightG);
  }

  _spawnBarrel(ev) {
    const grp = new THREE.Group();
    let hitMat = null;

    if (ev.kind === 'tnt') {
      hitMat = new THREE.MeshStandardMaterial({ color: '#e03e3e', roughness: 0.45, metalness: 0.22 });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 1.38, 12), hitMat);
      cyl.position.y = 0.69;
      const rimMat = new THREE.MeshStandardMaterial({ color: '#2b3238', roughness: 0.4, metalness: 0.6 });
      const rimT = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.06, 6, 16), rimMat);
      rimT.rotation.x = Math.PI / 2;
      rimT.position.y = 1.24;
      const rimB = rimT.clone();
      rimB.position.y = 0.16;
      grp.add(cyl, rimT, rimB);
    } else {
      // Stacked black rubber tire barricade (exact nod to photo-1 & photo-2!)
      hitMat = new THREE.MeshStandardMaterial({
        color: '#232629',
        roughness: 0.85,
        metalness: 0.08,
        emissive: '#000000',
        emissiveIntensity: 0,
      });
      const tireGeo = new THREE.TorusGeometry(0.46, 0.22, 8, 14);
      [-0.68, 0, 0.68].forEach((tx) => {
        const tire = new THREE.Mesh(tireGeo, hitMat);
        tire.rotation.y = Math.PI / 2;
        tire.position.set(tx, 0.68, 0);
        grp.add(tire);
      });

      // Miniature floating reward model perched above the tire wall
      const topProp = new THREE.Group();
      topProp.position.set(0, 1.85, 0);
      if (ev.kind === 'weapon') {
        // Yellow Twin-Barrel Turret silhouette
        const yMat = new THREE.MeshStandardMaterial({ color: '#e6b843', roughness: 0.35, metalness: 0.35 });
        const dMat = new THREE.MeshStandardMaterial({ color: '#2c3238', roughness: 0.45, metalness: 0.5 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.9), yMat);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.72), yMat);
        head.position.y = 0.38;
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.86), dMat);
        b1.position.set(-0.2, 0.42, 0.58);
        const b2 = b1.clone();
        b2.position.x = 0.2;
        topProp.add(base, head, b1, b2);
      } else {
        // Armored 6x6 Squad APC silhouette
        const gMat = new THREE.MeshStandardMaterial({ color: '#5f8a52', roughness: 0.55 });
        const wMat = new THREE.MeshStandardMaterial({ color: '#1b1f23', roughness: 0.8 });
        const hull = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.48, 0.82), gMat);
        hull.position.y = 0.3;
        const turret = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.55), gMat);
        turret.position.set(0.1, 0.65, 0);
        [-0.48, 0, 0.48].forEach((wx) => {
          [-0.44, 0.44].forEach((wz) => {
            const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10), wMat);
            wh.rotation.x = Math.PI / 2;
            wh.position.set(wx, 0.16, wz);
            topProp.add(wh);
          });
        });
        topProp.add(hull, turret);
      }
      grp.add(topProp);
    }

    const labelEntry = makeTextTexture(256, 128);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelEntry.tex, transparent: true }));
    sprite.scale.set(2.35, 1.15, 1);
    sprite.position.set(0, ev.kind === 'tnt' ? 2.15 : 0.72, ev.kind === 'tnt' ? 0 : 0.72);

    grp.add(sprite);
    grp.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    grp.position.set(ev.x, 0, GAME.SPAWN_Z);
    this.barrelGroup.add(grp);

    const barrel = {
      x: ev.x,
      z: GAME.SPAWN_Z,
      r: 0.9,
      kind: ev.kind,
      value: ev.value,
      hp: ev.hp,
      maxHp: ev.hp,
      pop: 0,
      hitMat,
      labelEntry,
      mesh: grp,
      alive: true,
    };
    drawBarrelCanvas(labelEntry, barrel);
    this.barrels.push(barrel);
  }

  _spawnWeaponPickup(x, z, weaponId) {
    const w = WEAPONS[weaponId];
    const grp = new THREE.Group();
    const crateMat = new THREE.MeshStandardMaterial({
      color: w.color,
      roughness: 0.28,
      metalness: 0.35,
      emissive: w.color,
      emissiveIntensity: 0.55,
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.92), crateMat);
    crate.position.y = 0.55;
    crate.castShadow = true;
    grp.add(crate);

    const entry = makeTextTexture(256, 96);
    entry.ctx.clearRect(0, 0, 256, 96);
    entry.ctx.fillStyle = 'rgba(12,18,26,0.9)';
    entry.ctx.beginPath();
    entry.ctx.roundRect(8, 8, 240, 80, 18);
    entry.ctx.fill();
    entry.ctx.strokeStyle = w.color;
    entry.ctx.lineWidth = 6;
    entry.ctx.stroke();
    entry.ctx.textAlign = 'center';
    entry.ctx.textBaseline = 'middle';
    entry.ctx.fillStyle = '#ffffff';
    entry.ctx.font = '900 22px system-ui, sans-serif';
    entry.ctx.fillText('PICK UP', 128, 34);
    entry.ctx.fillStyle = w.color;
    entry.ctx.font = '900 32px system-ui, sans-serif';
    entry.ctx.fillText(w.label, 128, 66);
    entry.tex.needsUpdate = true;

    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: entry.tex, transparent: true }));
    spr.scale.set(2.0, 0.76, 1);
    spr.position.set(0, 1.48, 0);
    grp.add(spr);

    grp.position.set(x, 0, z);
    this.pickupGroup.add(grp);
    this.pickups.push({ x, z, weaponId, mesh: grp, crate, labelTex: entry.tex, alive: true });
  }

  _spawnHorde(ev) {
    for (let i = 0; i < ev.count; i++) {
      if (this.zombies.length >= GAME.MAX_ZOMBIES) break;
      const x = clamp(ev.center + randomBetween(-ev.spreadX, ev.spreadX), -GAME.ROAD_HALF_W + 0.55, GAME.ROAD_HALF_W - 0.55);
      const z = GAME.SPAWN_Z - randomBetween(0, 7.5);
      const speedMul = ev.kind === 'runner' ? 1.38 : ev.kind === 'brute' ? 0.86 : 1.0;
      const scale = ev.kind === 'brute' ? 1.48 : ev.kind === 'runner' ? 0.94 : 1.02;
      this.zombies.push({
        x,
        z,
        hp: ev.hp,
        maxHp: ev.hp,
        kind: ev.kind,
        speedMul,
        scale,
        flash: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  _spawnBoss(ev) {
    this.boss = {
      x: 0,
      z: GAME.SPAWN_Z + 6,
      hp: ev.hp,
      maxHp: ev.hp,
      speed: 5.2 + Math.min(2.2, this.stage * 0.25),
      flash: 0,
    };
    this.bossMesh.visible = true;
    this.ui.bossHud.classList.remove('hidden');
    this._syncBossHUD();
    this._spawnHorde({
      count: ev.escortCount,
      kind: 'shambler',
      spreadX: 3.4,
      hp: Math.max(2, Math.round(1.4 * this.stage)),
      center: 0,
    });
  }

  _syncHUD() {
    this.ui.hudStage.textContent = `S${this.stage}`;
    this.ui.hudSquad.textContent = `${Math.max(0, Math.floor(this.squad))}`;
    this.ui.hudCoins.textContent = `${this.save.coins + this.runCoins}`;
    this.ui.hudKills.textContent = `${this.kills}`;
    const pct = clamp((this.dist / Math.max(1, this.plan?.distGoal || 200)) * 100, 0, 100);
    this.ui.hudProgress.style.width = `${pct.toFixed(1)}%`;

    const w = WEAPONS[this.weaponId];
    this.ui.hudWeapon.textContent =
      this.weaponId === 'rifle' ? 'RIFLE' : `${w.label} ${Math.ceil(this.weaponTimer)}s`;
    this.ui.hudWeapon.style.color = w.color;
  }

  _syncBossHUD() {
    if (!this.boss) return;
    const pct = clamp((this.boss.hp / Math.max(1, this.boss.maxHp)) * 100, 0, 100);
    this.ui.bossHpFill.style.width = `${pct.toFixed(1)}%`;
    this.ui.bossHpText.textContent = `${Math.ceil(this.boss.hp)} / ${this.boss.maxHp}`;
  }

  _spawnParticles(x, y, z, colorHex, count = 6, spread = 4.5) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= GAME.MAX_PARTICLES) this.particles.shift();
      this.particles.push({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * spread * 2,
        vy: randomBetween(2.2, 6.2),
        vz: (Math.random() - 0.5) * spread * 2,
        life: randomBetween(0.28, 0.56),
        maxLife: 0.56,
        color: colorHex,
      });
    }
  }

  _fireVolley() {
    const w = WEAPONS[this.weaponId];
    const dmgScale = armoryDamageMult(this.save.armory.damage || 0);
    // Squad DPS scales smoothly with diminishing returns past 25 so huge squads feel godlike without lagging
    const powerFactor = Math.min(20, this.squad) + Math.max(0, this.squad - 20) * 0.55;
    const volleyCount = Math.min(6, Math.max(1, Math.ceil(this.squad / 5)));

    for (let s = 0; s < volleyCount; s++) {
      const originX = clamp(
        this.playerX + (volleyCount === 1 ? 0 : (s - (volleyCount - 1) / 2) * 0.42),
        -GAME.ROAD_HALF_W + 0.3,
        GAME.ROAD_HALF_W - 0.3
      );
      for (let p = 0; p < w.pellets; p++) {
        if (this.bullets.length >= GAME.MAX_BULLETS) break;
        const spreadAngle =
          w.pellets === 1
            ? (Math.random() - 0.5) * w.spread
            : ((p / (w.pellets - 1)) - 0.5) * w.spread * 2;
        this.bullets.push({
          x: originX,
          z: GAME.PLAYER_Z - 0.75,
          vx: Math.sin(spreadAngle) * w.speed * 0.52,
          vz: -Math.cos(spreadAngle) * w.speed,
          dmg: w.dmg * dmgScale * (powerFactor / volleyCount) * (w.pellets > 1 ? 0.55 : 1),
          r: w.radius,
          color: w.color,
          splash: w.splash,
          life: 1.55,
        });
      }
    }
    // Eject tumbling golden brass shell casings sideways for tactile weapon feel!
    const shellCount = this.weaponId === 'minigun' ? 2 : 1;
    for (let k = 0; k < shellCount; k++) {
      if (this.shells.length >= GAME.MAX_SHELLS) this.shells.shift();
      this.shells.push({
        x: this.playerX + 0.3 + (Math.random() - 0.5) * 0.6,
        y: 0.72,
        z: GAME.PLAYER_Z - 0.2 + (Math.random() - 0.5) * 0.5,
        vx: randomBetween(2.2, 4.6),
        vy: randomBetween(2.4, 4.2),
        vz: randomBetween(-0.6, 1.8),
        rx: Math.random() * 6,
        rz: Math.random() * 6,
        life: randomBetween(0.55, 0.85),
      });
    }
    this.recoil = 1.0;
    this.muzzleTimer = 0.062;
    sfx.shoot(this.weaponId);
  }

  _explodeAt(x, z, radius, dmg, color = '#ff8c42') {
    sfx.explode();
    sfx.haptic([35, 20, 45]);
    this.shake = Math.max(this.shake, 0.45);
    this._spawnParticles(x, 1.0, z, color, 20, 8.5);
    this._spawnParticles(x, 1.2, z, '#ffe58f', 12, 6.5);

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const zm = this.zombies[i];
      if (Math.hypot(zm.x - x, zm.z - z) <= radius) {
        zm.hp -= dmg;
        zm.flash = 1;
        if (zm.hp <= 0) {
          this._killZombie(i);
        }
      }
    }
    if (this.boss && Math.hypot(this.boss.x - x, this.boss.z - z) <= radius + 1.5) {
      this._damageBoss(dmg * 1.15);
    }
  }

  _killZombie(idx) {
    const zm = this.zombies[idx];
    this.kills++;
    const cMult = (SPEED_MODES[this.speedIdx]?.coinMult || 1.0) * this._diff().coinMult;
    this.runCoins += Math.max(1, Math.round((zm.kind === 'brute' ? 4 : 1) * cMult));
    this._spawnParticles(zm.x, 0.8, zm.z, zm.kind === 'runner' ? '#cf4c4c' : '#6f9c5e', 5, 4.0);
    this.zombies.splice(idx, 1);
    sfx.zombiePop();
  }

  _damageBoss(dmg) {
    if (!this.boss) return;
    this.boss.hp -= dmg;
    this.boss.flash = 1;
    this._syncBossHUD();
    if (this.boss.hp <= 0) {
      this._spawnParticles(this.boss.x, 2.2, this.boss.z, '#ff9f43', 32, 10);
      this._spawnParticles(this.boss.x, 2.4, this.boss.z, '#70a1ff', 22, 9);
      this.kills += 15;
      this.runCoins += Math.round((30 + this.stage * 14) * (this._diff().bossCoinMult || 1.0));
      this.boss = null;
      this.bossMesh.visible = false;
      this.ui.bossHud.classList.add('hidden');
      this.shake = 0.7;
      sfx.explode();
      this._endStage(true);
    }
  }

  _applyGate(gate) {
    if (gate.triggered) return;
    gate.triggered = true;
    if (gate.pair) gate.pair.triggered = true;

    const diff = this._diff();
    const prev = Math.floor(this.squad);

    if (gate.mode === 'div') {
      if (gate.val > 1) {
        this.squad = Math.max(0, Math.floor(this.squad / gate.val));
        this.jamTimer = 2.2 * diff.jamScale;
        this.redFlash = 0.52;
        this.shake = Math.max(this.shake, 0.55);
        sfx.gateBad();
        sfx.haptic([45, 25, 45]);
        this._spawnParticles(gate.x, 1.5, gate.z, '#ff4d4d', 18, 7);
        const jamNote = diff.jamScale > 0 ? ' • JAMMED' : '';
        this._showToast(`÷${gate.val} HIT! −${prev - this.squad}${jamNote}`, 'bad', 1.7);
      } else {
        this.squad = Math.min(999, this.squad + 1);
        this.blueFlash = 0.2;
        sfx.gateGood();
        this._showToast('NEUTRALIZED! +1', 'good', 1.0);
      }
    } else if (gate.mode === 'mul') {
      if (gate.locked) {
        this.squad = Math.max(0, Math.floor(this.squad * diff.lockedMulKeep));
        this.jamTimer = 2.0 * diff.jamScale;
        this.redFlash = 0.48;
        this.shake = Math.max(this.shake, 0.48);
        sfx.gateBad();
        sfx.haptic([40, 20, 40]);
        const jamNote = diff.jamScale > 0 ? ' • JAMMED' : '';
        this._showToast(`LOCKED! −${prev - this.squad}${jamNote}`, 'bad', 1.6);
      } else {
        this.squad = Math.min(999, Math.floor(this.squad * gate.val));
        this.blueFlash = 0.28;
        sfx.gateGood();
        this._spawnParticles(gate.x, 1.5, gate.z, '#4db8ff', 16, 6);
        this._showToast(`×${gate.val} SQUAD!`, 'good', 1.2);
      }
    } else {
      const delta = Math.round(gate.val);
      this.squad = clamp(prev + delta, 0, 999);
      if (delta >= 0) {
        this.blueFlash = 0.22;
        sfx.gateGood();
        this._spawnParticles(gate.x, 1.5, gate.z, '#4db8ff', 12, 5.5);
        this._showToast(`+${delta} SOLDIERS`, 'good', 1.0);
      } else {
        this.jamTimer = 1.6 * diff.jamScale;
        this.redFlash = 0.45;
        this.shake = Math.max(this.shake, 0.42);
        sfx.gateBad();
        sfx.haptic([35, 20, 35]);
        this._spawnParticles(gate.x, 1.5, gate.z, '#ff595e', 14, 6);
        const jamNote = diff.jamScale > 0 ? ' • JAMMED' : '';
        this._showToast(`${delta} LOST!${jamNote}`, 'bad', 1.5);
      }
    }
    this.maxSquad = Math.max(this.maxSquad, this.squad);
    this._syncHUD();
    if (this.squad <= 0) this._triggerDeath();
  }

  _triggerDeath() {
    if (!this.reviveUsed) {
      this.screen = 'revive';
      const msg = this.boss
        ? `Boss HP left: ${Math.ceil((this.boss.hp / this.boss.maxHp) * 100)}%`
        : `${Math.max(1, Math.round(this.plan.distGoal - this.dist))}m from Boss`;
      this.ui.reviveSub.textContent = msg;
      this.ui.reviveOverlay.classList.remove('hidden');
      sfx.defeat();
      return;
    }
    this._endStage(false);
  }

  _endStage(won) {
    this.lastWon = won;
    this.screen = won ? 'victory' : 'gameover';
    if (won) {
      sfx.victory();
      this.save.lossStreak = 0;
      if (this.stage + 1 > (this.save.bestStage || 1)) {
        this.save.bestStage = this.stage + 1;
      }
    } else {
      sfx.defeat();
      this.save.lossStreak = (this.save.lossStreak || 0) + 1;
    }
    if (this.kills > (this.save.bestKills || 0)) {
      this.save.bestKills = this.kills;
    }
    this.save.coins += this.runCoins;
    persistSave(this.save);

    const diffLabel = this._diff().label;
    this.ui.resBadge.textContent = won
      ? `STAGE ${this.stage} CLEARED • ${diffLabel}`
      : `SQUAD WIPED • S${this.stage} (${diffLabel})`;
    this.ui.resBadge.classList.toggle('win', won);
    this.ui.resTitle.textContent = won ? 'BRIDGE SECURED!' : 'OVERRUN';
    this.ui.resSub.textContent = won
      ? `Boss crushed • Max Squad: ${this.maxSquad}`
      : this.boss
      ? `Boss HP left: ${Math.ceil((this.boss.hp / this.boss.maxHp) * 100)}%`
      : `${Math.max(0, Math.round(this.plan.distGoal - this.dist))}m short of Boss`;
    this.ui.resKills.textContent = `${this.kills}`;
    this.ui.resSquad.textContent = `${this.maxSquad}`;
    this.ui.resCoins.textContent = `+${this.runCoins}`;
    this.ui.nextBtn.textContent = won ? `STAGE ${this.stage + 1}` : 'RETRY STAGE';
    this.ui.doubleCoinsBtn.disabled = this.runCoins <= 0 || this.doubleUsed;
    this.ui.doubleCoinsBtn.textContent =
      this.runCoins > 0 ? `▶ Watch Ad: 2× Coins (+${this.runCoins})` : 'No Coins to Double';
    this.ui.shareBtn.textContent = 'Copy Run Card';
    this._refreshResultHint();
    this.ui.resultOverlay.classList.remove('hidden');
  }

  _refreshResultHint() {
    if (!this.ui.resHint || !this.ui.resArmoryBtn) return;
    const canBuy = this._canAffordUpgrade();
    const hasRoom = this._hasUpgradableSlot();
    const stuck = !this.lastWon && (this.save.lossStreak || 0) >= 2;

    this.ui.resArmoryBtn.textContent = canBuy ? 'Armory • BUY' : 'Armory';
    this.ui.resArmoryBtn.classList.toggle('btn-pulse', canBuy && stuck);

    if (!stuck) {
      this.ui.resHint.classList.add('hidden');
      return;
    }

    this.ui.resHint.classList.remove('hidden');
    if (canBuy) {
      this.ui.resHint.className = 'upgrade-hint can-buy';
      this.ui.resHint.textContent = `💡 Tough wave! You have enough coins right now — upgrade your army in the Armory to clear Stage ${this.stage} easier.`;
    } else if (hasRoom) {
      this.ui.resHint.className = 'upgrade-hint';
      this.ui.resHint.textContent = `💡 Lost ${this.save.lossStreak}× in a row. Earn more coins (or grab 2× Coins above) and upgrade your army to beat Stage ${this.stage} easier!`;
    } else {
      this.ui.resHint.className = 'upgrade-hint';
      this.ui.resHint.textContent = `💡 Army is capped for Stage ${this.stage}. Shoot Red gates blue, avoid ÷2 gates, or try 0.8× Tactical speed.`;
    }
  }

  async _shareRun() {
    const line = this.lastWon
      ? `Cleared Stage ${this.stage} Boss!`
      : this.boss
      ? `Boss had ${Math.ceil((this.boss.hp / this.boss.maxHp) * 100)}% HP left!`
      : `${Math.round(this.plan.distGoal - this.dist)}m from the Boss!`;
    const text = `LAST LANE 3D [${this._diff().label}] — Stage ${this.stage}\nKills: ${this.kills} | Max Squad: ${this.maxSquad}\n${line}\nCan you beat this wave?`;
    try {
      await navigator.clipboard.writeText(text);
      this.ui.shareBtn.textContent = 'Copied! ✓';
    } catch (_) {
      window.prompt('Copy your run card:', text);
    }
  }

  _openArmory() {
    const render = () => {
      const stage = this.save.bestStage || 1;
      const cap = this._armoryCap();
      this.ui.armoryCoins.textContent = `${this.save.coins}`;
      if (this.ui.armoryCapNote) {
        this.ui.armoryCapNote.textContent = `Stage ${stage} cap: Lv.${cap} (+2 buffer • clear stages to unlock more)`;
      }
      this.ui.armoryList.innerHTML = '';
      for (const item of ARMORY_ITEMS) {
        const lvl = this.save.armory[item.id] || 0;
        const capped = lvl >= cap;
        const displayCap = Math.max(cap, lvl);
        const pct = Math.min(100, Math.round((lvl / Math.max(1, displayCap)) * 100));
        const cost = armoryCost(item, lvl);
        const ok = !capped && this.save.coins >= cost;
        const row = document.createElement('div');
        row.className = 'ws-row';
        row.innerHTML = `
          <div class="ws-icon">${ARMORY_ICONS[item.id] || ''}</div>
          <div class="ws-info">
            <div class="ws-name">${item.name} <span class="ws-lvl">Lv.${lvl}/${displayCap}</span></div>
            <div class="ws-desc">${item.desc}</div>
            <div class="ws-bar"><div class="ws-bar-fill" style="width:${pct}%"></div></div>
          </div>
          <button type="button" class="ws-buy" ${ok ? '' : 'disabled'}>${capped ? `CAP S${stage}` : `<span class="coin-dot"></span>${cost}`}</button>
        `;
        row.querySelector('button').addEventListener('click', () => {
          if (!ok) return;
          sfx.gateGood();
          this.save.coins -= cost;
          this.save.armory[item.id] = lvl + 1;
          this.save.lossStreak = 0; // player responded to the hint — reset nagging
          persistSave(this.save);
          render();
          this._syncMenu();
        });
        this.ui.armoryList.appendChild(row);
      }
    };
    render();
    this.ui.armoryOverlay.classList.remove('hidden');
  }

  _update(dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.9);
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 9.5);
    if (this.muzzleTimer > 0) this.muzzleTimer = Math.max(0, this.muzzleTimer - dt);
    if (this.redFlash > 0) this.redFlash = Math.max(0, this.redFlash - dt * 1.6);
    if (this.blueFlash > 0) this.blueFlash = Math.max(0, this.blueFlash - dt * 1.6);
    if (this.contactCooldown > 0) this.contactCooldown = Math.max(0, this.contactCooldown - dt);

    if (this.jamTimer > 0) this.jamTimer = Math.max(0, this.jamTimer - dt);
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0 && this.ui.toastBanner) {
        this.ui.toastBanner.classList.add('hidden');
      }
    }
    if (this.dragHintTimer > 0 && this.ui.dragHint) {
      this.dragHintTimer = Math.max(0, this.dragHintTimer - dt);
      if (this.dragHintTimer < 0.7) {
        this.ui.dragHint.style.opacity = `${Math.max(0, this.dragHintTimer / 0.7)}`;
      }
      if (this.dragHintTimer === 0) {
        this.ui.dragHint.classList.add('hidden');
      }
    }

    const speedModeMult = SPEED_MODES[this.speedIdx]?.mult || 1.0;
    const activeScroll =
      this.screen === 'play'
        ? (this.boss ? 2.8 : this.scrollSpeed * this.waveSpeedMul) * speedModeMult
        : 6.2;
    const roadDelta = (activeScroll / 195) * 18 * dt;
    this.roadTex.offset.y += roadDelta;
    if (this.roughTex) this.roughTex.offset.y += roadDelta;

    for (const sp of this.scrollProps) {
      sp.obj.position.z += activeScroll * dt;
      if (sp.obj.position.z > sp.zLimit) {
        sp.obj.position.z += sp.zReset - sp.zLimit;
      }
    }

    // Update particles even outside play
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.1, p.y + p.vy * dt);
      p.z += p.vz * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Update ejected tumbling brass shell casings
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life -= dt;
      sh.vy -= 18 * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.z += (sh.vz + activeScroll * 0.35) * dt;
      sh.rx += 18 * dt;
      sh.rz += 14 * dt;
      if (sh.y < 0.06) {
        sh.y = 0.06;
        sh.vy = Math.abs(sh.vy) * 0.38;
        sh.vx *= 0.65;
      }
      if (sh.life <= 0) this.shells.splice(i, 1);
    }

    if (this.screen !== 'play') return;

    // Player lateral control
    const keySpd = 8.8;
    if (this.keys.left) this.targetX = clamp(this.targetX - keySpd * dt, -GAME.PLAYER_MAX_X, GAME.PLAYER_MAX_X);
    if (this.keys.right) this.targetX = clamp(this.targetX + keySpd * dt, -GAME.PLAYER_MAX_X, GAME.PLAYER_MAX_X);
    this.playerX += (this.targetX - this.playerX) * Math.min(1, dt * 14);

    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    }
    this.shieldRing.visible = this.shieldTimer > 0;
    this.shieldRing.position.set(this.playerX, 0.08, GAME.PLAYER_Z);

    // Weapon timer
    if (this.weaponId !== 'rifle') {
      this.weaponTimer -= dt;
      if (this.weaponTimer <= 0) {
        this.weaponId = 'rifle';
        this.weaponTimer = 0;
      }
    }

    // Distance & event timeline
    if (!this.boss) {
      this.dist += activeScroll * dt;
      for (const ev of this.plan.events) {
        if (!ev.done && this.dist >= ev.dist) {
          ev.done = true;
          if (ev.type === 'wave') {
            this.waveSpeedMul = ev.speedMul || 1.0;
            this._showToast(ev.label, 'wave', 1.65);
          } else if (ev.type === 'gates') this._spawnGatePair(ev);
          else if (ev.type === 'barrel') this._spawnBarrel(ev);
          else if (ev.type === 'horde') this._spawnHorde(ev);
          else if (ev.type === 'boss') {
            this._showToast('BRIDGE BOSS!', 'bad', 1.8);
            this._spawnBoss(ev);
          }
        }
      }
    }

    // Auto-fire (reduced by 35% if gun is JAMMED from wrong gate choice!)
    const rateScale =
      armoryFireRateMult(this.save.armory.fireRate || 0) *
      (this.jamTimer > 0 ? 0.65 : 1.0);
    this.fireAccum += dt * WEAPONS[this.weaponId].fireRate * rateScale * Math.min(1.25, speedModeMult);
    while (this.fireAccum >= 1) {
      this.fireAccum -= 1;
      this._fireVolley();
    }

    // Move gates
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const g = this.gates[i];
      g.z += activeScroll * dt;
      if (g.pop > 0) g.pop = Math.max(0, g.pop - dt * 6);
      const sc = 1 + g.pop * 0.08;
      g.mesh.position.set(g.x, 0, g.z);
      g.mesh.scale.set(sc, sc, 1);

      if (!g.triggered && g.z >= GAME.PLAYER_Z - 0.35 && g.z <= GAME.PLAYER_Z + 0.9) {
        const playerOnMySide = g.side < 0 ? this.playerX < 0 : this.playerX >= 0;
        if (playerOnMySide) {
          this._applyGate(g);
          g.mesh.visible = false;
        }
      }

      if (g.z > 10) {
        this.gateGroup.remove(g.mesh);
        g.labelEntry.tex.dispose();
        this.gates.splice(i, 1);
      }
    }

    // Move barrels
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      b.z += activeScroll * dt;
      if (b.pop > 0) b.pop = Math.max(0, b.pop - dt * 7);
      if (b.hitMat && b.kind !== 'tnt') {
        b.hitMat.emissive.set('#e03028');
        b.hitMat.emissiveIntensity = b.pop * 0.52;
      }
      const sc = 1 + b.pop * 0.15;
      b.mesh.position.set(b.x, 0, b.z);
      b.mesh.scale.set(sc, sc, sc);

      if (b.alive && Math.abs(b.z - GAME.PLAYER_Z) < 1.15 && Math.abs(b.x - this.playerX) < 1.4) {
        // Player crashed into an unbroken tire wall — real harsh penalty!
        if (b.kind !== 'tnt') {
          const diff = this._diff();
          const loss = Math.max(diff.tireCrashMin, Math.ceil(this.squad * diff.tireCrashPct));
          this.squad = Math.max(0, this.squad - loss);
          this.redFlash = 0.45;
          this.shake = Math.max(this.shake, 0.5);
          this._showToast(`CRASHED! −${loss} SQUAD`, 'bad', 1.4);
          sfx.hurt();
          sfx.haptic([45, 25, 45]);
          if (this.squad <= 0) this._triggerDeath();
        }
        b.alive = false;
      }

      if (!b.alive || b.z > 10) {
        this.barrelGroup.remove(b.mesh);
        b.labelEntry.tex.dispose();
        this.barrels.splice(i, 1);
      }
    }

    // Move weapon pickup crates (prevents stray bullets from forcibly overwriting Rocket!)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.z += activeScroll * 0.9 * dt;
      p.mesh.position.set(p.x, Math.abs(Math.sin(this.time * 5.2)) * 0.14, p.z);
      p.crate.rotation.y += dt * 2.4;
      if (p.alive && Math.abs(p.z - GAME.PLAYER_Z) < 1.15 && Math.abs(p.x - this.playerX) < 1.35) {
        this.weaponId = p.weaponId;
        this.weaponTimer = WEAPONS[p.weaponId].duration;
        this._spawnParticles(p.x, 1.0, p.z, WEAPONS[p.weaponId].color, 14, 6);
        this._showToast(`EQUIPPED ${WEAPONS[p.weaponId].label}!`, 'good', 1.25);
        sfx.barrelBreak();
        p.alive = false;
      }
      if (!p.alive || p.z > 10) {
        this.pickupGroup.remove(p.mesh);
        if (p.labelTex) p.labelTex.dispose();
        this.pickups.splice(i, 1);
      }
    }

    // Move bullets & exact (x, z) collisions
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bul = this.bullets[i];
      bul.life -= dt;
      bul.x += bul.vx * dt;
      bul.z += bul.vz * dt;
      if (bul.splash > 0 && Math.random() < 0.55) {
        this._spawnParticles(bul.x, 0.72, bul.z + 0.3, '#ff9f43', 1, 1.2);
      }
      let hit = false;

      // Hit gates (shoot to neutralize ÷2, unlock ×2, or flip red -> blue!)
      for (const g of this.gates) {
        if (g.triggered || g.z < -76 || g.z > -0.2) continue;
        if (Math.abs(bul.z - g.z) < 0.72 && Math.abs(bul.x - g.x) < g.w * 0.5) {
          g.pop = 1;
          if (g.mode === 'div' && g.val > 1) {
            g.hpLeft -= bul.dmg;
            if (g.hpLeft <= 0) {
              g.val = 1;
              sfx.gateFlipGood();
              this._spawnParticles(g.x, 1.8, g.z, '#52c2ff', 10, 5);
            } else {
              sfx.gateTick(12 - g.hpLeft);
            }
          } else if (g.mode === 'mul' && g.locked) {
            g.hpLeft -= bul.dmg;
            if (g.hpLeft <= 0) {
              g.locked = false;
              sfx.gateFlipGood();
              this._spawnParticles(g.x, 1.8, g.z, '#52c2ff', 10, 5);
            } else {
              sfx.gateTick(12 - g.hpLeft);
            }
          } else if (g.mode === 'add') {
            const diff = this._diff();
            const wasNeg = g.val <= 0;
            g.val = Math.min(diff.gateCap, g.val + Math.max(0.18, bul.dmg * 0.12) * diff.gateRampMult);
            if (wasNeg && g.val > 0) {
              g.val += armoryGateBonus(this.save.armory.gateBonus || 0);
              sfx.gateFlipGood();
              this._spawnParticles(g.x, 1.8, g.z, '#52c2ff', 10, 5);
            } else {
              sfx.gateTick(g.val);
            }
          }
          drawGateCanvas(g.labelEntry, g);
          hit = true;
          break;
        }
      }

      // Hit barrels
      if (!hit) {
        for (const b of this.barrels) {
          if (!b.alive) continue;
          if (Math.hypot(bul.x - b.x, bul.z - b.z) <= b.r + bul.r) {
            b.hp -= bul.dmg;
            b.pop = 1;
            drawBarrelCanvas(b.labelEntry, b);
            this._spawnParticles(bul.x, 0.9, bul.z, '#ffd166', 2, 3);
            if (b.hp <= 0) {
              b.alive = false;
              if (b.kind === 'tnt') {
                this._explodeAt(b.x, b.z, 5.2, 16 + this.stage * 5, '#ff5e3a');
              } else if (b.kind === 'weapon') {
                if (this.weaponId === 'rifle') {
                  this.weaponId = b.value;
                  this.weaponTimer = WEAPONS[b.value].duration;
                  this._showToast(`EQUIPPED ${WEAPONS[b.value].label}!`, 'good', 1.25);
                } else {
                  this._spawnWeaponPickup(b.x, b.z, b.value);
                }
                this._spawnParticles(b.x, 1.1, b.z, WEAPONS[b.value].color, 14, 6);
                sfx.barrelBreak();
              } else if (b.kind === 'squad') {
                this.squad = Math.min(999, this.squad + b.value);
                this.maxSquad = Math.max(this.maxSquad, this.squad);
                this._spawnParticles(b.x, 1.1, b.z, '#4db8ff', 14, 6);
                sfx.barrelBreak();
              }
            }
            hit = true;
            break;
          }
        }
      }

      // Hit zombies
      if (!hit) {
        for (let zi = this.zombies.length - 1; zi >= 0; zi--) {
          const zm = this.zombies[zi];
          if (Math.hypot(bul.x - zm.x, bul.z - zm.z) <= 0.52 * zm.scale + bul.r) {
            if (bul.splash > 0) {
              this._explodeAt(bul.x, bul.z, bul.splash, bul.dmg, '#ff6b4a');
            } else {
              zm.hp -= bul.dmg;
              zm.flash = 1;
              if (zm.hp <= 0) this._killZombie(zi);
            }
            hit = true;
            break;
          }
        }
      }

      // Hit Boss
      if (!hit && this.boss) {
        if (Math.hypot(bul.x - this.boss.x, bul.z - this.boss.z) <= 1.75 + bul.r) {
          if (bul.splash > 0) {
            this._explodeAt(bul.x, bul.z, bul.splash, bul.dmg, '#ff6b4a');
          } else {
            this._damageBoss(bul.dmg);
          }
          hit = true;
        }
      }

      if (hit || bul.life <= 0 || bul.z < -76) {
        this.bullets.splice(i, 1);
      }
    }

    // Move zombies toward squad
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const zm = this.zombies[i];
      if (zm.flash > 0) zm.flash = Math.max(0, zm.flash - dt * 8);
      zm.z += activeScroll * 0.72 * zm.speedMul * dt;
      // Soft steering toward player horizontally when close
      if (zm.z > -20) {
        zm.x += clamp(this.playerX - zm.x, -1, 1) * 1.45 * zm.speedMul * dt;
      }

      if (zm.z >= GAME.PLAYER_Z - 0.85 && zm.z <= GAME.PLAYER_Z + 0.95 && Math.abs(zm.x - this.playerX) < 1.3) {
        if (this.shieldTimer <= 0 && this.contactCooldown <= 0) {
          this.squad = Math.max(0, this.squad - (zm.kind === 'brute' ? this._diff().bruteDmg : 1));
          this.contactCooldown = 0.08;
          this.redFlash = 0.25;
          sfx.hurt();
          sfx.haptic(25);
          this.zombies.splice(i, 1);
          if (this.squad <= 0) {
            this._triggerDeath();
            break;
          }
          continue;
        } else if (this.shieldTimer > 0) {
          this._killZombie(i);
          continue;
        }
      }
      if (zm.z > 9) this.zombies.splice(i, 1);
    }

    // Move Boss
    if (this.boss) {
      if (this.boss.flash > 0) this.boss.flash = Math.max(0, this.boss.flash - dt * 8);
      this.boss.z += this.boss.speed * dt;
      this.boss.x += clamp(this.playerX - this.boss.x, -1, 1) * 1.35 * dt;

      if (this.boss.z >= GAME.PLAYER_Z - 1.7) {
        if (this.shieldTimer > 0) {
          this.boss.z = GAME.PLAYER_Z - 6;
        } else {
          this.squad = 0;
          this.redFlash = 0.45;
          this._triggerDeath();
        }
      }
    }

    this._syncHUD();
    this.ui.redFlash.style.opacity = `${Math.min(0.42, this.redFlash)}`;
    this.ui.blueFlash.style.opacity = `${Math.min(0.28, this.blueFlash)}`;
  }

  _syncInstances() {
    const d = this._dummy;
    const c = this._color;

    // 1. Squad Soldiers — articulated running stride, black tactical pack, pauldrons, visor, heavy rotary gun, cyan muzzle flash
    const visCount = Math.min(GAME.MAX_VISIBLE_SOLDIERS, Math.max(0, Math.floor(this.squad)));
    this.soldierLegL.count = visCount;
    this.soldierLegR.count = visCount;
    this.soldierBodies.count = visCount;
    this.soldierPacks.count = visCount;
    this.soldierShL.count = visCount;
    this.soldierShR.count = visCount;
    this.soldierHeads.count = visCount;
    this.soldierVisors.count = visCount;
    this.soldierGuns.count = visCount;
    // Sharp amber-orange muzzle sparks strictly at gun barrel tips (no white fog wash!)
    const flashLimit = this.muzzleTimer > 0 && this.screen === 'play' ? visCount : 0;
    this.soldierFlashes.count = flashLimit;
    this.soldierShadows.count = visCount;

    const kickZ = this.recoil * 0.14;
    const gunScaleZ = this.weaponId === 'minigun' ? 1.25 : this.weaponId === 'rocket' ? 1.38 : this.weaponId === 'shotgun' ? 1.05 : 1.0;

    for (let i = 0; i < visCount; i++) {
      const ang = i * 2.39996;
      const rad = i === 0 ? 0 : Math.sqrt(i) * 0.42;
      const sx = clamp(this.playerX + Math.cos(ang) * rad, -GAME.ROAD_HALF_W + 0.42, GAME.ROAD_HALF_W - 0.42);
      const sz = GAME.PLAYER_Z + Math.sin(ang) * rad * 0.78;
      const t = this.time * 14 + i * 1.1;
      const stride = Math.sin(t) * 0.52;
      const bob = Math.abs(Math.sin(t)) * 0.08;

      // Legs
      d.position.set(sx - 0.12, 0.2 + Math.max(0, stride) * 0.05, sz + stride * 0.12);
      d.rotation.set(-stride * 0.7, 0, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      this.soldierLegL.setMatrixAt(i, d.matrix);

      d.position.set(sx + 0.12, 0.2 + Math.max(0, -stride) * 0.05, sz - stride * 0.12);
      d.rotation.set(stride * 0.7, 0, 0);
      d.updateMatrix();
      this.soldierLegR.setMatrixAt(i, d.matrix);

      // Torso (slight forward combat lean)
      d.position.set(sx, 0.62 + bob, sz);
      d.rotation.set(-0.08, 0, Math.sin(t) * 0.04);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      this.soldierBodies.setMatrixAt(i, d.matrix);

      // Black tactical backpack (faces chase camera!)
      d.position.set(sx, 0.64 + bob, sz + 0.2);
      d.rotation.set(-0.08, 0, 0);
      d.updateMatrix();
      this.soldierPacks.setMatrixAt(i, d.matrix);

      // Shoulders / Arms
      d.position.set(sx - 0.29, 0.68 + bob, sz - 0.04);
      d.rotation.set(0.32, 0, 0.12);
      d.updateMatrix();
      this.soldierShL.setMatrixAt(i, d.matrix);

      d.position.set(sx + 0.29, 0.68 + bob, sz - 0.08);
      d.rotation.set(0.42, 0, -0.12);
      d.updateMatrix();
      this.soldierShR.setMatrixAt(i, d.matrix);

      // Rounded Helmet
      d.position.set(sx, 1.04 + bob, sz - 0.02);
      d.rotation.set(0, 0, 0);
      d.updateMatrix();
      this.soldierHeads.setMatrixAt(i, d.matrix);

      // Cyan tactical visor band
      d.position.set(sx, 1.04 + bob, sz - 0.09);
      d.updateMatrix();
      this.soldierVisors.setMatrixAt(i, d.matrix);

      // Heavy Weapon with recoil kick
      d.position.set(sx + 0.25, 0.64 + bob, sz - 0.36 + kickZ);
      d.rotation.set(0, 0, 0);
      d.scale.set(1, 1, gunScaleZ);
      d.updateMatrix();
      this.soldierGuns.setMatrixAt(i, d.matrix);

      // Sharp fiery amber-orange muzzle spark right at gun barrel tip
      if (flashLimit > 0) {
        const fs = 0.52 + Math.random() * 0.38;
        d.position.set(sx + 0.25, 0.68 + bob, sz - 0.88 - gunScaleZ * 0.12 + kickZ);
        d.rotation.set(-0.52, 0, Math.random() * Math.PI);
        d.scale.set(fs, fs, 1);
        d.updateMatrix();
        this.soldierFlashes.setMatrixAt(i, d.matrix);
      }

      // Shadow blob
      d.position.set(sx, 0.03, sz);
      d.rotation.set(0, 0, 0);
      d.scale.set(0.95, 1, 0.95);
      d.updateMatrix();
      this.soldierShadows.setMatrixAt(i, d.matrix);
    }

    [
      this.soldierLegL,
      this.soldierLegR,
      this.soldierBodies,
      this.soldierPacks,
      this.soldierShL,
      this.soldierShR,
      this.soldierHeads,
      this.soldierVisors,
      this.soldierGuns,
      this.soldierFlashes,
      this.soldierShadows,
    ].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });

    // 2. Real 3D tapered metallic bullet slugs & rockets
    const bc = Math.min(GAME.MAX_BULLETS, this.bullets.length);
    this.bulletMesh.count = bc;
    for (let i = 0; i < bc; i++) {
      const b = this.bullets[i];
      d.position.set(b.x, 0.72, b.z);
      // Cylinder rotated +PI/2 puts tip toward +Z; orient cleanly along velocity vector
      d.rotation.set(0, Math.atan2(b.vx, b.vz) + Math.PI, 0);
      const s = b.splash > 0 ? 1.85 : 1.05;
      d.scale.set(s, s, s * (b.splash > 0 ? 1.3 : 1.05));
      d.updateMatrix();
      this.bulletMesh.setMatrixAt(i, d.matrix);
      c.set(b.color);
      this.bulletMesh.setColorAt(i, c);
    }
    this.bulletMesh.instanceMatrix.needsUpdate = true;
    if (this.bulletMesh.instanceColor) this.bulletMesh.instanceColor.needsUpdate = true;

    // 3. Zombies — pale ash-brown hunched runners with outstretched grasping arms & ghost-white hit flash
    const zc = Math.min(GAME.MAX_ZOMBIES, this.zombies.length);
    this.zombieLegL.count = zc;
    this.zombieLegR.count = zc;
    this.zombieBodies.count = zc;
    this.zombieArmL.count = zc;
    this.zombieArmR.count = zc;
    this.zombieHeads.count = zc;
    this.zombieEyes.count = zc;
    this.zombieShadows.count = zc;

    for (let i = 0; i < zc; i++) {
      const z = this.zombies[i];
      const sc = z.scale;
      const spd = z.kind === 'runner' ? 14 : 9.5;
      const stride = Math.sin(this.time * spd + z.phase) * 0.45;
      const bob = Math.abs(Math.sin(this.time * spd + z.phase)) * 0.1;
      const hunch = z.kind === 'runner' ? 0.34 : 0.2;

      // Legs
      d.position.set(z.x - 0.13 * sc, 0.18 * sc, z.z + stride * 0.14 * sc);
      d.rotation.set(-stride * 0.65, 0, 0);
      d.scale.set(sc, sc, sc);
      d.updateMatrix();
      this.zombieLegL.setMatrixAt(i, d.matrix);

      d.position.set(z.x + 0.13 * sc, 0.18 * sc, z.z - stride * 0.14 * sc);
      d.rotation.set(stride * 0.65, 0, 0);
      d.updateMatrix();
      this.zombieLegR.setMatrixAt(i, d.matrix);

      // Hunched Torso
      d.position.set(z.x, 0.56 * sc + bob, z.z);
      d.rotation.set(hunch, 0, Math.sin(this.time * 7 + z.phase) * 0.08);
      d.scale.set(sc, sc, sc);
      d.updateMatrix();
      this.zombieBodies.setMatrixAt(i, d.matrix);

      // Outstretched Grasping Zombie Arms pointing toward player (+Z!)
      const sway = Math.sin(this.time * 8 + z.phase) * 0.15;
      d.position.set(z.x - 0.32 * sc, 0.72 * sc + bob, z.z + 0.26 * sc);
      d.rotation.set(0.18 + sway, 0.1, 0);
      d.updateMatrix();
      this.zombieArmL.setMatrixAt(i, d.matrix);

      d.position.set(z.x + 0.32 * sc, 0.72 * sc + bob, z.z + 0.26 * sc);
      d.rotation.set(0.18 - sway, -0.1, 0);
      d.updateMatrix();
      this.zombieArmR.setMatrixAt(i, d.matrix);

      // Sculpted skull/head
      d.position.set(z.x, 0.99 * sc + bob, z.z + 0.14 * sc);
      d.rotation.set(hunch * 0.5, 0, Math.sin(this.time * 5 + z.phase) * 0.12);
      d.updateMatrix();
      this.zombieHeads.setMatrixAt(i, d.matrix);

      // Glowing yellow eyes facing squad
      d.position.set(z.x, 1.0 * sc + bob, z.z + 0.34 * sc);
      d.rotation.set(0, 0, 0);
      d.updateMatrix();
      this.zombieEyes.setMatrixAt(i, d.matrix);

      // Ground shadow
      d.position.set(z.x, 0.03, z.z);
      d.rotation.set(0, 0, 0);
      d.scale.set(sc * 0.95, 1, sc * 0.95);
      d.updateMatrix();
      this.zombieShadows.setMatrixAt(i, d.matrix);

      // Pale grey-brown zombie palette matching photo-1/2 + ghost-white hit flash!
      if (z.flash > 0.18) {
        c.set('#ffffff');
        this.zombieBodies.setColorAt(i, c);
        this.zombieHeads.setColorAt(i, c);
        this.zombieArmL.setColorAt(i, c);
        this.zombieArmR.setColorAt(i, c);
      } else {
        if (z.kind === 'runner') c.set('#804c47');
        else if (z.kind === 'brute') c.set('#40444a');
        else c.set('#5e5d56');
        this.zombieBodies.setColorAt(i, c);

        if (z.kind === 'runner') c.set('#b89b91');
        else if (z.kind === 'brute') c.set('#8c8279');
        else c.set('#a8a096');
        this.zombieHeads.setColorAt(i, c);
        this.zombieArmL.setColorAt(i, c);
        this.zombieArmR.setColorAt(i, c);
      }
    }

    [
      this.zombieLegL,
      this.zombieLegR,
      this.zombieBodies,
      this.zombieArmL,
      this.zombieArmR,
      this.zombieHeads,
      this.zombieEyes,
      this.zombieShadows,
    ].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });

    // 4. Particles
    const pc = Math.min(GAME.MAX_PARTICLES, this.particles.length);
    this.particleMesh.count = pc;
    for (let i = 0; i < pc; i++) {
      const p = this.particles[i];
      const sc = Math.max(0.1, p.life / p.maxLife);
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.life * 9, p.life * 6, 0);
      d.scale.set(sc, sc, sc);
      d.updateMatrix();
      this.particleMesh.setMatrixAt(i, d.matrix);
      c.set(p.color);
      this.particleMesh.setColorAt(i, c);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // 4b. Ejected tumbling brass shell casings
    const shc = Math.min(GAME.MAX_SHELLS, this.shells.length);
    this.shellMesh.count = shc;
    for (let i = 0; i < shc; i++) {
      const sh = this.shells[i];
      d.position.set(sh.x, sh.y, sh.z);
      d.rotation.set(sh.rx, 0, sh.rz);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      this.shellMesh.setMatrixAt(i, d.matrix);
    }
    this.shellMesh.instanceMatrix.needsUpdate = true;

    // 5. Giant Shirtless Muscular Mutant Boss animation + fiery orange hit-flash (photo-3!)
    if (this.boss) {
      const walk = this.time * 5.2;
      const stomp = Math.abs(Math.sin(walk)) * 0.22;
      this.bossMesh.position.set(this.boss.x, stomp, this.boss.z);
      this.bossMesh.rotation.z = Math.sin(walk) * 0.04;
      this.bossArmL.rotation.x = Math.sin(walk) * 0.48 - 0.16;
      this.bossArmR.rotation.x = -Math.sin(walk) * 0.48 - 0.16;
      this.bossLegL.rotation.x = -Math.sin(walk) * 0.45;
      this.bossLegR.rotation.x = Math.sin(walk) * 0.45;

      const fl = this.boss.flash;
      if (fl > 0.05) {
        this.bossSkinMat.emissive.set('#ff5a1f');
        this.bossSkinMat.emissiveIntensity = fl * 0.52;
        this.bossPantsMat.emissive.set('#ff451a');
        this.bossPantsMat.emissiveIntensity = fl * 0.72;
      } else {
        this.bossSkinMat.emissiveIntensity = 0;
        this.bossPantsMat.emissiveIntensity = 0;
      }
    }

    // 6. Camera follow + subtle shake
    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.7 : 0;
    this.camera.position.x = this.playerX * 0.22 + shakeX;
    this.camera.position.y = 10.6 + shakeY;
    this.camera.lookAt(this.playerX * 0.14, 1.2, -13);
  }

  _loop(now) {
    const dt = Math.min(0.04, Math.max(0.001, (now - this._last) / 1000));
    this._last = now;
    this._update(dt);
    this._syncInstances();
    this.renderer.render(this.scene, this.camera);
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }
}
