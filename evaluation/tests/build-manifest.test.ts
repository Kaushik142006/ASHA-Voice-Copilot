import { describe, it, expect } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildManifest } from "../scripts/build_manifest";
describe("recorded manifest builder", () => {
  it("maps consented recording to fictional script ground truth", async () => {
    const d = await fs.mkdtemp(path.join(os.tmpdir(), "asha-manifest-"));
    const input = path.join(d, "audio");
    await fs.mkdir(input);
    await fs.writeFile(
      path.join(input, "hi_spk1_hi-01.wav"),
      Buffer.from("RIFF"),
    );
    const c = path.join(d, "consent.json"),
      out = path.join(d, "manifest.json");
    await fs.writeFile(
      c,
      JSON.stringify({
        spk1: {
          recordingConsent: true,
          thirdPartyProcessingConsent: true,
          licenseApproved: true,
        },
      }),
    );
    const rows = await buildManifest(input, c, out);
    expect(rows[0]).toMatchObject({
      id: "hi-01",
      lang: "hi",
      speaker_id: "spk1",
      recording_consent: true,
      cloud_upload_licensed: true,
    });
    await fs.rm(d, { recursive: true, force: true });
  });
  it("rejects a recording without an affirmative marker", async () => {
    const d = await fs.mkdtemp(path.join(os.tmpdir(), "asha-manifest-"));
    const input = path.join(d, "audio");
    await fs.mkdir(input);
    await fs.writeFile(
      path.join(input, "kn_spk1_kn-01.wav"),
      Buffer.from("RIFF"),
    );
    const c = path.join(d, "consent.json");
    await fs.writeFile(c, JSON.stringify({}));
    await expect(
      buildManifest(input, c, path.join(d, "out.json")),
    ).rejects.toThrow("Missing recording consent");
    await fs.rm(d, { recursive: true, force: true });
  });
  it("keeps cloud upload disabled when third-party consent is absent", async () => {
    const d = await fs.mkdtemp(path.join(os.tmpdir(), "asha-manifest-"));
    const input = path.join(d, "audio");
    await fs.mkdir(input);
    await fs.writeFile(
      path.join(input, "ta_spk1_ta-01.wav"),
      Buffer.from("RIFF"),
    );
    const c = path.join(d, "consent.json");
    await fs.writeFile(
      c,
      JSON.stringify({
        spk1: {
          recordingConsent: true,
          thirdPartyProcessingConsent: false,
          licenseApproved: true,
        },
      }),
    );
    const rows = await buildManifest(input, c, path.join(d, "out.json"));
    expect(rows[0].cloud_upload_licensed).toBe(false);
    await fs.rm(d, { recursive: true, force: true });
  });
});
