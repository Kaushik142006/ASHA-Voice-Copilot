"use client";
import { useCallback, useEffect, useState } from "react";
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

/** Loads /api/anm/data and refreshes it on every live change. */
export function useAnmData() {
  const [data, setData] = useState<AnmData | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/anm/data", { cache: "no-store" });
      if (!res.ok) throw new Error();
      setData(await res.json());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useLiveRecords(load);
  return { data, error, reload: load };
}
