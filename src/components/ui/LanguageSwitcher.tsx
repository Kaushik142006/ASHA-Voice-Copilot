"use client";
import { useState, useTransition } from "react";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";

const LOCALES = [
  { code: "en", label: "EN",   full: "English"  },
  { code: "hi", label: "हिं",  full: "हिंदी"   },
  { code: "mr", label: "मरा",  full: "मराठी"   },
  { code: "kn", label: "ಕನ್ನ", full: "ಕನ್ನಡ"  },
  { code: "ta", label: "தமி",  full: "தமிழ்"   },
];

interface LanguageSwitcherProps {
  current?: string;
  onChange?: (locale: string) => void;
  className?: string;
}

export function LanguageSwitcher({ current = "en", onChange, className }: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();

  const handleSelect = (code: string) => {
    setOpen(false);
    // Persist in cookie
    document.cookie = `locale=${code}; path=/; max-age=${60 * 60 * 24 * 365}`;
    startTransition(() => {
      onChange?.(code);
      window.location.reload();
    });
  };

  const currentLocale = LOCALES.find((l) => l.code === current) ?? LOCALES[0];

  return (
    <div className={cn("relative", className)}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-teal-100 hover:bg-white/10 transition-colors"
        aria-label="Change language"
      >
        <Globe className="w-4 h-4" />
        {currentLocale.label}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50 min-w-[140px]">
          {LOCALES.map((locale) => (
            <button
              key={locale.code}
              onClick={() => handleSelect(locale.code)}
              className={cn(
                "w-full text-left px-4 py-2 text-sm flex items-center gap-3 hover:bg-teal-50 transition-colors",
                locale.code === current ? "text-teal-700 font-semibold" : "text-gray-700"
              )}
            >
              <span className="w-8 font-medium text-center">{locale.label}</span>
              <span className="text-gray-400 text-xs">{locale.full}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
