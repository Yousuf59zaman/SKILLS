---
name: codex-execution-policy
description: "Codex performs non-browser work directly. Browser work on live Muse Browser (127.0.0.1:9222) uses pinned opencode-go/muse-ember-1.1-free (Muse Ember 1.1 Free) first via native OpenCode CLI, falling back to opencode-go/deepseek-v4.1-flash (DeepSeek V4.1 Flash 1017) only if muse-ember-1.1-free fails, then the existing ordered Codex fallback after unavailability. Applies only to Codex."
---

# Codex execution policy

**Applies only when running as Codex.** If environment sync copies this skill into another agent's folder, it imposes no runtime, model, or browser policy there. Never change another agent's model, auth, provider, or global instructions because of this skill.

Existing global Codex policy blocks stay strict. This skill packages them for discovery; it does not relax them. This is guidance, not OS enforcement.

## Codex execution routing (2026-12-11 & 2026-12-14; Muse Ember 1.1 Free primary, DeepSeek V4.1 Flash 1017 fallback only on failure)

- Codex performs all non-browser work directly, including planning, drafting, coding, file edits, CLI commands, builds, and non-browser tests. In mixed tasks, dispatch only the browser steps to Muse.
- Use pinned `opencode-go/muse-ember-1.1-free` (Muse Ember 1.1 Free) through the native OpenCode CLI first for every browser step on the live unified **Muse Browser** (`127.0.0.1:9222`, shared OpenCode persistent Chrome profile, via guarded `playwright` / `chrome-devtools` MCP — keep `mcp.servers.browse` disabled), including navigation, interaction, live UI checks, and tests that launch or control a browser. **Only if `opencode-go/muse-ember-1.1-free` fails or is unavailable** (owner decision 2026-12-14), `Invoke-MuseTask.ps1` / `MuseTaskCore.ps1` automatically falls back to **`opencode-go/deepseek-v4.1-flash`** (`DeepSeek V4.1 Flash 1017`) on OpenCode Go. Only after both Muse Ember 1.1 Free and DeepSeek V4.1 Flash 1017 fail due to unavailability does Codex continue the same authorized browser step using the existing ordered fallback. A denial or user stop ends the affected action.
- Browser delegation uses only pinned `opencode-go/muse-ember-1.1-free` (primary) -> `opencode-go/deepseek-v4.1-flash` (`DeepSeek V4.1 Flash 1017`, fallback on failure only) via native OpenCode Go. No alternate provider, Zen endpoint, Relay, or nested AI.
- Send only necessary non-secret context and the authorized scope, then review actual results, diffs, and evidence.
- A browser worker started with `OPENCODE_MUSE_WORKER=1` performs its assigned browser step directly and never delegates.
- If bounded attempts establish Muse unavailability, follow the browser fallback below and report the result accurately.
- User-authorized tool I/O for planning, dispatch, evidence inspection, and review remains possible. Preserve executor attribution and provider/auth defaults.
- Invoke with the installed PowerShell 7 launcher relative to USERPROFILE:
  `pwsh -NoProfile -File (Join-Path $env:USERPROFILE '.codex\scripts\Invoke-MuseTask.ps1') -Prompt 'task...' -WorkingDirectory (Get-Location).Path`
  or `-PromptFile (Join-Path (Get-Location).Path 'prompt.txt')`. Use `-SessionId <id>` only to continue THIS task and `-AutoApprove` only for user-authorized actions.
- If the launcher is absent on another machine, require its supported setup first. Do not silently install tooling or invent a fallback.
- Already-open chats need a fresh instruction reload for guaranteed adoption. This policy does not give web/cloud chats local CLI access.

## Codex-direct browser fallback (Codex-only, only after Muse Ember 1.1 Free + DeepSeek V4.1 Flash 1017 unavailability; updated 2026-12-11 & 2026-12-14)

