// Minimal in-memory localStorage for tests running in Node.
export function installStorage(): Record<string, string> {
  const store: Record<string, string> = {};
  (
    globalThis as { localStorage?: Pick<Storage, "getItem" | "setItem"> }
  ).localStorage = {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => {
      store[k] = String(v);
    },
  };
  return store;
}
