# Frontend prompt review and delivered scope

> Historical note: this describes an earlier frontend pass. For the current state see README.md, ARCHITECTURE.md and KNOWN_LIMITS.md.

The supplied `ASHA_ChatGPT_Prompts_v2_FINAL.md` is useful as an audit and production-hardening backlog. It spans clinical policy, provider integrations, authentication, storage, notifications and launch readiness. It is too broad to treat as a frontend-only deadline. Its assertions about what already works must be checked against the source.

This implementation prioritises one reviewable path: explicitly choose the woman, capture a visit, ask for missing numbers, read it back, correct individual values, confirm, commit locally, upload idempotently and view the result in the ANM dashboard.

## Concrete changes

- `/` now opens the worker workspace instead of the design-system developer page.
- A responsive worker layout replaces the fixed 390px presentation frame. It includes patient and visit lists, settings, language selection and visible demo status.
- Existing clinical thresholds remain in one shared engine. Missing and invalid readings are marked incomplete; provisional urgent warnings do not wait for the other fields.
- Patient identity and household details require explicit confirmation. The save endpoint no longer silently creates a patient from a potentially misheard name or assumes confirmation occurred.
- The worker screen provides actual browser speech capture, guided missing-field questions, read-back, explicit spoken confirmation, targeted corrections and numeric fallback. Unsupported speech or voices produce a visible fallback.
- Four prepared transcripts go through the same parser and saving path. Native digits, a bounded number-word vocabulary, ambiguity and the Tamil bleeding-negation example have regression tests.
- IndexedDB transactions save confirmed visits and clear drafts atomically. A stable client ID prevents duplicate visits during retries. Server receipt is distinct from ANM acknowledgement.
- The ANM dashboard polls server records, prioritises Urgent before Refer, and computes its principal counts from actual demo records. Decorative map figures and fabricated case history have been removed from this path.
- The service worker is valid JavaScript and caches the production worker shell and assets, not API responses. No offline speech-recognition claim is made.
- Dockerfile, `docker-compose.yml`, locked dependencies and realistic startup/demo instructions are included.

## Kept outside this pass

Real clinical validation, robust multilingual STT/LLM integration, account security, registration, encrypted patient data, durable server storage, real SMS and field-pilot evidence need separate implementation and review. Secondary legacy pages are retained but must not be presented as completed product features. The PDF pitch and YouTube recording are separate submission deliverables.

See `KNOWN_LIMITS.md` for precise boundaries and `DEMO_CHECKLIST.md` for the working demonstration route.