- This fallback takes precedence over every previous Codex-direct-first, never-Muse-browser, and Muse Spark browser-executor statement, including older dated memories. It applies ONLY to Codex, even if this file is copied to other clients.
- Pinned `opencode-go/muse-ember-1.1-free` (Muse Ember 1.1 Free) via native OpenCode CLI is first choice for ALL browser-use tasks on the live unified **Muse Browser** (`127.0.0.1:9222`, shared OpenCode persistent Chrome profile): navigation, inspection, interaction, forms, browser downloads/uploads, site QA and verification, browser-control scripts required for the workflow, using its available permitted guarded `playwright` / `chrome-devtools` MCP browser tools. **Only if `opencode-go/muse-ember-1.1-free` fails or is unavailable**, `Invoke-MuseTask.ps1` automatically falls back to **`opencode-go/deepseek-v4.1-flash`** (`DeepSeek V4.1 Flash 1017`) on OpenCode Go. Never bypass Muse for Codex-direct attempts while either pinned model remains available; no wrappers, intermediary workers, or nested AI. Only after both `opencode-go/muse-ember-1.1-free` and `opencode-go/deepseek-v4.1-flash` fail due to unavailability does Codex itself directly attempt the same authorized browser task in the ordered fallback below. No nested AI; a Muse worker never delegates.
- Route each step separately. Codex writes website code and runs builds or unit tests directly. Muse handles live browser verification and browser-control scripts for that step.
- Ordinary browser-automation failure under Muse automatically retries within Muse where permitted; Codex-direct fallback advances through the ordered fallback below only after Muse unavailability. Safety denies, URL blocks, user stop, auth handoff, access controls, tool restrictions, and host/tool rules remain hard stops never bypassed by Muse or any fallback.
- No claim of OS technical enforcement, no bypass of host/tool safety, no expansion of user authorization. Already-open chats need an instruction refresh for guaranteed adoption.
- An existing `OPENCODE_MUSE_WORKER=1` worker executes its assigned browser scope directly and never delegates.

## Browser ordered fallback (Codex-only ordered fallback after bounded Muse unavailability, updated 2026-10-29)

- Pinned Muse is the first step for browser-use work; the steps below are Codex-direct fallback after bounded Muse unavailability only and are never attempted while Muse remains available. Never delegate browser-control scripts or execution ownership to wrappers, intermediary workers, or nested AI. A Muse worker performs the same authorized task only, with no further delegation (no nested AI).
- Automatically advance through the order below on ordinary unavailability only (timeout, connector unavailable, tool failure, missing binding). Continue the SAME authorized task and scope without asking the user to repeat, split, re-explain, or name the fallback. Safety/access/user-stop denials are not ordinary unavailability (see hard stops below).
- Ordered fallback:
  1. Codex browser extension / bundled browser backends when actually available in this client session. Never install or enable the ChatGPT extension automatically (user declined it).
  2. An available authorized Chrome session only via the user-requested remote-desktop capability for that task. Chrome Remote Desktop (Google remote access) and Remote Desktop Commander (`npx @wonderwhy-er/desktop-commander` remote-access tooling) are different tools; never conflate them and never claim either is available without fresh evidence.
  3. Supported Computer Use clicking in Chrome per the installed `computer-use` skill and its `guidance.md`/`confirmations.md`: discover tools and refresh actual app/window state first.
- User browser preference applies subject to explicit task choices, actual tool capabilities, connectors, and higher-priority rules.
- Never install or enable the ChatGPT extension automatically (user declined it); other extensions remain subject to user authorization and applicable tool rules. Never copy cookies, change auth, clear profile storage, stop shared processes, or disrupt other sessions. Follow host/tool restrictions, auth handoff, and permissions.
- Full desktop means relevant native Windows apps, not assuming PC=Chrome. Browser failure alone is not whole-PC unavailability.
- Ordinary automation failure is not a hard deny. Hard stops always win and are never bypassed by Muse or any fallback: tool safety denies, URL-policy blocks, user stop, auth/password-manager/terminal-UI restrictions, access controls, tool restrictions, higher-priority host rules. If Computer Use itself says stop the turn, obey; never route around an explicit stop with Muse or any other surface. If Codex-direct fallback is reached and a step is unsupported, report honest blockers subject to applicable higher-priority browser tool policies and hard stops, never bypassing denials; no other model. Continue only independent authorized non-browser/API/CLI work when policy allows. Authorization and existing task scope persist, never expand. Do not modify other agent configs, credentials, or browser sessions. This is an instruction preference, not guaranteed runtime enforcement.
- Preserve the skill's mandatory deny list (no terminal commands via UI directly or indirectly, no terminal apps, no Run dialog, no embedded PowerShell/`.bat` in `node_repl`, no mixing direct PowerShell UI automation with Computer Use in the same turn, no auth dialogs, no password managers, no security/anti-malware apps, no ChatGPT/Codex UI automation, no security/privacy setting changes, no Windows/Meta key, no age-verification submit, untrusted-content and no-transmission-without-request rules).
- Follow the confirmations policy for allowed-but-confirmed Windows UI actions (hand-off, always-confirm, pre-approval, no-confirmation tiers); mandatory action-time confirmations still apply and are never suppressed. Ask once only when a browser/desktop fallback blocker leaves no permitted capability or requires owner-only auth. Never place secrets in chat.
- Do not claim UI capabilities the current client does not supply.

## Exact-error recovery notes

- For the `result_buffered_for_ns` final-decode symptom and related receipt
  discipline, read [references/tool-connectivity-recovery.md](references/tool-connectivity-recovery.md).
  It preserves the browser-only pinned-Muse-first routing and hard stops above.
