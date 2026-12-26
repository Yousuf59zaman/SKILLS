# Apply this SKILLS update on another PC

<!-- skills-payload 0ecb8c05de689978228897fd3a23ecfd8c2455a330cb177b8f0b0cdca1a4edf4 -->

After an owner-requested agent pull, read [AGENTS.md](AGENTS.md) and the [apply procedure](agent-sync/references/other-pc.md). Use the freshly pulled revision and respect any narrower request.

## What to apply

- Update only these skills in eligible installed clients using the scoped backup and comparison procedure. `messenger-memory-sync`, `upwork-application-pipeline`.

## Verify and recover

Compare each installed target with the reviewed source and repeat the preview. Report unchanged, applied, missing and blocked targets. Reload affected clients only as needed. If a change fails, restore only its private backup after checking for subsequent edits. Never transfer credentials or machine bindings.

## Additional steps

- For `messenger-memory-sync`, also copy the portable skill folder to `%USERPROFILE%\.gemini\config\skills\messenger-memory-sync` (when Antigravity CLI config exists) and `%USERPROFILE%\.openclaw\workspace\skills\messenger-memory-sync` (when OpenClaw workspace exists). Run `node --check` on all four `.mjs` files under `messenger-memory-sync/scripts/` and run `openclaw skills list` when OpenClaw is installed. Runtime prerequisites remain local to each PC (`muse-browse-ext.mjs`, `uvx`/`yt-dlp`, `ffmpeg`, and OpenClaw memory workspace); do not copy browser sessions, cookies, or private memory files between machines.
- For `upwork-application-pipeline`, verify the updated Upwork-Safe CV asset hash with `python upwork-application-pipeline/scripts/verify_canonical_upwork_safe_cv.py` (expected SHA-256 `440F06CD0B845E7ED24290A251378823AAC12975B71E336D728759B9C72017B1`). No browser, login, or provider changes are required.
