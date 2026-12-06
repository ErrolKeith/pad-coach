import { CONTROLS, SHIFT_PADS, SOUNDS, PAD_KEYS, BUTTON_KEYS } from "./data";
import { audio, trigger, click, setMasterVolume, setFilter } from "./audio";
import { LESSONS } from "./lessons";
import { Midi, ENCODER_PUSH, type EncoderMode } from "./midi";
import { pushEntry, undo as undoHistory, redo as redoHistory } from "./history";
import { singleTimer, stripTouch } from "./timers";
import { load, save, isNumber, isRecordOf, isBoolean } from "./storage";
import { registerSW } from "virtual:pwa-register";
import type {
  ActionEvent,
  Control,
  Kit,
  NoteEvent,
  PadMode,
  Rate,
  State,
} from "./types";

const $ = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
): T | null => root.querySelector<T>(sel);
const $$ = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
): T[] => [...root.querySelectorAll<T>(sel)];
const req = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Element not found: ${sel}`);
  return el;
};
const clamp = (v: number, a: number, b: number): number =>
  Math.max(a, Math.min(b, v));
const md = (s: string): string => s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const ESC: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
const esc = (s: unknown): string =>
  String(s).replace(/[&<>"]/g, (c) => ESC[c] ?? c);

const TICKS = 64; // 64th-note resolution, one bar
const HOLDABLE = new Set<string>([
  "shift",
  "erase",
  "select",
  "mute",
  "solo",
  "noteRepeat",
  "group",
  "duplicate",
  "events",
  "variation",
  "scene",
  "pattern",
  "auto",
]);
const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];
const KITS: Kit[] = [
  { name: "Trainer Kit", pitch: 0 },
  { name: "Boom Bap Kit", pitch: -2 },
  { name: "Trap Kit", pitch: -4 },
  { name: "House Kit", pitch: 1 },
  { name: "Lo-Fi Kit", pitch: -3 },
  { name: "Techno Kit", pitch: 2 },
];
const RATES: Rate[] = [
  { t: 16, n: "1/4" },
  { t: 8, n: "1/8" },
  { t: 4, n: "1/16" },
  { t: 2, n: "1/32" },
];

// ------------------------------------------------------------------ state
const S: State = {
  playing: false,
  rec: false,
  metro: false,
  replace: false,
  loop: true,
  countIn: 0,
  tempo: 120,
  swing: 0,
  volume: 80,
  kit: 0,
  encMode: null,
  padMode: "pad",
  chords: false,
  fixedVel: false,
  stripMode: "pitch",
  stripVal: 0,
  bend: 0,
  filter: 1,
  octave: 0,
  selected: 0,
  held: new Set<string>(),
  latched: new Set<string>(),
  heldPads: new Map<number, number>(),
  muted: Array<boolean>(16).fill(false),
  solo: new Set<number>(),
  patterns: Array.from({ length: 16 }, (): NoteEvent[] => []),
  pat: 0,
  undo: [],
  redo: [],
  clipboard: null,
  take: 0,
  recTake: null,
  repeatRate: 4,
  browser: null,
  dupSource: null,
  playhead: -1,
  msg: null,
  msgUntil: 0,
};
const events = (): NoteEvent[] => S.patterns[S.pat];
const held = (id: string): boolean => S.held.has(id);

// action bus (lessons + quiz listen here)
const listeners: Array<(e: ActionEvent) => void> = [];
function act(name: string, data: Partial<ActionEvent> = {}): void {
  const e: ActionEvent = { name, ...data };
  listeners.forEach((f) => f(e));
}

function msg(l1: string, l2 = "", ms = 1800): void {
  S.msg = { l1, l2 };
  S.msgUntil = performance.now() + ms;
  renderScreen();
  setTimeout(renderScreen, ms + 20);
}

// ------------------------------------------------------------------ device markup
function hw(id: string, cls = ""): string {
  const c = CONTROLS[id];
  const sub = c.shift ? `<span class="sub">${c.shift}</span>` : "";
  const extra = ["play", "rec"].includes(id) ? " " + id : "";
  return `<button class="hw ${cls}${extra}" data-id="${id}" aria-label="${esc(c.name || c.label)}"><span>${c.label}</span>${sub}</button>`;
}
function buildDevice(): void {
  const padOrder = [12, 13, 14, 15, 8, 9, 10, 11, 4, 5, 6, 7, 0, 1, 2, 3];
  req("#device").innerHTML = `
    <div class="topbar">
      <div class="cluster">
        <div class="row">${hw("maschine", "sm")}${hw("star", "sm")}${hw("search", "sm")}</div>
        <div class="row">${hw("left", "sm")}${hw("right", "sm")}</div>
      </div>
      <div class="screen" id="screen"><div class="st"></div><div class="l1"></div><div class="l2"></div></div>
      <div class="enc-wrap">
        <div class="cluster">${hw("volume", "sm")}${hw("swing", "sm")}${hw("tempo", "sm")}</div>
        <div class="encoder" data-id="encoder" role="slider" aria-label="Encoder" tabindex="0"></div>
        <div class="cluster">${hw("plugin", "sm")}${hw("sampling", "sm")}</div>
      </div>
    </div>
    <div class="leftcol">
      <div class="row">${hw("pitch")}${hw("mod")}${hw("perform")}${hw("notes")}</div>
      <div class="strip" data-id="strip"><div class="ledrow">${"<i></i>".repeat(16)}</div></div>
      <div class="row">${hw("group")}${hw("auto")}${hw("lock")}${hw("noteRepeat", "tall")}</div>
      <div class="cluster" style="grid-template-columns:repeat(4,auto)">
        ${["restart", "erase", "tap", "follow", "play", "rec", "stop", "shift"].map((id) => hw(id, "transport")).join("")}
      </div>
    </div>
    <div class="rightcol">
      <div class="row" style="justify-content:flex-end">${["fixedVel", "padMode", "keyboard", "chords", "step"].map((id) => hw(id)).join("")}</div>
      <div class="padzone">
        <div class="sidecol">${["scene", "pattern", "events", "variation", "duplicate", "select", "solo", "mute"].map((id) => hw(id, "sm")).join("")}</div>
        <div class="pads">${padOrder.map((i) => `<div class="pad" data-id="pad${i + 1}" data-pad="${i}"><span class="over"></span><span class="nm"></span><span class="num">${i + 1}</span></div>`).join("")}</div>
      </div>
    </div>`;
}

// ------------------------------------------------------------------ input entry points
function press(id: string, vel = 0.85): void {
  audio();
  ensureClock();
  if (id.startsWith("pad")) padDown(Number(id.slice(3)) - 1, vel);
  else if (id === "encoder") encoderPush();
  else buttonDown(id);
}
function release(id: string): void {
  if (id.startsWith("pad")) padUp(Number(id.slice(3)) - 1);
  else buttonUp(id);
}
function consumeShift(): void {
  if (S.latched.has("shift")) {
    S.latched.delete("shift");
    buttonUp("shift");
  }
}

// ------------------------------------------------------------------ buttons
function buttonDown(id: string): void {
  S.held.add(id);
  showInfo(id);
  act("press", { id });
  const shift = held("shift") && id !== "shift";
  const c = CONTROLS[id];
  switch (id) {
    case "shift":
      act("shiftOn");
      break;
    case "play":
      togglePlay();
      break;
    case "stop":
      stop();
      break;
    case "restart":
      if (shift) {
        S.loop = !S.loop;
        msg("LOOP " + (S.loop ? "ON" : "OFF"), "SHIFT + RESTART");
      } else {
        restart();
      }
      break;
    case "rec":
      if (shift) countIn();
      else toggleRec();
      break;
    case "tap":
      if (shift) {
        S.metro = !S.metro;
        act("metro");
        msg("METRONOME " + (S.metro ? "ON" : "OFF"), "SHIFT + TAP");
      } else tapTempo();
      break;
    case "erase":
      if (shift) {
        S.replace = !S.replace;
        msg(
          "REPLACE " + (S.replace ? "ON" : "OFF"),
          "Recording overwrites the selected Sound",
        );
      } else msg("ERASE", "Hold + press a pad to erase its notes");
      break;
    case "follow":
      msg(
        shift ? "GRID: 1/16" : "FOLLOW",
        shift
          ? "Quantize grid (trainer uses 1/16)"
          : "Software view follows the playhead",
      );
      break;
    case "noteRepeat":
      msg(
        shift
          ? "ARP"
          : "NOTE REPEAT " + (RATES.find((r) => r.t === S.repeatRate)?.n ?? ""),
        "Hold pads to repeat · strip sets rate",
      );
      break;
    case "volume":
    case "swing":
    case "tempo":
      S.encMode = S.encMode === id ? null : id;
      act("encMode");
      if (S.browser) S.browser = null;
      break;
    case "fixedVel":
      if (shift)
        msg(
          "16 VELOCITIES",
          "Pads play the selected Sound at 16 levels (not simulated)",
        );
      else {
        S.fixedVel = !S.fixedVel;
        act("fixedVel");
        msg("FIXED VEL " + (S.fixedVel ? "ON" : "OFF"));
      }
      break;
    case "padMode":
      setMode("pad");
      break;
    case "keyboard":
      setMode(S.padMode === "keyboard" ? "pad" : "keyboard");
      break;
    case "step":
      setMode(S.padMode === "step" ? "pad" : "step");
      break;
    case "chords":
      S.chords = !S.chords;
      if (S.chords && S.padMode !== "keyboard") setMode("keyboard");
      act("chords");
      msg(
        "CHORDS " + (S.chords ? "ON" : "OFF"),
        "Each pad plays a major triad",
      );
      break;
    case "pitch":
    case "mod":
    case "perform":
    case "notes":
      S.stripMode = id;
      act("stripMode");
      msg("TOUCH STRIP: " + c.label, c.desc.split(".")[0]);
      break;
    case "search":
      S.browser = S.browser ? null : { idx: S.kit };
      if (S.browser) S.encMode = null;
      act("browser");
      break;
    case "star":
      msg(
        "★ FAVORITE",
        S.browser
          ? KITS[S.browser.idx].name + " tagged"
          : "Open the Browser (SEARCH) first",
      );
      break;
    case "left":
    case "right": {
      const d = id === "left" ? -1 : 1;
      if (S.browser) {
        S.browser.idx = clamp(S.browser.idx + d, 0, KITS.length - 1);
        act("encoderTurn");
      } else if (S.padMode === "keyboard") {
        S.octave = clamp(S.octave + d, -2, 2);
        msg(
          "OCTAVE " + (S.octave > 0 ? "+" : "") + S.octave,
          "Arrows change octave in Keyboard mode (trainer)",
        );
      } else
        msg(
          id === "left" ? "◀ PAGE" : "PAGE ▶",
          "Moves between pages / parameters",
        );
      break;
    }
    case "maschine":
      msg(
        shift ? "MIDI MODE" : "MASCHINE",
        shift
          ? "On hardware: switches to MIDI mode"
          : "Controller focus: Maschine software",
      );
      break;
    case "plugin":
      msg("PLUG-IN", SOUNDS[S.selected].name + " · turn encoder for params");
      break;
    case "sampling":
      msg(
        "SAMPLING",
        "Record audio into " + SOUNDS[S.selected].name + " (not simulated)",
      );
      break;
    case "lock":
      msg("LOCK", "Snapshot of current parameters saved");
      break;
    case "duplicate":
      S.dupSource = null;
      msg(
        shift ? "DOUBLE" : "DUPLICATE",
        shift
          ? "Doubles Pattern length (not simulated)"
          : "Press source pad, then target pad",
      );
      break;
    default:
      if (HOLDABLE.has(id)) msg(c.label, "Hold + press a pad");
  }
  if (shift && c.shift) consumeShift();
  renderAll();
}
function buttonUp(id: string): void {
  if (!S.held.has(id)) return;
  S.held.delete(id);
  S.latched.delete(id);
  if (id === "duplicate") S.dupSource = null;
  if (id === "erase") eraseTake = null;
  renderAll();
}

function setMode(m: PadMode): void {
  S.padMode = m;
  if (m !== "keyboard") S.chords = false;
  act("modeChange");
  msg(
    { pad: "PAD MODE", keyboard: "KEYBOARD", step: "STEP" }[m],
    {
      pad: "16 Sounds on 16 pads",
      keyboard: SOUNDS[S.selected].name + " chromatic",
      step: "Steps for " + SOUNDS[S.selected].name,
    }[m],
  );
}

// ------------------------------------------------------------------ pads
function padDown(i: number, vel: number): void {
  if (S.fixedVel) vel = 1;
  S.heldPads.set(i, vel);
  showInfo("pad" + (i + 1));
  act("press", { id: "pad" + (i + 1) });

  if (held("shift")) {
    shiftPad(i + 1);
    consumeShift();
    return renderAll();
  }
  if (held("select")) {
    S.selected = i;
    act("selectSound", { pad: i });
    msg("SELECTED", SOUNDS[i].name);
    return renderAll();
  }
  if (held("mute")) {
    S.muted[i] = !S.muted[i];
    act("mute", { pad: i, muted: S.muted[i] });
    msg(S.muted[i] ? "MUTED" : "UNMUTED", SOUNDS[i].name);
    return renderAll();
  }
  if (held("solo")) {
    if (S.solo.has(i)) S.solo.delete(i);
    else S.solo.add(i);
    act("solo", { pad: i });
    msg(
      S.solo.size ? "SOLO" : "SOLO OFF",
      [...S.solo].map((p) => SOUNDS[p].name).join(", "),
    );
    return renderAll();
  }
  if (held("erase")) {
    if (!S.playing) {
      pushUndo();
      S.patterns[S.pat] = events().filter((e) => e.pad !== i);
      msg("ERASED", SOUNDS[i].name);
    } else
      msg(
        "ERASING…",
        "Notes of " + SOUNDS[i].name + " are erased as they pass",
      );
    act("erase", { pad: i });
    return renderAll();
  }
  if (held("group")) {
    msg(
      i < 8 ? "GROUP " + "ABCDEFGH"[i] : "GROUP",
      i < 8
        ? "Groups hold 16 Sounds each (trainer has one)"
        : "Groups A–H are on pads 1–8 here",
    );
    return renderAll();
  }
  if (held("pattern")) {
    S.pat = i;
    act("pattern", { pad: i });
    msg(
      "PATTERN " + (i + 1),
      events().length ? events().length + " notes" : "Empty, ready to record",
    );
    return renderAll();
  }
  if (held("scene")) {
    msg("SCENE " + (i + 1), "Scenes combine Patterns into song sections");
    return renderAll();
  }
  if (held("events")) {
    S.selected = i;
    msg(
      "EVENTS",
      events().filter((e) => e.pad === i).length +
        " notes of " +
        SOUNDS[i].name +
        " selected",
    );
    return renderAll();
  }
  if (held("variation")) {
    pushUndo();
    events().forEach((e) => {
      if (e.pad === i)
        e.vel = clamp(e.vel + (Math.random() - 0.5) * 0.5, 0.25, 1);
    });
    msg("VARIATION", "Humanised velocities of " + SOUNDS[i].name);
    return renderAll();
  }
  if (held("duplicate")) {
    if (S.dupSource === null) {
      S.dupSource = i;
      msg("DUPLICATE", "Source: " + SOUNDS[i].name + ", now press target");
    } else {
      pushUndo();
      const src = S.dupSource;
      S.patterns[S.pat] = events()
        .filter((e) => e.pad !== i)
        .concat(
          events()
            .filter((e) => e.pad === src)
            .map((e) => ({ ...e, pad: i })),
        );
      msg("DUPLICATED", SOUNDS[src].name + " → " + SOUNDS[i].name);
      S.dupSource = null;
    }
    return renderAll();
  }
  if (S.padMode === "step") {
    toggleStep(i);
    return renderAll();
  }

  playPad(i, vel);
  if (S.playing && S.rec) recordNote(i, vel);
  renderAll();
}
function padUp(i: number): void {
  S.heldPads.delete(i);
}

function padSound(i: number): { sound: number; semis: number } {
  if (S.padMode === "keyboard")
    return { sound: S.selected, semis: i + S.octave * 12 };
  return { sound: i, semis: 0 };
}
function soundGain(p: number): number {
  return S.muted[p] || (S.solo.size && !S.solo.has(p)) ? 0 : 1;
}
function voice(sound: number, semis: number, vel: number, time?: number): void {
  const notes = S.padMode === "keyboard" && S.chords ? [0, 4, 7] : [0];
  const kitShift = sound < 12 ? KITS[S.kit].pitch : 0;
  notes.forEach((n) =>
    trigger(SOUNDS[sound].type, {
      time,
      vel: vel * (notes.length > 1 ? 0.6 : 1),
      semis: semis + n + S.bend + kitShift,
    }),
  );
}
function playPad(i: number, vel: number, time?: number): void {
  const { sound, semis } = padSound(i);
  if (S.padMode === "pad") S.selected = i;
  voice(sound, semis, vel, time);
  flashPad(i, time);
  act("padHit", { pad: i, sound, semis });
}

// ------------------------------------------------------------------ editing
function pushUndo(tag: number | null = null): void {
  pushEntry(S.undo, { snap: JSON.stringify(S.patterns), tag });
  S.redo = [];
}
function restoreSnap(snap: string): void {
  S.patterns = JSON.parse(snap) as NoteEvent[][];
}
function undo(step: boolean): void {
  const snap = undoHistory(S, JSON.stringify(S.patterns), step);
  const title = step ? "STEP UNDO" : "UNDO";
  if (snap === undefined) {
    msg(title, "Nothing to undo");
    return;
  }
  restoreSnap(snap);
  act(step ? "stepUndo" : "undo");
  msg(
    title,
    step ? "Removed the last single change" : "Removed the last action / take",
  );
}
function redo(step: boolean): void {
  const snap = redoHistory(S, JSON.stringify(S.patterns), step);
  const title = step ? "STEP REDO" : "REDO";
  if (snap === undefined) {
    msg(title, "Nothing to redo");
    return;
  }
  restoreSnap(snap);
  act(step ? "stepRedo" : "redo");
  msg(
    title,
    step
      ? "Restored the next single change"
      : "Restored the last undone action / take",
  );
}
function toggleStep(i: number): void {
  const evs = events(),
    t = i * 4;
  const hits = evs.filter(
    (e) => e.pad === S.selected && e.tick >= t - 2 && e.tick <= t + 1,
  );
  pushUndo();
  if (hits.length) S.patterns[S.pat] = evs.filter((e) => !hits.includes(e));
  else {
    evs.push({ pad: S.selected, tick: t, vel: 0.9, semis: 0 });
    voice(S.selected, 0, 0.8);
  }
  act("stepToggle", { step: i, on: !hits.length });
}
function recordNote(pad: number, vel: number): void {
  const { sound, semis } = padSound(pad);
  if (S.recTake === null) S.recTake = ++S.take;
  pushUndo(S.recTake);
  const tick = Math.round(currentPos()) % TICKS;
  if (S.replace)
    S.patterns[S.pat] = events().filter(
      (e) => !(e.pad === sound && Math.abs(e.tick - tick) < 2),
    );
  pushNotes(sound, tick, vel, semis, audio().currentTime);
  act("recorded", { pad: sound, tick });
}
// Record what was heard: in Chords mode that is a triad at reduced level (see voice()).
function pushNotes(
  pad: number,
  tick: number,
  vel: number,
  semis: number,
  recAt: number,
): void {
  const chord = S.padMode === "keyboard" && S.chords ? [0, 4, 7] : [0];
  for (const n of chord)
    events().push({
      pad,
      tick,
      vel: vel * (chord.length > 1 ? 0.6 : 1),
      semis: semis + n,
      recAt,
    });
}
function shiftPad(n: number): void {
  const f = SHIFT_PADS[n];
  const sel = S.selected,
    name = SOUNDS[sel].name;
  const mine = (): NoteEvent[] => events().filter((e) => e.pad === sel);
  switch (n) {
    case 1:
      return undo(false);
    case 2:
      return redo(false);
    case 3:
      return undo(true);
    case 4:
      return redo(true);
    case 5:
    case 6:
      pushUndo();
      mine().forEach((e) => {
        const g = Math.round(e.tick / 4) * 4;
        e.tick = (n === 5 ? g : Math.round((e.tick + g) / 2)) % TICKS;
      });
      act(n === 5 ? "quantize" : "quantize50");
      return msg(f.name.toUpperCase(), name + ": notes moved to the 1/16 grid");
    case 7:
    case 8:
      pushUndo();
      mine().forEach((e) => {
        e.tick = (e.tick + (n === 7 ? -1 : 1) + TICKS) % TICKS;
      });
      act("nudge");
      return msg(f.name.toUpperCase(), name + " moved by 1/64");
    case 9:
      pushUndo();
      S.patterns[S.pat] = events().filter((e) => e.pad !== sel);
      act("clear");
      return msg("CLEAR", name + " notes removed");
    case 10:
      act("clearAuto");
      return msg("CLEAR AUTO", "No automation in the trainer");
    case 11:
      S.clipboard = mine().map((e) => ({ ...e }));
      act("copy");
      return msg("COPY", S.clipboard.length + " notes of " + name);
    case 12: {
      if (!S.clipboard) {
        msg("PASTE", "Clipboard is empty");
        return;
      }
      pushUndo();
      S.clipboard.forEach((e) => events().push({ ...e, pad: sel }));
      act("paste");
      return msg("PASTE", "Pasted onto " + name);
    }
    default: {
      const d = ({ 13: -1, 14: 1, 15: -12, 16: 12 } as Record<number, number>)[
        n
      ];
      pushUndo();
      mine().forEach((e) => {
        e.semis += d;
      });
      act("transpose");
      return msg(f.name.toUpperCase(), name + " transposed");
    }
  }
}

// ------------------------------------------------------------------ transport + clock
let clock: ReturnType<typeof setInterval> | null = null;
let eraseTake: number | null = null; // undo group for the current ERASE-while-playing hold
let nextTime = 0,
  tick = 0;
let recent: Array<{ time: number; tick: number }> = [];
const tickDur = (): number => 60 / S.tempo / 16;
function ensureClock(): void {
  if (clock) return;
  nextTime = audio().currentTime + 0.05;
  clock = setInterval(schedule, 20);
}
// Nothing needs the clock while stopped unless note repeat is sounding; stop it to save
// battery. Every input path calls ensureClock(), which restarts it.
const clockNeeded = (): boolean =>
  S.playing || S.countIn > 0 || (held("noteRepeat") && S.heldPads.size > 0);
function schedule(): void {
  if (!clockNeeded()) {
    if (clock) clearInterval(clock);
    clock = null;
    return;
  }
  const c = audio();
  if (nextTime < c.currentTime - 0.2) nextTime = c.currentTime + 0.02; // tab was asleep
  while (nextTime < c.currentTime + 0.1) {
    playTick(tick, nextTime);
    recent.push({ time: nextTime, tick });
    if (recent.length > 40) recent.shift();
    nextTime += tickDur();
    tick = (tick + 1) % TICKS;
  }
}
function currentPos(): number {
  const now = audio().currentTime;
  let r = recent[0];
  for (const x of recent) if (x.time <= now) r = x;
  if (!r) return 0;
  return (((r.tick + (now - r.time) / tickDur()) % TICKS) + TICKS) % TICKS;
}
const swingOffset = (t: number): number =>
  Math.floor(t / 4) % 2 === 1 ? (S.swing / 100) * tickDur() * 2 : 0;
function atTime(time: number, fn: () => void): void {
  setTimeout(fn, Math.max(0, (time - audio().currentTime) * 1000));
}

function playTick(t: number, time: number): void {
  if (S.countIn > 0) {
    if (t % 16 === 0) {
      click(time, t === 0);
      atTime(time, () => msg("COUNT IN", "●".repeat(t / 16 + 1), 400));
    }
    if (--S.countIn === 0) {
      S.playing = true;
      S.rec = true;
      S.recTake = null;
      atTime(time + tickDur(), () => {
        act("play");
        act("recOn");
        renderAll();
      });
    }
    return;
  }
  if (S.playing) {
    if (t % 16 === 0 && S.metro) click(time, t === 0);
    const erasing = held("erase")
      ? [...S.heldPads.keys()].map((p) => padSound(p).sound)
      : [];
    let evs = events();
    if (erasing.length) {
      const kept = evs.filter(
        (e) => !(e.tick === t && erasing.includes(e.pad)),
      );
      if (kept.length !== evs.length) {
        // One undo group per ERASE hold, so a single Undo restores everything it removed.
        if (eraseTake === null) eraseTake = ++S.take;
        pushUndo(eraseTake);
        S.patterns[S.pat] = evs = kept;
        atTime(time, renderAll);
      }
    }
    for (const e of evs) {
      if (e.tick !== t) continue;
      if (e.recAt !== undefined) {
        const fresh = time - e.recAt < tickDur() * 3;
        delete e.recAt;
        if (fresh) continue;
      }
      const g = soundGain(e.pad);
      if (!g) continue;
      const kitShift = e.pad < 12 ? KITS[S.kit].pitch : 0;
      trigger(SOUNDS[e.pad].type, {
        time: time + swingOffset(t),
        vel: e.vel,
        semis: e.semis + kitShift,
      });
      if (S.padMode === "pad") flashPad(e.pad, time + swingOffset(t));
    }
    if (t % 4 === 0)
      atTime(time, () => {
        S.playhead = t;
        renderPads();
        renderScreen();
      });
  }
  // Note repeat runs from the clock even when stopped.
  if (
    held("noteRepeat") &&
    S.heldPads.size &&
    t % S.repeatRate === 0 &&
    S.padMode !== "step"
  ) {
    for (const [p, vel] of S.heldPads) {
      const tm = time + swingOffset(t);
      const { sound, semis } = padSound(p);
      voice(sound, semis, vel, tm);
      flashPad(p, tm);
      if (S.playing && S.rec) {
        if (S.recTake === null) S.recTake = ++S.take;
        pushUndo(S.recTake);
        pushNotes(sound, t, vel, semis, time - 1);
      }
      atTime(tm, () => act("repeatHit", { pad: p }));
    }
  }
}
function togglePlay(): void {
  if (S.playing || S.countIn) {
    S.playing = false;
    S.countIn = 0;
    if (S.rec) {
      S.rec = false;
      S.recTake = null;
      act("recOff");
    }
    act("pause");
    msg("PAUSED");
  } else {
    startFromTop();
    S.playing = true;
    act("play");
  }
}
function startFromTop(): void {
  tick = 0;
  recent = [];
  nextTime = audio().currentTime + 0.05;
}
function stop(): void {
  const wasPlaying = S.playing;
  S.playing = false;
  S.countIn = 0;
  if (S.rec) {
    S.rec = false;
    S.recTake = null;
    act("recOff");
  }
  S.playhead = -1;
  tick = 0;
  act("stop");
  msg(
    "STOPPED",
    wasPlaying ? "Press PLAY to start again" : "Back to the start",
  );
}
function restart(): void {
  startFromTop();
  if (!S.playing) {
    S.playing = true;
    act("play");
  }
  act("restart");
  msg("RESTART", "From the top of the Pattern", 800);
}
function toggleRec(): void {
  S.rec = !S.rec;
  S.recTake = null;
  act(S.rec ? "recOn" : "recOff");
  if (S.rec && !S.playing) msg("REC ARMED", "Press PLAY to start recording");
  else
    msg(
      S.rec ? "RECORDING" : "REC OFF",
      S.rec
        ? "Play the pads"
        : events().length + " notes in Pattern " + (S.pat + 1),
    );
}
function countIn(): void {
  if (S.playing) {
    toggleRec();
    return;
  }
  startFromTop();
  S.countIn = 64;
  act("countIn");
  msg("COUNT IN", "1 bar…");
}
let taps: number[] = [];
function tapTempo(): void {
  const now = performance.now();
  if (taps.length && now - taps.at(-1)! > 2000) taps = [];
  taps.push(now);
  if (taps.length > 5) taps = taps.slice(-5);
  if (taps.length >= 3) {
    const iv = taps.slice(-5);
    const avg = (iv.at(-1)! - iv[0]) / (iv.length - 1);
    S.tempo = clamp(Math.round(600000 / avg) / 10, 40, 240);
    msg("TAP TEMPO", S.tempo.toFixed(1) + " BPM", 1200);
    act("tempo");
    if (taps.length >= 4) act("tapTempo");
  } else msg("TAP", "Keep tapping…", 1000);
}

// ------------------------------------------------------------------ encoder + strip
let encAngle = 0;
function encoderTurn(d: number): void {
  audio();
  const fine = held("shift");
  act("press", { id: "encoder" });
  showInfo("encoder");
  const enc = req(".encoder");
  encAngle += d * 15;
  enc.style.transform = `rotate(${encAngle}deg)`;
  if (S.browser) {
    S.browser.idx = clamp(S.browser.idx + d, 0, KITS.length - 1);
  } else if (S.encMode === "tempo") {
    S.tempo = clamp(
      Math.round((S.tempo + d * (fine ? 0.1 : 1)) * 10) / 10,
      40,
      240,
    );
    act("tempo");
  } else if (S.encMode === "swing") {
    S.swing = clamp(S.swing + d, 0, 100);
    act("swing");
  } else if (S.encMode === "volume") {
    S.volume = clamp(S.volume + d, 0, 100);
    setMasterVolume(S.volume / 100);
    act("volume");
  } else msg("ENCODER", "Press VOLUME, SWING or TEMPO (or SEARCH) first");
  act("encoderTurn");
  renderAll();
}
function encoderPush(): void {
  showInfo("encoder");
  act("press", { id: "encoder" });
  const enc = req(".encoder");
  enc.classList.add("pushed");
  setTimeout(() => enc.classList.remove("pushed"), 120);
  if (S.browser) {
    S.kit = S.browser.idx;
    S.browser = null;
    msg("LOADED", KITS[S.kit].name);
  } else msg("ENCODER PUSH", "Confirms / loads the highlighted item");
  act("encoderPush");
  renderAll();
}
let lastZone = -1;
function stripInput(v: number, touching: "start" | boolean): void {
  audio();
  ensureClock();
  S.stripVal = v;
  if (touching === "start") {
    act("press", { id: "strip" });
    showInfo("strip");
  }
  if (held("noteRepeat")) {
    const r = RATES[clamp(Math.floor(v * 4), 0, 3)];
    if (r.t !== S.repeatRate) {
      S.repeatRate = r.t;
      msg("REPEAT RATE", r.n, 900);
    }
    act("repeatRate");
  } else if (S.stripMode === "pitch") {
    S.bend = touching === false ? 0 : Math.round((v - 0.5) * 24);
    if (touching !== false)
      msg("PITCH", (S.bend > 0 ? "+" : "") + S.bend + " semitones", 600);
  } else if (S.stripMode === "mod") {
    S.filter = v;
    setFilter(v);
    msg("MOD → FILTER", Math.round(v * 100) + "%", 600);
  } else if (S.stripMode === "perform") {
    setFilter(touching === false ? S.filter : v);
    if (touching !== false)
      msg("PERFORM FX", "Filter sweep (springs back)", 600);
  } else if (S.stripMode === "notes" && touching !== false) {
    const z = clamp(Math.floor(v * 8), 0, 7);
    if (z !== lastZone) {
      lastZone = z;
      voice(S.selected, [0, 2, 4, 7, 9, 12, 14, 16][z], 0.7);
    }
  }
  if (touching === false) lastZone = -1;
  if (touching !== false) act("strip");
  renderStrip();
}

// ------------------------------------------------------------------ rendering
function flashPad(i: number, time?: number): void {
  const el = $(`.pad[data-pad="${i}"]`);
  if (!el) return;
  const go = (): void => {
    el.classList.add("hit");
    setTimeout(() => el.classList.remove("hit"), 90);
  };
  if (time) atTime(time, go);
  else go();
}
function renderPads(): void {
  const shift = held("shift");
  for (const el of $$(".pad")) {
    const i = Number(el.dataset.pad);
    let color: string,
      glow: number,
      name: string,
      over = "";
    if (S.padMode === "step") {
      color = SOUNDS[S.selected].color;
      const on = events().some(
        (e) =>
          e.pad === S.selected && e.tick >= i * 4 - 2 && e.tick <= i * 4 + 1,
      );
      glow = on ? 0.75 : 0.07;
      name = "Step " + (i + 1);
    } else if (S.padMode === "keyboard") {
      color = SOUNDS[S.selected].color;
      const n = i + S.octave * 12;
      glow = ((n % 12) + 12) % 12 === 0 ? 0.45 : 0.15;
      name = NOTE_NAMES[((n % 12) + 12) % 12] + (S.chords ? " maj" : "");
    } else {
      color = SOUNDS[i].color;
      name = SOUNDS[i].name;
      glow =
        S.muted[i] || (S.solo.size && !S.solo.has(i))
          ? 0.03
          : i === S.selected
            ? 0.35
            : 0.16;
    }
    if (shift) over = SHIFT_PADS[i + 1].name;
    else if (held("group") && i < 8) over = "Group " + "ABCDEFGH"[i];
    else if (held("pattern")) {
      over = "Pattern " + (i + 1);
      glow = i === S.pat ? 0.8 : S.patterns[i].length ? 0.35 : 0.05;
    } else if (held("mute")) over = S.muted[i] ? "MUTED" : "";
    else if (held("solo")) over = S.solo.has(i) ? "SOLO" : "";
    else if (held("duplicate") && S.dupSource === i) over = "SOURCE";
    el.style.setProperty("--c", color);
    el.style.setProperty("--glow", String(glow));
    req(".nm", el).textContent = name;
    req(".over", el).textContent = over;
    el.classList.toggle("lit-step", glow > 0.6);
    el.classList.toggle(
      "sel",
      S.padMode !== "step" && S.padMode !== "keyboard" && i === S.selected,
    );
    el.classList.toggle(
      "ph",
      S.padMode === "step" &&
        S.playing &&
        S.playhead >= 0 &&
        Math.floor(S.playhead / 4) === i,
    );
  }
}
function renderButtons(): void {
  const lit: Record<string, boolean> = {
    play: S.playing,
    rec: S.rec || S.countIn > 0,
    tempo: S.encMode === "tempo",
    swing: S.encMode === "swing",
    volume: S.encMode === "volume",
    fixedVel: S.fixedVel,
    padMode: S.padMode === "pad",
    keyboard: S.padMode === "keyboard",
    step: S.padMode === "step",
    chords: S.chords,
    pitch: S.stripMode === "pitch",
    mod: S.stripMode === "mod",
    perform: S.stripMode === "perform",
    notes: S.stripMode === "notes",
    search: !!S.browser,
    tap: S.metro,
  };
  const dim: Record<string, boolean> = {
    mute: S.muted.some(Boolean),
    solo: S.solo.size > 0,
    restart: S.loop,
    erase: S.replace,
  };
  for (const el of $$(".hw")) {
    const id = el.dataset.id;
    if (!id) continue;
    el.classList.toggle("lit", !!lit[id] || held(id));
    el.classList.toggle("dim-lit", !!dim[id] && !held(id));
    el.classList.toggle("held", held(id));
  }
}
function renderScreen(): void {
  const sc = $("#screen");
  if (!sc) return;
  let l1: string, l2: string;
  if (S.msg && performance.now() < S.msgUntil) ({ l1, l2 } = S.msg);
  else if (S.browser) {
    l1 = "🔍 " + KITS[S.browser.idx].name;
    l2 = `Browser ${S.browser.idx + 1}/${KITS.length} · turn, push to load`;
  } else if (S.encMode === "tempo") {
    l1 = S.tempo.toFixed(1) + " BPM";
    l2 = "TEMPO · turn encoder (SHIFT = fine)";
  } else if (S.encMode === "swing") {
    l1 = "SWING " + S.swing + "%";
    l2 = "Delays every 2nd 16th note";
  } else if (S.encMode === "volume") {
    l1 = "VOLUME " + S.volume + "%";
    l2 = "Master level";
  } else {
    l1 = SOUNDS[S.selected].name;
    l2 = `${KITS[S.kit].name} · Pat ${S.pat + 1} · ${{ pad: "Pad", keyboard: "Keyboard", step: "Step" }[S.padMode]} · ${S.tempo.toFixed(0)} BPM`;
  }
  const beat =
    S.playing && S.playhead >= 0
      ? `1.${Math.floor(S.playhead / 16) + 1}.${Math.floor((S.playhead % 16) / 4) + 1}`
      : "1.1.1";
  req(".st", sc).innerHTML =
    `<span class="${S.playing ? "on" : ""}">▶ PLAY</span><span class="rec ${S.rec ? "on" : ""}">● REC</span><span class="${S.metro ? "on" : ""}">♩ METRO</span><span>${beat}</span><span class="${held("shift") ? "on" : ""}">SHIFT</span>`;
  req(".l1", sc).textContent = l1;
  req(".l2", sc).textContent = l2;
}
function renderStrip(): void {
  const n = Math.round(S.stripVal * 15);
  $$(".strip .ledrow i").forEach((el, k) => {
    const on =
      S.stripMode === "pitch" && !held("noteRepeat")
        ? S.bend !== 0 && (S.bend > 0 ? k >= 8 && k <= n : k <= 7 && k >= n)
        : k <= n;
    el.classList.toggle("on", on);
  });
}
function renderAll(): void {
  renderPads();
  renderButtons();
  renderScreen();
  renderStrip();
  applyFocus();
}

function showInfo(id: string): void {
  const box = req("#info");
  if (id.startsWith("pad")) {
    const n = Number(id.slice(3)),
      s = SOUNDS[n - 1],
      sp = SHIFT_PADS[n];
    box.innerHTML = `<h3>Pad ${n} <span class="grp">Pads</span></h3>
      <p>In Pad mode it plays <b>${s.name}</b>. In Keyboard mode it plays the selected Sound at +${n - 1} semitones. In Step mode it is step ${n} of the bar.</p>
      <p class="shiftline"><b>SHIFT + Pad ${n}: ${sp.name}</b>: ${sp.desc}</p>
      <p class="muted">Combine with SELECT, MUTE, SOLO, ERASE, PATTERN, GROUP, DUPLICATE, EVENTS or VARIATION held.</p>`;
    return;
  }
  const c = CONTROLS[id];
  if (!c) return;
  box.innerHTML = `<h3>${esc(c.name || c.label)} <span class="grp">${c.group}</span></h3><p>${esc(c.desc)}</p>${c.shift ? `<p class="shiftline"><b>SHIFT + ${esc(c.label)}: ${esc(c.shift)}</b>. ${esc(c.shiftDesc)}</p>` : ""}`;
}

// ------------------------------------------------------------------ device input wiring
const pointerHeld = new Map<number, string>();
let encDrag: { y: number; moved: boolean } | null = null;
let stripDrag = false;
const stripPos = (e: PointerEvent, el: HTMLElement): number => {
  const r = el.getBoundingClientRect();
  return clamp((e.clientX - r.left) / r.width, 0, 1);
};

function wireDevice(): void {
  const dev = req("#device");
  dev.addEventListener("pointerdown", (e) => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      "[data-id]",
    );
    if (!el) return;
    const id = el.dataset.id;
    if (!id) return;
    e.preventDefault();
    if (id === "encoder") {
      encDrag = { y: e.clientY, moved: false };
      el.setPointerCapture(e.pointerId);
      return;
    }
    if (id === "strip") {
      stripDrag = true;
      el.setPointerCapture(e.pointerId);
      stripInput(stripPos(e, el), "start");
      return;
    }
    if (HOLDABLE.has(id)) {
      if (S.latched.has(id)) {
        S.latched.delete(id);
        release(id);
      } else {
        S.latched.add(id);
        press(id);
      }
      return;
    }
    let vel = 0.85;
    if (id.startsWith("pad")) {
      const r = el.getBoundingClientRect();
      vel = clamp(0.35 + 0.65 * (1 - (e.clientY - r.top) / r.height), 0.2, 1);
    }
    el.setPointerCapture(e.pointerId);
    pointerHeld.set(e.pointerId, id);
    press(id, vel);
  });
  const up = (e: PointerEvent): void => {
    const id = pointerHeld.get(e.pointerId);
    if (id) {
      pointerHeld.delete(e.pointerId);
      release(id);
    }
    if (encDrag) {
      if (!encDrag.moved) press("encoder");
      encDrag = null;
    }
    if (stripDrag) {
      stripDrag = false;
      stripInput(S.stripVal, false);
    }
  };
  dev.addEventListener("pointerup", up);
  dev.addEventListener("pointercancel", up);
  dev.addEventListener("pointermove", (e) => {
    if (encDrag) {
      const d = Math.trunc((encDrag.y - e.clientY) / 8);
      if (d) {
        encDrag.moved = true;
        encDrag.y -= d * 8;
        encoderTurn(Math.sign(d));
      }
    }
    if (stripDrag) stripInput(stripPos(e, req(".strip")), true);
  });
  dev.addEventListener(
    "wheel",
    (e) => {
      if (!(e.target as HTMLElement | null)?.closest(".encoder")) return;
      e.preventDefault();
      encoderTurn(e.deltaY < 0 ? 1 : -1);
    },
    { passive: false },
  );
  dev.addEventListener("pointerover", (e) => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      "[data-id]",
    );
    if (el && !pointerHeld.size && el.dataset.id) showInfo(el.dataset.id);
  });
  dev.addEventListener("contextmenu", (e) => e.preventDefault());
}

function codeFor(k: string): string {
  if (k === " ") return "Space";
  if (k.startsWith("Arrow")) return k;
  if (/^[a-z]$/.test(k)) return "Key" + k.toUpperCase();
  if (/^[0-9]$/.test(k)) return "Digit" + k;
  return k;
}
const CODE_MAP: Record<string, string> = {};
PAD_KEYS.forEach((k, i) => {
  CODE_MAP[codeFor(k)] = "pad" + (i + 1);
});
Object.entries(BUTTON_KEYS).forEach(([k, id]) => {
  if (k !== "Shift") CODE_MAP[codeFor(k)] = id;
});
CODE_MAP.ShiftLeft = CODE_MAP.ShiftRight = "shift";

function wireKeys(): void {
  addEventListener("keydown", (e) => {
    if (
      (e.target as HTMLElement | null)?.closest("input, select, textarea") ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    if (e.code === "Comma" || e.code === "Period") {
      e.preventDefault();
      encoderTurn(e.code === "Period" ? 1 : -1);
      return;
    }
    if (e.code === "Slash") {
      e.preventDefault();
      if (!e.repeat) press("encoder");
      return;
    }
    const id = CODE_MAP[e.code];
    if (!id) return;
    e.preventDefault();
    if (e.repeat) return;
    if (S.latched.has(id)) S.latched.delete(id);
    press(id);
  });
  addEventListener("keyup", (e) => {
    const id = CODE_MAP[e.code];
    if (!id || e.code === "Slash") return;
    release(id);
  });
  addEventListener("blur", () => {
    [...S.held].forEach((id) => {
      if (!S.latched.has(id)) buttonUp(id);
    });
    S.heldPads.clear();
  });
}

// ------------------------------------------------------------------ focus highlight (lessons / explore / quiz)
let focusIds: string[] = [],
  tempFocus: string[] = [];
function applyFocus(): void {
  $$(".focus").forEach((el) => el.classList.remove("focus"));
  for (const id of [...focusIds, ...tempFocus])
    $(`[data-id="${id}"]`)?.classList.add("focus");
}
function flashFocus(ids: string[], ms = 1800): void {
  tempFocus = ids;
  applyFocus();
  setTimeout(() => {
    tempFocus = [];
    applyFocus();
  }, ms);
}

// ------------------------------------------------------------------ lessons tab
const PROG = "padCoach.lessons.v1";
const done: Record<string, boolean> = load(PROG, {}, isRecordOf(isBoolean));
let L: { li: number; si: number; n: number; finished: boolean } | null = null;

function renderLessons(): void {
  const el = req("#tab-lessons");
  if (!L) {
    focusIds = [];
    applyFocus();
    const total = LESSONS.filter((l) => done[l.id]).length;
    el.innerHTML = `<h2>Lessons</h2><p class="muted">${total}/${LESSONS.length} complete. Each lesson waits for you to do the step, on screen or on your real Mikro.</p>
      <div class="progress"><i style="width:${(total / LESSONS.length) * 100}%"></i></div>
      <div class="lesson-list">${LESSONS.map((l, i) => `<button class="lesson-item ${done[l.id] ? "done" : ""}" data-li="${i}"><span class="n">${done[l.id] ? "✓" : i + 1}</span><span><b>${l.title}</b><small>${l.blurb}</small></span></button>`).join("")}</div>
      <p class="muted" style="font-size:12.5px;margin-top:14px">Tip: connect your Mikro in the <b>Controller</b> tab so the lessons react to the real hardware.</p>`;
    $$(".lesson-item", el).forEach(
      (b) => (b.onclick = () => startLesson(Number(b.dataset.li))),
    );
    return;
  }
  const lesson = LESSONS[L.li];
  if (L.finished) {
    focusIds = [];
    applyFocus();
    const next = LESSONS[L.li + 1];
    el.innerHTML = `<h2>${lesson.title}</h2><div class="progress"><i style="width:100%"></i></div>
      <div class="stepbox done">🎉 <b>Lesson complete!</b><br>${lesson.blurb}</div>
      <div class="rowbtns">${next ? `<button class="btn primary" id="nextL">Next: ${next.title}</button>` : `<button class="btn primary" data-goto="quiz" id="toQuiz">Take the quiz</button>`}
      <button class="btn" id="backL">All lessons</button></div>`;
    const cur = L;
    $("#nextL", el)?.addEventListener("click", () => startLesson(cur.li + 1));
    $("#toQuiz", el)?.addEventListener("click", () => showTab("quiz"));
    req("#backL", el).onclick = () => {
      L = null;
      renderLessons();
    };
    return;
  }
  const step = lesson.steps[L.si];
  focusIds = step.focus;
  applyFocus();
  el.innerHTML = `<h2>${lesson.title}</h2><p class="muted">Step ${L.si + 1} of ${lesson.steps.length}</p>
    <div class="progress"><i style="width:${(L.si / lesson.steps.length) * 100}%"></i></div>
    <div class="stepbox">${md(step.text)}${step.count && step.count > 1 ? `<div class="count">${L.n}/${step.count}</div>` : ""}</div>
    ${
      L.si
        ? `<ol class="steps-done">${lesson.steps
            .slice(0, L.si)
            .map((s) => `<li>✓ ${md(s.text.split(". ")[0] ?? "")}</li>`)
            .join("")}</ol>`
        : ""
    }
    <div class="rowbtns"><button class="btn small" id="skipS">Skip step</button><button class="btn small" id="restartL">Restart lesson</button><button class="btn small" id="backL">All lessons</button></div>`;
  req("#skipS", el).onclick = () => advance();
  req("#restartL", el).onclick = () => startLesson(L!.li);
  req("#backL", el).onclick = () => {
    L = null;
    renderLessons();
  };
}
function startLesson(i: number): void {
  L = { li: i, si: 0, n: 0, finished: false };
  renderLessons();
}
function advance(): void {
  if (!L) return;
  const lesson = LESSONS[L.li];
  L.si++;
  L.n = 0;
  if (L.si >= lesson.steps.length) {
    L.finished = true;
    done[lesson.id] = true;
    save(PROG, done);
  }
  renderLessons();
}
listeners.push((e) => {
  const cur = L;
  if (!cur || cur.finished) return;
  const step = LESSONS[cur.li].steps[cur.si];
  let ok: boolean;
  try {
    ok = step.when(e, S);
  } catch {
    ok = false;
  }
  if (!ok) return;
  cur.n++;
  if (cur.n >= (step.count ?? 1)) advance();
  else renderLessons();
});

// ------------------------------------------------------------------ explore tab
function renderExplore(): void {
  const groups: Record<string, Array<[string, Control]>> = {};
  for (const [id, c] of Object.entries(CONTROLS))
    (groups[c.group] ??= []).push([id, c]);
  req("#tab-explore").innerHTML =
    `<h2>Explore</h2><p>Hover or press any control on the controller to see what it does. Or pick one below to find it on the device.</p>
    ${Object.entries(groups)
      .map(
        ([g, list]) =>
          `<h4>${g}</h4><div class="ctl-list">${list.map(([id, c]) => `<button class="chip" data-find="${id}">${esc(c.name || c.label)}</button>`).join("")}</div>`,
      )
      .join("")}
    <h4>Pads</h4><div class="ctl-list">${Array.from({ length: 16 }, (_, i) => `<button class="chip" data-find="pad${i + 1}">Pad ${i + 1}</button>`).join("")}</div>`;
  $$("[data-find]", req("#tab-explore")).forEach(
    (b) =>
      (b.onclick = () => {
        const f = b.dataset.find;
        if (f) {
          showInfo(f);
          flashFocus([f]);
        }
      }),
  );
}

// ------------------------------------------------------------------ quiz tab
type Question =
  | { type: "find"; id: string }
  | {
      type: "choice";
      q: string;
      opts: string[];
      answer: string;
      focus: string[];
    };
interface QuizState {
  qs: Question[];
  i: number;
  score: number;
  answered: boolean;
}

const QBEST = "padCoach.quizBest.v1";
let Q: QuizState | null = null;
const FINDABLE = Object.keys(CONTROLS).filter(
  (id) => !["left", "right"].includes(id),
);
function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function mask(text: string, c: Control): string {
  let t = text.split(" In this trainer")[0].split(" Drag along it here")[0];
  const words = [c.label, c.name, c.shift].filter((w): w is string =>
    Boolean(w),
  );
  for (const w of words) t = t.split(w).join("▢▢▢");
  return t;
}
function makeQuestions(): Question[] {
  const qs: Question[] = [];
  const finds = shuffle([...FINDABLE]).slice(0, 6);
  finds.forEach((id) => qs.push({ type: "find", id }));
  const shiftNs = shuffle(Object.keys(SHIFT_PADS).map(Number)).slice(0, 2);
  shiftNs.forEach((n) => {
    const pad = SHIFT_PADS[n];
    const opts = shuffle([
      pad.name,
      ...shuffle(
        Object.values(SHIFT_PADS)
          .map((p) => p.name)
          .filter((x) => x !== pad.name),
      ).slice(0, 3),
    ]);
    qs.push({
      type: "choice",
      q: `What does <b>SHIFT + Pad ${n}</b> do?`,
      opts,
      answer: pad.name,
      focus: ["shift", "pad" + n],
    });
  });
  const withShift = shuffle(
    Object.entries(CONTROLS).filter(([, c]) => c.shift),
  ).slice(0, 2);
  withShift.forEach(([id, c]) => {
    if (!c.shift) return;
    const others = shuffle(
      Object.values(CONTROLS)
        .filter((x) => x.shift && x.shift !== c.shift)
        .map((x) => x.shift!),
    ).slice(0, 3);
    qs.push({
      type: "choice",
      q: `What is the SHIFT function of <b>${esc(c.name || c.label)}</b>?`,
      opts: shuffle([c.shift, ...others]),
      answer: c.shift,
      focus: ["shift", id],
    });
  });
  return shuffle(qs);
}
function startQuiz(): void {
  cancelNextQ();
  Q = { qs: makeQuestions(), i: 0, score: 0, answered: false };
  renderQuiz();
}
function renderQuiz(): void {
  const el = req("#tab-quiz");
  const best = load(QBEST, 0, isNumber);
  if (!Q) {
    el.innerHTML = `<h2>Quiz</h2><p>10 questions. Some ask you to <b>find and press</b> a control (on screen or on your real Mikro); others are multiple choice about SHIFT functions.</p>
      <p class="muted">Best score: ${best}/10</p><button class="btn primary" id="qStart">Start quiz</button>`;
    req("#qStart").onclick = startQuiz;
    return;
  }
  const quiz = Q;
  if (quiz.i >= quiz.qs.length) {
    if (quiz.score > best) save(QBEST, quiz.score);
    el.innerHTML = `<h2>Quiz complete</h2><div class="quiz-q" style="font-size:22px;text-align:center">${quiz.score} / ${quiz.qs.length}</div>
      <p>${quiz.score >= 9 ? "Excellent, you know your way around the Mikro! 🎛️" : quiz.score >= 6 ? "Solid. Review the Cheat sheet and try again." : "Keep practising: the Lessons and Explore tabs will help."}</p>
      <div class="rowbtns"><button class="btn primary" id="qStart">Try again</button></div>`;
    req("#qStart").onclick = startQuiz;
    return;
  }
  const q = quiz.qs[quiz.i];
  const head = `<div class="score"><span>Question ${quiz.i + 1}/${quiz.qs.length}</span><span>Score ${quiz.score}</span></div>`;
  if (q.type === "find") {
    const c = CONTROLS[q.id];
    el.innerHTML = `<h2>Quiz</h2>${head}<div class="quiz-q">Find and press the control that does this:<br><br><i>${esc(mask(c.desc, c))}</i></div>
      <div class="feedback" id="qfb"></div><div class="rowbtns"><button class="btn small" id="qSkip">${quiz.answered ? "Next →" : "Show me"}</button></div>`;
    req("#qSkip").onclick = () => {
      if (quiz.answered) nextQ();
      else answerFind(null);
    };
  } else {
    el.innerHTML = `<h2>Quiz</h2>${head}<div class="quiz-q">${q.q}</div><div class="choices">${q.opts.map((o) => `<button class="btn" data-opt="${esc(o)}">${esc(o)}</button>`).join("")}</div><div class="feedback" id="qfb"></div>`;
    flashFocus(q.focus, 2500);
    $$("[data-opt]", el).forEach(
      (b) =>
        (b.onclick = () => {
          if (quiz.answered) return;
          quiz.answered = true;
          const right = b.dataset.opt === q.answer;
          if (right) quiz.score++;
          $$("[data-opt]", el).forEach((x) =>
            x.classList.add(
              x.dataset.opt === q.answer ? "right" : x === b ? "wrong" : "x",
            ),
          );
          const fb = req("#qfb");
          fb.className = "feedback " + (right ? "good" : "bad");
          fb.textContent = right ? "Correct!" : "Answer: " + q.answer;
          scheduleNextQ(1400);
        }),
    );
  }
}
function answerFind(id: string | null): void {
  if (!Q) return;
  const quiz = Q;
  const q = quiz.qs[quiz.i];
  if (quiz.answered || q.type !== "find") return;
  quiz.answered = true;
  const right = id === q.id,
    c = CONTROLS[q.id];
  if (right) quiz.score++;
  [...S.latched].forEach((l) => {
    S.latched.delete(l);
    buttonUp(l);
  });
  const target = $(`[data-id="${q.id}"]`);
  target?.classList.add(right ? "quizflash-good" : "quizflash-bad");
  setTimeout(
    () => target?.classList.remove("quizflash-good", "quizflash-bad"),
    1600,
  );
  renderQuiz();
  const fb = req("#qfb");
  fb.className = "feedback " + (right ? "good" : "bad");
  fb.textContent = right
    ? `Correct: ${c.name || c.label}!`
    : `That was ${c.name || c.label} (highlighted).`;
  showInfo(q.id);
  if (right) scheduleNextQ(1300);
}
// Only one pending auto-advance at a time; any manual advance or restart cancels it,
// so clicking "Next" during the delay can't advance twice and skip a question.
const qTimer = singleTimer();
const cancelNextQ = (): void => qTimer.cancel();
const scheduleNextQ = (ms: number): void => qTimer.schedule(nextQ, ms);
function nextQ(): void {
  cancelNextQ();
  if (!Q) return;
  Q.i++;
  Q.answered = false;
  renderQuiz();
}
listeners.push((e) => {
  if (!Q || Q.i >= Q.qs.length || Q.answered || e.name !== "press" || !e.id)
    return;
  if (!req("#tab-quiz").classList.contains("hidden")) {
    const q = Q.qs[Q.i];
    if (q.type !== "find" || e.id.startsWith("pad")) return;
    if (e.id === "shift" && q.id !== "shift") return; // SHIFT on its own is never a wrong answer
    answerFind(e.id);
  }
});

// ------------------------------------------------------------------ cheat sheet
function renderCheat(): void {
  const groups: Record<string, Control[]> = {};
  for (const [, c] of Object.entries(CONTROLS))
    (groups[c.group] ??= []).push(c);
  const order = [13, 14, 15, 16, 9, 10, 11, 12, 5, 6, 7, 8, 1, 2, 3, 4];
  const keyRows: Array<[string, string]> = [
    ["Pads 1–4 / 5–8 / 9–12 / 13–16", "Z X C V / A S D F / Q W E R / 1 2 3 4"],
    ["PLAY · REC · STOP · RESTART", "Space · P · O · I"],
    ["SHIFT", "Shift"],
    ["Encoder turn / push", ", . / /"],
    ["TAP · ERASE · SELECT", "T · J · K"],
    ["MUTE · SOLO · NOTE REPEAT", "M · L · N"],
    ["STEP · KEYBOARD · FIXED VEL", "H · U · B"],
    ["TEMPO · GROUP · ◀ ▶", "Y · G · ← →"],
  ];
  req("#tab-cheat").innerHTML =
    `<h2>Cheat sheet</h2><p class="muted">Print it (Ctrl/Cmd+P) and keep it next to your controller. <button class="btn small" id="printBtn">Print</button></p>
    <h4>SHIFT + pads (as laid out on the device)</h4>
    <div class="shiftgrid">${order.map((n) => `<div><span>Pad ${n}</span>${SHIFT_PADS[n].name}</div>`).join("")}</div>
    <h4>Essential combos</h4>
    <table class="cheat">
      <tr><td>SHIFT + TAP</td><td>Metronome on/off</td></tr>
      <tr><td>SHIFT + REC</td><td>Count-in recording</td></tr>
      <tr><td>SHIFT + RESTART</td><td>Loop on/off</td></tr>
      <tr><td>SHIFT + ERASE</td><td>Replace mode</td></tr>
      <tr><td>SELECT + pad</td><td>Select a Sound without playing it</td></tr>
      <tr><td>ERASE + pad</td><td>Erase a Sound's notes</td></tr>
      <tr><td>MUTE / SOLO + pad</td><td>Mute / solo a Sound</td></tr>
      <tr><td>GROUP + pad</td><td>Select Group A–H</td></tr>
      <tr><td>PATTERN + pad</td><td>Select or create a Pattern</td></tr>
      <tr><td>DUPLICATE + pad → pad</td><td>Copy Sound / Pattern / Group</td></tr>
      <tr><td>NOTE REPEAT + pad</td><td>Repeat notes; touch strip sets the rate</td></tr>
    </table>
    ${Object.entries(groups)
      .map(
        ([g, list]) =>
          `<h4>${g}</h4><table class="cheat">${list.map((c) => `<tr><td>${esc(c.name || c.label)}</td><td>${esc(c.desc)}${c.shift ? `<br><span style="color:#ffc89e">SHIFT: ${esc(c.shift)}</span>` : ""}</td></tr>`).join("")}</table>`,
      )
      .join("")}
    <h4>Computer keyboard (this app)</h4>
    <table class="cheat">${keyRows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`;
  req("#printBtn").onclick = () => {
    try {
      print();
    } catch {
      /* blocked in embedded viewers */
    }
  };
}

// ------------------------------------------------------------------ MIDI tab
const LEARN_ORDER = [
  ...Array.from({ length: 16 }, (_, i) => "pad" + (i + 1)),
  "shift",
  "play",
  "rec",
  "stop",
  "restart",
  "erase",
  "tap",
  "follow",
  "group",
  "auto",
  "lock",
  "noteRepeat",
  "pitch",
  "mod",
  "perform",
  "notes",
  "strip",
  "fixedVel",
  "padMode",
  "keyboard",
  "chords",
  "step",
  "scene",
  "pattern",
  "events",
  "variation",
  "duplicate",
  "select",
  "solo",
  "mute",
  "volume",
  "swing",
  "tempo",
  "encoder",
  ENCODER_PUSH,
  "plugin",
  "sampling",
  "left",
  "right",
  "maschine",
  "star",
  "search",
];
const labelOf = (id: string): string =>
  id.startsWith("pad")
    ? "Pad " + id.slice(3)
    : id === ENCODER_PUSH
      ? "Encoder push"
      : id === "encoder"
        ? "Encoder turn"
        : CONTROLS[id]?.name || CONTROLS[id]?.label || id;
// On-screen element to highlight for a learn step (the push has no element of its own).
const focusOf = (id: string): string => (id === ENCODER_PUSH ? "encoder" : id);
const ENC_MODE_LABELS: Record<EncoderMode, string> = {
  auto: "Auto-detect",
  rel2c: "Relative (1 / 127)",
  rel64: "Relative (offset 64)",
  abs: "Absolute (0–127)",
};
let midiLog: string[] = [];
let midiStatus: string | null = null; // last error/notice from the MIDI layer
const midi = new Midi({
  onPress: (id, v) => {
    if (id === "encoder") press("encoder");
    else press(id, v || 0.85);
  },
  onRelease: (id) => release(id),
  onTurn: (d) => encoderTurn(d),
  onStrip: (v) => midiStrip(v),
  onStatus: (m) => {
    midiStatus = m;
    renderMidi();
  },
  onRaw: (key, v) => {
    const mapped = midi.map[key];
    midiLog.unshift(
      `${key}  val ${v}${mapped ? "  → " + labelOf(mapped) : ""}`,
    );
    midiLog = midiLog.slice(0, 40);
    const lg = $("#midiLog");
    if (lg) lg.textContent = midiLog.join("\n");
  },
});
// The hardware strip has no release message; see stripTouch().
const midiStrip = stripTouch((v, phase) =>
  stripInput(v, phase === "start" ? "start" : phase === "move"),
);
type LearnState = { quick: boolean; i: number };
let learnState: LearnState | null = null;

async function runLearn(quick: boolean): Promise<void> {
  learnState = { quick, i: 0 };
  midi.endLearn(); // start fresh: nothing learned yet in this session
  renderMidi();
  while (learnState) {
    const id = learnState.quick ? "pad1" : LEARN_ORDER[learnState.i];
    focusIds = [focusOf(id)];
    applyFocus();
    const key = await midi.learn();
    if (!learnState) break;
    if (key) {
      if (learnState.quick) {
        midi.assignPadRange(key);
        learnState = null;
        break;
      }
      midi.assign(key, id);
    }
    learnState.i++;
    if (learnState.i >= LEARN_ORDER.length) learnState = null;
    renderMidi();
  }
  midi.endLearn();
  focusIds = [];
  applyFocus();
  renderMidi();
}
function renderMidi(): void {
  const el = req("#tab-midi");
  const ins = midi.inputs();
  req("#midiDot").classList.toggle("on", !!midi.input);
  const mapped = Object.entries(midi.map);
  let learnHtml = "";
  if (learnState) {
    const id = learnState.quick ? "pad1" : LEARN_ORDER[learnState.i];
    learnHtml = `<div class="learnbox"><b>${learnState.quick ? "Quick pad setup" : `Learning ${learnState.i + 1}/${LEARN_ORDER.length}`}</b>
      <p style="font-size:16px">Press <b>${labelOf(id)}</b> on your Mikro${id === "encoder" ? " (turn it)" : id === ENCODER_PUSH ? " (push it down)" : id === "strip" ? " (touch it)" : ""}.</p>
      <div class="rowbtns">${learnState.quick ? "" : '<button class="btn small" id="lSkip">Skip</button>'}<button class="btn small" id="lStop">Stop</button></div></div>`;
  }
  el.innerHTML = `<h2>Connect your Mikro</h2>
    ${midi.supported ? "" : '<p style="color:var(--bad)">This browser has no Web MIDI. Use Chrome, Edge or Opera, or the desktop app.</p>'}
    ${midiStatus && midi.supported ? `<p style="color:var(--bad)">${esc(midiStatus)}</p>` : ""}
    <ol style="padding-left:18px;line-height:1.6;font-size:14px;color:#c8ccd2">
      <li>Plug in the Mikro. If the Maschine software is running, close it, or switch the controller to <b>MIDI mode</b> (on most units SHIFT + the MASCHINE button, or use Native Instruments' Controller Editor / MIDI templates).</li>
      <li>Click <b>Connect</b> and allow MIDI access.</li>
      <li>Run <b>Quick pad setup</b> (hit pad 1 once) or <b>Learn all controls</b>.</li>
    </ol>
    <div class="rowbtns"><button class="btn primary" id="mConnect">${midi.access ? "Refresh devices" : "Connect"}</button></div>
    ${
      midi.access
        ? `<h4>Input</h4><select id="mInput"><option value="">(none)</option>${ins.map((i) => `<option value="${esc(i.id)}" ${midi.input?.id === i.id ? "selected" : ""}>${esc(i.name)}</option>`).join("")}</select>
      ${ins.length ? "" : '<p class="muted">No MIDI inputs found. Check the cable and MIDI mode, then refresh.</p>'}`
        : ""
    }
    ${midi.input ? `<div class="rowbtns"><button class="btn" id="mQuick" ${learnState ? "disabled" : ""}>Quick pad setup</button><button class="btn" id="mLearn" ${learnState ? "disabled" : ""}>Learn all controls</button><button class="btn" id="mClear">Clear mapping</button></div>` : ""}
    ${learnHtml}
    ${
      midi.input
        ? `<h4>Encoder mode</h4><select id="mEncMode">${(Object.keys(ENC_MODE_LABELS) as EncoderMode[]).map((m) => `<option value="${m}" ${midi.encoderMode === m ? "selected" : ""}>${ENC_MODE_LABELS[m]}</option>`).join("")}</select>
      <p class="muted" style="font-size:12.5px">${midi.encoderMode === "auto" ? (midi.detected ? `Detected: ${ENC_MODE_LABELS[midi.detected]}.` : "Turn the encoder a few clicks to detect its mode.") + " " : ""}If turning goes the wrong way or jumps, pick the mode your MIDI template uses.</p>`
        : ""
    }
    <h4>Mapping (${mapped.length})</h4>
    <div class="maplist">${mapped.length ? mapped.map(([k, id]) => `<div>${labelOf(id)} ← ${k}</div>`).join("") : "Nothing mapped yet."}</div>
    <h4>MIDI monitor</h4><div class="midi-log" id="midiLog">${midiLog.join("\n") || "Incoming messages appear here."}</div>
    <p class="muted" style="font-size:12.5px">In MIDI mode the pad lights on the hardware don't follow this app; watch the screen instead.</p>`;
  req("#mConnect").onclick = async () => {
    await midi.connect();
    if (!midi.input) midi.autoSelect();
    renderMidi();
  };
  $<HTMLSelectElement>("#mInput")?.addEventListener("change", (e) =>
    midi.select((e.target as HTMLSelectElement).value),
  );
  $<HTMLSelectElement>("#mEncMode")?.addEventListener("change", (e) => {
    midi.setEncoderMode((e.target as HTMLSelectElement).value as EncoderMode);
    renderMidi();
  });
  $("#mQuick")?.addEventListener("click", () => void runLearn(true));
  $("#mLearn")?.addEventListener("click", () => void runLearn(false));
  $("#mClear")?.addEventListener("click", (e) => {
    const btn = e.target as HTMLButtonElement;
    if (btn.dataset.armed) {
      midi.clear();
      renderMidi();
    } else {
      btn.dataset.armed = "1";
      btn.textContent = "Click again to clear";
    }
  });
  $("#lSkip")?.addEventListener("click", () => midi.cancelLearn());
  $("#lStop")?.addEventListener("click", () => {
    learnState = null;
    midi.endLearn();
  });
  req("#midiLog").textContent =
    midiLog.join("\n") || "Incoming messages appear here.";
}

// ------------------------------------------------------------------ tabs + boot
function showTab(name: string): void {
  $$(".tabs button").forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", String(on));
  });
  $$(".panel .tab").forEach((t) =>
    t.classList.toggle("hidden", t.id !== "tab-" + name),
  );
  if (name !== "lessons") {
    focusIds = learnState ? focusIds : [];
    applyFocus();
  } else renderLessons();
  if (name === "quiz") renderQuiz();
  if (name === "midi") renderMidi();
}

