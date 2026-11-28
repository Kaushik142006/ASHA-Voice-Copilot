import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
let missing = 0;
for (const id of [
  "hindi-urgent",
  "marathi-refer",
  "kannada-normal",
  "code-mixed",
]) {
  try {
    const dir = new URL("../public/demo-audio/", import.meta.url),
      audio = await readFile(new URL(`${id}.wav`, dir)),
      meta = JSON.parse(
        await readFile(new URL(`${id}.permission.json`, dir), "utf8"),
      );
    if (
      audio.toString("ascii", 0, 4) !== "RIFF" ||
      audio.toString("ascii", 8, 12) !== "WAVE" ||
      audio.readUInt16LE(20) !== 1 ||
      audio.readUInt16LE(22) !== 1 ||
      audio.readUInt32LE(24) !== 16000 ||
      audio.readUInt16LE(34) !== 16 ||
      audio.readUInt32LE(40) !== audio.length - 44
    )
      throw new Error("Expected mono 16-bit 16 kHz PCM WAV");
    if (
      meta.script_id !== id ||
      meta.filename !== `${id}.wav` ||
      meta.source !== "human-recording" ||
      !meta.fictional_data ||
      meta.publish_permission?.accepted !== true ||
      !meta.publish_permission?.text ||
      !meta.speaker_alias ||
      meta.sha256 !== createHash("sha256").update(audio).digest("hex")
    )
      throw new Error("Permission metadata or file hash mismatch");
    console.log(`${id}: files valid; human review still required`);
  } catch (e) {
    missing++;
    console.error(
      `${id}: ${e.code === "ENOENT" ? "recording/permission not supplied" : e.message}`,
    );
  }
}
if (missing) process.exitCode = 1;
