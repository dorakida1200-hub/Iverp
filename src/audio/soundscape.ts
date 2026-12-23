export type AudioZoneId = 'forro' | 'carrossel' | 'tibau' | 'balada' | 'bar_cafe' | 'sertao';

export interface AudioZoneInfo {
  id: AudioZoneId;
  station: string;
  emoji: string;
}

const ZONE_META: Record<AudioZoneId, AudioZoneInfo> = {
  forro: { id: 'forro', station: 'Forró & Piseiro (Estação)', emoji: '🪗' },
  carrossel: { id: 'carrossel', station: 'Parque & Carrossel', emoji: '🎠' },
  tibau: { id: 'tibau', station: 'Ondas de Tibau', emoji: '🌊' },
  balada: { id: 'balada', station: 'DJ Neon Balada', emoji: '🪩' },
  bar_cafe: { id: 'bar_cafe', station: 'Voz & Violão / Café', emoji: '🎸' },
  sertao: { id: 'sertao', station: 'Rádio Moscool Sertão', emoji: '📻' },
};

class SpatialSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oceanGain: GainNode | null = null;
  private enabled = false;
  private volume = 0.45;
  private zone: AudioZoneId = 'sertao';
  private step = 0;
  private timer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
      this.setupOceanSynth();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private setupOceanSynth(): void {
    if (!this.ctx || !this.masterGain) return;
    // Continuous filtered pink-ish noise modulated gently like ocean waves in Tibau
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 1.4;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.16; // Slow rolling surf wave
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 240;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.oceanGain = this.ctx.createGain();
    this.oceanGain.gain.value = 0;

    noise.connect(filter);
    filter.connect(this.oceanGain);
    this.oceanGain.connect(this.masterGain);
    noise.start();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (on) {
      this.ensureContext();
      this.startLoop();
    } else {
      this.stopLoop();
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.08);
    }
    this.updateOceanGain();
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  setZone(nextZone: AudioZoneId): void {
    if (this.zone === nextZone) return;
    this.zone = nextZone;
    this.updateOceanGain();
  }

  getZoneInfo(): AudioZoneInfo {
    return ZONE_META[this.zone];
  }

  private updateOceanGain(): void {
    if (!this.ctx || !this.oceanGain) return;
    const target = this.enabled && this.zone === 'tibau' ? 0.36 : 0;
    this.oceanGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  private startLoop(): void {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => {
      if (!this.enabled) return;
      this.tickSequencer();
    }, 240);
  }

  private stopLoop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    slideTo?: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || !this.enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private tickSequencer(): void {
    const s = this.step++;
    if (this.zone === 'forro') {
      // Classic Northeastern Forró / Piseiro zabumba + triangle + bright accordion melody!
      if (s % 4 === 0 || s % 4 === 3) {
        this.playTone(95, 0.16, 'sine', 0.24, 48); // Zabumba thump
      }
      if (s % 2 === 1) {
        this.playTone(2600, 0.05, 'triangle', 0.035); // Triângulo shimmer
      }
      const mel = [392, 440, 493.88, 587.33, 523.25, 493.88, 440, 392];
      const note = mel[s % mel.length];
      if (s % 2 === 0) {
        this.playTone(note, 0.22, 'sawtooth', 0.045);
        this.playTone(note * 1.25, 0.2, 'triangle', 0.035);
      }
    } else if (this.zone === 'carrossel') {
      // Cheerful amusement park carousel calliope waltz!
      const waltz = [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880, 739.99];
      const note = waltz[s % waltz.length];
      this.playTone(note, 0.22, 'triangle', 0.075);
      if (s % 3 === 0) {
        this.playTone(note / 2, 0.28, 'sine', 0.09);
      }
    } else if (this.zone === 'balada') {
      // Punchy electronic dance beat + neon bassline
      if (s % 2 === 0) {
        this.playTone(130, 0.14, 'sine', 0.28, 42); // Kick
      }
      const bass = [110, 110, 146.83, 130.81, 164.81, 146.83, 130.81, 98];
      this.playTone(bass[s % bass.length], 0.18, 'sawtooth', 0.065);
      if (s % 2 === 1) {
        const arp = [440, 523.25, 659.25, 880];
        this.playTone(arp[Math.floor(s / 2) % arp.length], 0.12, 'square', 0.03);
      }
    } else if (this.zone === 'bar_cafe') {
      // Warm acoustic guitar / lo-fi chords
      if (s % 4 === 0) {
        const chords = [
          [261.63, 329.63, 392],
          [220, 261.63, 329.63],
          [174.61, 220, 261.63],
          [196, 246.94, 293.66],
        ];
        const ch = chords[Math.floor(s / 4) % chords.length];
        ch.forEach((f) => this.playTone(f, 0.65, 'triangle', 0.04));
      }
    } else if (this.zone === 'tibau') {
      // Gentle coastal chimes over rolling ocean waves
      if (s % 8 === 0) {
        const notes = [523.25, 587.33, 659.25, 783.99];
        this.playTone(notes[Math.floor(s / 8) % notes.length], 0.5, 'sine', 0.035);
      }
    } else {
      // Sertão breeze: soft pentatonic acoustic pluck
      if (s % 6 === 0) {
        const pent = [293.66, 329.63, 392, 440, 523.25];
        this.playTone(pent[(s / 6) % pent.length], 0.45, 'triangle', 0.035);
      }
    }
  }

  // ---- Crisp Procedural SFX (play even lightly if radio is enabled or on user click) ----
  playCoinSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.08);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playPokeSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /** Crisp crystal glass-clink + sparkling chime when multiple avatars toast cachaça together! */
  playToastClinkSfx(participants = 2): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clinks = participants >= 3 ? [0, 0.095, 0.185] : [0, 0.1];

    clinks.forEach((offset, idx) => {
      const t0 = now + offset;
      // Glass resonance harmonics (bell-like bright clink)
      const partials = [2380 + idx * 140, 3620 + idx * 180, 5140];
      partials.forEach((freq, pIdx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = pIdx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.985, t0 + 0.42);
        const peak = pIdx === 0 ? 0.14 : pIdx === 1 ? 0.08 : 0.04;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (0.36 - pIdx * 0.06));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.44);
      });
    });

    // Warm celebratory sparkle chord right after the clink!
    const chord = [587.33, 739.99, 880, 1174.66];
    chord.forEach((freq, i) => {
      const tStart = now + 0.16 + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, tStart);
      gain.gain.setValueAtTime(0.0001, tStart);
      gain.gain.linearRampToValueAtTime(0.065, tStart + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, tStart + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(tStart);
      osc.stop(tStart + 0.48);
    });
  }

  playTurboSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  playFireworkSfx(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14 * this.volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.38);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  playRaceBeep(high = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (high ? 0.35 : 0.18));
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(high ? 880 : 440, now);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + (high ? 0.37 : 0.2));
  }

  playWinFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.11;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      g.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.34);
    });
  }

  playJumpSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playChestSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.065;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      g.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  playLevelUpSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.09;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      g.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  playShutterSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.07);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playWheelTickSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(860, now);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playBonkSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.18);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playSlapSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.11), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.025));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1350;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  playSlashSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.15);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playShotSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.13);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playExplosionSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deep boom
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    g.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.42);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.46);
    // Noise burst
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.35), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.1));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(ctx.destination);
    src.start(now);
  }

  playKoSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [440, 370, 311, 220];
    notes.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.11;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      g.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + 0.22);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  playRespawnSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.065;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      g.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }
}

export const soundscape = new SpatialSoundscape();
