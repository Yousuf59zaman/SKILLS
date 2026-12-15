---
name: codex-multi-auth-app-setup
description: "Update global `codex-multi-auth` to latest npm release, apply/verify the full capture-back v2 + switch-safety patch, clean orphaned `codex-multi-auth-runtime-proxy` binds in `~/.codex/config.toml` (`rotation unbind-app` + `rotation disable`), and install/verify the standalone- & shared-safe `codex-app` launcher (`OpenAI.Codex` MSIX). Use when Yousuf asks to update codex-multi-auth, fix Codex hanging on `Connection failed: error sending request` / dead `codex-multi-auth-runtime-proxy` port, fix `codex-app.ps1` standalone `Test-SwitchFence` errors, check/fix capture-back or refresh-token loss on switch, or reproduce the working multi-auth + desktop-app state on another machine. Also handles requests using the former skill name codex-multi-auth-refresh-guard."
---

# Codex Multi Auth + ChatGPT Desktop App Setup

## Version-aware entrypoint

This skill now owns both desktop setup/capture-back and the former refresh guard. They are distinct version-specific implementations, not interchangeable patches. First inspect package version and source layout without loading credentials.

- For legacy 2.2.x/2.3.x, read [legacy refresh guard](references/legacy-refresh-guard.md). Its retained script covers account switching, startup auto-sync and menu drift-sync. Default is check-only; explicit `--apply` is required.
- For the recognized modern modular capture-back layout, use `scripts/apply-setup.mjs` below after checking patch anchors. Do not assume all newer versions are compatible merely because the version is larger. Never stack the old patch onto a modern package.
- Keep the installed shared launcher byte-identical unless a launcher change is separately requested. Keep `codex-paseo-sync` as the owner of shared-backend recovery.
- An org-settings / policy-read modal right after a Desktop update can result from an incompatible CLI override; check `codex-paseo-sync` [app-stability](../codex-paseo-sync/references/app-stability.md) alongside auth state before assuming the capture-back patch applies.
- For merge verification run `node "<this-skill>/scripts/test-auth-merge.mjs"`; it uses synthetic fixtures, never live tokens or accounts. Unknown layouts must refuse without live mutation.

An instruction merge does not run either installer, switch accounts, copy real auth to temp, upgrade packages, stop apps, or restart backends.

Reproduces the working multi-auth + desktop-app state from the dev laptop onto
another machine (office laptop). It does three things, all idempotent, and then
verifies with an isolated test — no live tokens are touched or printed.

1. **Update + Capture-Back v2 + Switch-Safety patch** for modern `codex-multi-auth` (`>= 2.6.0`, verified on `2.25.0` and `2.28.0`). Upstream `codex-multi-auth` overwrites `~/.codex/auth.json` without first capturing tokens that Codex CLI or ChatGPT Desktop rotated in `~/.codex/auth.json`, so the outgoing account's refresh token goes dead on the next switch. This skill:
   - Upgrades `codex-multi-auth` to npm `@latest` when `--upgrade` is passed (actually compares installed semver vs npm `latest`, rather than skipping once `>= 2.6.0`).
   - Transactionally validates all anchors before editing, backs up every file, and patches **all 4 modern modular entrypoints**:
     - `dist/lib/codex-manager/persist-selected-account.js` (`switch`, `best`, login dashboard switch/restore): adds `captureCodexCliAuthIntoStorage()` (`CMA_CAPTURE_BACK_V2`) reading `~/.codex/auth.json` **directly first** (so a stale `accounts.json` cannot shadow it, with safe `#700` org-vs-workspace ID fallback and org-identity preservation), persists any rotated outgoing token **before** mutating `activeIndex` or refreshing the target account, and enforces the `ECODEXSWITCHREFRESH` manual-switch guard so a failed target refresh never clobbers a working `auth.json` while still preserving the outgoing rotated token.
     - `dist/lib/codex-manager/active-account-sync.js` (`autoSyncActiveAccountToCodex`): absorbs rotated `auth.json` tokens into `openai-codex-accounts.json` before startup/wrapper auto-sync checks expiry or mirrors tokens back.
     - `dist/lib/codex-manager/login-menu-data.js` (`syncCodexCliActiveSelectionIfDrifted`): captures rotated `auth.json` tokens into `openai-codex-accounts.json` before `codex-multi-auth login` drift-sync writes `auth.json`.
     - `dist/lib/codex-manager/commands/best.js` (`runBestCommand`): captures rotated `auth.json` tokens before `codex-multi-auth best --live` probes accounts.
