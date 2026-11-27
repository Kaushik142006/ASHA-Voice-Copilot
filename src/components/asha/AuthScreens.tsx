"use client";

import React, { useState } from "react";
import { Mic, ArrowRight, ShieldCheck, Heart } from "lucide-react";

interface SplashScreenProps {
  onStart: () => void;
  onLanguageSelect?: () => void;
}

export function SplashScreen({ onStart }: SplashScreenProps) {
  return (
    <div className="flex flex-col items-center justify-between min-h-[812px] h-full p-6 bg-gradient-to-b from-[#0B3B3F] to-[#0F766E] text-white">
      {/* Top Branding */}
      <div className="w-full flex justify-between items-center pt-8">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
            <Heart className="w-4 h-4 text-white" />
          </div>
          <span className="text-xs uppercase tracking-wider font-semibold text-teal-200">
            NHM · Government of Maharashtra
          </span>
        </div>
        <span className="text-xs bg-white/10 px-2.5 py-1 rounded-full text-teal-100">
          v1.0
        </span>
      </div>

      {/* Hero Visual */}
      <div className="flex flex-col items-center text-center my-auto">
        <div className="relative mb-8">
          <div className="w-28 h-28 rounded-full bg-white/10 flex items-center justify-center animate-pulse">
            <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center shadow-lg">
              <Mic className="w-10 h-10 text-white" />
            </div>
          </div>
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight mb-2">
          ASHA Voice Copilot
        </h1>
        <p className="text-teal-100 text-sm max-w-xs mb-6">
          बोलून नोंद करा · आवाजाने सुरक्षित आरोग्य
        </p>

        {/* Feature Highlights */}
        <div className="grid grid-cols-2 gap-3 w-full max-w-xs text-left mb-4">
          <div className="bg-white/10 backdrop-blur rounded-xl p-3 border border-white/10">
            <span className="text-xs text-teal-200 block font-medium">स्थानिक भाषा</span>
            <span className="text-sm font-semibold text-white">५ भाषा समर्थन</span>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-xl p-3 border border-white/10">
            <span className="text-xs text-teal-200 block font-medium">ऑफलाइन सक्षम</span>
            <span className="text-sm font-semibold text-white">विना नेटवर्क नोंद</span>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1 rounded-full text-xs text-teal-100">
          <ShieldCheck className="w-3.5 h-3.5 text-teal-200" />
          <span>Flags only. Does not diagnose.</span>
        </div>
      </div>

      {/* Action Button */}
      <div className="w-full pb-8">
        <button
          onClick={onStart}
          className="w-full h-14 bg-white text-teal-900 rounded-2xl font-bold text-base flex items-center justify-center gap-3 shadow-lg active:scale-98 transition-transform"
        >
          <span>सुरू करा · Get Started</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

interface LanguageSelectScreenProps {
  currentLanguage: string;
  onSelect: (lang: string) => void;
}

export function LanguageSelectScreen({ currentLanguage, onSelect }: LanguageSelectScreenProps) {
  const languages = [
    { code: "mr", native: "मराठी", script: "Marathi", region: "महाराष्ट्र" },
    { code: "hi", native: "हिंदी", script: "Hindi", region: "उत्तर भारत" },
    { code: "kn", native: "ಕನ್ನಡ", script: "Kannada", region: "ಕರ್ನಾಟಕ" },
    { code: "ta", native: "தமிழ்", script: "Tamil", region: "தமிழ்நாடு" },
    { code: "en", native: "English", script: "English", region: "National UI" },
  ];

  return (
    <div className="flex flex-col min-h-[812px] h-full p-6 bg-page-bg">
      <div className="pt-6 pb-4">
        <span className="text-xs font-semibold text-teal-700 tracking-wider uppercase">
          Step 1 of 2
        </span>
        <h2 className="text-2xl font-bold text-teal-900 mt-1">भाषा निवडा</h2>
        <p className="text-gray-500 text-sm">Select your primary speaking language</p>
      </div>

      <div className="space-y-3.5 my-auto py-4">
        {languages.map((l) => {
          const selected = currentLanguage === l.code;
          return (
            <button
              key={l.code}
              onClick={() => onSelect(l.code)}
              className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${
                selected
                  ? "bg-white border-teal-600 shadow-md ring-2 ring-teal-500/20"
                  : "bg-white/80 border-gray-200 hover:border-teal-300"
              }`}
            >
              <div>
                <span className="text-xl font-bold text-gray-900 block leading-tight">
                  {l.native}
                </span>
                <span className="text-xs text-gray-400 font-medium">
                  {l.script} · {l.region}
                </span>
              </div>
              <div
                className={`w-6 h-6 rounded-full border flex items-center justify-center ${
                  selected ? "border-teal-600 bg-teal-600 text-white" : "border-gray-300"
                }`}
              >
                {selected && <div className="w-2 h-2 rounded-full bg-white" />}
              </div>
            </button>
          );
        })}
      </div>

      <div className="pt-4 pb-6 text-center">
        <p className="text-xs text-gray-400">
          तुम्ही ही भाषा नंतर Settings मधून कधीही बदलू शकता
        </p>
      </div>
    </div>
  );
}

interface LoginScreenProps {
  onLogin: (phone: string) => void;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [phone, setPhone] = useState("9876543210");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");

  return (
    <div className="flex flex-col min-h-[812px] h-full p-6 bg-page-bg justify-between">
      <div className="pt-8">
        <div className="w-12 h-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center font-bold mb-4">
          <Heart className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold text-teal-900">ASHA लॉगिन</h2>
        <p className="text-gray-500 text-sm mt-1">
          Enter your registered mobile number
        </p>
      </div>

      <div className="my-auto space-y-4">
        {step === "phone" ? (
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-2 uppercase">
              मोबाईल नंबर (Phone Number)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-4 font-semibold text-gray-500 text-base">
                +91
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={10}
                className="w-full h-14 pl-14 pr-4 bg-white border border-gray-200 rounded-2xl text-lg font-bold text-gray-800 tracking-wider focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                placeholder="9876543210"
              />
            </div>
            <p className="text-xs text-gray-400 mt-2">
              Mock mode: Defaults to ASHA Rupali Patil (Rampur)
            </p>
          </div>
        ) : (
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-2 uppercase">
              OTP प्रविष्ट करा (Enter OTP)
            </label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              maxLength={6}
              className="w-full h-14 px-4 bg-white border border-gray-200 rounded-2xl text-xl font-bold text-center text-gray-800 tracking-widest focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
              placeholder="123456"
            />
            <p className="text-xs text-teal-700 mt-2 font-medium">
              Demo OTP: 123456 (Auto-filled or type 123456)
            </p>
          </div>
        )}
      </div>

      <div className="pb-8 space-y-3">
        {step === "phone" ? (
          <button
            onClick={() => {
              setOtp("123456");
              setStep("otp");
            }}
            className="w-full h-14 bg-teal-800 text-white rounded-2xl font-bold text-base active:scale-98 transition-transform"
          >
            OTP मिळवा (Send OTP)
          </button>
        ) : (
          <button
            onClick={() => onLogin(phone)}
            className="w-full h-14 bg-teal-800 text-white rounded-2xl font-bold text-base active:scale-98 transition-transform"
          >
            पडताळणी करा (Verify & Login)
          </button>
        )}
      </div>
    </div>
  );
}

interface PinScreenProps {
  onComplete: (pin: string) => void;
}

export function PinScreen({ onComplete }: PinScreenProps) {
  const [pin, setPin] = useState("");

  const handleDigit = (d: string) => {
    if (pin.length < 4) {
      const next = pin + d;
      setPin(next);
      if (next.length === 4) {
        setTimeout(() => onComplete(next), 200);
      }
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
  };

  return (
    <div className="flex flex-col min-h-[812px] h-full p-6 bg-page-bg justify-between">
      <div className="pt-8 text-center">
        <h2 className="text-2xl font-bold text-teal-900">सुरक्षा पिन सेट करा</h2>
        <p className="text-gray-500 text-sm mt-1">Set 4-digit quick unlock PIN</p>

        {/* Pin Dots */}
        <div className="flex justify-center gap-4 mt-8">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`w-4 h-4 rounded-full transition-all ${
                pin.length > i ? "bg-teal-700 scale-125" : "bg-gray-300"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Large keypad for one-thumb easy use */}
      <div className="grid grid-cols-3 gap-3 max-w-xs mx-auto w-full pb-8">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            onClick={() => handleDigit(String(n))}
            className="h-16 rounded-2xl bg-white border border-gray-100 text-2xl font-bold text-gray-800 shadow-sm active:bg-teal-50 active:scale-95 transition-all tabular-nums"
          >
            {n}
          </button>
        ))}
        <div />
        <button
          onClick={() => handleDigit("0")}
          className="h-16 rounded-2xl bg-white border border-gray-100 text-2xl font-bold text-gray-800 shadow-sm active:bg-teal-50 active:scale-95 transition-all tabular-nums"
        >
          0
        </button>
        <button
          onClick={handleBackspace}
          className="h-16 rounded-2xl bg-white border border-gray-100 text-sm font-semibold text-gray-600 shadow-sm active:bg-red-50 active:scale-95 transition-all"
        >
          हटवा (Del)
        </button>
      </div>
    </div>
  );
}
