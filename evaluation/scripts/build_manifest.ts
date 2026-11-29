#!/usr/bin/env npx tsx
import fs from "node:fs/promises";
import path from "node:path";
type Lang = "hi" | "mr" | "kn" | "ta";
export type ConsentMarker = {
  recordingConsent: boolean;
  thirdPartyProcessingConsent: boolean;
  licenseApproved: boolean;
  recordedAt?: string;
};
export async function buildManifest(
  inputDir: string,
  consentPath: string,
  outFile = "evaluation/manifest.live.json",
) {
  const consent = JSON.parse(await fs.readFile(consentPath, "utf8")) as Record<
    string,
    ConsentMarker
  >;
  const scripts = new Map<string, any>();
  for (const lang of ["hi", "mr", "kn", "ta"] as Lang[]) {
    for (const line of (
      await fs.readFile(`evaluation/scripts/${lang}.jsonl`, "utf8")
    )
      .split(/\r?\n/)
      .filter(Boolean)) {
      const row = JSON.parse(line);
      scripts.set(`${lang}:${row.id}`, row);
    }
  }
  const files = await walk(inputDir),
    manifest = [];
  for (const file of files.filter((f) => f.toLowerCase().endsWith(".wav"))) {
    const base = path.basename(file, ".wav"),
      m = base.match(/^(hi|mr|kn|ta)_([A-Za-z0-9-]+)_([A-Za-z0-9-]+)$/);
    if (!m)
      throw new Error(
        `Invalid recording filename: ${base}. Expected <lang>_<speaker-pseudonym>_<script-id>.wav`,
      );
    const [, lang, speaker, id] = m,
      ref = scripts.get(`${lang}:${id}`);
    if (!ref)
      throw new Error(`No fictional script ground truth for ${lang}:${id}`);
    const marker = consent[speaker];
    if (!marker?.recordingConsent)
      throw new Error(`Missing recording consent marker for ${speaker}`);
    const stat = await fs.stat(file);
    if (!stat.size) throw new Error(`Empty recording: ${base}`);
    manifest.push({
      id,
      clip: path.resolve(file),
      lang,
      reference_text: ref.text,
      expected: ref.expected,
      is_urgent: ref.is_urgent,
      speaker_id: speaker,
      recording_consent: true,
      cloud_upload_licensed:
        marker.thirdPartyProcessingConsent && marker.licenseApproved,
    });
  }
  if (!manifest.length) throw new Error("No matching WAV recordings found");
  await fs.writeFile(outFile, JSON.stringify(manifest, null, 2));
  return manifest;
}
async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}
if (process.argv[1]?.endsWith("build_manifest.ts")) {
  const a = process.argv.slice(2),
    get = (k: string, d: string) => {
      const i = a.indexOf(k);
      return i < 0 ? d : a[i + 1];
    };
  buildManifest(
    get("--input", "evaluation/recordings"),
    get("--consent", "evaluation/recordings/consent.json"),
    get("--out", "evaluation/manifest.live.json"),
  )
    .then((m) =>
      console.log(`Wrote ${m.length} consent-checked fictional recordings.`),
    )
    .catch((e) => {
      console.error(String(e));
      process.exitCode = 1;
    });
}
