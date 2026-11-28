# Demo: 3 minutes

Fictional data only. Show only what really works on the device you are using. Keep the YouTube video public or unlisted and under 3 minutes.

## Before the demo (10 min)

- [ ] The deployed URL (HTTPS) opens on the Android phone. Microphone permission has been granted once.
- [ ] Laptop: `/anm/dashboard` signed in as the ANM (**Sunanda Jadhav**). Phone: `/asha` signed in as **Meena Devi** (Hindi).
- [ ] ANM Settings → notification channel = **Telegram** (shows "Telegram" only when the bot is configured). The Telegram app is open on a second device or screen.
- [ ] Open `/asha` once while online, so offline mode is cached.
- [ ] If the demo data is messy, an administrator resets it (in memory mode), or re-seed Supabase with `ALLOW_DEMO_SEED=true pnpm db:seed --apply`.
- [ ] Do not tap 108 or call anyone while filming.

## Script

**0:00–0:20 Problem.** During a home visit, an ASHA's hands are busy and paper forms are filled in later, so a dangerous BP reading can reach the ANM days late.

**0:20–1:10 Hindi urgent visit (phone).** As Meena Devi, pick a woman and check her identity. Tap the mic and say, in Hindi: *"आठ महीने, बीपी एक सौ पैंसठ बाय एक सौ बारह, सिर दर्द और धुंधला दिखना"* ("eight months, BP 165 by 112, headache and blurred vision"). Show the "Heard:" line, the extracted numbers, and the read-back in a Hindi voice. Correct one value to show targeted correction, then confirm. Result: **Urgent**, with its reasons. Say: *rules decide, AI only transcribes; it flags, it never diagnoses.*

**1:10–1:35 ANM gets it (laptop + Telegram).** The dashboard shows the urgent toast without a reload, and the Telegram message arrives within seconds. Open the case: readings, reasons, transcript, escalation countdown, "Telegram sent".

**1:35–1:55 Close the loop.** The ANM taps Acknowledge. On the phone, the visit history shows it was acknowledged.

**1:55–2:20 Enquiry in Hindi.** ANM → Enquiry. Ask by voice: *"शिरूर में कितनी महिलाओं को रेफर किया गया?"* ("how many women were referred in Shirur?"). The answer comes from the records, in Hindi, read aloud.

**2:20–2:40 Offline.** Turn on airplane mode on the phone. Type a visit with Hb 6.2: the local warning appears at once, and the visit is saved on the device and queued. Turn the network back on; it syncs once, with no duplicate.

**2:40–3:00 Honest close.** Show `/anm/rules` (every rule and threshold) and Reports. Next steps: a field trial with real ASHAs and dialects, clinician review of the rules, real sign-in, SMS for production, Bhashini and ABDM.

## Backup plan

| If this fails | Do this |
|---|---|
| Sarvam or the network | The voice falls back to browser speech, then to typing. Say so; the "via" chip shows which was used. |
| Speech is not recognised | Use a prepared example transcript (one tap). It goes through the same extractor, rules and save path. |
| Telegram is slow or blocked | The dashboard alert is the primary channel; show "Telegram sent/failed" on the case. |
| Hosted site or venue Wi-Fi is down | Run locally: `pnpm build && pnpm start` (Supabase seeded), or `docker compose up --build` with no keys (memory mode). Use a phone hotspot. |
| Everything fails | Play the recorded video (keep it offline on the laptop). |
