// Procedural Web Audio API Synthesizer for Menu Soundtrack & Tactical Industrial Sound Effects

const BGM_STEP_MS = 156; // ~96 BPM 16th-note pulse

// 4-bar atmospheric industrial stealth progression (Dm9 -> Bbmaj7 -> C6/9 -> Am7)
const CHORD_ROOTS = [73.42, 58.27, 65.41, 55.0]; // D2, Bb1, C2, A1
const CHORD_PADS: number[][] = [
  [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
  [116.54, 174.61, 220.0, 293.66], // Bbmaj7
  [130.81, 164.81, 196.0, 220.0, 293.66], // C6/9
  [110.0, 164.81, 196.0, 261.63], // Am7
];
const ARP_PATTERN: number[][] = [
  [293.66, 0, 349.23, 440.0, 0, 523.25, 440.0, 0, 349.23, 0, 329.63, 440.0, 0, 587.33, 523.25, 440.0],
  [233.08, 0, 293.66, 349.23, 0, 440.0, 349.23, 0, 293.66, 0, 349.23, 440.0, 0, 523.25, 440.0, 349.23],
  [261.63, 0, 329.63, 392.0, 0, 440.0, 392.0, 0, 329.63, 0, 392.0, 440.0, 0, 587.33, 523.25, 392.0],
  [220.0, 0, 261.63, 329.63, 0, 392.0, 329.63, 0, 261.63, 0, 329.63, 392.0, 0, 440.0, 392.0, 329.63],
];
const BASS_STEPS = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0];

class SoundSynth {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private _muted = false;
  private _musicMuted = false;

  // Main Menu Background Music state
  private musicBus: GainNode | null = null;
  private menuMusicWanted = false;
  private bgmTimerId: number | null = null;
  private bgmStep = 0;
  private lastHoverMs = 0;

  get muted(): boolean {
    return this._muted;
  }

  get musicMuted(): boolean {
    return this._musicMuted;
  }

  setMuted(v: boolean): void {
    this._muted = !!v;
    this.syncMenuMusicPlayback();
  }

  setMusicMuted(v: boolean): void {
    this._musicMuted = !!v;
    this.syncMenuMusicPlayback();
  }

  setMenuMusicWanted(wanted: boolean): void {
    this.menuMusicWanted = wanted;
    this.syncMenuMusicPlayback();
  }

  unlock(): void {
    const c = this.ensure();
    if (c) {
      this.syncMenuMusicPlayback();
    }
  }

