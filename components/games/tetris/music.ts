/**
 * Korobeiniki, the Russian folk song (1861) known as the Tetris theme, played with the Web Audio
 * API: square-wave melody over a triangle-wave bass, no audio file. It speeds up with the level.
 */

type Note = [pitch: string | null, beats: number];

// Theme A, twice, then the slow theme B. null is a rest.
const THEME_A: Note[] = [
  ["E5", 1], ["B4", 0.5], ["C5", 0.5], ["D5", 1], ["C5", 0.5], ["B4", 0.5],
  ["A4", 1], ["A4", 0.5], ["C5", 0.5], ["E5", 1], ["D5", 0.5], ["C5", 0.5],
  ["B4", 1.5], ["C5", 0.5], ["D5", 1], ["E5", 1],
  ["C5", 1], ["A4", 1], ["A4", 1], [null, 1],
  [null, 0.5], ["D5", 1], ["F5", 0.5], ["A5", 1], ["G5", 0.5], ["F5", 0.5],
  ["E5", 1.5], ["C5", 0.5], ["E5", 1], ["D5", 0.5], ["C5", 0.5],
  ["B4", 1], ["B4", 0.5], ["C5", 0.5], ["D5", 1], ["E5", 1],
  ["C5", 1], ["A4", 1], ["A4", 1], [null, 1],
];
const THEME_B: Note[] = [
  ["E5", 2], ["C5", 2], ["D5", 2], ["B4", 2],
  ["C5", 2], ["A4", 2], ["G#4", 2], ["B4", 2],
  ["E5", 2], ["C5", 2], ["D5", 2], ["B4", 2],
  ["C5", 1], ["E5", 1], ["A5", 2], ["G#5", 4],
];
// Root of each four-beat bar; the bass plays it in eighths, jumping an octave.
const BASS_A = ["E", "A", "E", "A", "D", "C", "E", "A"];
const BASS_B = ["A", "E", "A", "E", "A", "E", "A", "E"];

const MELODY = [...THEME_A, ...THEME_A, ...THEME_B];
const BASS = [...BASS_A, ...BASS_A, ...BASS_B];

const BASE_BPM = 144;
const MAX_BPM = 220;
const LOOKAHEAD = 0.15; // s of notes scheduled in advance
const TICK = 25; // ms between scheduling runs

interface Event {
  beat: number;
  beats: number;
  frequency: number;
  bass: boolean;
}

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function frequency(pitch: string) {
  const [, name, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(pitch)!;
  const midi = 12 * (Number(octave) + 1) + NOTE_INDEX[name] + (sharp ? 1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function buildEvents() {
  const events: Event[] = [];
  let beat = 0;
  for (const [pitch, beats] of MELODY) {
    if (pitch) events.push({ beat, beats, frequency: frequency(pitch), bass: false });
    beat += beats;
  }
  BASS.forEach((root, bar) => {
    for (let i = 0; i < 8; i++) {
      const pitch = `${root}${i % 2 ? 3 : 2}`;
      events.push({ beat: bar * 4 + i / 2, beats: 0.5, frequency: frequency(pitch), bass: true });
    }
  });
  return { events: events.sort((a, b) => a.beat - b.beat), length: beat };
}

const { events: EVENTS, length: LOOP_BEATS } = buildEvents();

export class TetrisMusic {
  private ctx: AudioContext | null = null;
  private output: GainNode | null = null;
  private timer = 0;
  private playing = false;
  private bpm = BASE_BPM;
  private index = 0; // next event to schedule
  private loop = 0;
  private anchorBeat = 0; // beat played at anchorTime
  private anchorTime = 0;

  /** Creates the audio context; call it during a click or key press, as browsers demand. */
  unlock() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      this.ctx = new AudioContextClass();
    }
    if (this.playing && this.ctx.state === "suspended") void this.ctx.resume();
  }

  /** Back to the first note, for a new round. */
  restart() {
    this.index = 0;
    this.loop = 0;
    this.anchorBeat = 0;
    this.anchorTime = 0;
    // Notes already scheduled go with the old output.
    this.output?.disconnect();
    this.output = null;
  }

  setLevel(level: number) {
    this.bpm = Math.min(BASE_BPM * (1 + (level - 1) * 0.04), MAX_BPM);
  }

  /** Plays or pauses; playing again goes on where it stopped. */
  setPlaying(playing: boolean) {
    if (playing === this.playing) return;
    this.playing = playing;
    if (playing) {
      this.unlock();
      const ctx = this.ctx;
      if (!ctx) return;
      void ctx.resume();
      if (!this.output) {
        this.output = this.createOutput(ctx);
        this.anchorTime = ctx.currentTime + 0.05;
      }
      this.tick();
      this.timer = window.setInterval(this.tick, TICK);
    } else {
      window.clearInterval(this.timer);
      void this.ctx?.suspend();
    }
  }

  dispose() {
    window.clearInterval(this.timer);
    this.playing = false;
    void this.ctx?.close();
    this.ctx = null;
    this.output = null;
  }

  private createOutput(ctx: AudioContext) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 3200;
    filter.connect(ctx.destination);
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    gain.connect(filter);
    return gain;
  }

  private tick = () => {
    const { ctx, output } = this;
    if (!ctx || !output) return;
    const secondsPerBeat = 60 / this.bpm;
    // After a pause the clock has stood still; after a hidden tab it may lag behind.
    if (this.anchorTime < ctx.currentTime - LOOKAHEAD) this.anchorTime = ctx.currentTime;
    const horizon = ctx.currentTime + LOOKAHEAD;

    for (;;) {
      const event = EVENTS[this.index];
      const beat = event.beat + this.loop * LOOP_BEATS;
      const time = this.anchorTime + (beat - this.anchorBeat) * secondsPerBeat;
      if (time > horizon) break;
      this.playNote(ctx, output, event, time, event.beats * secondsPerBeat);
      this.anchorBeat = beat;
      this.anchorTime = time;
      this.index++;
      if (this.index === EVENTS.length) {
        this.index = 0;
        this.loop++;
      }
    }
  };

  private playNote(ctx: AudioContext, output: AudioNode, event: Event, time: number, duration: number) {
    const oscillator = ctx.createOscillator();
    oscillator.type = event.bass ? "triangle" : "square";
    oscillator.frequency.value = event.frequency;

    const peak = event.bass ? 0.22 : 0.07;
    const end = time + duration * 0.9;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(peak, time + 0.008);
    envelope.gain.setValueAtTime(peak * 0.8, Math.max(end - 0.03, time + 0.01));
    envelope.gain.linearRampToValueAtTime(0, end);

    oscillator.connect(envelope).connect(output);
    oscillator.start(time);
    oscillator.stop(end + 0.01);
  }
}
