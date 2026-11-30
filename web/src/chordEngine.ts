// 1-to-1 port of the chord logic in hand_to_chord.py.

export type Quality =
  | 'major'
  | 'minor'
  | 'diminished'
  | 'dominant7'
  | 'minor7'
  | 'major7'
  | 'augmented'
  | 'suspended2'
  | 'suspended4'
  | 'sixth'
  | 'minor6'
  | 'add9'
  | 'dominant9'
  | 'minor9'
  | 'major9'
  | 'diminished7'
  | 'half_diminished7';

export type RootName = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';

/** Python tuple (root_pitch, quality, bass_pitch). bassPitch is null when there is no slash bass. */
export interface ChordIdentity {
  rootPitch: number;
  quality: Quality;
  bassPitch: number | null;
}

export interface ParsedChord {
  identity: ChordIdentity;
  /** Stable string form of the identity, used where Python used the tuple as a dict key. */
  key: string;
  label: string;
}

export type ChordTable = ReadonlyMap<string, number[]>;

export interface MappedChord {
  identity: ChordIdentity;
  key: string;
  label: string;
  notes: number[];
}

/** Gesture is a sorted pair of finger counts, e.g. [1, 3]. */
export type Gesture = readonly [number, number];

/** Python's % always returns a non-negative result for a positive modulus. */
const mod = (n: number, m: number): number => ((n % m) + m) % m;

export const identityKey = (id: ChordIdentity): string =>
  `${id.rootPitch}|${id.quality}|${id.bassPitch ?? ''}`;

export const gestureKey = (gesture: Gesture): string => `${gesture[0]}+${gesture[1]}`;

const tableKey = (root: RootName, quality: Quality): string => `${root}|${quality}`;

export const ROOT_PITCH_CLASSES: Record<RootName, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export const CHORD_QUALITIES: Record<string, [Quality, string]> = {
  '': ['major', ''],
  maj: ['major', ''],
  major: ['major', ''],
  m: ['minor', 'm'],
  min: ['minor', 'm'],
  minor: ['minor', 'm'],
  dim: ['diminished', 'dim'],
  diminished: ['diminished', 'dim'],
  '°': ['diminished', 'dim'],
  '7': ['dominant7', '7'],
  dom7: ['dominant7', '7'],
  dominant7: ['dominant7', '7'],
  m7: ['minor7', 'm7'],
  min7: ['minor7', 'm7'],
  minor7: ['minor7', 'm7'],
  maj7: ['major7', 'maj7'],
  major7: ['major7', 'maj7'],
  aug: ['augmented', 'aug'],
  augmented: ['augmented', 'aug'],
  '+': ['augmented', 'aug'],
  sus2: ['suspended2', 'sus2'],
  sus4: ['suspended4', 'sus4'],
  '6': ['sixth', '6'],
  m6: ['minor6', 'm6'],
  min6: ['minor6', 'm6'],
  add9: ['add9', 'add9'],
  '9': ['dominant9', '9'],
  m9: ['minor9', 'm9'],
  min9: ['minor9', 'm9'],
  maj9: ['major9', 'maj9'],
  major9: ['major9', 'maj9'],
  dim7: ['diminished7', 'dim7'],
  m7b5: ['half_diminished7', 'm7b5'],
  'ø': ['half_diminished7', 'm7b5'],
  'ø7': ['half_diminished7', 'm7b5'],
};

export const CHORD_INTERVALS: Record<Quality, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  dominant7: [0, 4, 7, 10],
  minor7: [0, 3, 7, 10],
  major7: [0, 4, 7, 11],
  augmented: [0, 4, 8],
  suspended2: [0, 2, 7],
  suspended4: [0, 5, 7],
  sixth: [0, 4, 7, 9],
  minor6: [0, 3, 7, 9],
  add9: [0, 4, 7, 14],
  dominant9: [0, 4, 7, 10, 14],
  minor9: [0, 3, 7, 10, 14],
  major9: [0, 4, 7, 11, 14],
  diminished7: [0, 3, 6, 9],
  half_diminished7: [0, 3, 6, 10],
};

