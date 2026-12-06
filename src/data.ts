// Control reference for the Maschine Mikro MK3, as taught by Pad Coach.
// Descriptions summarise the standard Maschine workflow. Exact behaviour can
// vary by software version, so the app links users back to the official manual.

import type { Control, ShiftPad, Sound } from "./types";

export const CONTROLS: Record<string, Control> = {
  // ---- Browse / top-left ----
  maschine: {
    label: "MASCHINE",
    group: "Browse",
    desc: 'Brings the Maschine software into focus. In the standalone software it is the "home" button for the controller.',
    shift: "MIDI mode",
    shiftDesc:
      "Commonly used with SHIFT to switch the controller between Maschine mode and MIDI mode (check the manual for your version).",
  },
  star: {
    label: "★",
    name: "STAR (Favorites)",
    group: "Browse",
    desc: "Toggles the favourite flag for the item highlighted in the Browser so you can find it again quickly.",
  },
  search: {
    label: "SEARCH",
    name: "SEARCH (Browser)",
    group: "Browse",
    desc: "Opens the Browser on the display. Use the encoder to scroll through kits, instruments, samples and presets, and push it to load.",
  },
  plugin: {
    label: "PLUG-IN",
    group: "Browse",
    desc: "Shows the Plug-in parameters of the focused Sound or Group on the display. Turn the encoder to change the selected parameter.",
  },
  sampling: {
    label: "SAMPLING",
    group: "Browse",
    desc: "Opens Sampling mode so you can record audio into the selected Sound, then edit and slice it.",
  },
  left: {
    label: "◀",
    name: "LEFT ARROW",
    group: "Browse",
    desc: "Moves to the previous page, parameter or category, depending on the active mode.",
  },
  right: {
    label: "▶",
    name: "RIGHT ARROW",
    group: "Browse",
    desc: "Moves to the next page, parameter or category, depending on the active mode.",
  },

  // ---- Encoder area ----
  encoder: {
    label: "ENCODER",
    name: "4-D ENCODER",
    group: "Encoder",
    desc: "Turn it to change values or scroll lists. Push it to confirm or load. With VOLUME, SWING or TEMPO lit it changes that value. In this trainer: mouse wheel or drag, or the , and . keys. Push with a click or the / key.",
  },
  volume: {
    label: "VOLUME",
    group: "Encoder",
    desc: "Makes the encoder adjust volume. On the hardware this is the volume of the focused Sound, Group or master; in this trainer it sets the master level.",
  },
  swing: {
    label: "SWING",
    group: "Encoder",
    desc: "Makes the encoder adjust swing. Swing pushes every second 16th note later for a shuffled, human groove.",
  },
  tempo: {
    label: "TEMPO",
    group: "Encoder",
    desc: "Makes the encoder adjust the project tempo in BPM. Hold SHIFT while turning for finer steps.",
  },

  // ---- Touch strip ----
  pitch: {
    label: "PITCH",
    group: "Touch strip",
    desc: "Sets the touch strip to bend the pitch of the Sound you play.",
  },
  mod: {
    label: "MOD",
    group: "Touch strip",
    desc: "Sets the touch strip to send modulation. In this trainer it sweeps a low-pass filter on the master.",
  },
  perform: {
    label: "PERFORM",
    group: "Touch strip",
    desc: "Sets the touch strip to control Perform FX (filter sweeps, stutters, tape stops and similar).",
  },
  notes: {
    label: "NOTES",
    group: "Touch strip",
    desc: "Sets the touch strip to play notes. Sliding a finger strums or rolls through notes of the selected Sound.",
  },
  strip: {
    label: "TOUCH STRIP",
    name: "TOUCH STRIP",
    group: "Touch strip",
    desc: "A touch-sensitive strip. What it does depends on PITCH, MOD, PERFORM or NOTES. With NOTE REPEAT held it sets the repeat rate. Drag along it here.",
  },

  // ---- Group / auto / lock ----
  group: {
    label: "GROUP",
    group: "Arrange",
    desc: "Hold GROUP and press a pad to select a Group (A–H). Each Group holds its own 16 Sounds and Patterns, for example drums or bass.",
  },
  auto: {
    label: "AUTO",
    group: "Arrange",
    desc: "Hold AUTO and turn the encoder to record automation (parameter movements) into the Pattern.",
  },
  lock: {
    label: "LOCK",
    group: "Arrange",
    desc: "Takes a snapshot of the current parameter state so you can tweak freely and jump back.",
  },
  noteRepeat: {
    label: "NOTE REPEAT",
    group: "Perform",
    desc: "Hold it and hold pads to retrigger them in time with the tempo (great for hi-hat rolls). The touch strip picks the rate.",
    shift: "ARP",
    shiftDesc:
      "With SHIFT it turns on the Arpeggiator: hold notes or chords and they play as an arpeggio.",
  },

  // ---- Transport ----
  restart: {
    label: "RESTART",
    group: "Transport",
    desc: "Jumps playback back to the start of the Pattern or loop.",
    shift: "LOOP",
    shiftDesc: "With SHIFT it toggles Loop.",
  },
  erase: {
    label: "ERASE",
    group: "Transport",
    desc: "Hold ERASE and press a pad to delete that Sound’s notes. While playing it only erases the notes that pass while you hold the pad.",
    shift: "REPLACE",
    shiftDesc:
      "With SHIFT it toggles Replace mode: recording overwrites old notes instead of adding to them.",
  },
  tap: {
    label: "TAP",
    group: "Transport",
    desc: "Tap it in time (at least 3 or 4 times) to set the tempo.",
    shift: "METRO",
    shiftDesc: "With SHIFT it turns the metronome (click) on or off.",
  },
  follow: {
    label: "FOLLOW",
    group: "Transport",
    desc: "Makes the software view follow the playhead so the part being played stays on screen.",
    shift: "GRID",
    shiftDesc: "With SHIFT it opens the Grid (quantize resolution) settings.",
  },
  play: {
    label: "PLAY",
    group: "Transport",
    desc: "Starts or pauses playback.",
  },
  rec: {
    label: "REC",
    group: "Transport",
    desc: "Turns recording on or off. While recording, pads you play are added to the Pattern.",
    shift: "COUNT IN",
    shiftDesc:
      "With SHIFT it starts a one-bar count-in, then starts recording.",
  },
  stop: {
    label: "STOP",
    group: "Transport",
    desc: "Stops playback. Press it again while stopped to return to the start.",
  },
  shift: {
    label: "SHIFT",
    group: "Transport",
    desc: "Hold it to reach the second function printed under many buttons, and the functions printed above the pads (Undo, Redo, Quantize, Copy, Paste...).",
  },

  // ---- Pad modes ----
  fixedVel: {
    label: "FIXED VEL",
    group: "Pad modes",
    desc: "Every pad hit plays at full velocity however hard you hit. Handy for steady drums.",
    shift: "16 VEL",
    shiftDesc:
      "With SHIFT the 16 pads play the selected Sound at 16 velocity levels.",
  },
  padMode: {
    label: "PAD MODE",
    group: "Pad modes",
    desc: "Default mode: each pad plays a different Sound in the selected Group.",
  },
  keyboard: {
    label: "KEYBOARD",
    group: "Pad modes",
    desc: "The 16 pads play the selected Sound chromatically, like a small keyboard. Use it for bass lines and melodies.",
  },
  chords: {
    label: "CHORDS",
    group: "Pad modes",
    desc: "In Keyboard mode each pad plays a whole chord instead of one note.",
  },
  step: {
    label: "STEP",
    group: "Pad modes",
    desc: "Step sequencer: the 16 pads are the 16 steps of the bar for the selected Sound. Press a pad to turn a step on or off. Hold SELECT and press a pad to pick the Sound.",
  },

  // ---- Left of pads ----
  scene: {
    label: "SCENE",
    group: "Arrange",
    desc: "Hold SCENE and press a pad to select or create a Scene (a section of the song made of Patterns).",
    shift: "SECTION",
    shiftDesc: "With SHIFT it works with Sections in the Arranger.",
  },
  pattern: {
    label: "PATTERN",
    group: "Arrange",
    desc: "Hold PATTERN and press a pad to select or create a Pattern in the current Group. Patterns hold your notes.",
  },
  events: {
    label: "EVENTS",
    group: "Arrange",
    desc: "Hold EVENTS and press pads to select their notes (events) for editing: nudge, quantize, delete and so on.",
  },
  variation: {
    label: "VARIATION",
    group: "Arrange",
    desc: "Hold VARIATION and press pads to randomise or humanise the selected Sound’s notes.",
    shift: "NAVIGATE",
    shiftDesc: "With SHIFT it opens navigation / zoom functions on the pads.",
  },
  duplicate: {
    label: "DUPLICATE",
    group: "Arrange",
    desc: "Hold DUPLICATE, press a source pad, then a target pad to copy a Sound, Group, Pattern or Scene.",
    shift: "DOUBLE",
    shiftDesc:
      "With SHIFT it doubles the Pattern length and copies its content into the new half.",
  },
  select: {
    label: "SELECT",
    group: "Arrange",
    desc: "Hold SELECT and press a pad to select that Sound without playing it.",
  },
  solo: {
    label: "SOLO",
    group: "Arrange",
    desc: "Hold SOLO and press a pad so only that Sound plays. Press it again to unsolo.",
  },
  mute: {
    label: "MUTE",
    group: "Arrange",
    desc: "Hold MUTE and press pads to mute or unmute Sounds. With MUTE held, muted pads are dimmed.",
  },
};

