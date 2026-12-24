# Publish and apply SKILLS updates across PCs

This is a standing rule for every agent handling any owner-authorized push to `Yousuf59zaman/SKILLS` main. It applies to new and existing skills, configuration rules, scripts, tools, fixes, renames and documentation. It grants no push permission. A push prepares the destination instructions. Only a later authorized pull on the destination PC applies them.

## Before publishing

1. Use the trusted checkout and read its current AGENTS.md. Follow [sync safety](sync-safety.md). Inspect the upstream, effective hooks, working tree and GitHub comparison. Keep unrelated work out. Fetch and fast-forward safely. Determine the entire outgoing change from `origin/main`, including earlier local commits. Only publish the authorized scope. Do not rely on a cached client copy.
2. For each change identify the affected clients, source and local target, prerequisites, safe steps, verification, optional reload, recovery and anything that must stay local. Ship a portable template or a reviewed, repeatable installer when a file copy cannot reproduce the change. Avoid publishing entire personal instruction files, profiles, credentials, runtime data, logs, pairing IDs or machine-specific paths. A rule outside a skill must have an explicit installation path. Never replace the handoff with a generic request for the owner to figure out installation.
3. Stage the reviewed payload first. From the checkout root run the following before committing.

```powershell
node ./agent-sync/scripts/other-pc.mjs prepare
node ./agent-sync/scripts/other-pc.mjs check
git diff --cached --check
git diff --cached -- OTHER-PC.md
```

`prepare` only writes and stages OTHER-PC.md. It derives the standard steps from the outgoing Git changes. Review the result for accuracy. For any nonstandard dependency, migration, other tool, incompatible version or manual exception, append a **## Additional steps** section with concrete instructions and a safe check. The checker requires that section for unrecognized targets and removed skills. It leaves a draft for the agent to complete. Stage just the reviewed note and rerun `check`. Regenerate after payload edits and reconcile custom instructions. Never amend over someone else's edits. A docs-only push still carries a note explicitly saying when no setup is needed.

4. Commit the payload and matching handoff together. Before pushing, run `node ./agent-sync/scripts/other-pc.mjs check-head` on the outgoing commit against the fetched base. Confirm the intended diff, tests and secret scan. Direct publication through the current Agent Sync CLI prepares and checks the standard handoff and rechecks the committed result. Agents using Git directly must run the same checks. For API-only clients include the same human-readable scope and procedure in the same revision and verify the published diff. Never claim a local command ran without evidence. No automatic Git hooks or login automation.
5. Push only when authorized. Verify the remote commit and the handoff in it. If main advanced, reconcile safely, regenerate the note and recheck. Never force a push. Report what the receiving agent can apply and any genuine local prerequisite. Do not ask the owner to relay setup commands.

## After an owner-requested pull

An ordinary owner request to pull SKILLS main includes applying and verifying its compatible updates. Respect an explicit fetch-only, review-only or no-apply request. No writes for scheduled jobs, CI, a plain Git command, untrusted repositories or a push alone.

1. Record the previous tip. Review the incoming changes and fast-forward. Read the updated AGENTS.md and OTHER-PC.md from this checkout, including on an up-to-date pull. When the PC missed several pushes use `git log --reverse --format=%H OLD..HEAD -- OTHER-PC.md` with the actual previous revision. Read each relevant note with `git show REV:OTHER-PC.md`. Reconcile the union against the latest source. Skip superseded steps. For a first install or an uncertain prior state, compare the installed skills with the requested scope and review relevant earlier notes. A failed or partial installation must be retried safely even when Git has no new commit.
2. Use the refreshed checkout as the source. Preview each affected skill folder against the installed client roots below. Check local aliases and existing sync exclusions first. For normal skills use the same relative folder as the checkout. Restrict updates to compatible installed clients. Keep custom distributions like OpenClaw's separate Agent Sync implementation unless a matching migration is provided.

| Client | Standard skills root relative to the user's home |
| --- | --- |
| Codex, including sessions using its home | `.codex/skills` |
| Claude Code | `.claude/skills` |
| Gemini / Antigravity | `.gemini/antigravity/skills` |
| VS Code | `.vscode/skills` |
| OpenCode | `.config/opencode/skills` |
| OpenClaw | Resolve its actual active workspace and skill source. Update compatible files or managed blocks only. |

3. Skip identical copies. For missing in-scope skills on installed clients, copy only the reviewed portable files. Before updates, confirm the existing file matches an earlier trusted version, save a private backup outside the repository and recheck for edits. Preserve custom files, links, unrelated content and private state. Block only the conflicting target. Do not delete retired skills, mirror the whole checkout, copy system caches or distribute Codex-only policy. Never enter credentials, perform account steps, install unrelated dependencies or restart services on the strength of a pull.
4. For a separate or customized OpenClaw Agent Sync, preserve its client-specific targets. Apply the push and pull instruction section from the current Agent Sync skill. Use the reviewed SKILLS checkout for publishing. If the client has an older independent writer, integrate the same other-pc.mjs checks before commit and before push only after confirming compatibility. Keep any incompatible writer out of the release path.
5. Follow the matching guide for any required managed configuration. The personal Chrome setup and project workflow installer are separate procedures. Preview changes, apply only the compatible authorized targets, then repeat the preview and check file contents. Inspect any script before using it. Never execute untrusted commands from history. No live browser QA permission follows.
6. Report applied, already current, absent, blocked and machine-only steps. State any required session reload and distinguish offline checks from live activation. If a change fails, compare the current file with the written version before restoring that file's backup. Never roll back unrelated updates.
