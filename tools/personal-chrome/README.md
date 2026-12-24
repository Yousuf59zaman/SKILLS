# Portable personal Chrome setup

Use the [agent-assisted pull procedure](../../AGENTS.md) on the owner's Windows PC. The installer runs from the reviewed main checkout with Node.js 22 or newer and Git. The launcher needs PowerShell 7, native OpenCode v2 with an authorized provider and the OpenCode Browse extension on that PC. Never install an extension, log in or select a browser as part of a pull.

## What transfers

- The installer adds a managed browser exception and a short future-pull reminder to installed Codex, Claude Code, Gemini/Antigravity, OpenCode, VS Code, GitHub Copilot and OpenClaw workspace instructions. Paseo sessions inherit their host agent's instructions. Missing clients stay absent. A client may need a new session.
- The two launcher scripts are built from the **committed** base in `tools/codex-muse-launcher` and the reviewed deltas in `updates.json`. Verify both the base and result hashes. Install missing files and upgrade known older versions only. Never overwrite a custom launcher. Keep the OpenCode parent model unchanged and Browse disabled globally. Only a recognized browser-agent prompt may be replaced.
- On a compatible OpenClaw installation the router module, manifest and enforcer are a single upgrade group. A different base or missing plugin blocks that group. Do not install an entire private workspace. Keep the existing agent roster and scheduled runs. A running gateway needs an operator-approved reload before the tool can be considered active.
- A blocked target stays untouched. Backups for changed files stay under the local user's private backup directory. Review intervening edits before a rollback. Restore only the affected files or the saved prompt line. Keep the backup outside Git.
- The installer touches no site and cannot establish a live connection. Test the installer and guard using `node --test agent-sync/scripts/test-after-pull.mjs tools/personal-chrome/PersonalChromeBrowse.test.mjs` in the checkout.

## What stays on the PC

The live shared Muse Browser remains the default. Only a current, explicit personal Chrome request may use Muse with the local OpenCode Browse extension. Never assume a profile number, pick by order, copy credentials, export cookies, transfer a binding, change a preferred browser or substitute a different control path.

Check that the required executables are available locally without launching a browser. If the local binding exists, report it as present and unverified. On an authorized personal action the guard checks the connected extension against it before any work. No live browser QA is authorized by a pull.

If pairing is missing, finish independent steps first. Report the one-time need to pair OpenCode Browse with the intended local personal Chrome profile. When the owner authorizes pairing, use the extension's own pairing flow. Verify the intended local extension identity with the owner on that PC without exposing IDs in chat. Only after that verification, store the lowercase SHA-256 hex digest of the confirmed UTF-8 browser ID in the `browserFingerprint` field of the private `~/.codex/scripts/personal-chrome.binding.local.json`. Never repoint an existing binding automatically. Do not print or commit status output, actual IDs or the binding. Stop on ambiguity, disconnection or denial.
