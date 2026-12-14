import { Settings, WeaponSoundType } from './types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private bgmEl: HTMLAudioElement | null = null;
  private unlocked = false;
  private settings: Settings;
  private birdCooldown = 0;

  constructor(settings: Settings) {
    this.settings = { ...settings };
  }

  public updateSettings(settings: Settings): void {
    this.settings = { ...settings };
    if (this.bgmEl) {
      this.bgmEl.volume = Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.musicVolume));
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.bgmEl) {
      this.bgmEl = new Audio('assets/audio/bgm_arcade.mp3');
      this.bgmEl.loop = true;
      this.bgmEl.volume = Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.musicVolume));
    }
    if (!this.unlocked) {
      this.unlocked = true;
      void this.bgmEl.play().catch(() => {
        this.unlocked = false;
      });
    }
  }

  private get sfxGain(): number {
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.sfxVolume));
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    dur: number,
    type: OscillatorType = 'sine',
    vol = 0.25,
    delay = 0
  ): void {
    if (!this.ctx || this.sfxGain <= 0.005) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol * this.sfxGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, vol = 0.2, filterFreq = 1200, delay = 0): void {
    if (!this.ctx || this.sfxGain <= 0.005) return;
    const now = this.ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.4));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  public playClick(): void {
    this.tone(540, 820, 0.06, 'triangle', 0.16);
  }

  public playJump(): void {
    this.tone(190, 460, 0.14, 'sine', 0.2);
  }

  public playTrampoline(): void {
    this.tone(160, 680, 0.26, 'sine', 0.28);
    this.tone(320, 920, 0.22, 'triangle', 0.16, 0.05);
  }

  public playRubberPunch(charged = false): void {
    if (charged) {
      this.tone(180, 55, 0.24, 'sine', 0.38);
      this.tone(360, 140, 0.16, 'triangle', 0.24);
      this.noise(0.18, 0.28, 700);
    } else {
      this.tone(240, 85, 0.12, 'sine', 0.28);
      this.tone(420, 210, 0.08, 'triangle', 0.15);
      this.noise(0.08, 0.16, 950);
    }
  }

  public playGrab(): void {
    this.tone(260, 420, 0.12, 'sine', 0.22);
    this.tone(420, 310, 0.1, 'sine', 0.15, 0.08);
  }

  public playThrow(): void {
    this.tone(260, 620, 0.07, 'sine', 0.18);
    this.tone(560, 170, 0.16, 'triangle', 0.24, 0.04);
    this.noise(0.11, 0.2, 1600, 0.02);
  }

  public playHitConfirm(heavy = false): void {
    if (heavy) {
      this.tone(150, 52, 0.18, 'sine', 0.36);
      this.tone(520, 220, 0.1, 'triangle', 0.22);
      this.noise(0.12, 0.26, 900);
    } else {
      this.tone(210, 88, 0.1, 'sine', 0.26);
      this.tone(640, 340, 0.06, 'triangle', 0.16);
      this.noise(0.06, 0.16, 1300);
    }
  }

  public playDisarm(): void {
    this.tone(920, 440, 0.14, 'square', 0.18);
    this.tone(1280, 620, 0.12, 'triangle', 0.16, 0.06);
  }

  public playPickup(): void {
    this.tone(440, 660, 0.08, 'triangle', 0.2);
    this.tone(660, 990, 0.1, 'triangle', 0.2, 0.06);
  }

  public playCrateBreak(): void {
    this.noise(0.2, 0.3, 600);
    this.tone(180, 75, 0.16, 'sawtooth', 0.2);
  }

  public playWeaponSound(sound: WeaponSoundType): void {
    switch (sound) {
      case 'pan':
        // Metallic cartoon frying pan CLANG!
        this.tone(860, 780, 0.34, 'square', 0.26);
        this.tone(1340, 1210, 0.28, 'triangle', 0.24);
        this.tone(2120, 1900, 0.22, 'sine', 0.16);
        this.noise(0.12, 0.22, 2400);
        break;
      case 'squeak':
        // Squeaky inflatable hammer!
        this.tone(950, 1750, 0.09, 'sine', 0.3);
        this.tone(1750, 880, 0.11, 'sine', 0.28, 0.08);
        break;
      case 'wood':
        this.tone(310, 130, 0.12, 'triangle', 0.3);
        this.noise(0.08, 0.2, 1100);
        break;
      case 'metal':
        this.tone(720, 520, 0.22, 'square', 0.22);
        this.tone(1180, 940, 0.18, 'triangle', 0.18);
        break;
      case 'slap':
        this.noise(0.1, 0.3, 1800);
        this.tone(320, 110, 0.1, 'sine', 0.24);
        break;
      case 'guitar':
        this.tone(220, 215, 0.3, 'sawtooth', 0.2);
        this.tone(330, 325, 0.28, 'sawtooth', 0.16);
        this.tone(440, 420, 0.25, 'square', 0.12);
        break;
      case 'spring':
        this.tone(180, 620, 0.12, 'sine', 0.26);
        this.tone(620, 240, 0.12, 'sine', 0.22, 0.1);
        this.tone(240, 560, 0.12, 'sine', 0.16, 0.2);
        break;
      case 'pistol':
      case 'smg':
        this.noise(0.08, 0.26, 1500);
        this.tone(340, 90, 0.08, 'square', 0.2);
        break;
      case 'revolver':
      case 'rifle':
      case 'sniper':
        this.noise(0.14, 0.34, 950);
        this.tone(260, 65, 0.15, 'sawtooth', 0.26);
        break;
      case 'shotgun':
        this.noise(0.18, 0.38, 700);
        this.tone(190, 50, 0.18, 'sawtooth', 0.3);
        break;
      case 'minigun':
        this.noise(0.06, 0.2, 1300);
        this.tone(280, 110, 0.06, 'square', 0.16);
        break;
      case 'suction':
        this.tone(380, 740, 0.08, 'sine', 0.22);
        break;
      case 'tennis':
        this.tone(280, 140, 0.12, 'sine', 0.3);
        this.tone(520, 260, 0.08, 'triangle', 0.15);
        break;
      case 'flare':
      case 'foam_grenade':
        this.tone(220, 95, 0.18, 'sine', 0.32);
        this.noise(0.14, 0.24, 600);
        break;
      case 'laser':
        this.tone(1400, 320, 0.14, 'sawtooth', 0.22);
        break;
      case 'confetti':
        this.noise(0.14, 0.32, 2600);
        this.tone(520, 980, 0.12, 'triangle', 0.22);
        break;
    }
  }

  public tickBirdChirp(dt: number, urgency: number): void {
    this.birdCooldown -= dt;
    if (this.birdCooldown <= 0) {
      const rate = Math.max(0.12, 0.52 - urgency * 0.35);
      this.birdCooldown = rate;
      const base = 1350 + urgency * 450 + Math.random() * 200;
      this.tone(base, base * 1.32, 0.055, 'sine', 0.15);
      this.tone(base * 1.25, base * 0.95, 0.05, 'sine', 0.12, 0.05);
    }
  }

  public playKnockout(): void {
    this.tone(520, 180, 0.22, 'triangle', 0.3);
    this.tone(1100, 1550, 0.09, 'sine', 0.2, 0.12);
    this.tone(1300, 1750, 0.09, 'sine', 0.2, 0.22);
  }

  public playRevive(): void {
    this.tone(330, 440, 0.09, 'triangle', 0.22);
    this.tone(440, 587, 0.09, 'triangle', 0.22, 0.08);
    this.tone(587, 880, 0.16, 'triangle', 0.26, 0.16);
  }

  public playDeathTrumpet(): void {
    // Classic comedic sad trombone / trumpet wah-wah-wah-waaaah!
    this.tone(311, 298, 0.22, 'sawtooth', 0.22, 0.0);
    this.tone(293, 280, 0.22, 'sawtooth', 0.22, 0.24);
    this.tone(277, 265, 0.22, 'sawtooth', 0.22, 0.48);
    this.tone(261, 228, 0.55, 'sawtooth', 0.24, 0.72);
  }

  public playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.01, idx === 3 ? 0.45 : 0.15, 'triangle', 0.24, idx * 0.13);
    });
  }
}
