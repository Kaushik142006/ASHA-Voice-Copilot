"use client";
import { useEffect, useRef } from "react";

const POLL_MS = 30000;

/**
 * Calls onChange whenever visits or alerts change on the server.
 * - Supabase configured (NEXT_PUBLIC_SUPABASE_URL + anon key): Supabase Realtime broadcast
 *   "records-changed" on "asha-demo-records" (sent by migration 002 triggers, no patient data).
 * - Otherwise: Server-Sent Events from /api/events (in-memory/Docker mode).
 * - Always: a 30 s poll as a fallback, and a refresh when the tab becomes visible.
 */
export function useLiveRecords(onChange: () => void, enabled = true) {
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    if (!enabled) return;
    let closed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Coalesce bursts (visit + alert triggers) into one refetch.
    const fire = () => {
      if (closed) return;
      clearTimeout(timer);
      timer = setTimeout(() => cb.current(), 150);
    };
    const cleanups: Array<() => void> = [];

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && anon) {
      import("@supabase/supabase-js")
        .then(({ createClient }) => {
          if (closed) return;
          const client = createClient(url, anon, {
            auth: { persistSession: false, autoRefreshToken: false },
          });
          const channel = client
            .channel("asha-demo-records")
            .on("broadcast", { event: "records-changed" }, fire)
            .subscribe();
          cleanups.push(() => {
            client.removeChannel(channel);
          });
        })
        .catch(() => console.warn("Realtime unavailable; polling"));
    } else if (typeof EventSource !== "undefined") {
      const es = new EventSource("/api/events");
      es.addEventListener("records-changed", fire);
      cleanups.push(() => es.close());
    }

    const poll = setInterval(fire, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && fire();
    document.addEventListener("visibilitychange", onVisible);
    cleanups.push(() => {
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    });

    return () => {
      closed = true;
      clearTimeout(timer);
      cleanups.forEach((c) => c());
    };
  }, [enabled]);
}
