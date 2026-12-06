// localStorage that never takes the app down. Storage can be blocked (private
// windows, disabled site data, sandboxed embeds), full, or hold corrupt data from
// an older build; in all of those cases we fall back to defaults and carry on.

export function load<T>(
  key: string,
  fallback: T,
  valid: (v: unknown) => v is T,
): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const v: unknown = JSON.parse(raw);
    return valid(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* blocked or full: settings just won't persist */
  }
}

// Validators for the shapes we store.
export const isNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

export function isRecordOf<V>(check: (x: unknown) => x is V) {
  return (v: unknown): v is Record<string, V> =>
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v) &&
    Object.values(v).every(check);
}
export const isString = (v: unknown): v is string => typeof v === "string";
export const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
