export const recordingScripts = [
  {
    id: "hindi-urgent",
    label: "case_hi",
    language: "hi",
    text: "पूजा जाधव, वडगांव, छठा महीना, बीपी 120 बाय 78, हीमोग्लोबिन 6.4।",
    expected: {
      gestation_months: 6,
      bp_systolic: 120,
      bp_diastolic: 78,
      hemoglobin: 6.4,
      risk_level: "Urgent",
    },
  },
  {
    id: "marathi-refer",
    label: "case_mr",
    language: "mr",
    text: "सुनीता शिंदे, रामपूर, सातवा महिना, बीपी 135 बाय 88, हिमोग्लोबिन 8.2।",
    expected: {
      gestation_months: 7,
      bp_systolic: 135,
      bp_diastolic: 88,
      hemoglobin: 8.2,
      risk_level: "Refer",
    },
  },
  {
    id: "kannada-normal",
    label: "case_kn",
    language: "kn",
    text: "ಗೀತಾ ರಾವ್, ಶಿರೂರ್, ಎಂಟನೇ ತಿಂಗಳು, ಬಿಪಿ 118 ಬೈ 76, ಹಿಮೋಗ್ಲೋಬಿನ್ 11.5.",
    expected: {
      gestation_months: 8,
      bp_systolic: 118,
      bp_diastolic: 76,
      hemoglobin: 11.5,
      risk_level: "Normal",
    },
  },
  {
    id: "code-mixed",
    label: "case_mixed",
    language: "hi",
    text: "पूजा जाधव, six months pregnant, BP 150 by 96, haemoglobin 11.5, bleeding नहीं है।",
    expected: {
      gestation_months: 6,
      bp_systolic: 150,
      bp_diastolic: 96,
      hemoglobin: 11.5,
      negative_symptoms: ["bleeding"],
      risk_level: "Refer",
    },
  },
] as const;
/** Mono 16-bit PCM WAV, linearly resampled to 16 kHz for STT compatibility. */
export function pcmWav(
  channels: Float32Array[],
  inputRate: number,
): ArrayBuffer {
  if (
    !channels.length ||
    !channels[0].length ||
    !Number.isFinite(inputRate) ||
    inputRate < 8000 ||
    channels.some((c) => c.length !== channels[0].length)
  )
    throw new Error("Invalid audio");
  const rate = 16000,
    frames = Math.floor((channels[0].length * rate) / inputRate);
  if (frames < 1 || frames > 46 * rate)
    throw new Error("Invalid recording length");
  const buffer = new ArrayBuffer(44 + frames * 2),
    v = new DataView(buffer);
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(offset + i, s.charCodeAt(i));
  };
  text(0, "RIFF");
  v.setUint32(4, 36 + frames * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, frames * 2, true);
  for (let i = 0; i < frames; i++) {
    const pos = (i * inputRate) / rate,
      a = Math.floor(pos),
      b = Math.min(a + 1, channels[0].length - 1),
      fraction = pos - a;
    let sample = 0;
    for (const channel of channels)
      sample += channel[a] * (1 - fraction) + channel[b] * fraction;
    sample = Math.max(-1, Math.min(1, sample / channels.length));
    v.setInt16(
      44 + i * 2,
      Math.round(sample * (sample < 0 ? 32768 : 32767)),
      true,
    );
  }
  return buffer;
}
