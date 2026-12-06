// Shared types for Pad Coach.

export interface Control {
  label: string;
  name?: string;
  group: string;
  desc: string;
  shift?: string;
  shiftDesc?: string;
}

export interface ShiftPad {
  name: string;
  desc: string;
}

export type VoiceType =
  | "kick"
  | "snare"
  | "clap"
  | "rim"
  | "chh"
  | "ohh"
  | "shaker"
  | "crash"
  | "tomL"
  | "tomM"
  | "tomH"
  | "cowbell"
  | "bass"
  | "pluck"
  | "stab"
  | "blip";

export interface Sound {
  name: string;
  type: VoiceType;
  color: string;
}

export interface Kit {
  name: string;
  pitch: number;
}

export interface Rate {
  t: number;
  n: string;
}

export type EncMode = "volume" | "swing" | "tempo";
export type PadMode = "pad" | "keyboard" | "step";
export type StripMode = "pitch" | "mod" | "perform" | "notes";

export interface NoteEvent {
  pad: number;
  tick: number;
  vel: number;
  semis: number;
  recAt?: number;
}

export interface UndoEntry {
  snap: string;
  tag: number | null;
}

export interface ScreenMsg {
  l1: string;
  l2: string;
}

export interface Browser {
  idx: number;
}

export interface State {
  playing: boolean;
  rec: boolean;
  metro: boolean;
  replace: boolean;
  loop: boolean;
  countIn: number;
  tempo: number;
  swing: number;
  volume: number;
  kit: number;
  encMode: EncMode | null;
  padMode: PadMode;
  chords: boolean;
  fixedVel: boolean;
  stripMode: StripMode;
  stripVal: number;
  bend: number;
  filter: number;
  octave: number;
  selected: number;
  held: Set<string>;
  latched: Set<string>;
  heldPads: Map<number, number>;
  muted: boolean[];
  solo: Set<number>;
  patterns: NoteEvent[][];
  pat: number;
  undo: UndoEntry[];
  redo: UndoEntry[];
  clipboard: NoteEvent[] | null;
  take: number;
  recTake: number | null;
  repeatRate: number;
  browser: Browser | null;
  dupSource: number | null;
  playhead: number;
  msg: ScreenMsg | null;
  msgUntil: number;
}

// Action bus event. Fields beyond `name` are set per action.
export interface ActionEvent {
  name: string;
  id?: string;
  pad?: number;
  sound?: number;
  semis?: number;
  tick?: number;
  step?: number;
  on?: boolean;
  muted?: boolean;
}

export interface LessonStep {
  text: string;
  focus: string[];
  when: (e: ActionEvent, s: State) => boolean;
  count?: number;
}

export interface Lesson {
  id: string;
  title: string;
  blurb: string;
  steps: LessonStep[];
}
