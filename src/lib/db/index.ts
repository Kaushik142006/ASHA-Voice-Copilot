import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// When URL is empty, we're in mock mode — the client calls will all fail gracefully
// and the app falls back to static mock data
export const supabase = supabaseUrl
  ? createClient(supabaseUrl, supabaseKey)
  : null;

export const isMockMode = !supabaseUrl;

export * from "./schema";
