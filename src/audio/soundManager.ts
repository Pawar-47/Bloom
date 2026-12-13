import { JubilationWord } from '../types/game';

class SoundManager {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private hapticsEnabled = true;
  private lastSegmentAt = 0;
  private lastVoiceAt = 0;
  private unlockBound = false;

  // Natural garden ambience state
  private ambienceRunning = false;
  private ambienceMaster: GainNode | null = null;
  private waterSource: AudioBufferSourceNode | null = null;
  private airSource: AudioBufferSourceNode | null = null;
  private waterLfo: OscillatorNode | null = null;
  private airLfo: OscillatorNode | null = null;
  private dropletTimer: number | null = null;
  private birdTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.ctx.addEventListener('statechange', () => {
        if (this.ctx?.state === 'running' && this.musicEnabled && !this.ambienceRunning) {
          this.beginAmbienceGraph();
        }
      });
    }
    this.bindUserGestureUnlock();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private bindUserGestureUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx
          .resume()
          .then(() => {
            if (this.musicEnabled && !this.ambienceRunning) {
              this.beginAmbienceGraph();
            }
          })
          .catch(() => {});
      } else if (this.musicEnabled && !this.ambienceRunning) {
        this.beginAmbienceGraph();
      }
      if (this.ctx?.state === 'running') {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled) {
      this.startAmbientMusic();
    } else {
      this.stopAmbientMusic();
    }
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore environments blocking vibration
    }
  }

  /**
   * High-end Acoustic Kalimba / Crystal Bell synthesis:
   * Combines wooden body click transient, fundamental resonance, and warm harmonic overtones.
   */
  private playAcousticPluck(freq: number, volume = 0.14, duration = 0.38): void {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + duration + 0.02);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.76, now);

    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.linearRampToValueAtTime(volume * 0.35, now + 0.003);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.35);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now);
    osc2.stop(now + duration * 0.4);

    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'sine';
    clickOsc.frequency.setValueAtTime(freq * 0.75, now);
    clickOsc.frequency.exponentialRampToValueAtTime(80, now + 0.012);

    clickGain.gain.setValueAtTime(volume * 0.2, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);

    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.015);
  }

  public playStartVine(): void {
    this.vibrate(10);
    this.playAcousticPluck(329.63, 0.13, 0.32);
  }

  public playDrawSegment(stepIndex: number): void {
    const now = performance.now();
    if (now - this.lastSegmentAt < 38) return;
    this.lastSegmentAt = now;

    this.vibrate(7);
    const pentatonic = [
      277.18, 311.13, 369.99, 415.3, 466.16,
      554.37, 622.25, 739.99, 830.61, 932.33,
      1108.73, 1244.51,
    ];
    const freq = pentatonic[Math.min(stepIndex, pentatonic.length - 1)];
    this.playAcousticPluck(freq, 0.12, 0.26);
  }

  public playCloseLoop(): void {
    this.vibrate([14, 18, 20]);
    if (!this.soundEnabled) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((freq, i) => {
      window.setTimeout(() => {
        this.playAcousticPluck(freq, 0.14, 0.55);
      }, i * 42);
    });
  }

  public playFlowerBloom(count: number): void {
    this.vibrate(count >= 4 ? [22, 32, 42] : [18, 22]);
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noiseBuffer = this.createSoftNoiseBuffer(ctx, 0.2);
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1500, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    noiseSrc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noiseSrc.start(now);

    const bloomChords = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    const noteCount = Math.min(Math.max(2, count), bloomChords.length);
    for (let i = 0; i < noteCount; i++) {
      window.setTimeout(() => {
        this.playAcousticPluck(bloomChords[i], 0.13, 0.48);
      }, 45 + i * 38);
    }
  }

  public playComboFanfare(synergyCount: number): void {
    this.vibrate([25, 30, 35, 30, 50]);
    if (!this.soundEnabled) return;
    const chords = [
      [369.99, 466.16, 554.37, 739.99],
      [415.3, 523.25, 622.25, 830.61],
      [466.16, 587.33, 698.46, 932.33],
      [554.37, 698.46, 830.61, 1108.73],
    ];
    const chord = chords[Math.min(synergyCount - 1, chords.length - 1)];
    chord.forEach((freq, idx) => {
      window.setTimeout(() => {
        this.playAcousticPluck(freq, 0.15, 0.65);
      }, idx * 55);
    });
  }

  /**
   * Spoken Jubilation Exclamation + Shimmer Chord ("Nice!", "Lovely!", "Radiant!", "Magnificent!")
   */
  public playJubilationVoice(word: JubilationWord): void {
    if (!this.soundEnabled) return;
    const now = performance.now();
    if (now - this.lastVoiceAt < 900) return;
    this.lastVoiceAt = now;

    // Bright harmonic bell shimmer beneath voice
    const tierNotes: Record<JubilationWord, number[]> = {
      'Nice!': [659.25, 783.99, 1046.5],
      'Lovely!': [659.25, 830.61, 987.77, 1318.51],
      'Radiant!': [783.99, 987.77, 1174.66, 1567.98],
      'Magnificent!': [880, 1108.73, 1318.51, 1760],
    };
    tierNotes[word].forEach((freq, i) => {
      window.setTimeout(() => this.playAcousticPluck(freq, 0.11, 0.55), i * 48);
    });

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(word.replace('!', ''));
      const voices = synth.getVoices();
      const preferred =
        voices.find(
          (v) =>
            v.lang.startsWith('en') &&
            /samantha|karen|victoria|google us english|natural|aria|jenny/i.test(v.name)
        ) ?? voices.find((v) => v.lang.startsWith('en'));
      if (preferred) utter.voice = preferred;
      utter.pitch = word === 'Magnificent!' ? 1.2 : word === 'Radiant!' ? 1.16 : 1.12;
      utter.rate = 1.04;
      utter.volume = 0.82;
      synth.speak(utter);
    } catch {
      // Safe fallback when speech synthesis is unavailable
    }
  }

  public playBooster(): void {
    this.vibrate([18, 24, 34]);
    this.playAcousticPluck(440, 0.13, 0.22);
    window.setTimeout(() => this.playAcousticPluck(880, 0.15, 0.36), 75);
    window.setTimeout(() => this.playAcousticPluck(1320, 0.13, 0.48), 150);
  }

  public playStarChime(starIndex: number): void {
    this.vibrate(18);
    const starNotes = [523.25, 659.25, 783.99];
    const note = starNotes[(starIndex - 1) % starNotes.length];
    this.playAcousticPluck(note, 0.16, 0.6);
    window.setTimeout(() => this.playAcousticPluck(note * 2, 0.1, 0.7), 80);
  }

  public playDewdropCollect(): void {
    this.vibrate([12, 20, 14]);
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (ctx) {
      this.triggerWaterBubble(ctx.currentTime, ctx.destination as unknown as GainNode, 0.12);
    }
    this.playAcousticPluck(880, 0.13, 0.28);
    window.setTimeout(() => this.playAcousticPluck(1174.66, 0.15, 0.38), 65);
  }

  public playInvalidPath(): void {
    this.vibrate(32);
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.13);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playButtonClick(): void {
    this.vibrate(8);
    this.playAcousticPluck(480, 0.08, 0.12);
  }

  public playVictory(): void {
    this.vibrate([30, 45, 30, 45, 80]);
    if (!this.soundEnabled) return;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((f, idx) => {
      window.setTimeout(() => {
        this.playAcousticPluck(f, 0.16, 0.65);
      }, idx * 75);
    });
  }

  public playFailure(): void {
    this.vibrate([50, 60, 50]);
    if (!this.soundEnabled) return;
    this.playAcousticPluck(349.23, 0.12, 0.35);
    window.setTimeout(() => this.playAcousticPluck(293.66, 0.12, 0.45), 140);
  }

  public startAmbientMusic(): void {
    if (typeof window === 'undefined' || !this.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running' && !this.ambienceRunning) {
      this.beginAmbienceGraph();
    }
  }

  private createSoftNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.34;
    }
    return buffer;
  }

  private beginAmbienceGraph(): void {
    if (this.ambienceRunning || !this.musicEnabled || !this.ctx) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;

    this.ambienceRunning = true;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(1.0, now + 1.4);
    master.connect(ctx.destination);
    this.ambienceMaster = master;

    const noiseBuffer = this.createSoftNoiseBuffer(ctx, 6);

    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = noiseBuffer;
    waterSrc.loop = true;

    const waterBand = ctx.createBiquadFilter();
    waterBand.type = 'bandpass';
    waterBand.frequency.setValueAtTime(450, now);
    waterBand.Q.setValueAtTime(0.7, now);

    const waterLowpass = ctx.createBiquadFilter();
    waterLowpass.type = 'lowpass';
    waterLowpass.frequency.setValueAtTime(1200, now);

    const waterGain = ctx.createGain();
    waterGain.gain.setValueAtTime(0.016, now);

    const waterLfo = ctx.createOscillator();
    waterLfo.type = 'sine';
    waterLfo.frequency.setValueAtTime(0.12, now);
    const waterFreqMod = ctx.createGain();
    waterFreqMod.gain.setValueAtTime(120, now);
    waterLfo.connect(waterFreqMod);
    waterFreqMod.connect(waterBand.frequency);

    waterSrc.connect(waterBand);
    waterBand.connect(waterLowpass);
    waterLowpass.connect(waterGain);
    waterGain.connect(master);
    waterSrc.start(now);
    waterLfo.start(now);
    this.waterSource = waterSrc;
    this.waterLfo = waterLfo;

    const airSrc = ctx.createBufferSource();
    airSrc.buffer = noiseBuffer;
    airSrc.loop = true;
    airSrc.loopStart = 1.2;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(640, now);
    airFilter.Q.setValueAtTime(0.45, now);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.009, now);

    const airLfo = ctx.createOscillator();
    airLfo.type = 'sine';
    airLfo.frequency.setValueAtTime(0.065, now);
    const airFreqMod = ctx.createGain();
    airFreqMod.gain.setValueAtTime(150, now);
    airLfo.connect(airFreqMod);
    airFreqMod.connect(airFilter.frequency);

    airSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(master);
    airSrc.start(now);
    airLfo.start(now);
    this.airSource = airSrc;
    this.airLfo = airLfo;

    const scheduleWaterDroplet = () => {
      if (!this.ambienceRunning || !this.ambienceMaster || !this.ctx) return;
      if (this.ctx.state === 'running') {
        const t = this.ctx.currentTime;
        const burst = Math.random() < 0.3 ? 2 : 1;
        for (let i = 0; i < burst; i++) {
          this.triggerWaterBubble(t + i * (0.08 + Math.random() * 0.08), this.ambienceMaster);
        }
      }
      const nextMs = 280 + Math.random() * 560;
      this.dropletTimer = window.setTimeout(scheduleWaterDroplet, nextMs);
    };
    this.dropletTimer = window.setTimeout(scheduleWaterDroplet, 400);

    const scheduleBirdCall = () => {
      if (!this.ambienceRunning || !this.ambienceMaster || !this.ctx) return;
      if (this.ctx.state === 'running') {
        this.triggerNaturalBirdCall(this.ctx.currentTime, this.ambienceMaster);
      }
      const nextMs = 2200 + Math.random() * 3200;
      this.birdTimer = window.setTimeout(scheduleBirdCall, nextMs);
    };
    this.birdTimer = window.setTimeout(scheduleBirdCall, 1200);
  }

  private triggerWaterBubble(t: number, dest: AudioNode, volumeBoost = 0.006): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const baseFreq = 520 + Math.random() * 480;
    const dur = 0.032 + Math.random() * 0.02;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.9 + Math.random() * 0.4), t + dur);

    const vol = volumeBoost + Math.random() * 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private triggerNaturalBirdCall(t: number, dest: GainNode): void {
    if (!this.ctx) return;
    const style = Math.random();

    if (style < 0.5) {
      const chirps = Math.random() < 0.6 ? 2 : 3;
      const base = 2500 + Math.random() * 600;
      for (let i = 0; i < chirps; i++) {
        const start = t + i * (0.11 + Math.random() * 0.04);
        const dur = 0.07 + Math.random() * 0.025;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, start);
        osc.frequency.exponentialRampToValueAtTime(base * 1.28, start + dur * 0.4);
        osc.frequency.exponentialRampToValueAtTime(base * 1.05, start + dur);

        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.008, start + dur * 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(g);
        g.connect(dest);
        osc.start(start);
        osc.stop(start + dur + 0.015);
      }
    } else {
      const dur = 0.18 + Math.random() * 0.08;
      const carrier = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const g = this.ctx.createGain();

      const centerFreq = 2800 + Math.random() * 400;
      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(centerFreq, t);
      carrier.frequency.exponentialRampToValueAtTime(centerFreq * 1.15, t + dur * 0.5);
      carrier.frequency.exponentialRampToValueAtTime(centerFreq * 0.95, t + dur);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(28, t);
      modGain.gain.setValueAtTime(160, t);
      mod.connect(modGain);
      modGain.connect(carrier.frequency);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.007, t + dur * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      carrier.connect(g);
      g.connect(dest);
      carrier.start(t);
      mod.start(t);
      carrier.stop(t + dur + 0.02);
      mod.stop(t + dur + 0.02);
    }
  }

  public stopAmbientMusic(): void {
    this.ambienceRunning = false;

    if (this.dropletTimer !== null) {
      window.clearTimeout(this.dropletTimer);
      this.dropletTimer = null;
    }
    if (this.birdTimer !== null) {
      window.clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }

    const master = this.ambienceMaster;
    const water = this.waterSource;
    const air = this.airSource;
    const wLfo = this.waterLfo;
    const aLfo = this.airLfo;
    this.ambienceMaster = null;
    this.waterSource = null;
    this.airSource = null;
    this.waterLfo = null;
    this.airLfo = null;

    if (master && this.ctx) {
      const now = this.ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.35);
      window.setTimeout(() => {
        try {
          water?.stop();
          air?.stop();
          wLfo?.stop();
          aLfo?.stop();
          master.disconnect();
        } catch {
          // Ignore
        }
      }, 400);
    } else {
      try {
        water?.stop();
        air?.stop();
        wLfo?.stop();
        aLfo?.stop();
      } catch {
        // Ignore
      }
    }
  }
}

export const soundManager = new SoundManager();
