export type MusicTrack = 'opening' | 'school' | 'old_building' | 'battle';
export type SoundEffect = 'confirm' | 'select' | 'interact' | 'step' | 'attack' | 'damage' | 'heal';

type Track = {
  bpm: number;
  melody: Array<number | null>;
  bass: number[];
  chords: number[][];
  leadWave: OscillatorType;
};

const tracks: Record<MusicTrack, Track> = {
  opening: {
    bpm: 78,
    leadWave: 'triangle',
    melody: [74, null, 77, 81, null, 77, 74, null, 72, null, 74, 77, null, 69, null, 74],
    bass: [38, 34, 41, 36],
    chords: [[50, 53, 57], [46, 50, 53], [41, 48, 53], [48, 52, 55]],
  },
  school: {
    bpm: 96,
    leadWave: 'sine',
    melody: [69, null, 72, 76, 79, null, 76, 72, 67, null, 71, 74, 77, null, 74, 71],
    bass: [45, 41, 36, 43],
    chords: [[57, 60, 64], [53, 57, 60], [48, 55, 60], [55, 59, 62]],
  },
  old_building: {
    bpm: 68,
    leadWave: 'triangle',
    melody: [62, null, 65, 69, null, 65, 62, null, 60, null, 62, 65, null, 57, null, 62],
    bass: [38, 38, 33, 33],
    chords: [[50, 53, 57], [45, 50, 53], [41, 48, 53], [45, 50, 55]],
  },
  battle: {
    bpm: 122,
    leadWave: 'square',
    melody: [74, 74, null, 77, 81, null, 77, null, 72, 72, null, 76, 79, null, 76, null],
    bass: [38, 38, 34, 36],
    chords: [[50, 53, 57], [46, 50, 53], [48, 53, 57], [48, 52, 55]],
  },
};

function frequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

class GameAudio {
  private context?: AudioContext;
  private musicBus?: GainNode;
  private effectBus?: GainNode;
  private scheduler?: number;
  private currentTrack: MusicTrack = 'opening';
  private step = 0;
  private nextStepAt = 0;
  private musicEnabled = true;
  private effectsEnabled = true;
  private lastFootstepAt = 0;

  unlock(): void {
    if (typeof window === 'undefined' || !window.AudioContext) return;
    if (!this.context) {
      this.context = new window.AudioContext();
      this.musicBus = this.context.createGain();
      this.effectBus = this.context.createGain();
      this.musicBus.gain.value = this.musicEnabled ? 0.17 : 0;
      this.effectBus.gain.value = this.effectsEnabled ? 0.32 : 0;
      this.musicBus.connect(this.context.destination);
      this.effectBus.connect(this.context.destination);
      this.nextStepAt = this.context.currentTime + 0.08;
    }

    if (this.context.state === 'suspended') {
      void this.context.resume().catch((error: unknown) => {
        console.warn('UNDERFAIL: 오디오를 시작하지 못했습니다.', error);
      });
    }
    if (this.scheduler === undefined) {
      this.scheduler = window.setInterval(() => this.scheduleMusic(), 25);
    }
  }

  setTrack(track: MusicTrack): void {
    if (track === this.currentTrack) return;
    this.currentTrack = track;
    this.step = 0;
    this.nextStepAt = (this.context?.currentTime ?? 0) + 0.08;
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  isEffectsEnabled(): boolean {
    return this.effectsEnabled;
  }

  toggleMusic(): void {
    this.musicEnabled = !this.musicEnabled;
    this.setBusLevel(this.musicBus, this.musicEnabled ? 0.17 : 0);
    if (this.musicEnabled && this.context) {
      this.nextStepAt = this.context.currentTime + 0.04;
    }
  }

  toggleEffects(): void {
    this.effectsEnabled = !this.effectsEnabled;
    this.setBusLevel(this.effectBus, this.effectsEnabled ? 0.32 : 0);
  }

  play(effect: SoundEffect): void {
    const context = this.context;
    const bus = this.effectBus;
    if (!context || !bus || !this.effectsEnabled || context.state !== 'running') return;

    const now = context.currentTime + 0.005;
    if (effect === 'step') {
      if (now - this.lastFootstepAt < 0.18) return;
      this.lastFootstepAt = now;
      this.playTone(148, now, 0.045, 0.035, 'triangle', bus, 108);
    } else if (effect === 'select') {
      this.playTone(frequency(74), now, 0.065, 0.07, 'sine', bus);
    } else if (effect === 'confirm') {
      this.playTone(frequency(77), now, 0.08, 0.09, 'triangle', bus);
      this.playTone(frequency(84), now + 0.045, 0.12, 0.07, 'sine', bus);
    } else if (effect === 'interact') {
      this.playTone(frequency(69), now, 0.12, 0.08, 'sine', bus);
      this.playTone(frequency(76), now + 0.075, 0.16, 0.07, 'triangle', bus);
    } else if (effect === 'attack') {
      this.playTone(310, now, 0.16, 0.14, 'sawtooth', bus, 82);
    } else if (effect === 'damage') {
      this.playTone(190, now, 0.2, 0.16, 'square', bus, 58);
    } else {
      [72, 79, 84].forEach((note, index) => {
        this.playTone(frequency(note), now + index * 0.06, 0.19, 0.075, 'sine', bus);
      });
    }
  }

  private scheduleMusic(): void {
    const context = this.context;
    const bus = this.musicBus;
    const track = tracks[this.currentTrack];
    if (!context || !bus || !this.musicEnabled || context.state !== 'running') return;
    if (this.nextStepAt < context.currentTime - 0.1) {
      this.nextStepAt = context.currentTime + 0.04;
    }

    while (this.nextStepAt < context.currentTime + 0.12) {
      const step = this.step;
      const beatDuration = 60 / track.bpm;
      const noteDuration = beatDuration * 0.42;
      const melodyNote = track.melody[step];
      if (melodyNote !== null) {
        const volume = track.leadWave === 'square' ? 0.027 : 0.045;
        this.playTone(frequency(melodyNote), this.nextStepAt, noteDuration, volume, track.leadWave, bus);
      }
      if (step % 4 === 0) {
        const chord = track.chords[Math.floor(step / 4) % track.chords.length];
        chord.forEach((note) => {
          this.playTone(frequency(note), this.nextStepAt, beatDuration * 1.7, 0.023, 'sine', bus);
        });
        const bassNote = track.bass[Math.floor(step / 4) % track.bass.length];
        this.playTone(frequency(bassNote), this.nextStepAt, beatDuration * 0.8, 0.07, 'triangle', bus);
      }
      this.step = (step + 1) % track.melody.length;
      this.nextStepAt += beatDuration / 2;
    }
  }

  private setBusLevel(bus: GainNode | undefined, level: number): void {
    if (!bus || !this.context) return;
    bus.gain.setTargetAtTime(level, this.context.currentTime, 0.025);
  }

  private playTone(
    startFrequency: number,
    startAt: number,
    duration: number,
    volume: number,
    wave: OscillatorType,
    destination: GainNode,
    endFrequency = startFrequency,
  ): void {
    const context = this.context;
    if (!context) return;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(startFrequency, startAt);
    if (endFrequency !== startFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startAt + duration);
    }
    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(volume, startAt + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(envelope);
    envelope.connect(destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.02);
  }
}

export const gameAudio = new GameAudio();
