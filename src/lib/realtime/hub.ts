// Server-only change notifier for the keyless in-memory mode.
// Stored on globalThis so every route bundle in one Node process shares it.
// Events carry no patient data: clients re-fetch through the API.
export type RecordsChanged = { type: string; at: string };
type Listener = (event: RecordsChanged) => void;

const g = globalThis as typeof globalThis & { __ashaHub?: Set<Listener> };
const listeners = (g.__ashaHub ??= new Set<Listener>());

export const realtimeHub = {
  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  publish(type: string) {
    const event = { type, at: new Date().toISOString() };
    for (const fn of listeners) {
      try {
        fn(event);
      } catch {
        console.warn("Realtime listener failed");
      }
    }
  },
  get size() {
    return listeners.size;
  },
};
