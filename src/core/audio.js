class StadiumAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.crowdGain = null;
    this.crowdSource = null;
    this.started = false;
  }

  unlock() {
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.started = true;
      this._startAmbientCrowd();
    } catch {
      // Audio unavailable
    }
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(this.enabled ? 0.045 : 0.0, this.ctx.currentTime, 0.2);
    }
  }

  _startAmbientCrowd() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      const swell = 0.72 + 0.28 * Math.sin((i / sampleRate) * 0.9);
      data[i] = last * 3.2 * swell;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.65;

    const gain = this.ctx.createGain();
    gain.gain.value = this.enabled ? 0.045 : 0.0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.crowdSource = src;
    this.crowdGain = gain;
  }

  crowdRoar(intensity = 1.0, duration = 2.6) {
    if (!this.enabled || !this.ctx || !this.crowdGain) return;
    const now = this.ctx.currentTime;
    const peak = Math.min(0.32, 0.09 + 0.16 * intensity);
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.setTargetAtTime(peak, now, 0.08);
    this.crowdGain.gain.setTargetAtTime(0.045, now + duration, 0.65);

    // Subtle excitement noise burst
    const len = Math.floor(this.ctx.sampleRate * 0.7);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env * 0.22 * intensity;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(1900, now + 0.5);
    bp.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.value = 0.18 * intensity;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  batHit(quality = 0.8) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const isSweet = quality > 0.72;
    const isEdge = quality < 0.28;

    // Resonant wooden willow crack
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = isEdge ? 820 : isSweet ? 320 : 250;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + (isEdge ? 0.05 : 0.11));

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(isEdge ? 0.22 : isSweet ? 0.45 : 0.28, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (isEdge ? 0.06 : 0.13));

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);

    // Crisp transient pop
    const len = Math.floor(this.ctx.sampleRate * 0.045);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = isEdge ? 2600 : isSweet ? 1450 : 980;
    hp.Q.value = 1.4;
    const ng = this.ctx.createGain();
    ng.gain.value = isEdge ? 0.35 : isSweet ? 0.55 : 0.32;
    noise.connect(hp);
    hp.connect(ng);
    ng.connect(this.ctx.destination);
    noise.start(now);
  }

  pitchBounce() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  stumpRattle() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const hits = [0, 0.045, 0.095, 0.16];
    hits.forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      const freq = 580 + idx * 140 + Math.random() * 90;
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(180, now + offset + 0.06);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq * 1.4;
      bp.Q.value = 3;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24 - idx * 0.04, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
    this.crowdRoar(1.3, 3.0);
  }

  catchPop() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  uiClick() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  boundarySting(isSix) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = isSix ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.085);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, now + i * 0.085);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.38);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.4);
    });
    this.crowdRoar(isSix ? 1.45 : 1.05, isSix ? 3.3 : 2.2);
  }

  playThunder() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 1.9);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI) * Math.exp(-i / (this.ctx.sampleRate * 0.9));
      last = (last + 0.05 * (Math.random() * 2 - 1)) / 1.05;
      d[i] = last * 5.0 * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    const g = this.ctx.createGain();
    g.gain.value = 0.25;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }
}

export const audio = new StadiumAudio();