// Each shape lists frets from low E to high E; -1 means mute the string.
export const GUITAR_OPEN_STRINGS = [40, 45, 50, 55, 59, 64];

type Shape = [number, number, number, number, number, number];

export const GUITAR_FRET_SHAPES: [RootName, Quality, Shape][] = [
  ['C', 'major', [-1, 3, 2, 0, 1, 0]],
  ['C', 'minor', [-1, 3, 5, 5, 4, 3]],
  ['C', 'diminished', [-1, 3, 4, 5, 4, -1]],
  ['C', 'dominant7', [-1, 3, 2, 3, 1, 3]],
  ['C', 'minor7', [-1, 3, 1, 3, 1, 3]],
  ['C', 'major7', [-1, 3, 2, 0, 0, 0]],
  ['D', 'major', [-1, -1, 0, 2, 3, 2]],
  ['D', 'minor', [-1, -1, 0, 2, 3, 1]],
  ['D', 'diminished', [-1, -1, 0, 1, 3, 1]],
  ['D', 'dominant7', [-1, -1, 0, 2, 1, 2]],
  ['D', 'minor7', [-1, -1, 0, 2, 1, 1]],
  ['D', 'major7', [-1, -1, 0, 2, 2, 2]],
  ['E', 'major', [0, 2, 2, 1, 0, 0]],
  ['E', 'minor', [0, 2, 2, 0, 0, 0]],
  ['E', 'diminished', [0, 1, 2, 0, -1, -1]],
  ['E', 'dominant7', [0, 2, 0, 1, 0, 0]],
  ['E', 'minor7', [0, 2, 0, 0, 0, 0]],
  ['E', 'major7', [0, 2, 1, 1, 0, 0]],
  ['F', 'major', [1, 3, 3, 2, 1, 1]],
  ['F', 'minor', [1, 3, 3, 1, 1, 1]],
  ['F', 'diminished', [1, 2, 3, 1, -1, -1]],
  ['F', 'dominant7', [1, 3, 1, 2, 1, 1]],
  ['F', 'minor7', [1, 3, 1, 1, 1, 1]],
  ['F', 'major7', [1, 3, 2, 2, 1, 1]],
  ['G', 'major', [3, 2, 0, 0, 0, 3]],
  ['G', 'minor', [3, 5, 5, 3, 3, 3]],
  ['G', 'diminished', [3, 4, 5, 3, -1, -1]],
  ['G', 'dominant7', [3, 2, 0, 0, 0, 1]],
  ['G', 'minor7', [3, 5, 3, 3, 3, 3]],
  ['G', 'major7', [3, 2, 0, 0, 0, 2]],
  ['A', 'major', [-1, 0, 2, 2, 2, 0]],
  ['A', 'minor', [-1, 0, 2, 2, 1, 0]],
  ['A', 'diminished', [-1, 0, 1, 2, 1, -1]],
  ['A', 'dominant7', [-1, 0, 2, 0, 2, 0]],
  ['A', 'minor7', [-1, 0, 2, 0, 1, 0]],
  ['A', 'major7', [-1, 0, 2, 1, 2, 0]],
  ['B', 'major', [-1, 2, 4, 4, 4, 2]],
  ['B', 'minor', [-1, 2, 4, 4, 3, 2]],
  ['B', 'diminished', [-1, 2, 3, 4, 3, -1]],
  ['B', 'dominant7', [-1, 2, 1, 2, 0, 2]],
  ['B', 'minor7', [-1, 2, 0, 2, 0, 2]],
  ['B', 'major7', [-1, 2, 4, 3, 4, 2]],
];

export const guitarChords: ChordTable = new Map(
  GUITAR_FRET_SHAPES.map(([root, quality, shape]) => [
    tableKey(root, quality),
    GUITAR_OPEN_STRINGS.flatMap((openNote, i) => (shape[i] >= 0 ? [openNote + shape[i]] : [])),
  ]),
);

