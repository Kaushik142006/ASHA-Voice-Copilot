type RealtimeListener = (event: { type: string; payload: unknown }) => void;

class RealtimeEventHub {
  private static instance: RealtimeEventHub;
  private listeners: Set<RealtimeListener> = new Set();

  private constructor() {}

  public static getInstance(): RealtimeEventHub {
    if (!RealtimeEventHub.instance) {
      RealtimeEventHub.instance = new RealtimeEventHub();
    }
    return RealtimeEventHub.instance;
  }

  public subscribe(listener: RealtimeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public publish(type: string, payload: unknown) {
    this.listeners.forEach((listener) => {
      try {
        listener({ type, payload });
      } catch (err) {
        console.error("Realtime event delivery error:", err);
      }
    });
  }
}

export const realtimeHub = RealtimeEventHub.getInstance();
