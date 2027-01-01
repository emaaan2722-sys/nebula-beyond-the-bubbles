import { WORLD_MAP } from './worlds';
import type { GameSettings, WorldId } from './types';

class NebulaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientInterval: number | null = null;
  private activeWorld: WorldId = 'nebula';
  private settings: GameSettings = {
    soundEnabled: true,
    musicEnabled: true,
    sfxVolume: 0.72,
    musicVolume: 0.36,
    hapticsEnabled: true,
    colorblindMode: false,
    reducedMotion: false,
    screenShake: true,
    extendedAim: false,
  };
  private stepIdx = 0;

  public updateSettings(settings: GameSettings) {
    this.settings = { ...settings };
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        settings.musicEnabled ? settings.musicVolume * 0.32 : 0,
        this.ctx.currentTime,
        0.15
      );
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        settings.soundEnabled ? settings.sfxVolume * 0.55 : 0,
        this.ctx.currentTime,
        0.08
      );
    }
    if (!settings.musicEnabled) {
      this.stopAmbient();
    } else if (this.ctx && this.ctx.state === 'running' && this.ambientInterval === null) {
      this.startAmbientLoop();
    }
  }

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = 0.9;
      this.musicGain.gain.value = this.settings.musicEnabled ? this.settings.musicVolume * 0.32 : 0;
      this.sfxGain.gain.value = this.settings.soundEnabled ? this.settings.sfxVolume * 0.55 : 0;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.settings.musicEnabled && this.ambientInterval === null) {
      this.startAmbientLoop();
    }
  }

  public setWorld(worldId: WorldId) {
    this.activeWorld = worldId;
    this.stepIdx = 0;
  }

  private startAmbientLoop() {
    this.stopAmbient();
    this.playAmbientChord();
    this.ambientInterval = window.setInterval(() => {
      if (!this.settings.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      this.playAmbientChord();
    }, 3200);
  }

  public stopAmbient() {
    if (this.ambientInterval !== null) {
      window.clearInterval(this.ambientInterval);
      this.ambientInterval = null;
    }
  }

  private playAmbientChord() {
    if (!this.ctx || !this.musicGain) return;
    const world = WORLD_MAP[this.activeWorld];
    const now = this.ctx.currentTime;
    const scale = world.musicScale;
    const base = world.musicRootHz;

    const noteIndices = [
      this.stepIdx % scale.length,
      (this.stepIdx + 2) % scale.length,
      (this.stepIdx + 4) % scale.length,
    ];
    this.stepIdx = (this.stepIdx + 1) % scale.length;

    noteIndices.forEach((idx, voice) => {
      if (!this.ctx || !this.musicGain) return;
      const semitones = scale[idx] + (voice === 2 ? 12 : 0);
      const freq = base * Math.pow(2, semitones / 12);

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = voice === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(voice === 0 ? 520 : 880, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(voice === 0 ? 0.14 : 0.055, now + 0.9);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 3.5);
    });
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.25,
    delay = 0
  ) {
    if (!this.settings.soundEnabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playShoot() {
    this.unlock();
    this.playTone(260, 520, 0.12, 'triangle', 0.22);
    this.playTone(540, 290, 0.09, 'sine', 0.12, 0.02);
  }

  public playBounce() {
    this.playTone(420, 310, 0.06, 'sine', 0.14);
  }

  public playSnap() {
    this.playTone(210, 140, 0.07, 'triangle', 0.16);
  }

  public playPortal() {
    this.playTone(380, 920, 0.2, 'sine', 0.2);
    this.playTone(760, 1280, 0.22, 'triangle', 0.12, 0.04);
  }

  public playPop(combo = 1, count = 3) {
    const pitchBoost = Math.min(combo, 12) * 32;
    const n = Math.min(count, 6);
    for (let i = 0; i < n; i++) {
      const f = 340 + i * 75 + pitchBoost;
      this.playTone(f, f * 1.48, 0.14, 'sine', 0.18, i * 0.032);
    }
    this.haptic(combo >= 4 ? [18, 20, 24] : 14);
  }

  public playDrop(count = 1) {
    const n = Math.min(count, 5);
    for (let i = 0; i < n; i++) {
      this.playTone(520 + i * 60, 780 + i * 80, 0.12, 'triangle', 0.12, i * 0.04);
    }
  }

  public playReaction(kind: 'frost' | 'nova' | 'splitter' | 'black_hole' | 'laser') {
    if (kind === 'nova') {
      this.playTone(150, 48, 0.42, 'sawtooth', 0.28);
      this.playTone(480, 180, 0.28, 'triangle', 0.2);
      this.haptic([30, 25, 40]);
    } else if (kind === 'frost') {
      this.playTone(880, 1480, 0.25, 'sine', 0.18);
      this.playTone(1120, 1760, 0.22, 'triangle', 0.1, 0.05);
      this.haptic(20);
    } else if (kind === 'laser') {
      this.playTone(960, 240, 0.32, 'sawtooth', 0.2);
      this.haptic([24, 16, 24]);
    } else if (kind === 'black_hole') {
      this.playTone(110, 280, 0.5, 'sine', 0.25);
      this.playTone(220, 62, 0.5, 'triangle', 0.2, 0.1);
      this.haptic([40, 30, 40]);
    } else {
      this.playTone(440, 880, 0.16, 'triangle', 0.2);
      this.playTone(554, 988, 0.16, 'triangle', 0.16, 0.04);
    }
  }

  public playGravityShift() {
    this.playTone(190, 420, 0.28, 'sine', 0.2);
    this.playTone(380, 200, 0.25, 'triangle', 0.14, 0.08);
    this.haptic([20, 30]);
  }

  public playBossHit() {
    this.playTone(180, 72, 0.24, 'square', 0.16);
    this.playTone(520, 780, 0.18, 'triangle', 0.16, 0.05);
    this.haptic([25, 15, 25]);
  }

  public playBossAttack() {
    this.playTone(160, 64, 0.35, 'sawtooth', 0.2);
    this.haptic([40, 25, 40]);
  }

  public playObjective() {
    this.playTone(523.25, 659.25, 0.15, 'triangle', 0.22);
    this.playTone(659.25, 783.99, 0.18, 'sine', 0.2, 0.08);
    this.playTone(783.99, 1046.5, 0.26, 'sine', 0.2, 0.16);
    this.haptic(20);
  }

  public playButton() {
    this.unlock();
    this.playTone(460, 620, 0.06, 'sine', 0.12);
    this.haptic(8);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this.playTone(f, f * 1.01, 0.45, i % 2 === 0 ? 'triangle' : 'sine', 0.2, i * 0.11);
    });
    this.haptic([30, 40, 50]);
  }

  public playDefeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => {
      this.playTone(f, f * 0.96, 0.4, 'sine', 0.18, i * 0.14);
    });
    this.haptic([60, 40]);
  }

  public haptic(pattern: number | number[]) {
    if (!this.settings.hapticsEnabled) return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      // Ignore on unsupported platforms
    }
  }
}

export const audioEngine = new NebulaAudioEngine();
