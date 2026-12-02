import { useCallback, useRef, useState } from 'react';
import CameraPanel from './CameraPanel';
import { audioEngine, type InstrumentName } from './audioEngine';
import {
  GESTURE_SLOTS,
  configureSongChords,
  gestureKey,
  guitarChords,
  parseSongChords,
  pianoChords,
  type ChordTable,
  type Gesture,
  type MappedChord,
  type ParsedChord,
} from './chordEngine';
import './App.css';

const GESTURE_HOLD_THRESHOLD_MS = 50;

const chordTableFor = (instrument: InstrumentName): ChordTable =>
  instrument === 'guitar' ? guitarChords : pianoChords;

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function App() {
  const [entry, setEntry] = useState('');
  const [chords, setChords] = useState<ParsedChord[]>([]);
  // chord key -> index into GESTURE_SLOTS
  const [selections, setSelections] = useState<Record<string, number>>({});
  // The selections currently in effect; the edit button only appears when these differ.
  const [appliedSelections, setAppliedSelections] = useState<Record<string, number>>({});
  const [status, setStatus] = useState('Load a song chord list to begin.');
  const [instrument, setInstrument] = useState<InstrumentName>('guitar');

  // Playback state lives in refs so the per-frame camera callback never goes stale.
  const instrumentRef = useRef<InstrumentName>('guitar');
  const songGestures = useRef(new Map<string, MappedChord>());
  const appliedChords = useRef<ParsedChord[]>([]);
  const appliedGestures = useRef(new Map<string, Gesture>());
  const lastPlayedChord = useRef<string | null>(null);
  const pendingChord = useRef<string | null>(null);
  const gestureStartTime = useRef(0);

  const stopCurrentChord = useCallback(() => {
    audioEngine.stopChord();
    if (lastPlayedChord.current !== null) setStatus('');
    lastPlayedChord.current = null;
    pendingChord.current = null;
  }, []);

  const applyGestureMap = (currentChords: ParsedChord[], currentSelections: Record<string, number>) => {
    if (!currentChords.length) {
      setStatus('Load a chord list first.');
      return;
    }

    const gestures = new Map<string, Gesture>();
    for (const chord of currentChords) {
      const [first, second] = GESTURE_SLOTS[currentSelections[chord.key]];
      gestures.set(chord.key, first <= second ? [first, second] : [second, first]);
    }

    let updatedMap: Map<string, MappedChord>;
    try {
      updatedMap = configureSongChords(chordTableFor(instrumentRef.current), currentChords, gestures);
    } catch (error) {
      setStatus(errorMessage(error));
      return;
    }

    stopCurrentChord();
    songGestures.current = updatedMap;
    appliedChords.current = currentChords;
    appliedGestures.current = gestures;
    setAppliedSelections(currentSelections);
    const mappingText = [...updatedMap.entries()].map(([gesture, { label }]) => `${gesture}: ${label}`).join(', ');
    setStatus(`Mapping active: ${mappingText}`);
  };

  const loadChords = () => {
    audioEngine.unlock();
    let parsed: ParsedChord[];
    try {
      parsed = parseSongChords(entry);
    } catch (error) {
      setStatus(errorMessage(error));
      return;
    }
    const defaults = Object.fromEntries(parsed.map((chord, index) => [chord.key, index]));
    setChords(parsed);
    setSelections(defaults);
    applyGestureMap(parsed, defaults);
  };

  const hasUnappliedEdits = chords.some((chord) => selections[chord.key] !== appliedSelections[chord.key]);

  const onApply = () => {
    audioEngine.unlock();
    applyGestureMap(chords, selections);
  };

  const toggleInstrument = () => {
    audioEngine.unlock();
    const next: InstrumentName = instrumentRef.current === 'guitar' ? 'piano' : 'guitar';
    stopCurrentChord();
    instrumentRef.current = next;
    audioEngine.setInstrument(next);
    setInstrument(next);
    // Re-voice the active mapping for the new instrument, keeping each chord's gesture.
    if (appliedChords.current.length) {
      try {
        songGestures.current = configureSongChords(chordTableFor(next), appliedChords.current, appliedGestures.current);
      } catch (error) {
        setStatus(errorMessage(error));
      }
    }
  };

  const onHands = useCallback(
    (fingersUp: string[][]) => {
      if (fingersUp.length !== 2 || fingersUp.every((fingers) => fingers.length === 0)) {
        stopCurrentChord();
        return;
      }

      const counts = [fingersUp[0].length, fingersUp[1].length].sort((a, b) => a - b) as [number, number];
      const chordData = songGestures.current.get(gestureKey(counts));
      if (!chordData) {
        pendingChord.current = null;
        return;
      }

      const now = performance.now();
      if (chordData.key !== pendingChord.current) {
        pendingChord.current = chordData.key;
        gestureStartTime.current = now;
      } else if (
        now - gestureStartTime.current >= GESTURE_HOLD_THRESHOLD_MS &&
        chordData.key !== lastPlayedChord.current
      ) {
        audioEngine.playChord(chordData.notes);
        lastPlayedChord.current = chordData.key;
        setStatus(`Playing ${chordData.label}`);
      }
    },
    [stopCurrentChord],
  );

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">CHORDED by Rujula</h1>
        <button
          type="button"
          className="instrument-toggle"
          onClick={toggleInstrument}
          aria-label={`Switch instrument (current: ${instrument})`}
        >
          <span className={instrument === 'guitar' ? 'active' : ''}>Guitar</span>
          <span className={instrument === 'piano' ? 'active' : ''}>Piano</span>
        </button>
      </header>

      <main className="content">
        <CameraPanel onHands={onHands} />

        <aside className="sidebar">
          <div className="section-label sidebar-label">SONG CHORDS</div>
          <div className="subtitle">Type chord names separated by commas</div>
          <input
            className="chord-entry"
            type="text"
            value={entry}
            onChange={(event) => setEntry(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && loadChords()}
            placeholder="C, Am, F#sus4, Bb7"
            spellCheck={false}
          />
          <button type="button" className="button" onClick={loadChords}>
            Load chords
          </button>
          {chords.length > 0 && (
            <p className="hint">
              Each pair is how many fingers you hold up on your two hands. Order doesn&rsquo;t matter: either hand
              can show either number. Show two fists or lower your hands to stop.
            </p>
          )}

          <div className="mapping-rows">
            {chords.map((chord) => (
              <div className="mapping-row" key={chord.key}>
                <span className="chord-label">{chord.label}</span>
                <select
                  className="gesture-select"
                  value={selections[chord.key]}
                  onChange={(event) =>
                    setSelections((prev) => ({ ...prev, [chord.key]: Number(event.target.value) }))
                  }
                >
                  {GESTURE_SLOTS.map(([first, second], index) => (
                    <option key={index} value={index}>
                      {first} + {second}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {hasUnappliedEdits && (
            <button type="button" className="button apply-button" onClick={onApply}>
              Edit gesture map
            </button>
          )}
          <div className="status" role="status">
            {status}
          </div>
        </aside>
      </main>
    </div>
  );
}