  private ensure(): AudioContext | null {
    if (this._muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 0.8);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      // Dedicated filtered bus for warm ambient menu music
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.musicBus.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => this.syncMenuMusicPlayback())
        .catch(() => {});
    }
    return this.ctx;
  }

  private syncMenuMusicPlayback(): void {
    if (typeof window === 'undefined') return;
    const shouldPlay = this.menuMusicWanted && !this._muted && !this._musicMuted;

    if (!shouldPlay) {
      if (this.bgmTimerId !== null) {
        window.clearInterval(this.bgmTimerId);
        this.bgmTimerId = null;
      }
      if (this.ctx && this.musicBus) {
        const now = this.ctx.currentTime;
        this.musicBus.gain.cancelScheduledValues(now);
        this.musicBus.gain.setTargetAtTime(0.0001, now, 0.12);
      }
      return;
    }

    // Only start scheduler once AudioContext is created & running (browser autoplay compliant)
    const c = this.ctx;
    if (!c || !this.musicBus || c.state !== 'running') return;

    const now = c.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(0.62, now, 0.35);

    if (this.bgmTimerId === null) {
      this.playBgmStep();
      this.bgmTimerId = window.setInterval(() => this.playBgmStep(), BGM_STEP_MS);
    }
  }

  private playBgmStep(): void {
    const c = this.ctx;
    const bus = this.musicBus;
    if (!c || !bus || c.state !== 'running' || this._muted || this._musicMuted || !this.menuMusicWanted) {
      return;
    }

    const now = c.currentTime;
    const bar = Math.floor(this.bgmStep / 16) % CHORD_ROOTS.length;
    const stepInBar = this.bgmStep % 16;

    // 1. Warm atmospheric chord pad on beat 0 of every bar
    if (stepInBar === 0) {
      const notes = CHORD_PADS[bar];
      const barDur = (BGM_STEP_MS * 16) / 1000;
      const flt = c.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(680, now);
      flt.frequency.linearRampToValueAtTime(980, now + barDur * 0.5);
      flt.frequency.linearRampToValueAtTime(620, now + barDur);

      const padGain = c.createGain();
      padGain.gain.setValueAtTime(0.0005, now);
      padGain.gain.linearRampToValueAtTime(0.036, now + 0.42);
      padGain.gain.setValueAtTime(0.032, now + barDur - 0.35);
      padGain.gain.exponentialRampToValueAtTime(0.0005, now + barDur + 0.08);
      flt.connect(padGain).connect(bus);

      for (let i = 0; i < notes.length; i++) {
        const osc = c.createOscillator();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(notes[i], now);
        osc.detune.setValueAtTime((i - 1.5) * 4.5, now);
        osc.connect(flt);
        osc.start(now);
        osc.stop(now + barDur + 0.12);
      }
    }

    // 2. Deep industrial sub-bass pulse
    if (BASS_STEPS[stepInBar]) {
      const root = CHORD_ROOTS[bar];
      const osc = c.createOscillator();
      const flt = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(stepInBar === 12 ? root * 1.5 : root, now);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(240, now);
      g.gain.setValueAtTime(0.095, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
      osc.connect(flt).connect(g).connect(bus);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    // 3. Crisp engineering telemetry arpeggio pluck
    const arpFreq = ARP_PATTERN[bar][stepInBar];
    if (arpFreq > 0) {
      const osc = c.createOscillator();
      const flt = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(arpFreq, now);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1600, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.042, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 0.28);
      osc.connect(flt).connect(g).connect(bus);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // 4. Subtle rhythmic relay/hi-hat pulse on 8th/off-beats
    if (this.noiseBuf && (stepInBar % 2 === 0 || stepInBar === 15)) {
      const accent = stepInBar === 4 || stepInBar === 12;
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = c.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.setValueAtTime(accent ? 4200 : 6200, now);
      const g = c.createGain();
      g.gain.setValueAtTime(accent ? 0.02 : 0.01, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + (accent ? 0.055 : 0.032));
      src.connect(flt).connect(g).connect(bus);
      src.start(now);
      src.stop(now + 0.065);
    }

    this.bgmStep = (this.bgmStep + 1) % 64;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'square', gainVal = 0.08, slideTo?: number): void {
    const c = this.ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + dur);
    }
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  private noise(dur: number, filterFreq: number, gainVal = 0.08, q = 1.5, type: BiquadFilterType = 'bandpass'): void {
    const c = this.ensure();
    if (!c || !this.noiseBuf) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = c.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(filterFreq, now);
    flt.Q.setValueAtTime(q, now);
    const g = c.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(flt).connect(g).connect(c.destination);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  private delay(fn: () => void, ms: number): void {
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      window.setTimeout(fn, ms);
    }
  }

  step(kind: 'normal' | 'wet' | 'chilled' | 'metal' = 'normal'): void {
    if (kind === 'wet') {
      this.noise(0.12, 1300, 0.1, 1.1, 'bandpass');
      this.tone(210 + Math.random() * 65, 0.065, 'triangle', 0.045, 105);
    } else if (kind === 'chilled') {
      this.noise(0.08, 3200, 0.07, 2.5, 'highpass');
      this.tone(980 + Math.random() * 200, 0.04, 'square', 0.025, 620);
    } else if (kind === 'metal') {
      this.noise(0.055, 2100, 0.05, 3.2, 'bandpass');
      this.tone(310 + Math.random() * 55, 0.045, 'triangle', 0.04, 160);
    } else {
      this.noise(0.045, 720, 0.045, 1.5, 'bandpass');
      this.tone(120 + Math.random() * 25, 0.035, 'triangle', 0.035, 65);
    }
  }

  jump(): void {
    this.tone(175, 0.11, 'triangle', 0.07, 360);
    this.noise(0.06, 900, 0.04, 1.4, 'bandpass');
  }

  land(heavy = false, water = false): void {
    if (water) {
      this.noise(heavy ? 0.24 : 0.16, 1100, heavy ? 0.14 : 0.09, 0.9, 'bandpass');
      this.tone(180, 0.11, 'triangle', 0.07, 85);
    } else {
      this.noise(heavy ? 0.14 : 0.07, heavy ? 420 : 680, heavy ? 0.13 : 0.06, 1.2, 'lowpass');
      this.tone(heavy ? 95 : 135, heavy ? 0.12 : 0.06, 'triangle', heavy ? 0.09 : 0.045, 45);
    }
  }

  steam(): void {
    this.noise(0.45, 2200, 0.11, 0.8, 'bandpass');
    this.noise(0.35, 900, 0.06, 1.0, 'lowpass');
  }

  knock(hit = false): void {
    this.tone(185, 0.09, 'square', 0.11, 95);
    this.delay(() => this.tone(hit ? 260 : 165, 0.1, 'square', 0.1, hit ? 140 : 80), 80);
    this.noise(0.08, 1200, 0.08, 3.0, 'bandpass');
  }

  flushPop(): void {
    this.noise(0.24, 1850, 0.13, 1.1, 'bandpass');
    this.tone(240, 0.16, 'sawtooth', 0.1, 680);
    this.delay(() => this.tone(720, 0.12, 'triangle', 0.08, 520), 75);
  }

  eliminate(): void {
    // Punchy industrial sub-impact + metallic target-down confirmation
    this.tone(145, 0.22, 'sawtooth', 0.13, 48);
    this.noise(0.14, 1600, 0.11, 2.2, 'bandpass');
    this.delay(() => this.tone(660, 0.09, 'square', 0.085, 520), 55);
    this.delay(() => this.tone(880, 0.16, 'triangle', 0.09, 440), 125);
  }

  lockTick(frac: number, rate = 1): void {
    const clamped = Math.max(0, Math.min(1, frac));
    const baseFreq = 460 + clamped * 560 + Math.min(180, (rate - 1) * 70);
    this.tone(baseFreq, 0.045, 'sine', 0.045 + clamped * 0.025, baseFreq * 1.08);
  }

  lockComplete(): void {
    this.tone(880, 0.075, 'square', 0.085, 960);
    this.delay(() => this.tone(1320, 0.16, 'triangle', 0.1, 1240), 65);
  }

  takeControl(): void {
    this.noise(0.07, 2600, 0.055, 2.4, 'bandpass');
    this.tone(360, 0.08, 'triangle', 0.08, 540);
    this.delay(() => this.tone(720, 0.14, 'sine', 0.085, 960), 75);
  }

  spectateSwitch(): void {
    this.noise(0.05, 3200, 0.05, 2.5, 'highpass');
    this.tone(420, 0.05, 'triangle', 0.05, 520);
  }

  scadaTrigger(isScan: boolean): void {
    if (isScan) {
      this.tone(540, 0.12, 'sine', 0.08, 1080);
      this.delay(() => this.tone(810, 0.18, 'triangle', 0.07, 1220), 90);
    } else {
      this.tone(620, 0.09, 'square', 0.075, 420);
      this.delay(() => this.tone(740, 0.11, 'sawtooth', 0.07, 520), 85);
    }
  }

  hatch(): void {
    this.tone(240, 0.07, 'triangle', 0.07, 130);
    this.noise(0.06, 1500, 0.05, 2.0, 'bandpass');
  }

  sonar(): void {
    this.tone(320, 0.36, 'sine', 0.11, 1180);
    this.delay(() => this.tone(640, 0.28, 'triangle', 0.07, 960), 90);
  }

  stunHit(): void {
    // High-voltage electric arc discharge + heavy shockwave thump
    this.noise(0.28, 3400, 0.15, 1.4, 'bandpass');
    this.tone(160, 0.24, 'sawtooth', 0.13, 52);
    this.tone(1280, 0.12, 'square', 0.085, 320);
    this.delay(() => {
      this.noise(0.18, 4600, 0.11, 2.2, 'highpass');
      this.tone(880, 0.11, 'sawtooth', 0.075, 220);
    }, 85);
    this.delay(() => this.tone(420, 0.16, 'triangle', 0.06, 140), 175);
  }

  stunDry(): void {
    this.tone(240, 0.055, 'triangle', 0.055, 165);
  }

  endgameRadarPing(): void {
    this.tone(920, 0.14, 'sine', 0.1, 1380);
    this.delay(() => this.tone(1180, 0.18, 'triangle', 0.095, 860), 140);
    this.delay(() => this.tone(1480, 0.22, 'sine', 0.085, 1120), 300);
  }

  alertSting(): void {
    this.tone(740, 0.08, 'sawtooth', 0.1, 880);
    this.delay(() => this.tone(1040, 0.14, 'square', 0.1, 920), 65);
  }

  klaxon(): void {
    for (let i = 0; i < 3; i++) {
      this.delay(() => {
        this.tone(420, 0.22, 'sawtooth', 0.11, 310);
        this.tone(210, 0.22, 'square', 0.07, 155);
      }, i * 310);
    }
  }

  shiver(): void {
    this.tone(860, 0.05, 'square', 0.035, 760);
  }

  uiClick(): void {
    this.tone(520, 0.04, 'square', 0.04, 620);
  }

  uiStep(): void {
    this.tone(480, 0.045, 'triangle', 0.055, 640);
    this.delay(() => this.tone(720, 0.06, 'sine', 0.05, 840), 42);
  }

  uiBack(): void {
    this.tone(540, 0.045, 'triangle', 0.05, 390);
  }

  uiHover(): void {
    const now = Date.now();
    if (now - this.lastHoverMs < 75) return;
    this.lastHoverMs = now;
    this.tone(680, 0.022, 'sine', 0.018, 760);
  }

  shiftStart(): void {
    this.tone(220, 0.22, 'triangle', 0.09, 440);
    this.delay(() => this.tone(554, 0.12, 'triangle', 0.08, 659), 110);
    this.delay(() => this.tone(880, 0.22, 'sine', 0.09, 880), 210);
    this.noise(0.18, 1200, 0.05, 1.4, 'bandpass');
  }

  pauseToggle(paused: boolean): void {
    if (paused) {
      this.tone(480, 0.08, 'triangle', 0.06, 280);
    } else {
      this.tone(300, 0.08, 'triangle', 0.06, 520);
    }
  }

  paint(erase = false): void {
    this.tone(erase ? 220 : 440, 0.045, 'square', 0.045, erase ? 140 : 560);
  }

  unlockChime(): void {
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.delay(() => this.tone(f, 0.12, 'square', 0.07), idx * 75);
    });
  }

  victory(): void {
    [440, 554, 659, 880].forEach((f, idx) => {
      this.delay(() => this.tone(f, 0.18, 'triangle', 0.09), idx * 95);
    });
  }

  defeat(): void {
    [392, 349, 311, 220].forEach((f, idx) => {
      this.delay(() => this.tone(f, 0.2, 'sawtooth', 0.08, f * 0.85), idx * 120);
    });
  }

  perkTrigger(kind: 'speed' | 'shroud' | 'flare' | 'vent'): void {
    if (kind === 'speed') {
      this.tone(310, 0.14, 'sawtooth', 0.09, 780);
      this.delay(() => this.tone(620, 0.18, 'triangle', 0.08, 1040), 70);
    } else if (kind === 'shroud') {
      this.noise(0.28, 1200, 0.06, 2.2, 'lowpass');
      this.tone(480, 0.22, 'sine', 0.075, 190);
    } else if (kind === 'flare') {
      this.noise(0.32, 2800, 0.11, 1.2, 'bandpass');
      this.tone(860, 0.16, 'triangle', 0.09, 440);
      this.delay(() => this.tone(1120, 0.12, 'sine', 0.07, 940), 90);
    } else {
      this.noise(0.5, 1900, 0.13, 0.9, 'bandpass');
      this.tone(220, 0.18, 'square', 0.075, 520);
    }
  }

  eventWarning(): void {
    this.tone(540, 0.18, 'sawtooth', 0.095, 420);
    this.delay(() => this.tone(680, 0.18, 'sawtooth', 0.095, 520), 220);
  }

  eventStart(kind: 'toxic_gas' | 'steam_blowout' | 'power_brownout'): void {
    if (kind === 'toxic_gas') {
      this.noise(0.55, 2400, 0.12, 1.4, 'bandpass');
      this.tone(330, 0.28, 'sawtooth', 0.08, 220);
    } else if (kind === 'steam_blowout') {
      this.noise(0.7, 1600, 0.15, 0.7, 'bandpass');
      this.noise(0.55, 750, 0.1, 1.0, 'lowpass');
    } else {
      // Heavy transformer power-down sag
      this.tone(180, 0.52, 'sawtooth', 0.12, 42);
      this.tone(90, 0.55, 'triangle', 0.1, 28);
      this.noise(0.2, 520, 0.08, 1.5, 'lowpass');
    }
  }

  eventClear(): void {
    this.tone(340, 0.14, 'triangle', 0.065, 510);
    this.delay(() => this.tone(520, 0.18, 'sine', 0.07, 680), 95);
  }
}

export const SFX = new SoundSynth();