export function validateChordDictionary(chords: ChordTable): void {
  const expected: Partial<Record<Quality, number[]>> = {
    major: [0, 4, 7],
    minor: [0, 3, 7],
    diminished: [0, 3, 6],
    dominant7: [0, 4, 7, 10],
    minor7: [0, 3, 7, 10],
    major7: [0, 4, 7, 11],
  };
  for (const [key, notes] of chords) {
    const [root, quality] = key.split('|') as [RootName, Quality];
    const got = [...new Set(notes.map((n) => mod(n, 12)))].sort((a, b) => a - b);
    const target = [...new Set(expected[quality]!.map((p) => mod(ROOT_PITCH_CLASSES[root] + p, 12)))].sort(
      (a, b) => a - b,
    );
    if (got.join(',') !== target.join(',')) {
      throw new Error(
        `Chord mismatch: ${root} ${quality} -> notes=[${[...notes].sort((a, b) => a - b).join(', ')}] ` +
          `got=[${got.join(', ')}] expected=[${target.join(', ')}]`,
      );
    }
  }
}

validateChordDictionary(guitarChords);

const PIANO_CHORD_ROWS: [RootName, Quality, number[]][] = [
  ['C', 'major', [60, 64, 67]],
  ['C', 'minor', [60, 63, 67]],
  ['C', 'diminished', [60, 63, 66]],
  ['C', 'dominant7', [60, 64, 67, 70]],
  ['C', 'minor7', [60, 63, 67, 70]],
  ['C', 'major7', [60, 64, 67, 71]],

  ['D', 'major', [62, 66, 69]],
  ['D', 'minor', [62, 65, 69]],
  ['D', 'diminished', [62, 65, 68]],
  ['D', 'dominant7', [62, 66, 69, 72]],
  ['D', 'minor7', [62, 65, 69, 72]],
  ['D', 'major7', [62, 66, 69, 73]],

  ['E', 'major', [64, 68, 71]],
  ['E', 'minor', [64, 67, 71]],
  ['E', 'diminished', [64, 67, 70]],
  ['E', 'dominant7', [64, 68, 71, 74]],
  ['E', 'minor7', [64, 67, 71, 74]],
  ['E', 'major7', [64, 68, 71, 75]],

  ['F', 'major', [65, 69, 72]],
  ['F', 'minor', [65, 68, 72]],
  ['F', 'diminished', [65, 68, 71]],
  ['F', 'dominant7', [65, 69, 72, 75]],
  ['F', 'minor7', [65, 68, 72, 75]],
  ['F', 'major7', [65, 69, 72, 76]],

  ['G', 'major', [67, 71, 74]],
  ['G', 'minor', [67, 70, 74]],
  ['G', 'diminished', [67, 70, 73]],
  ['G', 'dominant7', [67, 71, 74, 77]],
  ['G', 'minor7', [67, 70, 74, 77]],
  ['G', 'major7', [67, 71, 74, 78]],

  ['A', 'major', [69, 73, 76]],
  ['A', 'minor', [69, 72, 76]],
  ['A', 'diminished', [69, 72, 75]],
  ['A', 'dominant7', [69, 73, 76, 79]],
  ['A', 'minor7', [69, 72, 76, 79]],
  ['A', 'major7', [69, 73, 76, 80]],

  ['B', 'major', [71, 75, 78]],
  ['B', 'minor', [71, 74, 78]],
  ['B', 'diminished', [71, 74, 77]],
  ['B', 'dominant7', [71, 75, 78, 81]],
  ['B', 'minor7', [71, 74, 78, 81]],
  ['B', 'major7', [71, 75, 78, 82]],
];

export const pianoChords: ChordTable = new Map(
  PIANO_CHORD_ROWS.map(([root, quality, notes]) => [tableKey(root, quality), notes]),
);

/** All gestures in the order Python builds gesture_slots: (1,1), (1,2) ... (5,5). */
export const GESTURE_SLOTS: Gesture[] = [];
for (let first = 1; first < 6; first++) {
  for (let second = first; second < 6; second++) GESTURE_SLOTS.push([first, second]);
}

