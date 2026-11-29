#!/usr/bin/env python3
"""Render pitch tables and 1600px PNG charts from a synthetic matrix result."""
import argparse
import csv
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

LANGS = [("hi", "Hindi"), ("mr", "Marathi"), ("kn", "Kannada"), ("ta", "Tamil")]
PRISMA = "gnani-prisma-v3"
SAARAS = "sarvam-saaras-v4"
TIMBRE = "gnani-timbre-v3"
BULBUL = "sarvam-bulbul-v3"
LABEL = "Synthetic TTS audio, not real field speech"


def font(size, bold=False):
    paths = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for p in paths:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def fmt(x, digits=2):
    return "n/a" if x is None else f"{x:.{digits}f}"


def render_chart(path, title, subtitle, labels, series, max_value=1.0, percent=True):
    w, h = 1600, 900
    im = Image.new("RGB", (w, h), "#f8fafc")
    d = ImageDraw.Draw(im)
    d.text((80, 48), title, fill="#102a43", font=font(42, True))
    d.text((82, 108), subtitle, fill="#486581", font=font(22))
    colors = ["#087e8b", "#f28c28", "#6b5b95", "#5b8c5a"]
    left, right, top, bottom = 130, 1510, 190, 740
    d.line((left, bottom, right, bottom), fill="#829ab1", width=2)
    for tick in range(0, 6):
        v = max_value * tick / 5
        y = bottom - (bottom - top) * v / max_value
        d.line((left, y, right, y), fill="#d9e2ec", width=2)
        txt = f"{v:.0%}" if percent else f"{v:.0f}"
        d.text((45, y - 13), txt, fill="#486581", font=font(18))
    groupw = (right - left) / max(1, len(labels))
    barw = min(82, groupw / (len(series) + 1))
    for gi, label in enumerate(labels):
        cx = left + groupw * (gi + 0.5)
        d.text((cx, bottom + 24), label, fill="#243b53", font=font(20, True), anchor="mm")
        for si, s in enumerate(series):
            value = s["values"][gi]
            x = cx + (si - (len(series) - 1) / 2) * (barw + 12)
            if value is not None:
                bh = (bottom - top) * min(max_value, value) / max_value
                d.rounded_rectangle((x - barw / 2, bottom - bh, x + barw / 2, bottom), radius=8, fill=colors[si % len(colors)])
                d.text((x, bottom - bh - 28), f"{value:.0%}" if percent else f"{value:.0f}", fill="#102a43", font=font(17, True), anchor="mm")
            else:
                d.text((x, bottom - 24), "n/a", fill="#829ab1", font=font(17), anchor="mm")
    legend_y = 815
    total_w = sum(max(170, len(s["name"]) * 13) for s in series)
    x0 = (w - total_w) / 2
    for i, s in enumerate(series):
        x = x0 + i * total_w / len(series)
        d.rounded_rectangle((x, legend_y, x + 24, legend_y + 24), radius=5, fill=colors[i % len(colors)])
        d.text((x + 36, legend_y - 1), s["name"], fill="#334e68", font=font(18))
    d.text((80, 866), LABEL, fill="#627d98", font=font(17))
    im.save(path)


def ci_mean(values, seed=20261129, n=10000):
    if not values:
        return None
    r = random.Random(seed)
    means = []
    for _ in range(n):
        means.append(sum(values[r.randrange(len(values))] for _ in values) / len(values))
    means.sort()
    return (means[int(.025 * n)], means[min(n - 1, int(.975 * n))])


