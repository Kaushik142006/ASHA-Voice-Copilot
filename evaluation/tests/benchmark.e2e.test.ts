import { it, expect } from "vitest";
import fs from "node:fs/promises";
import { runBenchmark, safeFailureReason } from "../../scripts/benchmark/run";
it("keeps useful Prisma validation failures in the result", () => {
  expect(
    safeFailureReason(new Error("Prisma expects the app’s mono 16 kHz WAV")),
  ).toBe("Prisma expects the app’s mono 16 kHz WAV");
});
it("preserves Prisma HTTP status without exposing arbitrary error bodies", () => {
  expect(safeFailureReason(new Error("Prisma request failed (401)"))).toBe(
    "Prisma request failed (401)",
  );
  expect(safeFailureReason(new Error("Bearer secret-provider-response"))).toBe(
    "provider request failed",
  );
});
it("full four-language dry run executes all six mock adapters and writes every deliverable", async () => {
  const r = await runBenchmark({
    dry: true,
    synthetic: false,
    allow: false,
    extractor: "local",
    manifest: "evaluation/manifest.dry-run.json",
    providers: ["all"],
    langs: ["hi", "mr", "kn", "ta"],
    limit: Infinity,
    seed: 41,
  });
  expect(r.clips).toBe(160);
  expect(r.stt_rows).toBe(480);
  expect(r.voice_rows).toBe(480);
  const dir = r.result_dir;
  for (const f of [
    "per_clip.csv",
    "voice.csv",
    "listener_blind.csv",
    "summary.json",
    "report.md",
  ])
    expect((await fs.stat(`${dir}/${f}`)).isFile()).toBe(true);
  const summary = JSON.parse(await fs.readFile(`${dir}/summary.json`, "utf8"));
  expect(summary.dry_run).toBe(true);
  expect(Object.keys(summary.stt)).toHaveLength(12);
  expect(Object.keys(summary.voice)).toHaveLength(12);
  expect(
    new Set(
      summary.voice_clips.map(
        (clip: { audio_file: string }) => clip.audio_file,
      ),
    ),
  ).toHaveLength(480);
  expect(summary.scorecard["gnani-prisma-v3"].weights).toMatchObject({
    safety: 40,
    field_accuracy: 25,
    latency: 15,
    cost: 10,
    coverage: 10,
  });
  expect(summary.decision).toContain("no winner");
}, 120_000);
it("live mode refuses cloud processing without the explicit opt-in", async () => {
  await expect(
    runBenchmark({
      dry: false,
      synthetic: false,
      allow: false,
      extractor: "local",
      manifest: "evaluation/manifest.dry-run.json",
      providers: ["all"],
      langs: ["hi"],
      limit: 1,
      seed: 41,
    }),
  ).rejects.toThrow("require --allow-cloud-upload");
});