const CHORD_PATTERN = /^([A-Ga-g])([#b]?)([^/]*)(?:\/([A-Ga-g])([#b]?))?$/;

const applyAccidental = (pitch: number, accidental: string): number => {
  if (accidental === '#') pitch += 1;
  else if (accidental === 'b') pitch -= 1;
  return mod(pitch, 12);
};

/** Python's repr() of a plain str: single-quoted. */
const pyRepr = (s: string): string => (s.includes("'") && !s.includes('"') ? `"${s}"` : `'${s}'`);

export function parseChordSymbol(raw: string): ParsedChord {
  const symbol = raw.trim().replace(/ /g, '');
  const match = CHORD_PATTERN.exec(symbol);
  if (!match) throw new Error(`Invalid chord name: ${symbol}`);

  const [, letter, accidental, rawSuffix, bassLetter, bassAccidental = ''] = match;
  const rootName = letter.toUpperCase() as RootName;
  const rootPitch = applyAccidental(ROOT_PITCH_CLASSES[rootName], accidental);

  const suffix = rawSuffix.trim();
  let quality: Quality;
  let qualitySuffix: string;
  if (suffix === 'M7' || suffix === 'M9') {
    [quality, qualitySuffix] = suffix === 'M7' ? ['major7', 'maj7'] : ['major9', 'maj9'];
  } else {
    const qualityData = Object.prototype.hasOwnProperty.call(CHORD_QUALITIES, suffix.toLowerCase())
      ? CHORD_QUALITIES[suffix.toLowerCase()]
      : undefined;
    if (qualityData === undefined) {
      const supported = 'major/minor, 7, m7, maj7, dim/dim7, m7b5, aug, sus2/sus4, 6/m6, add9, 9, m9, or maj9';
      throw new Error(`Unsupported chord quality in ${pyRepr(symbol)}; use ${supported}.`);
    }
    [quality, qualitySuffix] = qualityData;
  }

  let bassPitch: number | null = null;
  let bassLabel = '';
  if (bassLetter) {
    const bassName = bassLetter.toUpperCase() as RootName;
    bassPitch = applyAccidental(ROOT_PITCH_CLASSES[bassName], bassAccidental);
    bassLabel = `/${bassName}${bassAccidental}`;
  }

  const identity: ChordIdentity = { rootPitch, quality, bassPitch };
  return { identity, key: identityKey(identity), label: `${rootName}${accidental}${qualitySuffix}${bassLabel}` };
}

export function findPlayableGuitarVoicing(
  rootPitch: number,
  quality: Quality,
  bassPitch: number | null = null,
): number[] {
  const targetPitches = new Set(CHORD_INTERVALS[quality].map((interval) => mod(rootPitch + interval, 12)));
  const bass = bassPitch ?? rootPitch;
  const requiredPitches = new Set([...targetPitches, bass]);
  const strings = GUITAR_OPEN_STRINGS.length;

  for (let maxFret = 0; maxFret < 13; maxFret++) {
    const stringFrets = GUITAR_OPEN_STRINGS.map((openNote) => {
      const options = [-1];
      for (let fret = 0; fret <= maxFret; fret++) {
        if (requiredPitches.has(mod(openNote + fret, 12))) options.push(fret);
      }
      return options;
    });

    let bestScore: number | null = null;
    let bestNotes: number[] | null = null;
    const frets = new Array<number>(strings);

    const evaluate = () => {
      const notes: number[] = [];
      for (let i = 0; i < strings; i++) if (frets[i] >= 0) notes.push(GUITAR_OPEN_STRINGS[i] + frets[i]);
      if (notes.length < requiredPitches.size || new Set(notes).size !== notes.length) return;

      const pitches = new Set(notes.map((n) => mod(n, 12)));
      if (pitches.size !== requiredPitches.size || [...pitches].some((p) => !requiredPitches.has(p))) return;
      if (mod(Math.min(...notes), 12) !== bass) return;
      for (let i = 1; i < notes.length; i++) if (notes[i] < notes[i - 1]) return;

      const held = frets.filter((f) => f > 0);
      if (held.length && Math.max(...held) - Math.min(...held) > 4) return;

      const score = (6 - notes.length) * 100 + frets.reduce((sum, f) => sum + Math.max(0, f), 0);
      if (bestScore === null || score < bestScore) {
        bestScore = score;
        bestNotes = notes;
      }
    };

    // Same iteration order as itertools.product: the last string varies fastest.
    const walk = (stringIndex: number) => {
      if (stringIndex === strings) {
        evaluate();
        return;
      }
      for (const fret of stringFrets[stringIndex]) {
        frets[stringIndex] = fret;
        walk(stringIndex + 1);
      }
    };
    walk(0);

    if (bestNotes !== null) return bestNotes;
  }

  throw new Error(`No playable guitar voicing found for pitch class ${rootPitch}, ${quality}.`);
}

export function getChordNotes(identity: ChordIdentity, chordTable: ChordTable): number[] {
  const { rootPitch: targetPitch, quality, bassPitch } = identity;
  const distance = (pitch: number) => Math.abs(mod(targetPitch - pitch + 6, 12) - 6);
  // min() keeps the first item on ties, matching Python's dict iteration order.
  let [anchorRoot, anchorPitch] = Object.entries(ROOT_PITCH_CLASSES)[0] as [RootName, number];
  for (const [name, pitch] of Object.entries(ROOT_PITCH_CLASSES) as [RootName, number][]) {
    if (distance(pitch) < distance(anchorPitch)) [anchorRoot, anchorPitch] = [name, pitch];
  }
  const shift = mod(targetPitch - anchorPitch + 6, 12) - 6;
  const anchored = chordTable.get(tableKey(anchorRoot, quality));

  if (chordTable === guitarChords) {
    if (bassPitch === null && anchored) return anchored.map((note) => note + shift);
    return findPlayableGuitarVoicing(targetPitch, quality, bassPitch);
  }

  let notes: number[];
  if (anchored) {
    notes = anchored.map((note) => note + shift);
  } else {
    const anchorRootNote = Math.min(
      ...chordTable.get(tableKey(anchorRoot, 'major'))!.filter((note) => mod(note, 12) === anchorPitch),
    );
    const rootNote = anchorRootNote + shift;
    notes = CHORD_INTERVALS[quality].map((interval) => rootNote + interval);
  }

  if (bassPitch !== null) {
    const bassNote = bassPitch + 12 * Math.floor((Math.min(...notes) - 1 - bassPitch) / 12);
    notes.unshift(bassNote);
  }
  return notes;
}

export function parseSongChords(entered: string): ParsedChord[] {
  const parsed = entered
    .split(',')
    .filter((symbol) => symbol.trim())
    .map(parseChordSymbol);
  const unique = new Map<string, ParsedChord>();
  for (const chord of parsed) if (!unique.has(chord.key)) unique.set(chord.key, chord);
  if (unique.size === 0) throw new Error('Enter at least one chord.');
  if (unique.size > GESTURE_SLOTS.length) throw new Error(`Choose at most ${GESTURE_SLOTS.length} unique chords.`);
  return [...unique.values()];
}

/** Returns gestureKey -> mapped chord. `gestures` maps chord key -> sorted gesture. */
export function configureSongChords(
  chordTable: ChordTable,
  chords: ParsedChord[],
  gestures: ReadonlyMap<string, Gesture>,
): Map<string, MappedChord> {
  const gestureToChord = new Map<string, MappedChord>();
  for (const { identity, key, label } of chords) {
    const gesture = gestureKey(gestures.get(key)!);
    if (gestureToChord.has(gesture)) throw new Error('Each chord needs a different gesture.');
    gestureToChord.set(gesture, { identity, key, label, notes: getChordNotes(identity, chordTable) });
  }
  return gestureToChord;
}
