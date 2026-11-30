import { Soundfont } from 'smplr';

export type InstrumentName = 'guitar' | 'piano';

type SoundfontInstance = ReturnType<typeof Soundfont>;

// Python: channel 1 is the chosen instrument at velocity 100, channel 0 is strings at velocity 50.
const LEAD_VELOCITY = 100;
const STRINGS_VELOCITY = 50;

class AudioEngine {
  private readonly context = new AudioContext();
  private readonly leads: Record<InstrumentName, SoundfontInstance>;
  private readonly strings: SoundfontInstance;
  private instrument: InstrumentName = 'guitar';
  private activeNotes: number[] = [];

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
      this.strings.start({ note, velocity: STRINGS_VELOCITY, stopId: note });
    }
    this.activeNotes = notes;
  }

  stopChord(): void {
    for (const note of this.activeNotes) {
      this.leads.guitar.stop({ stopId: note });
      this.leads.piano.stop({ stopId: note });
      this.strings.stop({ stopId: note });
    }
    this.activeNotes = [];
  }
}

export const audioEngine = new AudioEngine();