// SHIFT + pad functions (pad 1 = bottom-left, pad 16 = top-right).
export const SHIFT_PADS: Record<number, ShiftPad> = {
  1: { name: "Undo", desc: "Undo the last action." },
  2: { name: "Redo", desc: "Redo the last undone action." },
  3: {
    name: "Step Undo",
    desc: "Undo one recorded step at a time (finer than Undo).",
  },
  4: { name: "Step Redo", desc: "Redo one recorded step at a time." },
  5: { name: "Quantize", desc: "Snap notes fully to the grid." },
  6: {
    name: "Quantize 50%",
    desc: "Move notes halfway to the grid, which keeps some feel.",
  },
  7: { name: "Nudge ◀", desc: "Shift the notes slightly earlier." },
  8: { name: "Nudge ▶", desc: "Shift the notes slightly later." },
  9: {
    name: "Clear",
    desc: "Clear all notes of the selected Sound in the Pattern.",
  },
  10: {
    name: "Clear Auto",
    desc: "Clear the automation of the selected Sound.",
  },
  11: { name: "Copy", desc: "Copy the selected item." },
  12: { name: "Paste", desc: "Paste the copied item." },
  13: {
    name: "Semitone −",
    desc: "Transpose the selected notes down a semitone.",
  },
  14: {
    name: "Semitone +",
    desc: "Transpose the selected notes up a semitone.",
  },
  15: {
    name: "Octave −",
    desc: "Transpose the selected notes down an octave.",
  },
  16: { name: "Octave +", desc: "Transpose the selected notes up an octave." },
};

