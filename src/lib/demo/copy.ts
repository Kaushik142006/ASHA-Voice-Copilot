import en from "@/messages/en.json";
import hi from "@/messages/hi.json";
import mr from "@/messages/mr.json";
import kn from "@/messages/kn.json";
import ta from "@/messages/ta.json";
export const featureMessages = { en, hi, mr, kn, ta };
export type FeatureLocale = keyof typeof featureMessages;
export function cookieLocale(): FeatureLocale {
  const value = document.cookie.match(/(?:^|;\s*)locale=([^;]+)/)?.[1];
  return value && value in featureMessages ? (value as FeatureLocale) : "en";
}
