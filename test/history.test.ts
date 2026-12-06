import { describe, expect, it } from "vitest";
import { pushEntry, undo, redo, type History } from "../src/history";
import type { UndoEntry } from "../src/types";

const e = (snap: string, tag: number | null = null): UndoEntry => ({
  snap,
  tag,
});

// A take of three notes (tag 1) after one untagged edit: states S0 -> S1 -> A -> B -> C.
function take(): { h: History; current: string } {
  const h: History = { undo: [], redo: [] };
  pushEntry(h.undo, e("S0")); // edit: S0 -> S1
  pushEntry(h.undo, e("S1", 1)); // note 1: S1 -> A
  pushEntry(h.undo, e("A", 1)); // note 2: A -> B
  pushEntry(h.undo, e("B", 1)); // note 3: B -> C
  return { h, current: "C" };
}

describe("undo", () => {
  it("reverts a whole take at once", () => {
    const { h, current } = take();
    expect(undo(h, current, false)).toBe("S1");
    expect(h.undo.map((x) => x.snap)).toEqual(["S0"]);
  });
  it("steps back one change at a time with step undo", () => {
    const { h } = take();
    expect(undo(h, "C", true)).toBe("B");
    expect(undo(h, "B", true)).toBe("A");
  });
  it("returns undefined when there is nothing to undo", () => {
    expect(undo({ undo: [], redo: [] }, "X", false)).toBeUndefined();
  });
});

describe("redo", () => {
  it("restores a whole take at once after undoing it", () => {
    const { h } = take();
    undo(h, "C", false);
    expect(redo(h, "S1", false)).toBe("C");
    expect(h.redo).toEqual([]);
    expect(undo(h, "C", false)).toBe("S1"); // and the take is one group again
  });
  it("replays a take one note at a time with step redo", () => {
    const { h } = take();
    undo(h, "C", false);
    expect(redo(h, "S1", true)).toBe("A");
    expect(redo(h, "A", true)).toBe("B");
    expect(redo(h, "B", true)).toBe("C");
    expect(redo(h, "C", true)).toBeUndefined();
  });
  it("mixes step and group moves consistently", () => {
    const { h } = take();
    expect(undo(h, "C", true)).toBe("B"); // step back one note
    expect(undo(h, "B", false)).toBe("S1"); // rest of the take
    expect(redo(h, "S1", false)).toBe("C"); // whole take back
    expect(undo(h, "C", false)).toBe("S1");
    expect(undo(h, "S1", false)).toBe("S0"); // then the untagged edit
  });
});

describe("limit", () => {
  it("keeps the start of a take longer than the limit", () => {
    const s: UndoEntry[] = [];
    pushEntry(s, e("start", 7), 5);
    for (let i = 1; i <= 20; i++) pushEntry(s, e("n" + i, 7), 5);
    expect(s).toHaveLength(5);
    expect(s[0].snap).toBe("start");
    expect(undo({ undo: s, redo: [] }, "now", false)).toBe("start");
  });
  it("drops the oldest untagged entries past the limit", () => {
    const s: UndoEntry[] = [];
    for (let i = 1; i <= 7; i++) pushEntry(s, e("u" + i), 5);
    expect(s.map((x) => x.snap)).toEqual(["u3", "u4", "u5", "u6", "u7"]);
  });
});
