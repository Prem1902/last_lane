// Zero-dependency procedural Web Audio synthesizer for crisp shooter SFX
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastShot = 0;
    this.lastPop = 0;
    this.lastTick = 0;
  }

  setMuted(m) {
    this.muted = Boolean(m);
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _ok() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  _tone(freq, dur, type = 'triangle', peak = 0.08, endFreq = null, delay = 0) {
    if (!this._ok()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, peak = 0.1, cut = 1200) {
    if (!this._ok()) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cut, this.ctx.currentTime);
    flt.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peak, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.ctx.destination);
    src.start();
  }

  shoot(weapon = 'rifle') {
    if (!this._ok()) return;
    const now = this.ctx.currentTime;
    const gap = weapon === 'minigun' ? 0.055 : 0.075;
    if (now - this.lastShot < gap) return;
    this.lastShot = now;

    if (weapon === 'shotgun') {
      this._noise(0.11, 0.12, 1600);
      this._tone(160, 0.1, 'sawtooth', 0.08, 48);
    } else if (weapon === 'rocket') {
      this._noise(0.18, 0.11, 900);
      this._tone(210, 0.16, 'triangle', 0.08, 85);
    } else if (weapon === 'minigun') {
      this._noise(0.032, 0.055, 2200);
      this._tone(340 + Math.random() * 40, 0.03, 'square', 0.035, 130);
    } else {
      this._noise(0.04, 0.05, 1900);
      this._tone(290, 0.045, 'triangle', 0.045, 110);
    }
  }

  gateTick(val) {
    if (!this._ok()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTick < 0.045) return;
    this.lastTick = now;
    const f = Math.min(1100, 320 + Math.max(-10, Math.min(30, val)) * 18);
    this._tone(f, 0.04, 'sine', 0.045);
  }

  gateFlipGood() {
    this._tone(523.25, 0.12, 'triangle', 0.11);
    this._tone(783.99, 0.18, 'triangle', 0.11, null, 0.05);
  }

  gateBad() {
    this._tone(180, 0.2, 'sawtooth', 0.1, 88);
  }

  gateGood() {
    this._tone(440, 0.1, 'triangle', 0.1);
    this._tone(659.25, 0.14, 'triangle', 0.11, null, 0.04);
    this._tone(880, 0.2, 'sine', 0.1, null, 0.09);
  }

  zombiePop() {
    if (!this._ok()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPop < 0.04) return;
    this.lastPop = now;
    this._tone(170 + Math.random() * 60, 0.06, 'sine', 0.055, 72);
  }

  explode() {
    this._tone(115, 0.34, 'sawtooth', 0.18, 34);
    this._noise(0.32, 0.22, 1200);
  }

  barrelBreak() {
    this._tone(320, 0.14, 'triangle', 0.12, 620);
    this._tone(640, 0.16, 'sine', 0.12, 920, 0.04);
  }

  hurt() {
    this._tone(140, 0.14, 'sawtooth', 0.12, 55);
  }

  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this._tone(n, 0.28, 'triangle', 0.12, null, i * 0.075);
    });
  }

  defeat() {
    [293.66, 261.63, 220.0, 174.61].forEach((n, i) => {
      this._tone(n, 0.28, 'sawtooth', 0.08, n * 0.94, i * 0.11);
    });
  }

  click() {
    this._tone(620, 0.04, 'sine', 0.06, 460);
  }

  haptic(p) {
    if (this.muted || !navigator.vibrate) return;
    try {
      navigator.vibrate(p);
    } catch (_) {}
  }
}

export const sfx = new SoundFX();
