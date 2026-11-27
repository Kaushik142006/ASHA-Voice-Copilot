export type { Locale } from "./request";
export { locales, defaultLocale } from "./request";

export const localeLabels: Record<string, { label: string; native: string }> = {
  en: { label: "English", native: "EN" },
  hi: { label: "Hindi", native: "हिं" },
  mr: { label: "Marathi", native: "मरा" },
  kn: { label: "Kannada", native: "ಕನ್ನ" },
  ta: { label: "Tamil", native: "தமி" },
};
