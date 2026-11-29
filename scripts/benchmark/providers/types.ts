export type Lang = "hi" | "mr" | "kn" | "ta";
export type ProviderResult = {
  text?: string;
  wav?: Buffer;
  raw: unknown;
  latencyMs: number;
  firstAudioByteMs?: number;
};
export type ClipInput = {
  id: string;
  lang: Lang;
  text: string;
  audio: Buffer;
  mock?: boolean;
};
export type Adapter = {
  id: string;
  kind: "stt" | "tts";
  envKeys: string[];
  missingReason(): string | null;
  run(clip: ClipInput): Promise<ProviderResult>;
};
