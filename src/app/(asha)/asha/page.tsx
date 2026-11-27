"use client";

import React, { useReducer, useEffect, useCallback } from "react";
import {
  ashaReducer,
  INITIAL_ASHA_STATE,
  StoredVisitDraft,
} from "@/lib/voice/stateMachine";
import { useAudioRecorder } from "@/lib/voice/useAudioRecorder";
import { evaluateVisit } from "@/lib/risk";
import { queueOfflineVisit } from "@/lib/offline/dexieDb";
import { SplashScreen, LanguageSelectScreen, LoginScreen, PinScreen } from "@/components/asha/AuthScreens";
import { HomeScreen } from "@/components/asha/HomeScreen";
import { ListeningScreen, ProcessingScreen } from "@/components/asha/VoiceScreens";
import { ConfirmScreen, CorrectionModal } from "@/components/asha/ConfirmScreen";
import { ResultScreen } from "@/components/asha/ResultScreen";
import { PastVisitsScreen, OfflineQueueScreen, SettingsScreen } from "@/components/asha/AuxiliaryScreens";
import { DevControlDrawer } from "@/components/asha/DevControlDrawer";
import { Home, Users, Clock, Settings } from "lucide-react";

export default function AshaMobileApp() {
  const [state, dispatch] = useReducer(ashaReducer, INITIAL_ASHA_STATE);
  const recorder = useAudioRecorder();

  // Load persisted state if exists
  useEffect(() => {
    try {
      const saved = localStorage.getItem("asha_copilot_session");
      if (saved) {
        const parsed = JSON.parse(saved);
        dispatch({ type: "HYDRATE_STATE", state: parsed });
      }
    } catch {}
  }, []);

  // Save changes to localStorage so refresh does not lose draft
  useEffect(() => {
    try {
      localStorage.setItem(
        "asha_copilot_session",
        JSON.stringify({
          language: state.language,
          isLoggedIn: state.isLoggedIn,
          phone: state.phone,
          pin: state.pin,
          recentVisits: state.recentVisits,
          queuedVisits: state.queuedVisits,
        })
      );
    } catch {}
  }, [state.language, state.isLoggedIn, state.phone, state.pin, state.recentVisits, state.queuedVisits]);

  // Handle Voice Recording Start
  const handleStartRecording = async () => {
    dispatch({ type: "START_RECORDING" });
    const ok = await recorder.startRecording(state.simulateMicFailure);
    if (!ok && recorder.error) {
      dispatch({ type: "TRANSCRIBE_FAILURE", error: recorder.error });
    }
  };

  // Handle Voice Recording Stop -> Send to /api/stt -> Send to /api/extract
  const handleStopRecording = useCallback(async () => {
    dispatch({ type: "START_TRANSCRIBING" });
    const blob = await recorder.stopRecording();

    try {
      // 1. STT call
      let transcriptText = "";
      if (blob && !state.simulateMicFailure) {
        const formData = new FormData();
        formData.append("audio", blob, "visit.webm");
        formData.append("language", state.language);
        formData.append("provider", state.sttProvider);
        formData.append("scenario", state.scenario);

        const sttRes = await fetch("/api/stt", {
          method: "POST",
          body: formData,
        });
        const sttData = await sttRes.json();
        transcriptText = sttData.transcript || "";
      } else {
        // Fallback or mock
        const sttRes = await fetch("/api/stt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language: state.language,
            provider: state.sttProvider,
            scenario: state.scenario,
          }),
        });
        const sttData = await sttRes.json();
        transcriptText = sttData.transcript || "";
      }

      dispatch({ type: "TRANSCRIBE_SUCCESS", transcript: transcriptText });

      // 2. Extraction Call
      dispatch({ type: "START_EXTRACTING" });
      const extractRes = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: transcriptText,
          language: state.language,
          provider: state.llmProvider,
        }),
      });

      const extractData = await extractRes.json();
      if (extractData.error) {
        throw new Error(extractData.error);
      }

      dispatch({
        type: "EXTRACT_SUCCESS",
        fields: extractData.fields,
        confidence: extractData.confidence || {},
        missing: extractData.missing_required || [],
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Pipeline step failed";
      dispatch({ type: "EXTRACT_FAILURE", error: msg });
    }
  }, [recorder, state.language, state.llmProvider, state.scenario, state.simulateMicFailure, state.sttProvider]);

  // Handle Confirm -> Compute deterministic risk with evaluateVisit() AND post to /api/visits/confirm
  const handleConfirmVisit = async () => {
    if (!state.extractedRecord) return;

    // RULE 1: Risk level is computed ONLY by a deterministic TypeScript module. The LLM never judges risk.
    const riskResult = evaluateVisit({
      bp_systolic: state.extractedRecord.bp_systolic,
      bp_diastolic: state.extractedRecord.bp_diastolic,
      hemoglobin: state.extractedRecord.hemoglobin,
      gestation_months: state.extractedRecord.gestation_months,
      symptoms: state.extractedRecord.symptoms,
      fetal_movement: state.extractedRecord.fetal_movement,
    });

    dispatch({ type: "CONFIRM_RECORD", riskResult });

    const beneficiaryName =
      state.extractedRecord.name ||
      (state.scenario === "anita" ? "Anita Pawar" : "Sunita Shinde");
    const villageName = state.extractedRecord.village || "Rampur";

    // If offline, queue locally in Dexie IndexedDB
    if (state.isOffline) {
      try {
        await queueOfflineVisit({
          beneficiaryName,
          villageName,
          language: state.language,
          rawTranscript: state.liveTranscript,
          structured: state.extractedRecord,
          confidence: state.confidenceMap,
        });
      } catch (err) {
        console.warn("Could not write offline visit to Dexie:", err);
      }
      return;
    }

    // When online, call server endpoint /api/visits/confirm to trigger realtime alerts to ANM dashboard
    try {
      await fetch("/api/visits/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: crypto.randomUUID ? crypto.randomUUID() : `cid-${Date.now()}`,
          beneficiary_name: beneficiaryName,
          village_name: villageName,
          language: state.language,
          raw_transcript: state.liveTranscript,
          structured: state.extractedRecord,
          field_confidence: state.confidenceMap,
          confirmed_at: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.warn("Could not post visit confirmation to server:", err);
    }
  };

  return (
    <div className="flex justify-center bg-gray-900 min-h-screen py-0 sm:py-6 sm:px-4">
      {/* Mobile Device Viewport frame (390 x 844 standard iOS/Android) */}
      <div className="relative w-full max-w-[390px] min-h-[844px] bg-page-bg shadow-2xl sm:rounded-[2.5rem] overflow-hidden flex flex-col border border-gray-800/20">
        {/* Dynamic Screen router */}
        <div className="flex-1 overflow-y-auto">
          {state.currentStep === "splash" && (
            <SplashScreen onStart={() => dispatch({ type: "COMPLETE_SPLASH" })} />
          )}

          {state.currentStep === "lang_select" && (
            <LanguageSelectScreen
              currentLanguage={state.language}
              onSelect={(l) => {
                dispatch({ type: "SET_LANGUAGE", language: l });
                dispatch({ type: "NAVIGATE_TO", step: "login" });
              }}
            />
          )}

          {state.currentStep === "login" && (
            <LoginScreen
              onLogin={(phone) => dispatch({ type: "LOGIN_SUCCESS", phone })}
            />
          )}

          {state.currentStep === "pin" && (
            <PinScreen onComplete={(pin) => dispatch({ type: "SET_PIN", pin })} />
          )}

          {state.currentStep === "home" && (
            <HomeScreen
              language={state.language}
              isOffline={state.isOffline}
              pendingSyncCount={state.queuedVisits.length}
              recentVisits={state.recentVisits}
              onStartRecord={handleStartRecording}
              onOpenVoiceSearch={() => dispatch({ type: "NAVIGATE_TO", step: "past_visits" })}
              onSelectVisit={(v) => {
                dispatch({
                  type: "EXTRACT_SUCCESS",
                  fields: v.fields,
                  confidence: v.confidence,
                  missing: [],
                });
                if (v.riskResult) {
                  dispatch({ type: "CONFIRM_RECORD", riskResult: v.riskResult });
                } else {
                  dispatch({ type: "NAVIGATE_TO", step: "confirming" });
                }
              }}
              onChangeLanguage={(l) => dispatch({ type: "SET_LANGUAGE", language: l })}
            />
          )}

          {state.currentStep === "recording" && (
            <ListeningScreen
              duration={recorder.duration}
              waveformValues={recorder.waveformValues}
              liveTranscript={recorder.isRecording ? "" : state.liveTranscript}
              error={state.error || recorder.error}
              onStop={handleStopRecording}
              onRetry={handleStartRecording}
              mockScriptHint={
                state.scenario === "sunita"
                  ? "सुनिता शिंदे, रामपूर, सात महिने, BP 135/88, Hb 8.2"
                  : state.scenario === "anita"
                  ? "अनिता पवार, रामपूर, आठ महिने, BP 152/104, तीव्र डोकेदुखी"
                  : "कविता कांबळे, पाचवा महिना, BP 118/76, Hb 11.2"
              }
            />
          )}

          {(state.currentStep === "transcribing" || state.currentStep === "extracting") && (
            <ProcessingScreen
              stepText={
                state.currentStep === "transcribing"
                  ? "आवाज ऐकून शब्द रूपांतरित करत आहे..."
                  : "आरोग्य माहिती काढत आहे (Extracting)..."
              }
            />
          )}

          {state.currentStep === "confirming" && state.extractedRecord && (
            <ConfirmScreen
              record={state.extractedRecord}
              confidence={state.confidenceMap}
              missingFields={state.missingFields}
              language={state.language}
              onConfirm={handleConfirmVisit}
              onStartCorrection={(field) =>
                dispatch({ type: "START_CORRECTION", field })
              }
            />
          )}

          {state.currentStep === "result" && state.extractedRecord && state.riskResult && (
            <ResultScreen
              record={state.extractedRecord}
              riskResult={state.riskResult}
              language={state.language}
              onDone={() => dispatch({ type: "RESET_VISIT" })}
              onNewVisit={() => dispatch({ type: "NAVIGATE_TO", step: "home" })}
            />
          )}

          {state.currentStep === "past_visits" && (
            <PastVisitsScreen
              onBack={() => dispatch({ type: "NAVIGATE_TO", step: "home" })}
              language={state.language}
            />
          )}

          {state.currentStep === "offline_queue" && (
            <OfflineQueueScreen
              onBack={() => dispatch({ type: "NAVIGATE_TO", step: "home" })}
              queuedVisits={state.queuedVisits}
              onManualSync={() => dispatch({ type: "TOGGLE_OFFLINE", offline: false })}
            />
          )}

          {state.currentStep === "settings" && (
            <SettingsScreen
              currentLanguage={state.language}
              onSelectLanguage={(l) => dispatch({ type: "SET_LANGUAGE", language: l })}
              onLogout={() => dispatch({ type: "LOGOUT" })}
              onBack={() => dispatch({ type: "NAVIGATE_TO", step: "home" })}
            />
          )}
        </div>

        {/* Correction Modal Popup */}
        {state.currentStep === "correcting" && state.activeCorrectionField && (
          <CorrectionModal
            field={state.activeCorrectionField}
            currentValue={state.extractedRecord?.[state.activeCorrectionField]}
            language={state.language}
            onApply={(f, val) =>
              dispatch({ type: "APPLY_CORRECTION", field: f, value: val })
            }
            onCancel={() => dispatch({ type: "CANCEL_CORRECTION" })}
          />
        )}

        {/* Standard ASHA Bottom Navigation Bar */}
        {["home", "past_visits", "offline_queue", "settings"].includes(state.currentStep) && (
          <nav className="absolute bottom-0 left-0 right-0 h-16 bg-white/95 backdrop-blur border-t border-gray-100 flex items-center justify-around px-2 z-20">
            <button
              onClick={() => dispatch({ type: "NAVIGATE_TO", step: "home" })}
              className={`flex flex-col items-center justify-center w-16 h-full transition-colors ${
                state.currentStep === "home" ? "text-teal-800 font-bold" : "text-gray-400"
              }`}
            >
              <Home className="w-5 h-5 mb-0.5" />
              <span className="text-[10px]">मुख्य (Home)</span>
            </button>

            <button
              onClick={() => dispatch({ type: "NAVIGATE_TO", step: "past_visits" })}
              className={`flex flex-col items-center justify-center w-16 h-full transition-colors ${
                state.currentStep === "past_visits" ? "text-teal-800 font-bold" : "text-gray-400"
              }`}
            >
              <Clock className="w-5 h-5 mb-0.5" />
              <span className="text-[10px]">मागील (Visits)</span>
            </button>

            <button
              onClick={() => dispatch({ type: "NAVIGATE_TO", step: "offline_queue" })}
              className={`flex flex-col items-center justify-center w-16 h-full transition-colors relative ${
                state.currentStep === "offline_queue" ? "text-teal-800 font-bold" : "text-gray-400"
              }`}
            >
              <Users className="w-5 h-5 mb-0.5" />
              <span className="text-[10px]">रांग (Queue)</span>
              {state.queuedVisits.length > 0 && (
                <span className="absolute top-2 right-4 w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>

            <button
              onClick={() => dispatch({ type: "NAVIGATE_TO", step: "settings" })}
              className={`flex flex-col items-center justify-center w-16 h-full transition-colors ${
                state.currentStep === "settings" ? "text-teal-800 font-bold" : "text-gray-400"
              }`}
            >
              <Settings className="w-5 h-5 mb-0.5" />
              <span className="text-[10px]">सेटिंग्ज</span>
            </button>
          </nav>
        )}

        {/* Dev Control Drawer attached */}
        {state.devMode && (
          <DevControlDrawer
            scenario={state.scenario}
            language={state.language}
            sttProvider={state.sttProvider}
            llmProvider={state.llmProvider}
            isOffline={state.isOffline}
            simulateMicFailure={state.simulateMicFailure}
            onSelectScenario={(s) => dispatch({ type: "SET_SCENARIO", scenario: s })}
            onSelectLanguage={(l) => dispatch({ type: "SET_LANGUAGE", language: l })}
            onSelectSttProvider={(p) => dispatch({ type: "SET_STT_PROVIDER", provider: p })}
            onSelectLlmProvider={(p) => dispatch({ type: "SET_LLM_PROVIDER", provider: p })}
            onToggleOffline={(v) => dispatch({ type: "TOGGLE_OFFLINE", offline: v })}
            onToggleMicFailure={(v) => dispatch({ type: "TOGGLE_MIC_FAILURE", simulate: v })}
          />
        )}
      </div>
    </div>
  );
}