// Trainer drum kit (synthesised in the browser).
export const SOUNDS: Sound[] = [
  { name: "Kick", type: "kick", color: "#ff4d4d" },
  { name: "Snare", type: "snare", color: "#ff9f40" },
  { name: "Clap", type: "clap", color: "#ffd23f" },
  { name: "Rim", type: "rim", color: "#c6ff4d" },
  { name: "Closed Hat", type: "chh", color: "#4dff88" },
  { name: "Open Hat", type: "ohh", color: "#4dffd8" },
  { name: "Shaker", type: "shaker", color: "#4dc3ff" },
  { name: "Crash", type: "crash", color: "#4d7bff" },
  { name: "Low Tom", type: "tomL", color: "#8f6bff" },
  { name: "Mid Tom", type: "tomM", color: "#c56bff" },
  { name: "High Tom", type: "tomH", color: "#ff6be6" },
  { name: "Cowbell", type: "cowbell", color: "#ff6b9e" },
  { name: "Sub Bass", type: "bass", color: "#ff4d4d" },
  { name: "Pluck", type: "pluck", color: "#ffb14d" },
  { name: "Stab", type: "stab", color: "#4dffa6" },
  { name: "Blip", type: "blip", color: "#4dd2ff" },
];

// Keyboard shortcuts for the virtual controller.
// Pads: bottom row Z X C V = pads 1–4, A S D F = 5–8, Q W E R = 9–12, 1 2 3 4 = 13–16.
export const PAD_KEYS: string[] = [
  "z",
  "x",
  "c",
  "v",
  "a",
  "s",
  "d",
  "f",
  "q",
  "w",
  "e",
  "r",
  "1",
  "2",
  "3",
  "4",
];

export const BUTTON_KEYS: Record<string, string> = {
  " ": "play",
  Shift: "shift",
  p: "rec",
  o: "stop",
  i: "restart",
  t: "tap",
  j: "erase",
  k: "select",
  m: "mute",
  l: "solo",
  n: "noteRepeat",
  h: "step",
  u: "keyboard",
  y: "tempo",
  g: "group",
  b: "fixedVel",
  ArrowLeft: "left",
  ArrowRight: "right",
};
