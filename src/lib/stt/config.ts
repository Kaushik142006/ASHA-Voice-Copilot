import { bhashiniConfigured } from "./bhashini";
export function speechConfiguration() {
  const selected = (
    process.env.STT_PROVIDER ||
    (process.env.SARVAM_API_KEY
      ? "sarvam"
      : bhashiniConfigured()
        ? "bhashini"
        : "browser")
  ).toLowerCase();
  const configured =
    selected === "bhashini"
      ? bhashiniConfigured()
      : selected === "sarvam" && Boolean(process.env.SARVAM_API_KEY);
  return {
    configured,
    provider: configured
      ? (selected as "sarvam" | "bhashini")
      : ("browser" as const),
    requiresWav: configured && selected === "bhashini",
  };
}
