import type { NotifyAdapter, NotifyPayload } from "../adapters";

// ——— Mock Notify ————————————————————————————————————————————
export class MockNotifyAdapter implements NotifyAdapter {
  async send(payload: NotifyPayload): Promise<{ success: boolean; messageId?: string }> {
    const id = `mock-${Date.now()}`;
    console.log(
      `[MockNotify] → ${payload.to} | ${payload.level} | ${payload.message} | id=${id}`
    );
    await new Promise((r) => setTimeout(r, 200));
    return { success: true, messageId: id };
  }
}

// ——— Stub for Telegram/Twilio ———————————————————————————————
export class TelegramNotifyAdapter implements NotifyAdapter {
  async send(_payload: NotifyPayload): Promise<{ success: boolean; messageId?: string }> {
    throw new Error("TelegramNotifyAdapter: not configured. Set NOTIFY_PROVIDER=mock or add token.");
  }
}

export function createNotifyAdapter(): NotifyAdapter {
  const provider = process.env.NOTIFY_PROVIDER ?? "mock";
  switch (provider) {
    case "mock": return new MockNotifyAdapter();
    case "telegram":
    case "twilio":
      return new TelegramNotifyAdapter();
    default: return new MockNotifyAdapter();
  }
}
