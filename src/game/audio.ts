const SINHALA_WHISPERS: ReadonlyArray<string> = [
  'ඔබ තනියම නෙවෙයි',
  'පිටිපස්ස බලන්න',
  'එන්න, මෙහාට එන්න',
  'පහන නිවන්න',
  'මම ඔබව දකිනවා',
  'දුවන්න, ඉක්මනින් දුවන්න',
  'රෑ වුණා, යන්න එපා',
];

export class RathriAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private cricketGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private started = false;
  private stepCooldown = 0;
  private heartCooldown = 0;
  private bellTimer = 14;
  private owlTimer = 9;
  private creakTimer = 13;
  private drumTimer = 18;
  private whisperTimer = 16;
  private wailTimer = 24;
  private thunderTimer = 15;
  private whisperIndex = 0;
  private disposed = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.08);
    }
    if (muted) {
      this.cancelSpeech();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  pause(): void {
    this.cancelSpeech();
    if (!this.ctx) return;
    if (this.windGain) this.windGain.gain.setTargetAtTime(0.03, this.ctx.currentTime, 0.2);
    if (this.cricketGain) this.cricketGain.gain.setTargetAtTime(0.003, this.ctx.currentTime, 0.2);
    if (this.droneGain) this.droneGain.gain.setTargetAtTime(0.012, this.ctx.currentTime, 0.2);
  }

  private cancelSpeech(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speech API errors on restricted browsers
    }
  }

  unlock(): void {
    if (this.disposed) return;
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.78;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.started && this.ctx && this.masterGain) {
      this.started = true;
      this.startAmbience();
    }
  }

  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const bufferSize = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.8;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const noiseBuffer = this.getNoiseBuffer();
    if (!noiseBuffer) return;

    // 1. Monsoon wind through rubber & coconut fronds
    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 250;
    windFilter.Q.value = 0.85;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.13;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 125;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.16;
    windSource.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSource.start();

    // 2. Tropical night crickets (eerily hush when fear rises)
    const cricketOsc = ctx.createOscillator();
    cricketOsc.type = 'sine';
    cricketOsc.frequency.value = 4150;

    const cricketMod = ctx.createOscillator();
    cricketMod.frequency.value = 17;
    const modDepth = ctx.createGain();
    modDepth.gain.value = 0.5;

    const carrierGain = ctx.createGain();
    carrierGain.gain.value = 0.5;
    cricketMod.connect(modDepth);
    modDepth.connect(carrierGain.gain);

    this.cricketGain = ctx.createGain();
    this.cricketGain.gain.value = 0.017;
    cricketOsc.connect(carrierGain);
    carrierGain.connect(this.cricketGain);
    this.cricketGain.connect(this.masterGain);

    cricketOsc.start();
    cricketMod.start();

    // 3. Ominous sub-bass horror drone (detuned pair pulsing slowly under the mist)
    const droneOscA = ctx.createOscillator();
    droneOscA.type = 'sawtooth';
    droneOscA.frequency.value = 43;

    const droneOscB = ctx.createOscillator();
    droneOscB.type = 'triangle';
    droneOscB.frequency.value = 45.4;

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 125;
    droneFilter.Q.value = 2.6;

    const droneLfo = ctx.createOscillator();
    droneLfo.frequency.value = 0.09;
    const droneLfoGain = ctx.createGain();
    droneLfoGain.gain.value = 42;
    droneLfo.connect(droneLfoGain);
    droneLfoGain.connect(droneFilter.frequency);
    droneLfo.start();

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.045;
    droneOscA.connect(droneFilter);
    droneOscB.connect(droneFilter);
    droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);
    droneOscA.start();
    droneOscB.start();
  }

  update(
    dt: number,
    params: {
      moving: boolean;
      sprinting: boolean;
      fear: number;
      stamina: number;
      paused: boolean;
      missionId?: number;
      nightProgress?: number;
    }
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (params.paused) {
      if (this.windGain) this.windGain.gain.setTargetAtTime(0.03, this.ctx.currentTime, 0.2);
      if (this.cricketGain) this.cricketGain.gain.setTargetAtTime(0.003, this.ctx.currentTime, 0.2);
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0.015, this.ctx.currentTime, 0.25);
      return;
    }

    const night = params.nightProgress ?? 0.3;
    const missionId = params.missionId ?? 1;

    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(0.14 + params.fear * 0.2 + night * 0.06, this.ctx.currentTime, 0.25);
    }
    if (this.cricketGain) {
      const targetCricket = Math.max(0.0015, 0.017 * (1 - params.fear * 0.9));
      this.cricketGain.gain.setTargetAtTime(targetCricket, this.ctx.currentTime, 0.3);
    }
    if (this.droneGain) {
      const targetDrone = 0.04 + params.fear * 0.16 + night * 0.05;
      this.droneGain.gain.setTargetAtTime(targetDrone, this.ctx.currentTime, 0.35);
    }

    // Footsteps on laterite/cabook dirt
    if (params.moving) {
      this.stepCooldown -= dt;
      if (this.stepCooldown <= 0) {
        this.stepCooldown = params.sprinting ? 0.3 : 0.52;
        this.playFootstep(params.sprinting);
      }
    } else {
      this.stepCooldown = Math.min(this.stepCooldown, 0.12);
    }

    // Heartbeat when fear is elevated or stamina is very low
    const stress = Math.max(params.fear, params.stamina < 30 ? (30 - params.stamina) / 30 : 0);
    if (stress > 0.24) {
      this.heartCooldown -= dt;
      if (this.heartCooldown <= 0) {
        this.heartCooldown = Math.max(0.36, 1.05 - stress * 0.62);
        this.playHeartbeat(stress);
      }
    }

    // Distant temple bell chime
    this.bellTimer -= dt;
    if (this.bellTimer <= 0) {
      this.bellTimer = 24 + Math.random() * 20;
      this.playTempleBell(0.17);
    }

    // Haunting Sri Lankan midnight owl / night bird call
    this.owlTimer -= dt;
    if (this.owlTimer <= 0) {
      this.owlTimer = 17 + Math.random() * 19;
      this.playOwlHoot();
    }

    // Creepy rubber-branch / old walauwa wood creak
    this.creakTimer -= dt;
    if (this.creakTimer <= 0) {
      this.creakTimer = 14 + Math.random() * 18;
      this.playCreak();
    }

    // Distant Thovil / Yak Bera ritual drum pattern (stronger in Missions 2, 4, 6 or deep night)
    this.drumTimer -= dt;
    if (this.drumTimer <= 0) {
      const intenseMission = missionId === 2 || missionId === 4 || missionId === 6;
      this.drumTimer = intenseMission ? 13 + Math.random() * 12 : 24 + Math.random() * 18;
      this.playDistantDrum(intenseMission ? 0.22 : 0.13);
    }

    // Ghostly breath + Sinhala folklore whisper (more frequent when fear spikes)
    this.whisperTimer -= dt;
    if (this.whisperTimer <= 0) {
      this.whisperTimer = params.fear > 0.45 ? 14 + Math.random() * 10 : 24 + Math.random() * 16;
      this.playSinhalaWhisper(0.2 + params.fear * 0.18);
    }

    // Eerie Mohini-style distant wail when fear climbs
    if (params.fear > 0.55 || missionId === 2 || missionId === 6) {
      this.wailTimer -= dt;
      if (this.wailTimer <= 0) {
        this.wailTimer = 22 + Math.random() * 18;
        this.playEerieWail(0.08 + params.fear * 0.08);
      }
    }

    // Distant monsoon thunder in storm/blood-moon chapters (Missions 5 & 6, or deep night)
    if (missionId === 5 || missionId === 6 || night > 0.65) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = 16 + Math.random() * 18;
        this.playDistantThunder(missionId >= 5 ? 0.28 : 0.18);
      }
    }
  }

  /** Plays a chilling layered Sinhala folklore whisper (procedural ghostly breath + si-LK voice if available). */
  playSinhalaWhisper(volume = 0.24): void {
    if (!this.ctx || !this.masterGain || this.muted || this.disposed) return;

    // Guaranteed eerie ghostly breath sweep on every device
    const noiseBuffer = this.getNoiseBuffer();
    if (noiseBuffer) {
      const now = this.ctx.currentTime;
      const dur = 2.6;
      const src = this.ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 5.5;
      bp.frequency.setValueAtTime(640, now);
      bp.frequency.linearRampToValueAtTime(1180, now + 0.7);
      bp.frequency.linearRampToValueAtTime(520, now + 1.4);
      bp.frequency.linearRampToValueAtTime(980, now + 2.0);
      bp.frequency.linearRampToValueAtTime(420, now + dur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.45);
      g.gain.linearRampToValueAtTime(volume * 0.5, now + 1.3);
      g.gain.linearRampToValueAtTime(volume * 0.9, now + 1.85);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + dur + 0.05);
    }

    // Authentic Sinhala voice whisper via Web Speech API when a Sinhala voice is installed on the device
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const synth = window.speechSynthesis;
      const voices = synth.getVoices();
      const siVoice = voices.find((v) => v.lang.toLowerCase().startsWith('si'));
      if (!siVoice || synth.speaking) return;

      const line = SINHALA_WHISPERS[this.whisperIndex % SINHALA_WHISPERS.length];
      this.whisperIndex++;
      const utter = new SpeechSynthesisUtterance(line);
      utter.voice = siVoice;
      utter.lang = siVoice.lang;
      utter.rate = 0.62; // Slow, haunting delivery
      utter.pitch = 0.38; // Deep, ghostly pitch
      utter.volume = Math.min(0.65, volume * 2.2);
      synth.speak(utter);
    } catch {
      // Safe fallback to procedural breath whisper above
    }
  }

  playOwlHoot(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const hoot = (offset: number, startF: number, endF: number, dur: number, vol: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startF, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endF, now + offset + dur);

      const vib = this.ctx.createOscillator();
      vib.frequency.value = 5.2;
      const vibG = this.ctx.createGain();
      vibG.gain.value = 7;
      vib.connect(vibG);
      vibG.connect(osc.frequency);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(vol, now + offset + dur * 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      vib.start(now + offset);
      osc.stop(now + offset + dur + 0.04);
      vib.stop(now + offset + dur + 0.04);
    };
    hoot(0, 445, 365, 0.55, 0.075);
    hoot(0.75, 420, 310, 0.85, 0.065);
  }

  playCreak(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(92, now + 0.35);
    osc.frequency.linearRampToValueAtTime(128, now + 0.62);
    osc.frequency.exponentialRampToValueAtTime(64, now + 1.05);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 9.0;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.14);
    g.gain.linearRampToValueAtTime(0.03, now + 0.45);
    g.gain.linearRampToValueAtTime(0.07, now + 0.68);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.15);
  }

  /** Distant Sri Lankan ritual Yak Bera / Thovil double-thump echoing through the village. */
  playDistantDrum(volume = 0.2): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const hit = (offset: number, fStart: number, fEnd: number, peak: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fStart, now + offset);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + offset + 0.22);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(peak, now + offset + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.42);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.45);
    };
    hit(0, 108, 46, volume);
    hit(0.32, 92, 42, volume * 0.72);
    hit(0.68, 128, 52, volume * 0.85);
    hit(1.18, 96, 40, volume * 0.65);
  }

  /** Haunting distant Mohini-like wail. */
  playEerieWail(volume = 0.1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 3.2;
    [523.25, 554.37].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.92, now);
      osc.frequency.linearRampToValueAtTime(f * 1.06, now + dur * 0.35);
      osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + dur);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 720;
      filter.Q.value = 3.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(volume * (idx === 0 ? 1 : 0.65), now + 0.7);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    });
  }

  playDistantThunder(volume = 0.24): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const noiseBuffer = this.getNoiseBuffer();
    if (!noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = 3.6;

    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, now);
    lp.frequency.exponentialRampToValueAtTime(52, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.16);
    g.gain.exponentialRampToValueAtTime(volume * 0.55, now + 0.8);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  playFreezeChill(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.75);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;
    filter.Q.value = 4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.9);
  }

  private playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.09;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = (sprinting ? 620 : 420) * (0.92 + Math.random() * 0.16);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.2 : 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  private playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const beat = (offset: number, peak: number, freq: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.16);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(peak * intensity, now + offset + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.22);
    };
    beat(0, 0.34, 68);
    beat(0.18, 0.22, 56);
  }

  playTempleBell(volume = 0.24): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [246.94, 493.88, 738.0];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      const g = this.ctx.createGain();
      const peak = volume / (idx + 1.2);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 3.8 - idx * 0.6);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 4.0);
    });
  }

  playLampToggle(on: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(on ? 320 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 680 : 120, now + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playCowMoo(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.linearRampToValueAtTime(106, now + 0.45);
    osc.frequency.linearRampToValueAtTime(92, now + 0.72);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.8);
  }

  playGrowl(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(64, now);
    osc.frequency.linearRampToValueAtTime(42, now + 0.9);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 185;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.05);
  }

  playSting(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Dissonant screeching horror chord
    const notes = [82.4, 87.31, 466.16, 493.88, 622.25, 932.33];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx < 2 ? 0.6 : 0.78), now + 1.1);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = f * 1.9;
      filter.Q.value = idx < 2 ? 1.5 : 3.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(idx < 2 ? 0.22 : 0.14, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.25);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.3);
    });
    // Layer a brief ghostly wail/breath on scares
    this.playSinhalaWhisper(0.24);
  }

  playPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playSwing(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.16;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.sin((i / ch.length) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  playHitImpact(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);

    const crack = this.ctx.createOscillator();
    crack.type = 'sawtooth';
    crack.frequency.setValueAtTime(760, now);
    crack.frequency.exponentialRampToValueAtTime(210, now + 0.09);
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.16, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    crack.connect(cg);
    cg.connect(this.masterGain);
    crack.start(now);
    crack.stop(now + 0.12);
  }

  dispose(): void {
    this.disposed = true;
    this.cancelSpeech();
    try {
      this.ctx?.close();
    } catch {
      // Ignore close errors
    }
    this.ctx = null;
    this.masterGain = null;
    this.windGain = null;
    this.cricketGain = null;
    this.droneGain = null;
    this.noiseBuffer = null;
  }
}
