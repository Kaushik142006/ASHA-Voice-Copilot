"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { featureMessages, type FeatureLocale } from "@/lib/demo/copy";
import { recordingScripts, pcmWav } from "@/lib/demo/recordings";

export default function RecordingsPage() {
  const [locale, setLocale] = useState<FeatureLocale>("en"),
    [selected, setSelected] = useState(0),
    [alias, setAlias] = useState(""),
    [permission, setPermission] = useState(false),
    [phase, setPhase] = useState<
      "idle" | "requesting" | "recording" | "processing"
    >("idle"),
    [error, setError] = useState(false),
    [seconds, setSeconds] = useState(0);
  const [take, setTake] = useState<{
    url: string;
    metadataUrl: string;
    id: string;
  } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    elapsed = useRef<ReturnType<typeof setInterval> | null>(null),
    alive = useRef(true);
  const copy = featureMessages[locale].recordings,
    script = recordingScripts[selected],
    busy = phase !== "idle";
  const release = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (timer.current) clearTimeout(timer.current);
    if (elapsed.current) clearInterval(elapsed.current);
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
    };
  }, []);
  useEffect(
    () => () => {
      if (take) {
        URL.revokeObjectURL(take.url);
        URL.revokeObjectURL(take.metadataUrl);
      }
    },
    [take],
  );
  async function start() {
    if (busy || !permission || !alias.trim()) return;
    setError(false);
    setTake(null);
    setPhase("requesting");
    setSeconds(0);
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined"
      )
        throw new Error("Unsupported");
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true },
      });
      if (!alive.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      const chunks: BlobPart[] = [];
      const r = new MediaRecorder(media);
      recorder.current = r;
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onerror = () => {
        release();
        if (alive.current) {
          setError(true);
          setPhase("idle");
        }
      };
      const capturedScript = script,
        capturedAlias = alias.trim(),
        capturedLocale = locale;
      r.onstop = async () => {
        release();
        if (!alive.current) return;
        setPhase("processing");
        let context: AudioContext | undefined;
        try {
          const raw = await new Blob(chunks, {
            type: r.mimeType,
          }).arrayBuffer();
          context = new AudioContext();
          const audio = await context.decodeAudioData(raw);
          const wav = pcmWav(
            Array.from({ length: audio.numberOfChannels }, (_, i) =>
              audio.getChannelData(i),
            ),
            audio.sampleRate,
          );
          const sha256 = Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", wav)),
          )
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
          const metadata = {
            version: 1,
            script_id: capturedScript.id,
            filename: `${capturedScript.id}.wav`,
            speaker_alias: capturedAlias,
            source: "human-recording",
            fictional_data: true,
            recorded_at: new Date().toISOString(),
            duration_seconds: audio.duration,
            sample_rate: 16000,
            sha256,
            transcript: capturedScript.text,
            expected: capturedScript.expected,
            publish_permission: {
              accepted: true,
              text: featureMessages[capturedLocale].recordings.consent,
              locale: capturedLocale,
              version: "public-demo-v1",
            },
            review_status: "pending-team-review",
          };
          if (alive.current)
            setTake({
              id: capturedScript.id,
              url: URL.createObjectURL(new Blob([wav], { type: "audio/wav" })),
              metadataUrl: URL.createObjectURL(
                new Blob([JSON.stringify(metadata, null, 2)], {
                  type: "application/json",
                }),
              ),
            });
        } catch {
          if (alive.current) setError(true);
        } finally {
          await context?.close();
          if (alive.current) setPhase("idle");
        }
      };
      r.start();
      setPhase("recording");
      elapsed.current = setInterval(() => setSeconds((n) => n + 1), 1000);
      timer.current = setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 45000);
    } catch {
      release();
      if (alive.current) {
        setError(true);
        setPhase("idle");
      }
    }
  }
  const button =
    "min-h-12 rounded-xl border border-teal-700 px-5 py-3 font-semibold disabled:opacity-40";
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-5 pb-16 text-teal-950">
      <Link href="/dev/demo" className="inline-block py-3 underline">
        {copy.back}
      </Link>
      <label className="block">
        {copy.language}
        <select
          className="ml-3 rounded border p-2"
          value={locale}
          onChange={(e) => setLocale(e.target.value as FeatureLocale)}
        >
          {Object.keys(featureMessages).map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <h1 className="text-3xl font-bold">{copy.title}</h1>
      <p>{copy.intro}</p>
      <p className="rounded-xl bg-amber-50 p-4">{copy.pending}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {recordingScripts.map((s, i) => (
          <button
            className={`${button} ${i === selected ? "bg-teal-800 text-white" : "bg-white"}`}
            key={s.id}
            disabled={busy}
            aria-pressed={i === selected}
            onClick={() => {
              setSelected(i);
              setTake(null);
            }}
          >
            {copy[s.label]}
          </button>
        ))}
      </div>
      <section className="space-y-3 rounded-2xl border bg-white p-5">
        <h2 className="font-bold">{copy.script}</h2>
        <p className="text-xl leading-relaxed" lang={script.language}>
          {script.text}
        </p>
      </section>
      <label className="block">
        {copy.alias}
        <input
          className="mt-2 block w-full rounded-xl border p-3"
          value={alias}
          maxLength={60}
          disabled={busy}
          onChange={(e) => setAlias(e.target.value)}
        />
      </label>
      <label className="flex gap-3">
        <input
          className="mt-1 h-5 w-5 shrink-0"
          type="checkbox"
          checked={permission}
          disabled={busy}
          onChange={(e) => setPermission(e.target.checked)}
        />
        <span>{copy.consent}</span>
      </label>
      <p className="text-sm">{copy.permission}</p>
      <div className="flex flex-wrap gap-3">
        <button
          className={`${button} bg-teal-800 text-white`}
          disabled={busy || !permission || !alias.trim()}
          onClick={() => void start()}
        >
          {copy.start}
        </button>
        <button
          className={button}
          disabled={phase !== "recording"}
          onClick={() => {
            if (recorder.current?.state === "recording")
              recorder.current.stop();
          }}
        >
          {copy.stop}
        </button>
      </div>
      <p role="status" aria-live="polite">
        {phase === "recording"
          ? `${copy.recording} · ${seconds} ${copy.duration}`
          : phase === "processing"
            ? copy.processing
            : phase === "requesting"
              ? "…"
              : ""}
      </p>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4">
          {copy.error}
        </p>
      )}
      {take && (
        <section className="space-y-4 rounded-2xl border bg-white p-5">
          <p>{copy.ready}</p>
          <audio controls src={take.url} className="w-full" />
          <div className="flex flex-wrap gap-3">
            <a className={button} download={`${take.id}.wav`} href={take.url}>
              {copy.download}
            </a>
            <a
              className={button}
              download={`${take.id}.permission.json`}
              href={take.metadataUrl}
            >
              {copy.metadata}
            </a>
          </div>
          <p className="text-sm">{copy.instructions}</p>
        </section>
      )}
    </main>
  );
}
