import en from "@/messages/en.json";
import mr from "@/messages/mr.json";
import hi from "@/messages/hi.json";
import kn from "@/messages/kn.json";
import ta from "@/messages/ta.json";
import type { Locale } from "./types";
export type MessageKey = keyof typeof en.field;
export const dictionaries = {
  en: en.field,
  mr: mr.field,
  hi: hi.field,
  kn: kn.field,
  ta: ta.field,
};
export const languages: { id: Locale; label: string; voice: string }[] = [
  { id: "en", label: "English", voice: "en-IN" },
  { id: "mr", label: "मराठी", voice: "mr-IN" },
  { id: "hi", label: "हिन्दी", voice: "hi-IN" },
  { id: "kn", label: "ಕನ್ನಡ", voice: "kn-IN" },
  { id: "ta", label: "தமிழ்", voice: "ta-IN" },
];
export function translate(locale: Locale, key: MessageKey): string {
  return dictionaries[locale][key] ?? en.field[key];
}
