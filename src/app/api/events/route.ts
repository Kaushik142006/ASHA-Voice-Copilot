import { realtimeHub } from "@/lib/realtime/hub";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/events — Server-Sent Events for the keyless in-memory/Docker mode.
 * Sends "records-changed" (no patient data); clients re-fetch. With Supabase configured,
 * browsers use Supabase Realtime instead and this stream is not opened.
 */
export async function GET(req: Request) {
  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      send("retry: 3000\n\n");
      const unsub = realtimeHub.subscribe((e) =>
        send(`event: records-changed\ndata: ${JSON.stringify(e)}\n\n`),
      );
      const ping = setInterval(() => send(": ping\n\n"), 25000);
      cleanup = () => {
        clearInterval(ping);
        unsub();
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
