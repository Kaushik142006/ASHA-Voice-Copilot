import { gnaniConfigured } from "@/lib/gnani/speech";
import { bhashiniConfigured } from "./bhashini";
export function speechConfiguration() {
  // Gnani is the production speech service: with its key present it is used, even if an
  // older deployment still says STT_PROVIDER=sarvam. Only Bhashini (benchmarking) overrides it.
  const requested = (process.env.STT_PROVIDER || "prisma").toLowerCase();
  const selected =
    gnaniConfigured() && requested !== "bhashini" ? "prisma" : requested;
  const configured =
    selected === "prisma"
      ? gnaniConfigured()
      : selected === "bhashini"
        ? bhashiniConfigured()
        : selected === "sarvam" && Boolean(process.env.SARVAM_API_KEY);
  return {
    configured,
    provider: configured
      ? (selected as "prisma" | "sarvam" | "bhashini")
      : ("browser" as const),
    requiresWav:
      configured && (selected === "prisma" || selected === "bhashini"),
  };
}
