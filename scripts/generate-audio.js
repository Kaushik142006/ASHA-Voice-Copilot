const fs = require("fs");
const path = require("path");

function createWavBuffer(seconds = 2, freq = 440) {
  const sampleRate = 8000;
  const numSamples = sampleRate * seconds;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  // RIFF header
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);

  // fmt subchunk
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);

  // data subchunk
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  // Sine wave audio data
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.3 * 32767;
    buf.writeInt16LE(Math.floor(sample), 44 + i * 2);
  }

  return buf;
}

const dir = path.join(__dirname, "..", "public", "demo-audio");
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

fs.writeFileSync(path.join(dir, "sunita_mr.wav"), createWavBuffer(2.5, 320));
fs.writeFileSync(path.join(dir, "anita_mr.wav"), createWavBuffer(2.5, 400));
fs.writeFileSync(path.join(dir, "correction_138.wav"), createWavBuffer(1.5, 520));
console.log("Audio fixtures created successfully in public/demo-audio");
