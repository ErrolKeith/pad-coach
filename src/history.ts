// Undo/redo history. Each entry is a snapshot of the patterns. Entries that share a
// tag (one recording take, one erase pass) form a group: Undo and Redo move over the
// whole group in one go, Step Undo and Step Redo move one entry at a time.
//
// Undo and redo are symmetric: moving an entry from one stack to the other restores
// its snapshot and leaves the current state, with the same tag, on the other stack.
// Undoing a group therefore leaves its intermediate states on the redo stack, which
// is what lets Step Redo replay a take one note at a time.

import type { UndoEntry } from "./types";

export const UNDO_LIMIT = 200;

// Add an entry, trimming the oldest history past the limit. When trimming would drop
// the first snapshot of a group, drop the group's second one instead: the first
// snapshot is the state before the whole take, and losing it would make Undo unable
// to fully revert a long take (only its oldest single steps become unreachable).
export function pushEntry(
  stack: UndoEntry[],
  entry: UndoEntry,
  limit = UNDO_LIMIT,
): void {
  stack.push(entry);
  while (stack.length > limit) {
    const [a, b] = stack;
    if (a && b && a.tag !== null && a.tag === b.tag) stack.splice(1, 1);
    else stack.shift();
  }
}

// Move one step, or one whole group, from `from` to `to`. Returns the snapshot to
// restore, or undefined when there is nothing to move.
function travel(
  from: UndoEntry[],
  to: UndoEntry[],
  current: string,
  step: boolean,
  limitTo: boolean,
): string | undefined {
  const first = from.at(-1);
  if (!first) return undefined;
  let snap = current;
  do {
    const e = from.pop()!;
    const back = { snap, tag: e.tag };
    if (limitTo) pushEntry(to, back);
    else to.push(back);
    snap = e.snap;
  } while (!step && first.tag !== null && from.at(-1)?.tag === first.tag);
  return snap;
}

export interface History {
  undo: UndoEntry[];
  redo: UndoEntry[];
}

// Undo from `current`. The redo stack is bounded by the undo stack, so it needs no limit.
export const undo = (
  h: History,
  current: string,
  step: boolean,
): string | undefined => travel(h.undo, h.redo, current, step, false);

export const redo = (
  h: History,
  current: string,
  step: boolean,
): string | undefined => travel(h.redo, h.undo, current, step, true);
