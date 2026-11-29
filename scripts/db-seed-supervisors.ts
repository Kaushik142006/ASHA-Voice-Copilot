// Upserts only the demo supervisor profiles (MO, admin); touches no visits or alerts.
import { createClient } from "@supabase/supabase-js";
import { makeDemoSeed } from "../src/lib/db/demoSeed";
for (const file of [".env.local", ".env"]) {
  try {
    (process as typeof process & { loadEnvFile(path: string): void }).loadEnvFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Configure Supabase URL and service-role key locally");
const rows = makeDemoSeed().profiles.filter((p) => p.role === "mo" || p.role === "admin");
const client = createClient(url, key, { auth: { persistSession: false } });
const { error } = await client.from("profiles").upsert(rows, { onConflict: "id" });
if (error) throw new Error(`Supervisor seed failed: ${error.message}`);
console.log("Upserted supervisor profiles:", rows.map((r) => `${r.full_name} (${r.role})`).join(", "));
