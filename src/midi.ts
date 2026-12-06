// Web MIDI input with a learn-based mapping, so it works with whatever
// MIDI template the controller is set to (MIDI mode / Controller Editor).

import { load, save, isRecordOf, isString } from "./storage";

const STORE = "padCoach.midiMap.v1";
const ENC_STORE = "padCoach.encoderMode.v1";

// MIDI-only control id for the encoder push, so it can have its own mapping
// alongside the encoder turn (which is mapped to 'encoder').
export const ENCODER_PUSH = "encoderPush";

// How the encoder's CC values encode movement.
// rel2c: two's complement (1..63 = +, 65..127 = -). rel64: offset 64 (65 = +1, 63 = -1).
// abs: absolute position 0..127. auto: guess, and lock in once the values are unambiguous.
export type EncoderMode = "auto" | "rel2c" | "rel64" | "abs";
const ENC_MODES: EncoderMode[] = ["auto", "rel2c", "rel64", "abs"];

export interface MidiCallbacks {
  onPress: (id: string, vel: number) => void;
  onRelease: (id: string) => void;
  onTurn: (delta: number) => void;
  onStrip: (v: number) => void;
  onStatus: (msg: string | null) => void;
  onRaw?: (key: string, val: number) => void;
}

export class Midi {
  onPress: MidiCallbacks["onPress"];
  onRelease: MidiCallbacks["onRelease"];
  onTurn: MidiCallbacks["onTurn"];
  onStrip: MidiCallbacks["onStrip"];
  onStatus: MidiCallbacks["onStatus"];
  onRaw: MidiCallbacks["onRaw"];

  access: MIDIAccess | null = null;
  input: MIDIInput | null = null;
  map: Record<string, string>; // key -> control id
  learnCb: ((key: string | null) => void) | null = null;
  // Key learned by the previous learn step. A turned encoder or a touched strip keeps
  // sending that key, which must not be captured as the next control.
  lastLearned: string | null = null;
  lastAbs: Record<string, number> = {};
  encoderMode: EncoderMode;
  detected: "rel2c" | "rel64" | "abs" | null = null; // what 'auto' has locked in
  // The input the user wants, kept while it is unplugged so it reconnects on its own.
  preferred: { id: string; name: string } | null = null;

  constructor(cb: MidiCallbacks) {
    this.onPress = cb.onPress;
    this.onRelease = cb.onRelease;
    this.onTurn = cb.onTurn;
    this.onStrip = cb.onStrip;
    this.onStatus = cb.onStatus;
    this.onRaw = cb.onRaw;
    this.map = load(STORE, {}, isRecordOf(isString));
    this.encoderMode = load(ENC_STORE, "auto", (v): v is EncoderMode =>
      ENC_MODES.includes(v as EncoderMode),
    );
  }

  setEncoderMode(m: EncoderMode): void {
    this.encoderMode = m;
    this.detected = null;
    this.lastAbs = {};
    save(ENC_STORE, m);
  }

  // The mode actually in use: the chosen one, or what auto-detection settled on.
  get effectiveEncoderMode(): EncoderMode {
    return this.encoderMode === "auto"
      ? (this.detected ?? "auto")
      : this.encoderMode;
  }

  get supported(): boolean {
    return "requestMIDIAccess" in navigator;
  }

  async connect(): Promise<MIDIInput[]> {
    if (!this.supported) {
      this.onStatus(
        "Web MIDI is not supported in this browser. Use Chrome, Edge, Opera or the desktop app.",
      );
      return [];
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
    } catch (err) {
      this.onStatus(
        "MIDI access was blocked: " +
          (err instanceof Error ? err.message : String(err)),
      );
      return [];
    }
    this.access.onstatechange = (e) => this.portChanged(e.port);
    this.onStatus(null);
    return this.inputs();
  }

  // Hot-plug: drop the input when it is unplugged, and pick it up again when it returns.
  private portChanged(port: MIDIPort | null): void {
    if (port?.type === "input") {
      if (port.state === "disconnected" && this.input?.id === port.id) {
        this.input.onmidimessage = null;
        this.input = null;
        this.releaseAll();
      } else if (
        port.state === "connected" &&
        !this.input &&
        this.preferred &&
        (port.id === this.preferred.id || port.name === this.preferred.name)
      ) {
        this.select(port.id);
        return; // select() reports the status
      }
    }
    this.onStatus(null);
  }

  // Release every mapped control, so nothing stays stuck "held" when the device goes away.
  releaseAll(): void {
    for (const id of new Set(Object.values(this.map)))
      if (id !== "encoder" && id !== ENCODER_PUSH && id !== "strip")
        this.onRelease(id);
  }

