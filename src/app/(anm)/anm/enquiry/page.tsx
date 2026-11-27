"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { Search, Mic, Sparkles, Clock, MapPin, ChevronRight, AlertCircle } from "lucide-react";
import { RiskBadge } from "@/components/ui/RiskBadge";

export default function EnquiryPage() {
  const [query, setQuery] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [results, setResults] = useState<Array<{
    title: string;
    patient: string;
    village: string;
    details: string;
    level: "Normal" | "Refer" | "Urgent";
    date: string;
  }> | null>(null);

  const sampleChips = [
    "Sunita's last visit",
    "Urgent cases in Shirur this week",
    "High BP readings above 140",
    "Anita Pawar history",
  ];

  const handleSearch = (q: string) => {
    setQuery(q);
    const lower = q.toLowerCase();

    // Natural Language Search Parser (Rules first, fallback to search)
    if (lower.includes("sunita")) {
      setResults([
        {
          title: "Visit Record #v-001 (Sunita Shinde)",
          patient: "Sunita Shinde",
          village: "Rampur",
          details: "7 Months Pregnant · BP 135/88 · Hb 8.2 g/dL · Low haemoglobin flagged for referral",
          level: "Refer",
          date: "Today, 10:24 AM",
        },
      ]);
    } else if (lower.includes("anita") || lower.includes("urgent")) {
      setResults([
        {
          title: "Critical Alert #a-002 (Anita Pawar)",
          patient: "Anita Pawar",
          village: "Rampur",
          details: "8 Months Pregnant · BP 152/104 · Severe headache danger sign · Urgent hospital referral required",
          level: "Urgent",
          date: "Today, 09:50 AM",
        },
      ]);
    } else if (lower.includes("shirur")) {
      setResults([
        {
          title: "Routine Visit (Kavita Kamble)",
          patient: "Kavita Kamble",
          village: "Shirur",
          details: "5 Months Pregnant · BP 118/76 · Hb 11.2 g/dL · All maternal readings within normal thresholds",
          level: "Normal",
          date: "Today, 09:32 AM",
        },
      ]);
    } else {
      setResults([
        {
          title: "Matched Record (Pooja Jadhav)",
          patient: "Pooja Jadhav",
          village: "Wadgaon",
          details: "6 Months Pregnant · BP 120/78 · Critical Hb 6.4 g/dL · Urgent referral flagged",
          level: "Urgent",
          date: "Today, 08:45 AM",
        },
      ]);
    }
  };

  const handleVoiceMic = () => {
    setIsListening(true);
    setTimeout(() => {
      setIsListening(false);
      handleSearch("Sunita's last visit");
    }, 1200);
  };

  return (
    <AppShell mode="anm">
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="text-center pt-2 pb-2">
          <div className="w-12 h-12 rounded-2xl bg-teal-800 text-white flex items-center justify-center mx-auto mb-3 shadow-sm">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-black text-teal-950">ANM Natural Language Enquiry</h1>
          <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
            Ask any question in English or Marathi about home visits, patient history, or village coverage
          </p>
        </div>

        {/* Big Search Bar */}
        <div className="relative">
          <div className="flex items-center bg-white rounded-3xl border border-gray-200 shadow-md p-2">
            <Search className="w-5 h-5 text-gray-400 ml-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch(query)}
              placeholder="उदा. 'Sunita's last visit' किंवा 'Urgent cases in Shirur'..."
              className="w-full h-12 px-4 text-sm font-semibold text-gray-800 focus:outline-none"
            />
            <button
              onClick={handleVoiceMic}
              className={`h-11 px-4 rounded-2xl border flex items-center gap-2 text-xs font-bold transition-all ${
                isListening
                  ? "bg-red-500 text-white border-red-500 animate-pulse"
                  : "bg-teal-800 text-white border-teal-800 hover:bg-teal-700"
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>{isListening ? "Listening..." : "Speak"}</span>
            </button>
          </div>

          {/* Quick Suggestion Chips */}
          <div className="flex flex-wrap gap-2 justify-center mt-3">
            {sampleChips.map((chip) => (
              <button
                key={chip}
                onClick={() => handleSearch(chip)}
                className="bg-white hover:bg-teal-50 border border-gray-200 text-gray-700 text-xs font-semibold px-3 py-1.5 rounded-full shadow-xs active:scale-95 transition-all"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Results Timeline */}
        {results && (
          <div className="space-y-4 pt-4 animate-in fade-in duration-300">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Enquiry Search Results ({results.length})
            </h3>

            {results.map((res, i) => (
              <div
                key={i}
                className="bg-white rounded-3xl p-6 border border-gray-100 shadow-card space-y-3"
              >
                <div className="flex items-start justify-between pb-2 border-b border-gray-50">
                  <div>
                    <span className="text-xs font-bold text-gray-400 block">{res.title}</span>
                    <h4 className="text-lg font-black text-gray-900 mt-0.5">{res.patient}</h4>
                    <span className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-700" />
                      <span>Village {res.village}</span>
                    </span>
                  </div>
                  <RiskBadge level={res.level} size="sm" />
                </div>

                <p className="text-xs text-gray-700 font-medium leading-relaxed">
                  {res.details}
                </p>

                <div className="pt-2 flex items-center justify-between text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{res.date}</span>
                  </span>
                  <a
                    href="/anm/alerts"
                    className="text-teal-700 font-bold hover:underline flex items-center gap-1"
                  >
                    <span>Open Case File</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
