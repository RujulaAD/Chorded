import { Soundfont } from 'smplr';

export type InstrumentName = 'guitar' | 'piano';

type SoundfontInstance = ReturnType<typeof Soundfont>;

// Python: channel 1 is the chosen instrument at velocity 100, channel 0 is strings at velocity 50.
const LEAD_VELOCITY = 100;
const STRINGS_VELOCITY = 50;

// The string_ensemble_1 samples are 3.13 s long and still at full level when they end, and no loop
// points are published for them, so a held chord would cut off abruptly. Instead each strings voice
// fades out before its sample runs out while a fresh voice swells in underneath (the sample's own
// soft attack acts as the fade-in), so the pad sustains for as long as the gesture is held.
const STRINGS_HOLD_SEC = 2.55;
const STRINGS_FADE_SEC = 0.5;
const STRINGS_RETRIGGER_SEC = 2.4;
const SCHEDULE_AHEAD_SEC = 0.1;

class AudioEngine {
  private readonly context = new AudioContext();
  private readonly leads: Record<InstrumentName, SoundfontInstance>;
  private readonly strings: SoundfontInstance;
  private instrument: InstrumentName = 'guitar';
  private activeNotes: number[] = [];
  private stringsTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.leads = {
      guitar: Soundfont(this.context, { instrument: 'acoustic_guitar_nylon' }),
      piano: Soundfont(this.context, { instrument: 'acoustic_grand_piano' }),
    };
    this.strings = Soundfont(this.context, { instrument: 'string_ensemble_1' });
  }

  /** Browsers start the AudioContext suspended until a user gesture; call from a click handler. */
  unlock(): void {
    if (this.context.state !== 'running') void this.context.resume();
  }

  setInstrument(instrument: InstrumentName): void {
    this.stopChord();
    this.instrument = instrument;
  }

  playChord(notes: number[]): void {
    this.stopChord();
    const lead = this.leads[this.instrument];
    for (const note of notes) {
      lead.start({ note, velocity: LEAD_VELOCITY, stopId: note });
    }
    this.activeNotes = notes;
    this.sustainStrings(notes, this.context.currentTime);
  }

  stopChord(): void {
    clearTimeout(this.stringsTimer);
    this.stringsTimer = undefined;
    for (const note of this.activeNotes) {
      this.leads.guitar.stop({ stopId: note });
      this.leads.piano.stop({ stopId: note });
    }
    // Strings only ever play the current chord, so stop every voice, including any scheduled one.
    this.strings.stop();
    this.activeNotes = [];
  }

  /** Start one strings voice per note at `time`, then queue the next overlapping voice. */
  private sustainStrings(notes: number[], time: number): void {
    for (const note of notes) {
      this.strings.start({
        note,
        velocity: STRINGS_VELOCITY,
        time,
        duration: STRINGS_HOLD_SEC,
        ampRelease: STRINGS_FADE_SEC,
      });
    }
    const next = time + STRINGS_RETRIGGER_SEC;
    const delayMs = Math.max(0, (next - SCHEDULE_AHEAD_SEC - this.context.currentTime) * 1000);
    this.stringsTimer = setTimeout(() => this.sustainStrings(notes, next), delayMs);
  }
}

export const audioEngine = new AudioEngine();
