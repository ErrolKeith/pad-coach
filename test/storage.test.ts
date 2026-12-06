import { describe, expect, it } from "vitest";
import { installStorage } from "./setup-storage";
import { load, save, isNumber, isRecordOf, isBoolean } from "../src/storage";

describe("storage", () => {
  it("round-trips values", () => {
    installStorage();
    save("k", { a: true });
    expect(load("k", {}, isRecordOf(isBoolean))).toEqual({ a: true });
  });
  it("falls back on missing, corrupt or wrongly shaped data", () => {
    const store = installStorage();
    expect(load("missing", 3, isNumber)).toBe(3);
    store.bad = "{oops";
    expect(load("bad", 3, isNumber)).toBe(3);
    store.shape = '{"a":"yes"}';
    expect(load("shape", {}, isRecordOf(isBoolean))).toEqual({});
  });
  it("never throws when storage itself is blocked", () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem() {
        throw new Error("SecurityError");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
    };
    expect(load("k", 1, isNumber)).toBe(1);
    expect(() => save("k", 2)).not.toThrow();
  });
});