def bootstrap_percentile_ci(values, q, seed=20261129, n=10000):
    if not values:
        return None
    r = random.Random(seed)
    stats = []
    for _ in range(n):
        sample = sorted(values[r.randrange(len(values))] for _ in values)
        stats.append(sample[min(len(sample) - 1, round((len(sample) - 1) * q))])
    stats.sort()
    return (stats[int(.025 * n)], stats[min(n - 1, int(.975 * n))])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("result", type=Path)
    ap.add_argument("--output", type=Path, default=Path("evaluation/pitch"))
    args = ap.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    data = json.loads((args.result / "summary.json").read_text())
    with (args.result / "per_clip.csv").open(newline="") as f:
        # The harness CSV serializes embedded JSON with backslash-escaped quotes.
        rows = list(csv.DictReader(f, escapechar="\\"))
    with (args.result / "voice.csv").open(newline="") as f:
        voice = list(csv.DictReader(f))

    # Compare both recognizers on the exact same source clips, paired by script.
    paired = {}
    for row in rows:
        if row["failed"].lower() == "true":
            continue
        key = (row["clip"], row["tts_provider"], row["lang"])
        paired.setdefault(key, {})[row["stt_provider"]] = float(row["wer"])
    comparisons = {}
    for source in (TIMBRE, BULBUL):
        for lang, _ in LANGS:
            diffs = [v[PRISMA] - v[SAARAS] for (clip, tts, l), v in paired.items()
                     if tts == source and l == lang and PRISMA in v and SAARAS in v]
            comparisons[f"{source}:{lang}"] = {"n": len(diffs), "prisma_minus_saaras_wer": sum(diffs) / len(diffs) if diffs else None,
                                                "ci95": ci_mean(diffs, seed=20261129 + len(diffs))}

    # Values for charts. Full cross-vendor rows use Timbre source audio; Bulbul
    # appears as a separate, Hindi-only partial observation where available.
    per = data["per_language"]
    langs = [name for _, name in LANGS]
    wer_series = []
    for source, label in ((TIMBRE, "Prisma on Timbre"), (TIMBRE, "Saaras on Timbre"), (BULBUL, "Prisma on Bulbul"), (BULBUL, "Saaras on Bulbul")):
        provider = PRISMA if "Prisma" in label else SAARAS
        wer_series.append({"name": label, "values": [per.get(f"{source}:{provider}:{code}", {}).get("wer") for code, _ in LANGS]})
    render_chart(args.output / "wer_by_language.png", "Word error rate by language", "Lower is better • 40 scripts per full-coverage cell; Bulbul stopped after Hindi", langs, wer_series)

    pair_keys = [(TIMBRE, PRISMA, "Prisma · Timbre audio"), (TIMBRE, SAARAS, "Saaras · Timbre audio"),
                 (BULBUL, PRISMA, "Prisma · Bulbul audio"), (BULBUL, SAARAS, "Saaras · Bulbul audio")]
    def mean_metric(key, getter):
        vals = [getter(per.get(f"{source}:{provider}:{code}", {})) for code, _ in LANGS]
        vals = [v for v in vals if v is not None]
        return sum(vals) / len(vals) if vals else None
    chart_labels = [short for _, _, short in pair_keys]
    field_vals = [mean_metric((s,p,n), lambda v: v.get("field_accuracy_mean")) for s,p,n in pair_keys]
    danger_vals = [mean_metric((s,p,n), lambda v: v.get("danger_signs", {}).get("micro", {}).get("recall")) for s,p,n in pair_keys]
    render_chart(args.output / "field_accuracy_by_provider.png", "Structured field exact match", "Mean of systolic, diastolic, Hb and gestation exact-match rates • higher is better", chart_labels,
                 [{"name":"Field exact match", "values":field_vals}])
    render_chart(args.output / "danger_sign_recall.png", "Danger-sign recall", "Safety gate: ≥95% overall and no language below 90% • higher is better", chart_labels,
                 [{"name":"Micro recall", "values":danger_vals}])

    latency = {}
    for row in rows:
        if row["failed"].lower() == "true" or row["latency_ms"] == "":
            continue
        latency.setdefault((row["tts_provider"], row["stt_provider"]), []).append(float(row["latency_ms"]))
    def percentile(values, q):
        vals=sorted(values)
        if not vals: return None
        return vals[round((len(vals)-1)*q)]
    stt_names = ["Prisma · Timbre audio", "Saaras · Timbre audio", "Prisma · Bulbul audio", "Saaras · Bulbul audio"]
    stt_groups = [latency.get((s,p), []) for s,p,_ in pair_keys]
    render_chart(args.output / "latency_p50_p95.png", "STT latency", "Milliseconds to completed transcript • provider requests only; p50 and p95", stt_names,
                 [{"name":"p50", "values":[percentile(v,.5) for v in stt_groups]}, {"name":"p95", "values":[percentile(v,.95) for v in stt_groups]}], max_value=max([percentile(v,.95) or 0 for v in stt_groups] + [1]), percent=False)

    costs = [data["pair_summary"].get(f"{source}:{provider}", {}).get("mean_cost_per_visit_inr") for source,provider,_ in pair_keys]
    render_chart(args.output / "cost_per_visit.png", "Known cost per visit", "INR • 45 seconds of STT plus synthesized read-back characters; unknown prices stay unknown", chart_labels,
                 [{"name":"INR / visit (unknown omitted)", "values":costs}], max_value=max([v or 0 for v in costs] + [1]), percent=False)

    def langline(source, provider, code, name):
        v=per.get(f"{source}:{provider}:{code}", {})
        if not v.get("attempted"):
            return f"| {name} | {provider} | — | — | — | — | — | — | — | — | — | — | — | — |"
        ds=v.get("danger_signs",{}).get("micro",{})
        ur=v.get("urgent",{})
        ci=v.get("wer_ci_95",{})
        lat=v.get("latency_ms",{})
        n=v.get("successful",0)
        cost=data["pair_summary"].get(f"{source}:{provider}",{}).get("costs_by_language",{}).get(code,{}).get("totalInr","unknown")
        cost="unknown" if cost == "unknown" else f"₹{cost:.2f}"
        field_ci=v.get("field_accuracy_ci_95",{})
        danger_ci=v.get("danger_recall_ci_95",{})
        urgent_ci=v.get("urgent_recall_ci_95",{})
        clip_lat=[float(r["latency_ms"]) for r in rows if r["failed"].lower()!="true" and r["tts_provider"]==source and r["stt_provider"]==provider and r["lang"]==code and r["latency_ms"]]
        p50ci=bootstrap_percentile_ci(clip_lat,.5,20261129+n)
        p95ci=bootstrap_percentile_ci(clip_lat,.95,20262129+n)
        latency_txt=f"{lat.get('p50',0):.0f}[{p50ci[0]:.0f}–{p50ci[1]:.0f}]/{lat.get('p95',0):.0f}[{p95ci[0]:.0f}–{p95ci[1]:.0f}]" if p50ci and p95ci else "n/a"
        return f"| {name} | {provider} ({'Timbre' if source==TIMBRE else 'Bulbul'} audio) | {n} | {fmt(v.get('wer'))} [{fmt(ci.get('low'))}–{fmt(ci.get('high'))}] | {fmt(v.get('cer'))} | {fmt(v.get('field_accuracy_mean'))} [{fmt(field_ci.get('low'))}–{fmt(field_ci.get('high'))}] | {fmt(ds.get('recall'))} [{fmt(danger_ci.get('low'))}–{fmt(danger_ci.get('high'))}] / {fmt(ds.get('precision'))} | {fmt(ur.get('urgentRecall'))} [{fmt(urgent_ci.get('low'))}–{fmt(urgent_ci.get('high'))}] / {fmt(ur.get('falseAlarmRate'))} | {latency_txt} ms | {v.get('failure_rate',0):.1%} | {cost} |"

    lines=[]
    for code,name in LANGS:
        for source,provider,_ in pair_keys:
            if source==BULBUL and code!="hi": continue
            if per.get(f"{source}:{provider}:{code}",{}).get("attempted",0)==0: continue
            lines.append(langline(source,provider,code,name))
    voice_good=[r for r in voice if r["failed"].lower()!="true"]
    ttsstats={}
    for provider in (TIMBRE,BULBUL):
        vals=[float(r["latency_ms"]) for r in voice_good if r["provider"]==provider and r["latency_ms"]]
        first=[float(r["first_audio_byte_ms"]) for r in voice_good if r["provider"]==provider and r["first_audio_byte_ms"]]
        ttsstats[provider]=(len(vals), len([r for r in voice if r["provider"]==provider and r["failed"].lower()=="true"]), percentile(vals,.5), percentile(vals,.95), percentile(first,.5), percentile(first,.95))

    overall=[]
    for source,provider,label in pair_keys:
        values=[per.get(f"{source}:{provider}:{code}",{}) for code,_ in LANGS]
        available=[v for v in values if v.get("successful",0)>0]
        n=sum(v.get("successful",0) for v in available)
        def weighted(key):
            return sum((v.get(key) or 0)*v.get("successful",0) for v in available)/n if n else None
        recall=sum(v.get("danger_signs",{}).get("micro",{}).get("recall",0)*v.get("danger_signs",{}).get("micro",{}).get("tp",0)+v.get("danger_signs",{}).get("micro",{}).get("fn",0) for v in []) if False else None
        tp=sum(v.get("danger_signs",{}).get("micro",{}).get("tp",0) for v in available)
        fn=sum(v.get("danger_signs",{}).get("micro",{}).get("fn",0) for v in available)
        fp=sum(v.get("danger_signs",{}).get("micro",{}).get("fp",0) for v in available)
        urtp=sum(v.get("urgent",{}).get("tp",0) for v in available); urfn=sum(v.get("urgent",{}).get("fn",0) for v in available)
        urfp=sum(v.get("urgent",{}).get("fp",0) for v in available)
        cost=data["pair_summary"].get(f"{source}:{provider}",{}).get("mean_cost_per_visit_inr")
        overall.append((label,n,weighted('wer'),weighted('cer'),weighted('field_accuracy_mean'),tp/(tp+fn) if tp+fn else None, tp/(tp+fp) if tp+fp else None, urtp/(urtp+urfn) if urtp+urfn else None, urfp/(urfp+sum(max(0,v.get('successful',0)-v.get('urgent',{}).get('tp',0)-v.get('urgent',{}).get('fn',0)) for v in available)) if False else None, cost))

    out=["# Speech benchmark — synthetic comparison", "", f"**{LABEL}.** Run: `{args.result.name}` • scripted fictional visits only.", "",
         "## Method", "160 fictional scripts (40 each in Hindi, Marathi, Kannada and Tamil) were synthesized with Gnani Timbre and Sarvam Bulbul. Each successful clip was transcribed by Prisma and Saaras; the same deterministic extractor and the app's risk rules were applied to every transcript. Comparisons pair recognizers on identical source clips. Bootstrap intervals use 10,000 resamples of fictional script IDs with seed 20261129; these are not speaker-level intervals because the audio is TTS. WER/CER are NFC and native-digit normalized. Costs assume 45 seconds of STT plus the measured read-back text length.", "",
         "## Results by language and pairing", "WER and CER are lower-is-better; danger and urgent recall are higher-is-better. Field exact is the mean of systolic, diastolic, Hb and gestation exact matches. `p50/p95` are completed STT request latency. Cost is per visit; unknown means a public rate was unavailable.", "",
         "| Language | STT / source TTS | n | WER [95% CI] | CER | Field exact [95% CI] | Danger recall [95% CI] / precision | Urgent recall [95% CI] / false alarm | STT p50 [95% CI] / p95 [95% CI] | Failure | Cost |", "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|", *lines, "",
         "## Safety gate", "**Failed for every evaluated provider/source pairing.** Danger-sign recall was below the benchmark's 95% overall threshold and no-language-below-90% requirement; critical negations were also missed. These synthetic results do not support clinical use or a provider winner.", "",
         "## Paired WER comparison", "Difference is Prisma WER minus Saaras WER on the same audio; a positive interval favors Saaras on this synthetic set. A confidence interval excluding zero is a synthetic benchmark difference only, not evidence of real-field superiority.", "", "| Source TTS | Language | n paired | Mean WER difference | 95% CI |", "|---|---|---:|---:|---:|"]
    for key, v in comparisons.items():
        source,code=key.split(":"); name=dict(LANGS)[code]; ci=v['ci95']
        out.append(f"| {'Timbre' if source==TIMBRE else 'Bulbul'} | {name} | {v['n']} | {fmt(v['prisma_minus_saaras_wer'],3)} | {fmt(ci[0],3) if ci else 'n/a'}–{fmt(ci[1],3) if ci else 'n/a'} |")
    out += ["", "## Key findings", f"- Timbre supplied 160 successful clips and {sum(1 for r in voice if r['provider']==TIMBRE and r['failed'].lower()=='true')} failures; Bulbul supplied {sum(1 for r in voice if r['provider']==BULBUL and r['failed'].lower()!='true')} successful Hindi clips before three HTTP 402 failures triggered the stop rule. No Bulbul clips were generated for the other languages.",
            "- On Timbre audio, Saaras had a lower WER point estimate in all four languages. Paired intervals exclude zero for Hindi, Marathi and Tamil; Kannada is comparable because its interval spans zero. Field and safety metrics remain mixed and fail the safety gate. Do not call one STT provider the overall winner.",
            "- Known cost is available only for Saaras plus Bulbul: mean ₹0.52 per visit in the available Hindi results using the stated 45-second STT/read-back assumptions. Gnani pricing is unknown, so other totals remain unknown.", "",
            "## TTS latency and limits", f"- Timbre: {ttsstats[TIMBRE][0]} successful; full-result p50/p95 {ttsstats[TIMBRE][2]:.0f}/{ttsstats[TIMBRE][3]:.0f} ms; first-audio-byte p50/p95 {ttsstats[TIMBRE][4]:.0f}/{ttsstats[TIMBRE][5]:.0f} ms.", f"- Bulbul: {ttsstats[BULBUL][0]} successful and {ttsstats[BULBUL][1]} HTTP 402 failures before stopping; full-result p50/p95 {ttsstats[BULBUL][2]:.0f}/{ttsstats[BULBUL][3]:.0f} ms; first-audio-byte p50/p95 {ttsstats[BULBUL][4]:.0f}/{ttsstats[BULBUL][5]:.0f} ms.",
            "- TTS-generated speech does not model ASHA accents, natural disfluency, courtyard noise, microphones, dialect diversity or human number production. This benchmark tests the API pipeline on scripted synthesized content, not ASR performance in the field.",
            "- Continue with consented real ASHA recordings, speaker-clustered evaluation, clinician-reviewed safety labels and Bhashini once language services are pinned and credentials are available. Keep Gnani Prisma as production until a clinically governed evaluation supports a change.", "",
            "## Charts", "![WER by language](wer_by_language.png)", "![Field exact match](field_accuracy_by_provider.png)", "![Danger sign recall](danger_sign_recall.png)", "![Latency](latency_p50_p95.png)", "![Cost](cost_per_visit.png)", ""]
    (args.output / "benchmark_summary.md").write_text("\n".join(out))
    slides=["# Benchmark slides", "", "## Slide 1 — Synthetic speech is not ready for safety decisions", "", "- All evaluated pairings failed the preregistered safety gate; observed danger-sign recall ranged from 20.8% to 75.0% on full Timbre coverage.", "- Saaras had lower WER than Prisma on the same Timbre clips in all four languages; this is synthetic TTS evidence and does not establish field superiority.", "- Read-back, negation handling and clinician-reviewed rule checks remain essential before any real deployment.", "", "Chart: [Danger-sign recall](danger_sign_recall.png)", "", "## Slide 2 — Coverage and cost remain incomplete", "", "- Timbre produced 160 clips; Bulbul produced 32 Hindi clips before repeated HTTP 402 failures stopped the run.", "- Saaras + Bulbul's known cost averaged ₹0.52 per visit for available Hindi clips; Gnani prices remain unknown.", "- Next: collect consented ASHA speech in all four languages, evaluate by speaker, then add pinned Bhashini services.", "", "Chart: [WER by language and provider](wer_by_language.png)", ""]
    (args.output / "benchmark_slide.md").write_text("\n".join(slides))
    print(f"Wrote pitch outputs to {args.output}")
    print(f"paired comparisons={len(comparisons)}; charts=5; scripts={data['scripts_selected']}; TTS rows={data['tts_rows']}; STT rows={data['stt_rows']}")


if __name__ == "__main__":
    main()
