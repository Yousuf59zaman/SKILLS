# Apply this SKILLS update on another PC

<!-- skills-payload f6d50fda0cd667a8dba90a686ff60cd0dd8059373ded29360127741a13820167 -->

After an owner-requested agent pull, read [AGENTS.md](AGENTS.md) and the [apply procedure](agent-sync/references/other-pc.md). Use the freshly pulled revision and respect any narrower request.

## What to apply

- Update only these skills in eligible installed clients using the scoped backup and comparison procedure. `memory-workflow`.

## Verify and recover

Compare each installed target with the reviewed source and repeat the preview. Report unchanged, applied, missing and blocked targets. Reload affected clients only as needed. If a change fails, restore only its private backup after checking for subsequent edits. Never transfer credentials or machine bindings.

## Additional steps

1. On an owner-requested agent pull, apply the parent to each compatible installed skills root for Codex, Claude Code, Antigravity, VS Code and OpenCode. Include the existing Gemini CLI config skills root and the active OpenClaw workspace skills root when present. Use the receiving procedure for preview, backup, copy and verification. Preserve the existing `memory` alias and all local customizations.
2. Each target needs the sibling folders `messenger-memory-sync` and `linked-memory-search`. Check for their SKILL.md files and bundled resources before copying the parent. If a prerequisite is missing, follow its earlier approved handoff from this repository using the reviewed current files. If unavailable or conflicting, report that target as pending and continue with the others. The generic after-pull helper alone does not install these skills.
3. Copy only `memory-workflow/SKILL.md` and `memory-workflow/agents/openai.yaml` for the parent. Compare hashes with this checkout. Verify that its first relative skill link resolves to Messenger sync and the second to linked search. Confirm that the names in both child files match. Repeat the preview and expect no remaining compatible changes. Where OpenClaw is installed, check `openclaw skills info memory-workflow --json` for eligibility. A fresh client session may be needed for discovery.
4. Installation and checks are offline. Do not open Messenger, extract messages, run the workflow, merge drafts, transfer records or change credentials. When explicitly invoked later, drafts yield suggested connections. Live merges still require explicit authorization. To roll back, restore only the unchanged parent's backup or move a newly installed, unmodified parent outside the skills root. Leave both children intact.
