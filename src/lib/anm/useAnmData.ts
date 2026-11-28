"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveRecords } from "@/lib/realtime/useLiveRecords";
import type { AnmRecords } from "./stats";
import type { Facility, Profile } from "@/lib/db/schema";
import type { Settings } from "@/lib/db/repository";

export type AnmData = AnmRecords & {
  facility: Facility | null;
  anm: Profile | null;
  settings: Settings | null;
  generated_at: string;
  storage: "memory" | "supabase";
};

/**
 * Loads /api/anm/data and refreshes it on every live change.
 * A failed refresh is retried (2 s, 5 s) and keeps the last good data on screen;
 * `error` is only set when nothing has loaded, `stale` when the shown data is old.
 */
export function useAnmData() {
  const [data, setData] = useState<AnmData | null>(null);
  const [error, setError] = useState(false);
  const [stale, setStale] = useState(false);
  const inFlight = useRef(false);
  const hasData = useRef(false);
  const again = useRef(false);
  const load = useCallback(async () => {
    if (inFlight.current) {
      again.current = true; // coalesce bursts of live events into one more fetch
      return;
    }
    inFlight.current = true;
    try {
      for (const wait of [0, 2000, 5000]) {
        if (wait) await new Promise((r) => setTimeout(r, wait));
        try {
          const res = await fetch("/api/anm/data", { cache: "no-store" });
          if (!res.ok) throw new Error(String(res.status));
          setData(await res.json());
          hasData.current = true;
          setError(false);
          setStale(false);
          return;
        } catch {
          /* retry */
        }
      }
      setStale(true);
      if (!hasData.current) setError(true);
    } finally {
      inFlight.current = false;
      if (again.current) {
        again.current = false;
        void load();
      }
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useLiveRecords(load);
  return { data, error, stale, reload: load };
}
