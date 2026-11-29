# Verification record

## Baseline and scope

- Fetched and fast-forwarded to `origin/main` at `62cbdbe` before edits.
- Existing JSX event handlers, disabled conditions, aria-labels and test IDs compared against baseline: unchanged in login, field workspace, app shell, case drawer and risk badge.
- No changes to `src/lib`, API routes, storage/sync/sign-in logic, test files, thresholds or rate limits.
- All five field dictionaries contain the new visible-only `tapAndSpeak` key with matching key sets.
- `git diff --check`: passed.

## Commands run

The bundled pnpm defaults to installing dependencies before running scripts. That attempted an unnecessary install/network lookup and failed. Subsequent commands used these process-only environment flags, without changing package or lock files:

```sh
pnpm_config_verify_deps_before_run=false
pnpm_config_manage_package_manager_versions=false
pnpm_config_update_notifier=false
```

- `pnpm typecheck`: passed (route types generated; TypeScript exited 0). Rechecked after the final presentation-only edits.
- `pnpm lint`: exited 0. Existing unused-import/variable and map-ref warnings remain in unrelated files; Next also prints its existing `next lint` deprecation notice. No new errors.
- Initial `pnpm test`: 318 passed / 16 failed on an overloaded host. Failures started with hook/test timeouts and cascaded into incomplete DOM setup; the benchmark's existing 120-second test also timed out. No tests were edited or selectors relaxed.
- Controlled rerun: `pnpm test --maxWorkers=1 --minWorkers=1 --testTimeout=120000 --hookTimeout=120000`: **334 passed, 32 files passed**, exit 0. Duration 405.33 seconds. Includes all 11 FieldWorkspace capture/correction/confirmation tests.
- The full mock benchmark exercised 160 fictional scripts, 480 STT rows and 480 voice rows during that suite.

## Environment-blocked checks

- `docker compose up --build`: exited 125: `unknown flag: --build`. `docker compose version` reports that `compose` is not installed; Docker daemon socket is also absent. Docker files were not modified.
- Browser capture repeatedly timed out/reset for localhost, the deployed URL and browser inventory. No before/after screenshots or 360/414/desktop rendered-width assertions are claimed.
- No real microphone recording or listening screenshot was obtained. No synthetic screenshot substitutes were created.

Production build and keyless production API smoke outcomes are recorded below after their actual completion.

## Production evidence

- `pnpm build`: production compilation, type/lint checks, generation of all 27 static pages and standalone tracing completed successfully, exit 0. Existing unrelated lint warnings remain. A final rebuild was then run after the final icon/copy CSS changes.
- Started the standalone production server on `127.0.0.1:3100` with Gnani, Sarvam and Supabase environment values explicitly empty.
- Full `scripts/smoke-core.mjs` passed its core assertions through confirmation, urgent alert creation, idempotent retry and ANM acknowledgement, then timed out at line 169 in the separate 65-request `/api/query` stress loop. This is not recorded as a full smoke-script pass.
- Ran an uncommitted temporary copy of that same smoke script ending just before the stress loop. It exited 0:

```json
{
  "result": "PASS",
  "scope": "keyless core through save, urgent alert, duplicate prevention and ANM acknowledgement; excludes query stress loop"
}
```

- Production preview process was stopped after verification. No real patient information or cloud-provider calls were used.
- Before committing, main was fetched again. Three newer commits (`92fc5c1`, `9ea4b04`, `576e332`) changed only `docs/pitch/submission.html` and the corresponding PDF; these were fast-forwarded without changing the tested app source.

## Final source build

The final rebuild completed successfully with exit 0 after the final review speaking icon/label and body-text CSS changes. All 27 static pages generated, standalone tracing completed, and type/lint checks passed with only the existing unrelated warnings. Final route output: `/asha` 65.1 kB route JS / 222 kB first load; `/login` 3.04 kB / 106 kB; shared first-load JS 103 kB. No dependency or font was added.