2. **`codex-app` launcher (`SHARED-CANONICAL-REVISION=16`)** (`codex-app.ps1` + `codex-app.cmd` + `codex-stop-all.cmd`) on PATH. `codex
   app` (the `@openai/codex` CLI) only detects the non-Store
   "Codex" installer; the new ChatGPT desktop app is the Microsoft Store MSIX
   package `OpenAI.Codex` (`ChatGPT.exe`), invisible to that detector. The
   launcher starts it by AppUserModelID and stops `ChatGPT.exe` + `codex.exe`
   (never `ChatGPT Classic.exe`), with strict `SHARED-CANONICAL-REVISION` no-downgrade checks.
   - **Standalone PC fix (rev 16):** On standalone machines (`routing-enabled.json` absent, no `~/.paseo/codex-shared-bridge/Backend-Control.ps1`), `codex-app.ps1` gates the shared-bridge `Test-SwitchFence` strictly on `$sharedMode`, writes standalone switch fences under `~/.codex/multi-auth`, falls back to PATH / `Program Files\nodejs\node.exe` if `%APPDATA%\npm\node.exe` is absent, and supports standalone `codex-app -StopOnly` (`codex-stop-all`) — while keeping shared-mode fail-closed gates 100% intact.
3. **Orphaned runtime-proxy cleanup (`ensureDirectCodexProvider`):** Detects if `~/.codex/config.toml` is stuck on a dead/unmanaged `model_provider = "codex-multi-auth-runtime-proxy"` (`http://127.0.0.1:<port>` with `Codex app helper: not running`, causing `Connection failed: error sending request` 60s retry loops) or has runtime rotation enabled in fixed-account mode. On `--apply` (unless `--keep-runtime-proxy` is passed), backs up `config.toml`, runs `codex-multi-auth rotation unbind-app` + `codex-multi-auth rotation disable`, and verifies `config.toml` has zero `codex-multi-auth-runtime-proxy` references left.
4. **7-scenario isolated verification (`verify-capture-back.mjs`)** — proves direct `auth.json` capture, `auth.json` beating stale `accounts.json`, full `persistAndSyncSelectedAccount` switch (Acc 1 → Acc 2), refused `ECODEXSWITCHREFRESH` switch preserving both `auth.json` and outgoing rotated token, `autoSyncActiveAccountToCodex`, `syncCodexCliActiveSelectionIfDrifted`, AND a real `codex-multi-auth switch 2` CLI subprocess in a pure `os.tmpdir()` sandbox (zero live auth reads/writes, zero network traffic, zero printed tokens).

## Workflow

If `%USERPROFILE%\.paseo\codex-shared-bridge\routing-enabled.json` exists, preserve the installed shared-mode launcher. The setup script now skips replacing that launcher with the standalone template. Use `codex-paseo-sync` for shared backend/account-reload repair; its launcher takes `codex-app <account number>` by manual force by default (bounded interrupt, no replay; `-WaitSeconds S` opts into the guarded idle wait). Do not apply the broad process-name shutdown described in the older standalone template to a shared installation.

1. Locate the installed `codex-multi-auth` package, the Codex home, and the
   user `bin` dir on PATH. Report versions and planned actions.
2. Back up any file before editing.
3. Apply the capture-back patch (idempotent — skips if already present).
4. Install the `codex-app` launcher to the user bin dir (idempotent).
5. Verify: `node --check`, an import test that `captureCodexCliAuthIntoStorage`
   is exported, and an **isolated capture-back test** that writes a fake rotated
   refresh token to a temp `auth.json` (via `CODEX_CLI_AUTH_PATH`) and asserts
   the patched function moves it into a temp store — the real `auth.json` and
   real store are never read or written.
6. Resolve and report the new ChatGPT desktop app's AppUserModelID
   (`OpenAI.Codex_<pub>!App`) via `Get-AppxPackage`.
7. Never print access/refresh/id tokens. Report only versions, paths, booleans,
   and PASS/FAIL.

## Commands

Dry-run (check current version + patch status + launcher status, no writes):

```powershell
node "$env:USERPROFILE\.codex\skills\codex-multi-auth-app-setup\scripts\apply-setup.mjs" --check
node "$env:USERPROFILE\.codex\skills\codex-multi-auth-app-setup\scripts\apply-setup.mjs" --check --upgrade
```

One-step **update `codex-multi-auth` to `@latest` + apply capture-back v2 across all 4 modules + verify** (recommended whenever updating `codex-multi-auth`):