buildDevice();
wireDevice();
wireKeys();
$$(".tabs button").forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.tab) showTab(b.dataset.tab);
    }),
);
renderLessons();
renderExplore();
renderQuiz();
renderCheat();
renderMidi();
renderAll();
msg("PAD COACH", "Hit a pad to start", 4000);
// Reconnect automatically if MIDI permission was already granted.
navigator.permissions
  ?.query({ name: "midi" })
  .then((p) => {
    if (p.state === "granted")
      void midi.connect().then(() => {
        midi.autoSelect();
        renderMidi();
      });
  })
  .catch(() => {
    /* ignore */
  });

// Version label (from package.json, injected at build time).
const ver = document.createElement("span");
ver.className = "version";
ver.textContent = "v" + __APP_VERSION__;
$("footer")?.append(" ", ver);

// Offline support + updates. Service workers need http(s), so the desktop app's app://
// origin skips this (it updates by installing a new version instead). A new version
// never reloads on its own, which could cut off a lesson or a beat: we offer it instead.
if (location.protocol === "https:" || location.protocol === "http:") {
  const updateSW = registerSW({
    onNeedRefresh() {
      const bar = document.createElement("div");
      bar.className = "update-bar";
      bar.setAttribute("role", "status");
      bar.innerHTML =
        '<span>A new version of Pad Coach is available.</span><button class="btn small primary">Reload</button><button class="btn small">Later</button>';
      const [reload, later] = $$("button", bar);
      reload.onclick = () => void updateSW(true);
      later.onclick = () => bar.remove();
      document.body.append(bar);
    },
  });
}

// Debug/test handle, development builds only.
if (import.meta.env.DEV)
  window.__padCoach = { S, press, release, encoderTurn, stripInput, act };
