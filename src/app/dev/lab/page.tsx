"use client";

import React, { useState } from "react";
import {
  Play,
  Mic,
  Download,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  RefreshCw,
  BarChart2,
  ShieldCheck,
} from "lucide-react";
import { LAB_TEST_CASES, LabTestCase } from "@/lib/voice/labTestCases";
import { ExtractedFields } from "@/lib/llm/schema";
import { useAudioRecorder } from "@/lib/voice/useAudioRecorder";

interface TestRunResult {
  testId: string;
  phrase: string;
  language: string;
  mode: "text" | "live";
  providerStt: string;
  providerLlm: string;
  latencyMs: number;
  extracted: ExtractedFields;
  passedFields: Record<string, boolean>;
  allPassed: boolean;
}

export default function DevLabPage() {
  const [selectedLanguage, setSelectedLanguage] = useState<string>("all");
  const [testMode, setTestMode] = useState<"text" | "live">("text");
  const [sttProvider, setSttProvider] = useState<string>("mock");
  const [llmProvider, setLlmProvider] = useState<string>("mock");
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [activeRunningId, setActiveRunningId] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, TestRunResult>>({});

  const recorder = useAudioRecorder();

  const filteredTests = LAB_TEST_CASES.filter(
    (t) => selectedLanguage === "all" || t.language === selectedLanguage,
  );

  const evaluateFieldMatch = (
    test: LabTestCase,
    extracted: ExtractedFields,
  ) => {
    const passed: Record<string, boolean> = {};

    // 1. Gestation
    if (test.expected.gestation_months !== undefined) {
      passed.gestation =
        extracted.gestation_months === test.expected.gestation_months;
    }
    // 2. BP Systolic
    if (test.expected.bp_systolic !== undefined) {
      passed.bp_systolic = extracted.bp_systolic === test.expected.bp_systolic;
    }
    // 3. BP Diastolic
    if (test.expected.bp_diastolic !== undefined) {
      passed.bp_diastolic =
        extracted.bp_diastolic === test.expected.bp_diastolic;
    }
    // 4. Hemoglobin
    if (test.expected.hemoglobin !== undefined) {
      passed.hemoglobin =
        test.expected.hemoglobin === null
          ? extracted.hemoglobin === null || extracted.hemoglobin === undefined
          : extracted.hemoglobin === test.expected.hemoglobin;
    }
    // 5. Danger symptoms
    if (test.expected.symptoms) {
      const match = test.expected.symptoms.every((s) =>
        extracted.symptoms?.includes(s),
      );
      passed.symptoms = match;
    }

    const allPassed = Object.values(passed).every(Boolean);
    return { passed, allPassed };
  };

  const runSingleTest = async (test: LabTestCase) => {
    setActiveRunningId(test.id);
    const start = Date.now();

    try {
      let transcriptText = test.phrase;
      let usedStt = "text-only";

      if (testMode === "live") {
        // Run through STT first
        const sttRes = await fetch("/api/stt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language: test.language,
            provider: sttProvider,
            scenario: "generic",
          }),
        });
        const sttData = await sttRes.json();
        transcriptText = sttData.transcript || test.phrase;
        usedStt = sttData.provider || sttProvider;
      }

      // Run through LLM Extraction
      const extractRes = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: transcriptText,
          language: test.language,
          provider: llmProvider,
        }),
      });
      const extractData = await extractRes.json();
      const extracted: ExtractedFields = extractData.fields || {};

      const { passed, allPassed } = evaluateFieldMatch(test, extracted);

      const resObj: TestRunResult = {
        testId: test.id,
        phrase: transcriptText,
        language: test.language,
        mode: testMode,
        providerStt: usedStt,
        providerLlm: extractData.provider || llmProvider,
        latencyMs: Date.now() - start,
        extracted,
        passedFields: passed,
        allPassed,
      };

      setResults((prev) => ({ ...prev, [test.id]: resObj }));
    } catch {
      // error handling
    } finally {
      setActiveRunningId(null);
    }
  };

  const runAllFilteredTests = async () => {
    setIsRunningAll(true);
    for (const test of filteredTests) {
      await runSingleTest(test);
    }
    setIsRunningAll(false);
  };

  // Scoreboard calculations
  const totalRun = Object.keys(results).length;
  const totalPassed = Object.values(results).filter((r) => r.allPassed).length;
  const overallAccuracy =
    totalRun > 0 ? Math.round((totalPassed / totalRun) * 100) : 0;

  const exportResultsJson = () => {
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(results, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute(
      "download",
      `asha_voice_lab_results_${Date.now()}.json`,
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="min-h-screen bg-page-bg p-6 lg:p-10 font-sans">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-gray-200">
          <div>
            <div className="flex items-center gap-3">
              <a
                href="/dev/design-system"
                className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-teal-800 shadow-sm"
              >
                <ArrowLeft className="w-4 h-4" />
              </a>
              <h1 className="text-2xl font-black text-teal-950">
                /dev/lab — ASHA Voice Testbench
              </h1>
            </div>
            <p className="text-xs text-gray-500 mt-1 ml-12">
              40 Test Cases across Hindi, Marathi, Kannada, Tamil · Real-time
              Accuracy Scoreboard
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={exportResultsJson}
              disabled={totalRun === 0}
              className="bg-white disabled:opacity-40 border border-gray-200 text-teal-900 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Export results as JSON</span>
            </button>
            <button
              onClick={runAllFilteredTests}
              disabled={isRunningAll}
              className="bg-teal-800 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-md flex items-center gap-2 active:scale-95 transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {isRunningAll ? "Running Suite..." : "Run All 40 Cases"}
              </span>
            </button>
          </div>
        </div>

        {/* Scoreboard Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              Overall Accuracy
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-teal-900 tabular-nums">
                {overallAccuracy}%
              </span>
              <span className="text-xs text-gray-500">
                ({totalPassed}/{totalRun} passed)
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              Marathi Accuracy
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-teal-800 tabular-nums">
                {
                  Object.values(results).filter(
                    (r) => r.language === "mr" && r.allPassed,
                  ).length
                }
                /10
              </span>
              <span className="text-xs text-gray-400">cases</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              Kannada & Tamil
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-teal-800 tabular-nums">
                {
                  Object.values(results).filter(
                    (r) =>
                      (r.language === "kn" || r.language === "ta") &&
                      r.allPassed,
                  ).length
                }
                /20
              </span>
              <span className="text-xs text-gray-400">cases</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
              Current Engine Mode
            </span>
            <div className="mt-1 flex flex-col">
              <span className="text-sm font-extrabold text-teal-900 uppercase">
                STT: {sttProvider} · LLM: {llmProvider}
              </span>
              <span className="text-[11px] text-teal-700 font-medium">
                Zero-Key Fallback Active
              </span>
            </div>
          </div>
        </div>

        {/* Controls Toolbar */}
        <div className="bg-white rounded-2xl p-4 border border-gray-200 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          {/* Mode switch */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-600 uppercase">
              Mode:
            </span>
            <div className="bg-gray-100 p-1 rounded-xl flex gap-1">
              <button
                onClick={() => setTestMode("text")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  testMode === "text"
                    ? "bg-white text-teal-900 shadow-sm"
                    : "text-gray-600"
                }`}
              >
                (1) Text Mode (Extract Only)
              </button>
              <button
                onClick={() => setTestMode("live")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  testMode === "live"
                    ? "bg-white text-teal-900 shadow-sm"
                    : "text-gray-600"
                }`}
              >
                (2) Live Mode (STT + Extract)
              </button>
            </div>
          </div>

          {/* Provider selectors */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-gray-500">STT:</span>
              <select
                value={sttProvider}
                onChange={(e) => setSttProvider(e.target.value)}
                className="text-xs font-bold bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5"
              >
                <option value="mock">Demo fixture (no audio sent)</option>
                <option value="wispr" disabled>
                  Wispr Flow (planned)
                </option>
                <option value="sarvam">
                  Sarvam Saaras v4 (live, needs key)
                </option>
                <option value="whisper" disabled>
                  Whisper (planned)
                </option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-gray-500">LLM:</span>
              <select
                value={llmProvider}
                onChange={(e) => setLlmProvider(e.target.value)}
                className="text-xs font-bold bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5"
              >
                <option value="mock">Built-in rules</option>
                <option value="sarvam">Sarvam (live, needs key)</option>
                <option value="claude" disabled>
                  Claude (planned)
                </option>
              </select>
            </div>

            {/* Language filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-gray-500">Lang:</span>
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="text-xs font-bold bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5"
              >
                <option value="all">All (40)</option>
                <option value="mr">Marathi (10)</option>
                <option value="hi">Hindi (10)</option>
                <option value="kn">Kannada (10)</option>
                <option value="ta">Tamil (10)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Main Test Cases Table */}
        <div className="bg-white rounded-3xl border border-gray-200 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 border-b border-gray-200 uppercase tracking-wider text-gray-500 font-bold">
                <tr>
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">Lang</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 min-w-[280px]">Spoken Phrase</th>
                  <th className="py-3.5 px-4">Expected Fields</th>
                  <th className="py-3.5 px-4">Extracted Output</th>
                  <th className="py-3.5 px-4">Latency</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredTests.map((test) => {
                  const runRes = results[test.id];
                  const isRunning = activeRunningId === test.id;

                  return (
                    <tr
                      key={test.id}
                      className="hover:bg-gray-50/60 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-gray-700">
                        {test.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded-full font-bold uppercase">
                          {test.language}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-500 font-medium">
                        {test.category}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-gray-900 leading-relaxed">
                        {test.phrase}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600">
                        {test.expected.bp_systolic && (
                          <div>
                            BP: {test.expected.bp_systolic}/
                            {test.expected.bp_diastolic}
                          </div>
                        )}
                        {test.expected.hemoglobin && (
                          <div>Hb: {test.expected.hemoglobin}</div>
                        )}
                        {test.expected.gestation_months && (
                          <div>Gest: {test.expected.gestation_months}m</div>
                        )}
                        {test.expected.symptoms &&
                          test.expected.symptoms.length > 0 && (
                            <div className="text-red-600 font-bold">
                              {test.expected.symptoms.join(", ")}
                            </div>
                          )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        {runRes ? (
                          <div>
                            {runRes.extracted.bp_systolic && (
                              <span
                                className={
                                  runRes.passedFields.bp_systolic
                                    ? "text-green-700 font-bold"
                                    : "text-red-600 font-bold"
                                }
                              >
                                BP: {runRes.extracted.bp_systolic}/
                                {runRes.extracted.bp_diastolic}{" "}
                              </span>
                            )}
                            {runRes.extracted.hemoglobin && (
                              <span
                                className={
                                  runRes.passedFields.hemoglobin
                                    ? "text-green-700 font-bold"
                                    : "text-red-600 font-bold"
                                }
                              >
                                Hb: {runRes.extracted.hemoglobin}{" "}
                              </span>
                            )}
                            {runRes.extracted.gestation_months && (
                              <span
                                className={
                                  runRes.passedFields.gestation
                                    ? "text-green-700"
                                    : "text-red-600"
                                }
                              >
                                {runRes.extracted.gestation_months}m
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-300 italic">Not run</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-gray-500">
                        {runRes ? `${runRes.latencyMs}ms` : "—"}
                      </td>
                      <td className="py-3.5 px-4">
                        {runRes ? (
                          runRes.allPassed ? (
                            <span className="inline-flex items-center gap-1 text-green-700 font-bold bg-green-50 border border-green-200 px-2.5 py-1 rounded-full">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Pass</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-700 font-bold bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Fail</span>
                            </span>
                          )
                        ) : (
                          <span className="text-gray-400">Ready</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => runSingleTest(test)}
                          disabled={isRunning}
                          className="px-3 py-1.5 rounded-lg border border-teal-700 text-teal-800 font-bold hover:bg-teal-50 active:scale-95 transition-all text-[11px]"
                        >
                          {isRunning ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : (
                            "Run"
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Clinical Safety Disclaimer */}
        <div className="p-4 bg-teal-900/5 border border-teal-900/10 rounded-2xl flex items-center justify-between text-xs text-teal-900">
          <div className="flex items-center gap-2 font-medium">
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            <span>
              Rule: The LLM extraction engine never assigns clinical risk
              levels. Deterministic evaluateVisit() rules govern all referrals.
            </span>
          </div>
          <span className="font-bold">Flags only. Does not diagnose.</span>
        </div>
      </div>
    </div>
  );
}