```powershell
node "$env:USERPROFILE\.codex\skills\codex-multi-auth-app-setup\scripts\apply-setup.mjs" --apply --upgrade
```

Apply capture-back v2 patch + launcher + verify on the currently installed version (without npm upgrade):

```powershell
node "$env:USERPROFILE\.codex\skills\codex-multi-auth-app-setup\scripts\apply-setup.mjs" --apply
```

Also upgrade `@openai/codex` CLI alongside `codex-multi-auth`:

```powershell
node "$env:USERPROFILE\.codex\skills\codex-multi-auth-app-setup\scripts\apply-setup.mjs" --apply --upgrade --upgrade-codex
```

Explicit paths (non-default package root / Codex home / bin dir):

```powershell
node "$env:USERPROFILE\.codex\skills\codex-multi-auth-app-setup\scripts\apply-setup.mjs" --apply `
  --package-root "C:\Users\you\AppData\Roaming\npm\node_modules\codex-multi-auth" `
  --codex-home "C:\Users\you\.codex" `
  --bin-dir "C:\Users\you\bin"
```

Isolated capture-back test only (does not patch; just proves the patched capture
function works against a temp auth.json):

```powershell
node "$env:USERPROFILE\.codex\skills\codex-multi-auth-app-setup\scripts\verify-capture-back.mjs"
```

## What the patched switch flow should do

After applying, the full account-switch cycle on the new ChatGPT desktop app is:

```powershell
codex-app switch 2          # one-step manual force: stop old runtime, switch, boot on account 2
codex-app                   # restart the new ChatGPT desktop app so it loads account 2
```

On the SHARED backend (routing-enabled.json present) NEVER run a bare
`codex-multi-auth switch N` — it rewrites `~/.codex/auth.json` while the
running native/Desktop keep the OLD account, with no stop, no boot, and
no reconnect. Always use the one-step `codex-app switch N` (or
`codex-app` after, never the bare switch alone). A bare
`codex-multi-auth switch N` is STANDALONE-mode only (no shared routing),
where the app relaunch picks the new auth up directly.

`codex-app` stops only `ChatGPT.exe` + `codex.exe` and relaunches the new app by
AUMID. The app re-reads `~/.codex/auth.json` (its auth source) on startup.

## Paseo shared-backend mode (routing-enabled.json present)

On the dev laptop the launcher is shared-mode aware: when
`~/.paseo/codex-shared-bridge/routing-enabled.json` exists, `codex-app` instead
drives the shared bridge by MANUAL FORCE by default (user-authorized):
bounded turn/interrupt of running replies (never replayed) over the
authenticated gateway check channel against natively loaded threads within
one ~10s total budget, scoped Desktop shutdown, owned backend stop,
optional account switch, backend reboot, and reconnect
(`Ensure-Backend.ps1 -RecoverFailed` → `interrupt-shared-turns.mjs` →
Desktop family stop → `Backend-Control.ps1 -ForceManual` →
`codex-multi-auth switch N` → `Ensure-Backend.ps1` →
`Open-Shared-Apps.ps1`). `codex-app switch N` (or legacy `codex-app N` /
`codex-app -Account N`) stops the old runtime first, then switches, then
boots on the new auth; Force opening also recovers a known failed owned
backend (an intentional restart never consumes crash strikes), and a
guarded switch stops the idle backend before switching, never rebooting
on the old auth. `codex-app -NoStop` only opens/ensures.
`-WaitSeconds S` explicitly opts into the old guarded idle wait instead of
forcing (bounded 0–600 seconds, rejected pre-mutation outside that range). The bundled
`scripts/codex-app.ps1` in this skill is kept in sync with `~/bin/codex-app.ps1`
— never overwrite the bin copy with an older skill copy, or shared mode breaks.
Rules for this mode:

- `codex-multi-auth switch N` only rewrites `~/.codex/auth.json`. The running
  shared native backend and Desktop keep the OLD account until `codex-app`
  force-restarts them onto the new auth.
- `Finish the shared reply before restarting Codex` now appears ONLY in
  explicitly guarded mode (`-WaitSeconds S` expiring while busy) and from
  unattended idle-only tasks (catalog/history/question), which never force.
  A MANUAL `codex-app` invocation instead interrupts running replies by
  design (bounded cancel, visible notice, no replay) and proceeds. Never
  force-kill the backend mid-turn EXCEPT through this launcher, which owns
  the exact supervisor/native/Desktop identities it stops.
- Treat a failed shared-backend state as a request for current evidence: it can
  reflect an exhausted crash budget or a refused ownership, release or readiness
  check. A positively dead recorded owner with a remaining `LISTENING` socket
  does not establish a kernel cause or prove that reboot is the only cure.
  The reviewed recovery uses bounded, read-only settlement and exact identity
  checks; unresolved ownership or release stays closed. Read local status and
  the current settlement and activation evidence in
  `C:\Users\User\.codex\skills\codex-paseo-sync\references\native-transition-settlement-20261030.md`
  before retrying. Never print private logs or change the frozen ports.
- Do NOT change the native port (`19457`) or gateway port (`19458`) to dodge a
  ghost socket — the ports are hardcoded across `service.mjs`,
  `Restart-Idle-Backend.ps1`, and the Desktop launch route.

## Safety rules

- Dry-run by default; never write without `--apply`.
- Always back up a file before overwriting it.
- Never print tokens; verify with a temp auth.json only.
- Do not stop or launch `ChatGPT Classic` (the older `OpenAI.ChatGPT-Desktop`
  app) — this skill is only for the new ChatGPT desktop app (`OpenAI.Codex`).
- If the `codex-multi-auth` package layout differs from the expected 2.6.0
  modular file (`dist/lib/codex-manager/persist-selected-account.js`) and the
  patch anchors are not found, abort cleanly without writing and tell Yousuf to
  reinstall `codex-multi-auth@latest` or patch manually.
- The patch lives in `node_modules`; any future `npm install -g
  codex-multi-auth@latest` overwrites it. Re-run this skill's `--apply`
  (idempotent) to restore it.

## Account-switch hardening (ghost / stop-all / manual pause)

Shared-mode account work now goes through one canonical frozen-port
classifier (`Backend-PortPreflight.ps1` in the bridge — never a second
copy): every stop/switch/boot path first proves the state of frozen ports
`19457` (native) / `19458` (gateway) as `free`, `owned-live`,
`ghost-reboot-required`, `foreign-refuse`, or `unknown-refuse`.

- A `LISTENING` socket can outlive a positively dead recorded owner and later
  release. Treat the historical `ghost-reboot-required` label as a refusal
  category, not a kernel diagnosis or a reboot mandate. Use the reviewed
  bounded settlement guard, which checks the applicable retired owners,
  unchanged generation/record and any surviving gateway identity. For release,
  a retired owner that is still live, or foreign, reused, unknown or unreadable
  ownership, refuses. A known dead-owner listener that returns resets the
  sampled-free interval. The 12-second quiet interval within a 90-second
  polling budget is not a reservation or a guarantee against later
  reappearance; replacement ownership and readiness must also be proved.
  A timeout remains a refusal without assuming reboot is the only cure.
  Preserve the ownership, mutex and fence checks. Never dodge ports, kill
  unrelated processes or change Winsock/firewall settings.
- `codex-stop-all` (on PATH; same implementation as `codex-app
  -StopOnly`) stops ONLY the `OpenAI.Codex` MSIX Desktop family plus the
  owned shared supervisor+native, verifies BOTH frozen ports released,
  then publishes a boot-scoped manual pause (`manual-pause.private.json`,
  boot identity only, no secrets). KeepAlive/recovery/startup/Ensure
  honor it and do NOT respawn until the next manual
  `codex-app`/`-NoStop`/`switch` resumes or the next Windows boot
  autostarts. No task/job parent is ever killed — automatic boot is
  disabled purely logically.
- Sacred order is unchanged: stop OLD supervisor+native+Desktop →
  `codex-multi-auth switch N` → ONE boot of the new auth → reconnect.
  After a stop-all (both ports free), `codex-app switch N` proves
  already-stopped and goes straight to switch + single boot — it never
  Ensures/boots the OLD auth just to obtain status.
- In shared mode NEVER run a bare `codex-multi-auth switch N` alone and
  expect the runtime to follow; always follow with `codex-app` (or use
  one-step `codex-app switch N`). Standalone (non-shared) flows keep
  their existing stop-then-switch order.
- Launcher sync rule: `scripts/codex-app.ps1` in this skill must stay
  byte-identical to `~/bin/codex-app.ps1` (hash-match); the installer
  refuses to downgrade bin by the `SHARED-CANONICAL-REVISION` anchor
  (and refuses same-revision drift). Repair a stale skill copy with
  `apply-setup.mjs --apply --sync-from-bin`, never by hand-editing one
  side.
- Read-only diagnostics print PASS/FAIL, booleans, counts, and category
  labels only — never tokens, emails, ids, transcripts, or raw logs.

## Maintenance

See [consolidation record](references/consolidation.md) for the former entrypoint and preservation contract.
