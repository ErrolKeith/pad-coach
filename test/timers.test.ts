import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { singleTimer, stripTouch, type StripTouch } from "../src/timers";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("singleTimer (quiz auto-advance)", () => {
  it("runs a scheduled callback once", () => {
    const t = singleTimer();
    const fn = vi.fn<() => void>();
    t.schedule(fn, 1300);
    vi.advanceTimersByTime(1300);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("does not run after a manual advance cancels it (the double-skip bug)", () => {
    const t = singleTimer();
    let question = 0;
    const next = (): void => {
      t.cancel();
      question++;
    };
    t.schedule(next, 1300); // correct answer: auto-advance pending
    vi.advanceTimersByTime(500);
    next(); // user clicks "Next" during the delay
    vi.advanceTimersByTime(2000);
    expect(question).toBe(1);
  });

  it("keeps only the latest schedule", () => {
    const t = singleTimer();
    const a = vi.fn<() => void>();
    const b = vi.fn<() => void>();
    t.schedule(a, 1000);
    t.schedule(b, 1000);
    vi.advanceTimersByTime(1000);
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe("stripTouch (hardware strip release)", () => {
  const record = (): {
    calls: Array<[number, StripTouch]>;
    input: (v: number) => void;
  } => {
    const calls: Array<[number, StripTouch]> = [];
    const input = stripTouch((v, phase) => calls.push([v, phase]), 200);
    return { calls, input };
  };

  it("reports start, moves, then a release after silence", () => {
    const { calls, input } = record();
    input(0.2);
    vi.advanceTimersByTime(50);
    input(0.4);
    vi.advanceTimersByTime(50);
    input(0.6);
    expect(calls).toEqual([
      [0.2, "start"],
      [0.4, "move"],
      [0.6, "move"],
    ]);
    vi.advanceTimersByTime(199);
    expect(calls).toHaveLength(3);
    vi.advanceTimersByTime(1);
    expect(calls.at(-1)).toEqual([0.6, "release"]);
  });

  it("starts a new touch after a release", () => {
    const { calls, input } = record();
    input(0.5);
    vi.advanceTimersByTime(300);
    input(0.1);
    expect(calls.map(([, p]) => p)).toEqual(["start", "release", "start"]);
  });
});
