# Human demo recordings — pending

The old WAV files were sine-wave test tones and have been removed. No human recording has been provided yet.

Open `/dev/recordings` on localhost or HTTPS. A willing adult speaker reads a fictional script, enters a pseudonym and agrees to public redistribution before recording. Audio stays in the browser; this page does not upload it or send it to a speech service. It exports mono 16 kHz PCM WAV and a permission JSON with the script, expected readings, date and SHA-256. This is a speaker attestation, not independently verified consent.

For each of `hindi-urgent`, `marathi-refer`, `kannada-normal`, and `code-mixed`:

1. Download both `<id>.wav` and `<id>.permission.json`.
2. Have the team listen, check every word/number and confirm the speaker understands public publication. Use no real patient information.
3. Copy both files here only after that review. Do not substitute generated speech or claim it is a human recording.
4. Run `pnpm recordings:check`. This checks file structure, hashes and permission metadata; it cannot judge speech intelligibility or prove identity/consent.

Task 3.6 remains pending until all four reviewed pairs exist. Publishing new media is intentionally manual.
