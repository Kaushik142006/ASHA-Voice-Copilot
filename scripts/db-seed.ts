import { createClient } from "@supabase/supabase-js";
import { makeDemoSeed } from "../src/lib/db/demoSeed";
import { SnapshotSchema } from "../src/lib/db/repository";
for (const file of [".env.local", ".env"]) {
  try {
    (
      process as typeof process & { loadEnvFile(path: string): void }
    ).loadEnvFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
const seed = SnapshotSchema.parse(makeDemoSeed());
console.log("Fictional demo dataset validated:", {
  women: seed.beneficiaries.length,
  workers: seed.ashas.length,
  villages: seed.villages.length,
  visits: seed.visits.length,
});
if (process.argv.includes("--apply")) {
  if (process.env.ALLOW_DEMO_SEED !== "true")
    throw new Error(
      "Set ALLOW_DEMO_SEED=true explicitly to upsert fictional seed records",
    );
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error(
      "Configure Supabase URL and server service-role key locally; do not paste them into chat",
    );
  const client = createClient(url, key, { auth: { persistSession: false } });
  // FK order matters; there are no production records or Auth-user fixtures in this script.
  for (const table of [
    "facilities",
    "villages",
    "profiles",
    "ashas",
    "beneficiaries",
    "visits",
    "alerts",
    "settings",
  ] as const) {
    const { error } = await client
      .from(table)
      .upsert(seed[table] as Record<string, unknown>[], {
        onConflict: table === "settings" ? "profile_id" : "id",
      });
    if (error)
      throw new Error(
        `Seed failed at ${table}; check migrations. No success was reported.`,
      );
    console.log(`Seeded ${table}: ${seed[table].length}`);
  }
} else {
  console.log(
    "Validation only. To seed your demo project: ALLOW_DEMO_SEED=true pnpm db:seed --apply",
  );
}
