// Small timing helpers, kept apart from app.ts so they can be unit-tested.

// One pending callback at most: scheduling again replaces the pending one. The quiz
// uses it for auto-advance, so a manual "Next" (which cancels) can't advance twice.
export function singleTimer(): {
  schedule(fn: () => void, ms: number): void;
  cancel(): void;
} {
  let id: ReturnType<typeof setTimeout> | null = null;
  const cancel = (): void => {
    if (id !== null) {
      clearTimeout(id);
      id = null;
    }
  };
  return {
    schedule(fn, ms) {
      cancel();
      id = setTimeout(() => {
        id = null;
        fn();
      }, ms);
    },
    cancel,
  };
}

// The hardware touch strip sends a stream of values while touched but no release
// message. The first value is reported as the start of a touch, later values as
// movement, and `releaseMs` of silence as the release.
export type StripTouch = "start" | "move" | "release";
export function stripTouch(
  report: (v: number, phase: StripTouch) => void,
  releaseMs = 200,
): (v: number) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let last = 0;
  return (v) => {
    const starting = timer === null;
    if (timer !== null) clearTimeout(timer);
    last = v;
    timer = setTimeout(() => {
      timer = null;
      report(last, "release");
    }, releaseMs);
    report(v, starting ? "start" : "move");
  };
}
