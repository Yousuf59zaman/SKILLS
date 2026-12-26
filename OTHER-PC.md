# Apply this SKILLS update on another PC

<!-- skills-payload a7e775b3ff38e4629574db9d9fcb7dadc56fbb1bce7ad5dcdadf7cb5057478fe -->

After an owner-requested agent pull, read [AGENTS.md](AGENTS.md) and the [apply procedure](agent-sync/references/other-pc.md). Use the freshly pulled revision and respect any narrower request.

## What to apply

- Update only these skills in eligible installed clients using the scoped backup and comparison procedure. `linked-memory-search`.

## Verify and recover

Compare each installed target with the reviewed source and repeat the preview. Report unchanged, applied, missing and blocked targets. Reload affected clients only as needed. If a change fails, restore only its private backup after checking for subsequent edits. Never transfer credentials or machine bindings.

## Additional steps

1. On an owner-requested Windows PC setup after pulling, inspect the five files under `linked-memory-search`. Follow the scoped receiving procedure for installed Codex, Claude Code, Antigravity, VS Code and OpenCode. Include the existing Gemini CLI config skills directory and the active OpenClaw workspace skills directory when present. Resolve actual roots on that PC. Copy only this folder into eligible roots. Skip identical copies, preserve customized versions and report conflicts. The generic after-pull reminder installer does not distribute this folder.
2. Verify each destination's five relative filenames and hashes against this checkout. Repeat the preview and expect no pending compatible changes. With Node.js 24 and built-in SQLite FTS5, run `node ./linked-memory-search/scripts/verify.mjs` from the checkout and from an installed skills root. Expect all six synthetic tests to pass. Where OpenClaw exists, run `openclaw skills info linked-memory-search --json` and check eligibility. Report missing prerequisites and any client that requires a new session.
3. Keep the current Unified Memory MCP as the preferred route. The bundled offline fallback works with that PC's own authorized records. Use `SKILL.md` to resolve the local OpenClaw and CODEXENCE roots during private recall. Fixture tests are sufficient for the pull. Never transfer notes, databases, graphs, caches, environment files or machine-specific paths. No server patch, login, new service, hook or restart is needed.
4. For rollback, restore only a previously backed-up skill copy after checking for further edits. For a new installation, move only the unchanged new skill outside the active skills root. Leave local data and the native MCP untouched. For a machine that skipped earlier revisions, review those handoffs as well.