  inputs(): MIDIInput[] {
    return this.access ? [...this.access.inputs.values()] : [];
  }

  select(id: string): void {
    if (this.input) {
      this.input.onmidimessage = null;
      this.releaseAll();
    }
    this.input = this.inputs().find((i) => i.id === id) ?? null;
    this.preferred = this.input
      ? { id: this.input.id, name: this.input.name ?? "" }
      : null;
    if (this.input)
      this.input.onmidimessage = (m) => {
        if (m.data) this.handle(m.data);
      };
    this.onStatus(null);
  }

  autoSelect(): MIDIInput | undefined {
    const ins = this.inputs();
    const pick =
      // Prefer the controller by its MIDI port name (e.g. "Maschine Mikro MK3").
      ins.find((i) => /mikro|maschine/i.test(i.name ?? "")) ?? ins[0];
    if (pick) this.select(pick.id);
    return pick;
  }

  save(): void {
    save(STORE, this.map);
  }
  clear(): void {
    this.map = {};
    this.save();
  }

  // Learn: resolve with the key of the next "press" message.
  learn(): Promise<string | null> {
    return new Promise((res) => {
      this.learnCb = res;
    });
  }
  cancelLearn(): void {
    if (this.learnCb) {
      this.learnCb(null);
      this.learnCb = null;
    }
  }
  endLearn(): void {
    this.cancelLearn();
    this.lastLearned = null;
  }

  assign(key: string, id: string): void {
    for (const k of Object.keys(this.map))
      if (this.map[k] === id) delete this.map[k];
    this.map[key] = id;
    this.save();
  }

  // Map 16 consecutive notes starting at the given note to pads 1-16.
  assignPadRange(key: string): void {
    const [kind, ch, num] = key.split(":");
    for (let i = 0; i < 16; i++)
      this.assign(`${kind}:${ch}:${Number(num) + i}`, "pad" + (i + 1));
  }

  handle(data: Uint8Array | number[]): void {
    const [st, d1, d2 = 0] = data;
    const type = st & 0xf0,
      ch = st & 0x0f;
    if (type !== 0x90 && type !== 0x80 && type !== 0xb0 && type !== 0xa0)
      return;
    if (type === 0xa0) return; // ignore aftertouch
    const kind = type === 0xb0 ? "cc" : "note";
    const key = `${kind}:${ch}:${d1}`;
    const isOn = type === 0x90 ? d2 > 0 : type === 0xb0 ? d2 > 0 : false;
    this.onRaw?.(key, d2);

    if (this.learnCb && isOn && key !== this.lastLearned) {
      const cb = this.learnCb;
      this.learnCb = null;
      this.lastLearned = key;
      cb(key);
      return;
    }

    const id = this.map[key];
    if (!id) return;
    if (id === "encoder") {
      const delta = this.encoderDelta(key, d2);
      if (delta) this.onTurn(delta);
      return;
    }
    if (id === ENCODER_PUSH) {
      if (isOn) this.onPress("encoder", 1);
      return;
    }
    if (id === "strip") {
      this.onStrip(d2 / 127);
      return;
    }
    if (isOn) this.onPress(id, d2 / 127);
    else this.onRelease(id);
  }

  private encoderDelta(key: string, v: number): number {
    const prev = this.lastAbs[key];
    this.lastAbs[key] = v; // always track, so switching to absolute starts from the right place
    let mode = this.effectiveEncoderMode;
    if (mode === "auto") {
      const before = this.detected;
      // Relative encoders send small steps around 0 or 64 (fast turns reach ~±15).
      // A value well away from both can only be an absolute position.
      if ((v >= 16 && v <= 48) || (v >= 80 && v <= 112)) this.detected = "abs";
      // Absolute encoders only send on change, so a repeated value means a relative step
      // (0 and 127 excluded: an absolute encoder can sit at its end stop).
      else if (prev === v && v > 0 && v < 127)
        this.detected = v < 32 || v > 96 ? "rel2c" : "rel64";
      if (this.detected !== before) this.onStatus(null); // refresh the tab so it shows the detected mode
      mode = this.detected ?? "auto";
    }
    switch (mode) {
      case "abs":
        return prev === undefined ? 0 : v - prev;
      case "rel2c":
        return v < 64 ? v : v - 128;
      case "rel64":
        return v - 64;
      default:
        // Still undecided: values near 0/127 are two's complement steps; values near 64
        // are most likely offset-64 steps.
        if (v < 16) return v;
        if (v > 112) return v - 128;
        return v - 64;
    }
  }
}
