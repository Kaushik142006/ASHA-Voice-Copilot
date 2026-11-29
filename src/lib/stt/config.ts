import { gnaniConfigured } from "@/lib/gnani/speech";
import { bhashiniConfigured } from "./bhashini";
export function speechConfiguration() {
  const selected = (process.env.STT_PROVIDER || "prisma").toLowerCase();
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
