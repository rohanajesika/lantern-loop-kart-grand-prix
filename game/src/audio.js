// Procedural WebAudio: engine hum, a bouncy marimba-ish race loop and
// one-shot effects. No audio files, nothing loads over the network.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = 0;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = "square";
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 720;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    this.engineOsc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  engine(speedPct, boosting, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 62 + speedPct * 210 + (boosting ? 46 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.035 + speedPct * 0.05 : 0, t, 0.09);
  }

  blip(freq, dur = 0.14, type = "sine", vol = 0.16, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur = 0.25, vol = 0.12, freq = 900) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t);
  }

  sfx(name) {
    if (!this.ctx || this.muted) return;
    if (name === "count") this.blip(440, 0.16, "square", 0.12);
    else if (name === "go") { this.blip(880, 0.4, "square", 0.16); this.blip(1320, 0.4, "sine", 0.1); }
    else if (name === "itemBox") { this.blip(660, 0.1, "triangle", 0.14); setTimeout(() => this.blip(990, 0.14, "triangle", 0.14), 70); }
    else if (name === "itemReady") this.blip(1175, 0.18, "triangle", 0.15);
    else if (name === "boost") { this.noise(0.5, 0.16, 1400); this.blip(300, 0.45, "sawtooth", 0.07, 900); }
    else if (name === "miniTurbo") { this.noise(0.35, 0.13, 1800); this.blip(520, 0.3, "triangle", 0.1, 1040); }
    else if (name === "spin") this.blip(700, 0.55, "sine", 0.16, 140);
    else if (name === "shieldPop") { this.blip(1560, 0.2, "sine", 0.15, 780); this.noise(0.18, 0.08, 2600); }
    else if (name === "berry") this.blip(1480, 0.08, "sine", 0.07);
    else if (name === "bump") { this.noise(0.14, 0.14, 320); this.blip(120, 0.14, "sine", 0.14, 70); }
    else if (name === "lap") { this.blip(784, 0.14, "triangle", 0.14); setTimeout(() => this.blip(1047, 0.2, "triangle", 0.14), 110); }
    else if (name === "finish") {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.blip(f, 0.32, "triangle", 0.16), i * 140));
    } else if (name === "click") this.blip(720, 0.06, "triangle", 0.09);
    else if (name === "shortcut") { this.blip(880, 0.2, "triangle", 0.13, 1560); }
  }

  // Cheerful pentatonic loop, scheduled a step at a time from the game loop.
  music(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.21;
    const bass = [131, 131, 175, 131, 147, 147, 196, 147, 131, 131, 175, 131, 220, 196, 175, 147];
    const lead = [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 659, 880, 784, 659, 587, 523];
    const i = this.step % 16;
    this.blip(bass[i], 0.19, "triangle", 0.055);
    if (lead[i]) this.blip(lead[i], 0.17, "sine", 0.04);
    if (i % 4 === 2) this.noise(0.05, 0.018, 5200);
    this.step++;
  }
}
