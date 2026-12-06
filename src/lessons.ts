// Guided lessons. Each step waits for an action from the simulator.
// `when(e, s)` gets an action event {name, ...} and the simulator state.
// `focus` lists control ids to highlight ("pad1".."pad16" for pads).
// `count` repeats the step's condition N times before moving on.

import type { Lesson } from "./types";

export const LESSONS: Lesson[] = [
  {
    id: "tour",
    title: "Meet the controller",
    blurb: "Find the main areas: transport, pads, encoder and the SHIFT layer.",
    steps: [
      {
        text: "Welcome! The 16 big squares are the **pads**. Hit any pad: click it, press a key (Z X C V / A S D F / Q W E R / 1 2 3 4) or hit a pad on your real Mikro.",
        focus: ["pad1", "pad2", "pad5", "pad6"],
        when: (e) => e.name === "padHit",
      },
      {
        text: "Bottom left is the **transport**. Press **PLAY** (or the space bar) to start the sequencer.",
        focus: ["play"],
        when: (e) => e.name === "play",
      },
      {
        text: "Now press **STOP** to stop playback.",
        focus: ["stop"],
        when: (e) => e.name === "stop",
      },
      {
        text: "**SHIFT** opens a second layer. Hold SHIFT (click it once to latch it, or hold the Shift key) and look at the pads: they now show Undo, Redo, Quantize and so on.",
        focus: ["shift"],
        when: (e) => e.name === "shiftOn",
      },
      {
        text: "The screen at the top is the **display**. Press **SEARCH** to open the Browser, where you load kits and instruments.",
        focus: ["search"],
        when: (e) => e.name === "browser",
      },
      {
        text: "Turn the **encoder** (mouse wheel, drag, or the , and . keys) to scroll the Browser.",
        focus: ["encoder"],
        when: (e) => e.name === "encoderTurn",
        count: 3,
      },
      {
        text: "Push the encoder (click it, or press /) to load the highlighted kit. That's the tour. Next: playing the pads.",
        focus: ["encoder"],
        when: (e) => e.name === "encoderPush",
      },
    ],
  },
  {
    id: "pads",
    title: "Playing the pads",
    blurb: "Pad layout, velocity and Fixed Velocity.",
    steps: [
      {
        text: "**Pad 1** is bottom left and **pad 16** is top right. Hit **pad 1**: it is the kick drum in this kit.",
        focus: ["pad1"],
        when: (e) => e.name === "padHit" && e.pad === 0,
      },
      {
        text: "Hit **pad 2** (snare) and **pad 3** (clap).",
        focus: ["pad2", "pad3"],
        when: (e) => e.name === "padHit" && (e.pad === 1 || e.pad === 2),
        count: 2,
      },
      {
        text: "Pads respond to **velocity**: hit harder for louder. With the mouse, click near the top of a pad for louder and near the bottom for softer. Play **pad 5** (closed hat) a few times.",
        focus: ["pad5"],
        when: (e) => e.name === "padHit" && e.pad === 4,
        count: 4,
      },
      {
        text: "Turn on **FIXED VEL** so every hit plays at full volume.",
        focus: ["fixedVel"],
        when: (e, s) => e.name === "fixedVel" && s.fixedVel,
      },
      {
        text: "Play a few pads and notice they are all equally loud. Then press **FIXED VEL** again to turn it off.",
        focus: ["fixedVel"],
        when: (e, s) => e.name === "fixedVel" && !s.fixedVel,
      },
    ],
  },
  {
    id: "tempo",
    title: "Tempo & metronome",
    blurb: "Set the BPM with the encoder or TAP, and turn on the click.",
    steps: [
      {
        text: "Press **TEMPO**. The encoder now controls the BPM.",
        focus: ["tempo"],
        when: (e, s) => e.name === "encMode" && s.encMode === "tempo",
      },
      {
        text: "Turn the encoder to set the tempo to **90 BPM or lower**.",
        focus: ["encoder"],
        when: (e, s) => e.name === "tempo" && s.tempo <= 90,
      },
      {
        text: "You can also tap the tempo. Tap **TAP** steadily at least 4 times.",
        focus: ["tap"],
        when: (e) => e.name === "tapTempo",
      },
      {
        text: "Turn on the metronome with **SHIFT + TAP** (METRO).",
        focus: ["shift", "tap"],
        when: (e, s) => e.name === "metro" && s.metro,
      },
      {
        text: "Press **PLAY** to hear the click, then **STOP**.",
        focus: ["play", "stop"],
        when: (e) => e.name === "stop",
      },
    ],
  },
  {
    id: "record",
    title: "Record your first beat",
    blurb: "Live-record a kick, snare and hats, then quantize.",
    steps: [
      {
        text: "Press **PLAY** to start the loop. The metronome helps you play in time (SHIFT + TAP toggles it).",
        focus: ["play"],
        when: (_e, s) => s.playing,
      },
      {
        text: "Press **REC**. Anything you play now is recorded into the 1-bar Pattern.",
        focus: ["rec"],
        when: (e) => e.name === "recOn",
      },
      {
        text: "Play the **kick (pad 1)** on beats 1 and 3, at least twice.",
        focus: ["pad1"],
        when: (e) => e.name === "recorded" && e.pad === 0,
        count: 2,
      },
      {
        text: "Add the **snare (pad 2)** on beats 2 and 4.",
        focus: ["pad2"],
        when: (e) => e.name === "recorded" && e.pad === 1,
        count: 2,
      },
      {
        text: "Add a few **closed hats (pad 5)**.",
        focus: ["pad5"],
        when: (e) => e.name === "recorded" && e.pad === 4,
        count: 4,
      },
      {
        text: "Press **REC** again to stop recording. The loop keeps playing what you recorded.",
        focus: ["rec"],
        when: (e) => e.name === "recOff",
      },
      {
        text: "Timing a bit loose? Select the hats (hit **pad 5**), then press **SHIFT + pad 5** (Quantize) to snap them to the grid.",
        focus: ["shift", "pad5"],
        when: (e) => e.name === "quantize",
      },
      {
        text: "Nice, that's your first beat! Press **STOP** when you're done listening.",
        focus: ["stop"],
        when: (e) => e.name === "stop",
      },
    ],
  },
  {
    id: "step",
    title: "Step sequencing",
    blurb: "Program notes with STEP mode instead of playing them live.",
    steps: [
      {
        text: "Press **STEP**. The 16 pads now stand for the 16 steps (16th notes) of the bar.",
        focus: ["step"],
        when: (e, s) => e.name === "modeChange" && s.padMode === "step",
      },
      {
        text: "Pick the Sound to program: hold **SELECT** and press **pad 7** (shaker).",
        focus: ["select", "pad7"],
        when: (e) => e.name === "selectSound" && e.pad === 6,
      },
      {
        text: "Turn on at least **4 steps** by pressing pads. Lit pads are active steps.",
        focus: [],
        when: (e) => e.name === "stepToggle" && e.on === true,
        count: 4,
      },
      {
        text: "Press **PLAY**. The moving light shows the playhead stepping through the bar.",
        focus: ["play"],
        when: (_e, s) => s.playing,
      },
      {
        text: "Press a lit step to turn it off.",
        focus: [],
        when: (e) => e.name === "stepToggle" && e.on === false,
      },
      {
        text: "Press **PAD MODE** to go back to playing Sounds on the pads.",
        focus: ["padMode"],
        when: (e, s) => e.name === "modeChange" && s.padMode === "pad",
      },
    ],
  },
  {
    id: "fix",
    title: "Fixing mistakes",
    blurb: "Undo, Redo, Erase and Clear.",
    steps: [
      {
        text: "Make a change to undo: in **STEP** mode turn on a step, or record a note.",
        focus: ["step", "rec"],
        when: (e) => e.name === "stepToggle" || e.name === "recorded",
      },
      {
        text: "Press **SHIFT + pad 1** to **Undo**.",
        focus: ["shift", "pad1"],
        when: (e) => e.name === "undo",
      },
      {
        text: "Press **SHIFT + pad 2** to **Redo**.",
        focus: ["shift", "pad2"],
        when: (e) => e.name === "redo",
      },
      {
        text: "Hold **ERASE** and press a pad to delete all notes of that Sound. (Hold ERASE while playing to erase only the notes that pass.)",
        focus: ["erase"],
        when: (e) => e.name === "erase",
      },
      {
        text: "**SHIFT + pad 9** (Clear) removes everything for the selected Sound. Try it.",
        focus: ["shift", "pad9"],
        when: (e) => e.name === "clear",
      },
    ],
  },
  {
    id: "mix",
    title: "Mute, solo, volume & swing",
    blurb: "Shape the groove while it plays.",
    steps: [
      {
        text: "Get a beat going: press **PLAY**. If the Pattern is empty, record or step-sequence a few Sounds first.",
        focus: ["play"],
        when: (_e, s) => s.playing,
      },
      {
        text: "Hold **MUTE** and press a pad to mute that Sound.",
        focus: ["mute"],
        when: (e) => e.name === "mute" && e.muted === true,
      },
      {
        text: "Press it again with **MUTE** held to unmute.",
        focus: ["mute"],
        when: (e) => e.name === "mute" && e.muted === false,
      },
      {
        text: "Hold **SOLO** and press a pad to hear only that Sound.",
        focus: ["solo"],
        when: (e, s) => e.name === "solo" && s.solo.size > 0,
      },
      {
        text: "Press it again with **SOLO** held to unsolo.",
        focus: ["solo"],
        when: (e, s) => e.name === "solo" && s.solo.size === 0,
      },
      {
        text: "Press **SWING** and turn the encoder up to **30% or more**. The hats start to shuffle.",
        focus: ["swing", "encoder"],
        when: (e, s) => e.name === "swing" && s.swing >= 30,
      },
      {
        text: "Press **VOLUME** and turn the encoder to change the master level.",
        focus: ["volume", "encoder"],
        when: (e) => e.name === "volume",
      },
    ],
  },
  {
    id: "perform",
    title: "Performance tricks",
    blurb: "Note Repeat, the touch strip, Keyboard and Chords.",
    steps: [
      {
        text: "Hold **NOTE REPEAT** (latch it with a click, or hold N), then hold **pad 5** for a hi-hat roll.",
        focus: ["noteRepeat", "pad5"],
        when: (e) => e.name === "repeatHit",
        count: 4,
      },
      {
        text: "With NOTE REPEAT still held, slide along the **touch strip** to change the repeat rate.",
        focus: ["strip"],
        when: (e) => e.name === "repeatRate",
      },
      {
        text: "Release NOTE REPEAT. Press **MOD**, then drag the **touch strip** to sweep a filter over the beat.",
        focus: ["mod", "strip"],
        when: (e, s) => e.name === "strip" && s.stripMode === "mod",
      },
      {
        text: "Select **Sub Bass** (SELECT + pad 13) and press **KEYBOARD**. The pads now play that Sound chromatically.",
        focus: ["select", "pad13", "keyboard"],
        when: (e, s) => e.name === "modeChange" && s.padMode === "keyboard",
      },
      {
        text: "Play a little bass line on the pads.",
        focus: [],
        when: (e) => e.name === "padHit",
        count: 6,
      },
      {
        text: "Turn on **CHORDS**: each pad now plays a full chord. For a classic sound, select the Stab first (SELECT + pad 15).",
        focus: ["chords"],
        when: (e, s) => e.name === "chords" && s.chords,
      },
      {
        text: "Use **PITCH** and the touch strip to bend notes as you play them. That's the end of the course. Try the Quiz next!",
        focus: ["pitch", "strip"],
        when: (e, s) => e.name === "strip" && s.stripMode === "pitch",
      },
    ],
  },
];
