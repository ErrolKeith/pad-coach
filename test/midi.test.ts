import { beforeEach, describe, expect, it } from "vitest";
import { installStorage } from "./setup-storage";
import { Midi, ENCODER_PUSH } from "../src/midi";

let turns: number[];
let presses: string[];
let releases: string[];
let m: Midi;
const cc = (n: number, v: number): void => m.handle([0xb0, n, v]);
const note = (n: number, v: number): void => m.handle([0x90, n, v]);

beforeEach(() => {
  installStorage();
  turns = [];
  presses = [];
  releases = [];
  m = new Midi({
    onPress: (id) => presses.push(id),
    onRelease: (id) => releases.push(id),
    onTurn: (d) => turns.push(d),
    onStrip: () => {},
    onStatus: () => {},
  });
  m.assign("cc:0:10", "encoder");
  m.assign("cc:0:11", ENCODER_PUSH);
});

describe("encoder mapping", () => {
  it("keeps separate mappings for turn and push", () => {
    expect(m.map["cc:0:10"]).toBe("encoder");
    expect(m.map["cc:0:11"]).toBe(ENCODER_PUSH);
  });
  it("turns the push into an encoder press, on press only", () => {
    cc(11, 127);
    cc(11, 0);
    expect(presses).toEqual(["encoder"]);
    expect(turns).toEqual([]);
  });
});

describe("encoder modes", () => {
  it("auto-detects absolute and gives true deltas through the middle range", () => {
    for (let v = 20; v <= 62; v++) cc(10, v);
    expect(m.detected).toBe("abs");
    expect(turns.slice(-10).every((d) => d === 1)).toBe(true);
  });
  it("auto-detects offset-64 relative", () => {
    for (const v of [65, 65, 65, 63]) cc(10, v);
    expect(m.detected).toBe("rel64");
    expect(turns).toEqual([1, 1, 1, -1]);
  });
  it("auto-detects two's complement relative", () => {
    for (const v of [1, 1, 127]) cc(10, v);
    expect(m.detected).toBe("rel2c");
    expect(turns).toEqual([1, 1, -1]);
  });
  it("honours an explicit absolute mode inside the ambiguous range", () => {
    m.setEncoderMode("abs");
    for (const v of [60, 61, 60]) cc(10, v);
    expect(turns).toEqual([1, -1]);
  });
  it("persists the chosen mode", () => {
    m.setEncoderMode("rel64");
    const again = new Midi({
      onPress() {},
      onRelease() {},
      onTurn() {},
      onStrip() {},
      onStatus() {},
    });
    expect(again.encoderMode).toBe("rel64");
  });
});

describe("learn", () => {
  it("does not capture a still-turning encoder as the next control", async () => {
    m.endLearn();
    const first = m.learn();
    cc(10, 65);
    expect(await first).toBe("cc:0:10");
    const second = m.learn();
    cc(10, 65);
    cc(10, 65);
    cc(11, 127);
    expect(await second).toBe("cc:0:11");
  });
  it("ignores note-off and zero-velocity note-on while learning", async () => {
    m.endLearn();
    const p = m.learn();
    m.handle([0x80, 36, 0]);
    note(36, 0);
    note(37, 100);
    expect(await p).toBe("note:0:37");
  });
});

describe("pads and storage", () => {
  it("maps a pad range and plays with velocity", () => {
    m.assignPadRange("note:0:36");
    note(36, 127);
    note(36, 0);
    note(51, 64);
    expect(presses).toEqual(["pad1", "pad16"]);
    expect(releases).toEqual(["pad1"]);
  });
  it("survives corrupt saved data", () => {
    const store = installStorage();
    store["padCoach.midiMap.v1"] = "{not json";
    store["padCoach.encoderMode.v1"] = '"bogus"';
    const fresh = new Midi({
      onPress() {},
      onRelease() {},
      onTurn() {},
      onStrip() {},
      onStatus() {},
    });
    expect(fresh.map).toEqual({});
    expect(fresh.encoderMode).toBe("auto");
  });
  it("releases held controls on releaseAll", () => {
    m.assign("note:0:36", "pad1");
    m.assign("cc:0:20", "shift");
    m.releaseAll();
    expect(releases.sort()).toEqual(["pad1", "shift"]);
  });
});
