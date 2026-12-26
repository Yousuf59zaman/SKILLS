---
name: messenger-memory-sync
description: >-
  Read-only Facebook Messenger to OpenClaw second-brain memory sync, media
  analysis, ranking, and merge workflow. Use whenever Yousuf asks to collect,
  extract, update, audit, rank (e.g. top 5/10 funny), draft, or merge posts,
  images, links, and Bangla/Hindi/English videos or reels from any of his
  Messenger groups (meme boi, Gift-shopping-biye boi, Perform boi,
  Meme-template boi, Job-Anda_Bacca-Khela, Travel-Ghuraghuri boi,
  caption-pose-song boi, Ghotona-Kobita boi, Food-Health-vlog, Favorite boi,
  Story-Post boi, Others boi, friends_colleagues_relatives-boi,
  birthday-education-laga_bidesh boi, or any new Messenger group) into OpenClaw
  memory with Bangla/Banglish recall fidelity.
---

# Messenger → OpenClaw Memory Sync

Reusable, variation-ready pipeline to extract posts, screenshots, links, and
reels/videos from Facebook Messenger groups (100% read-only via Shared Live
Muse Browser), inspect actual images and Bangla/Hindi/English video audio,
merge immediate follow-up captions into their parent items, write clean Option C
hybrid drafts, optionally rank highlights, and safely back up + merge + re-index
live OpenClaw memory.

Read [group catalog & Option C format](./references/group-catalog-and-format.md)
for the 14 verified Messenger thread URLs, live memory targets, companion dedupe
files, and exact entry template.

## Hard Safety Rules (Never Violate)

1. **100% Read-Only in Messenger:** Use Shared Live Muse Browser ONLY via
   `%USERPROFILE%\.openclaw\workspace\scripts\muse-browse-ext.mjs`. NEVER use
   Personal Chrome unless Yousuf explicitly says so in the current session.
   NEVER send, react, edit, delete, archive, or rename anything in Messenger.
2. **Respect E2EE PIN Locks:** If the probe detects an encrypted-history PIN
   wall (`pinDetected: true`), STOP immediately, tell Yousuf which date history
   stopped at, and ask him to unlock it in Messenger. Never bypass or guess PINs.
3. **Draft-First by Default:** Write to
   `%USERPROFILE%\.openclaw\workspace\memory\drafts\<slug>-<start>_to_<end>-draft.md`
   and leave live `memory/*.md` untouched unless Yousuf explicitly approves
   merging in the current request.
4. **Zero Leftover Video Files:** After inspecting downloaded videos, ALWAYS
   delete all temporary `.mp4` files (`download-videos.mjs --cleanup`) and
   verify `Leftover mp4: 0`.
5. **Zero Hallucination:** If a video/link fails `yt-dlp` and also shows
   unavailable in a read-only logged-in browser check, mark it honestly as
   `context unverified (deleted/private on platform)` — never guess its plot.
6. **Privacy & Secrets:** Keep cookies, tokens, personal contacts, NID, raw
   CVs, and private office/family messages out of drafts, logs, and shareable
   groups.

## Supported Variations (Pick What Matches the Request)

| Dimension | Default | Variations Supported |
|---|---|---|
| **Groups** | Single named group | Single group, list of groups, all 14 active groups, or any new/renamed group (`--query` / `--thread-url`) |
| **Time Window** | Incremental (since latest date in live `memory/<File>.md`) or post-rename (`--stop-pattern`) | `--since YYYY-MM-DD`, `--until YYYY-MM-DD`, last `N` days, full post-rename history, or specific boundary regex |
| **Output Mode** | Draft-only review | Draft-only, direct backup+merge+re-index (when approved), audit/enrichment of blank live stubs (`--allow-enrich`), or Top-N ranking (e.g. Top 5/10 funny, romantic, travel, or perform ideas) |
| **Media Depth** | Full multimodal (all images + download & inspect all videos/reels with Bangla/Hindi/English audio) | Fast metadata + images-only scan (only when Yousuf explicitly asks for a quick skim without video download) |
| **Language & Format** | Option C Hybrid + Bangla/Banglish Recall Rule | English `Context`/`Sub-topic`/`Tags` for semantic search + verbatim original Bangla/Banglish captions, punchlines, spoken dialogues, and owner follow-up notes |

## Step-by-Step Workflow

### Step 1 — Resolve Target, Date Window & Live Memory Baseline
1. Look up the group in [references/group-catalog-and-format.md](./references/group-catalog-and-format.md)
   and verify `%USERPROFILE%\.openclaw\workspace\memory\fb-messenger-groups.md`.
2. Inspect the live target memory file (and its companion files if any) to note:
   - The latest already-saved date (for incremental syncs like *"last sync-er por theke"*).
   - Existing URLs/entries to avoid duplicates.

### Step 2 — Probe Boundary (Read-Only, Gradual Scroll)
Always probe first when discovering a new thread URL, checking rename boundaries,
or verifying whether an E2EE PIN blocks older messages:

```powershell
node "<SKILL_DIR>\scripts\probe-messenger-group.mjs" `
  --query "Story" `
  --match "story[-_\s]*post" `
  --stop-pattern "named the group Story-Post boi" `
  --out "<WORK_DIR>\probe.json"
```

Or pass `--thread-url "https://www.messenger.com/t/<ID>"` directly when known.

> **Important Messenger quirks baked into the scripts:**
> - **Search without hyphens/underscores:** Messenger search often returns empty for hyphenated/underscored names (`Story-Post`, `friends_colleagues_relatives`). Pass a single clean word to `--query` and a precise regex to `--match`.
> - **Gradual upward stepping:** Messenger virtualizes the DOM; jumping directly to `scrollTop = 0` skips over mid-thread rename markers. The bundled scripts always step upward incrementally (`~75%` viewport height per tick).

### Step 3 — Extract Messages, URLs & Attached Images
Run the extractor from the resolved boundary or `--since` date downward:

```powershell
node "<SKILL_DIR>\scripts\extract-messenger-group.mjs" `
  --thread-url "https://www.messenger.com/t/<ID>" `
  --group-name "<Exact Group Name>" `
  --since "2026-12-26" `
  --stop-pattern "named the group <Group Name>" `
  --out-dir "<WORK_DIR>"
```

Optional flags: `--until YYYY-MM-DD`, `--prior-video-cache "path1,path2"` (to
reuse verified video analyses across groups without re-downloading).

Outputs in `<WORK_DIR>`:
- `raw-messages.json` — ordered messages, unwrapped URLs, saved `images/img_NNN.*`
- `new-vids-todo.json` — deduplicated video/reel URLs to download (preserving `?v=` on YouTube/Facebook watch URLs so distinct watch links never collide!)
- `summary.json` — counts and compact chronological timeline

### Step 4 — Inspect Images & Download/Analyze Videos (Bangla/Hindi/English)
1. **Images:** Inspect saved `images/img_NNN.*` directly with multimodal vision
   (at high resolution for Bangla text / photocards / screenshots) and transcribe
   visible Bangla/English captions verbatim.
2. **Videos & Reels:** Download and compress temporary clips (`<=480p`, `1.5fps`,
   mono `48k` audio, capped at `120s` per clip):

```powershell
node "<SKILL_DIR>\scripts\download-videos.mjs" `
  --todo "<WORK_DIR>\new-vids-todo.json" `
  --out-dir "<WORK_DIR>\vids" `
  --meta-out "<WORK_DIR>\vids-meta.json"
```

3. Inspect each `v_NN_small.mp4` directly with video+audio multimodal reading
   (or fan out across read-only research subagents when there are `>15` videos),
   capturing:
   - Verbatim Bangla/Banglish/Hindi/English spoken punchlines or key dialogue
   - Exact on-screen text and creator/page caption
   - Concise English `Context` + `Sub-topic` + `Tags`
4. For any `dl_fail` URL, do one read-only logged-in check (or rely on Messenger
   preview + attached screenshots if present); if confirmed unavailable, label
   `context unverified`.
5. **Mandatory cleanup (never skip):**

```powershell
node "<SKILL_DIR>\scripts\download-videos.mjs" --cleanup "<WORK_DIR>"
```

Verify output prints `Leftover mp4: 0`.

### Step 5 — Consolidate Follow-Up Notes & Write Option C Draft
1. **Merge follow-up notes:** When Yousuf sends a short text-only message right
   after an image/link/video (typically `+0m` to `+3m`, e.g., `"post this!!"`,
   `"best story send it to someone"`, `"pochogor jawar plan hoile send this!"`),
   merge it into the parent media entry as `**Owner note (verbatim):**` — never
   split it into an orphaned standalone entry.
2. **Exclude noise:** Drop deleted-message placeholders (`You deleted a message`)
   and QA routing probes (`QA Test: ...`), documenting excluded counts in the
   draft header.
3. **Cross-check live memory:** Flag entries already present in live memory with
   `- **Already in live memory:** Yes — memory/<File>.md (...)`. For previously
   blank live stubs (`"content not previewed"`), mark
   `- **Live memory status:** Enriches ...` so merge enriches them cleanly.
4. Write the draft using the exact Option C template in
   [references/group-catalog-and-format.md](./references/group-catalog-and-format.md).
5. If Yousuf asked for a **ranking or highlight list** (e.g., Top 5/10 funny),
   reply in natural Bangla/Banglish quoting verbatim punchlines + links + draft
   file link.

### Step 6 — Safe Backup, Merge & OpenClaw Re-Index (Only When Approved)
1. **Always dry-run first:**

```powershell
node "<SKILL_DIR>\scripts\merge-memory-drafts.mjs" `
  --draft "$env:USERPROFILE\.openclaw\workspace\memory\drafts\<draft-file>.md" `
  --target "<LiveFile.md>" `
  --group "<Exact Group Name>" `
  --companions "companion1.md,companion2.md"
```

   *(Pass `--allow-enrich` when enriching blank live stubs; pass `--audit-only`
   when archiving a `0`-new-entry audit draft.)*

2. Review `draft`, `add`, `skipFlag`, `skipUrl` counts, then apply:

```powershell
node "<SKILL_DIR>\scripts\merge-memory-drafts.mjs" `
  --draft "$env:USERPROFILE\.openclaw\workspace\memory\drafts\<draft-file>.md" `
  --target "<LiveFile.md>" `
  --group "<Exact Group Name>" `
  --companions "companion1.md,companion2.md" `
  --apply
```

   Applying automatically:
   - Backs up the live file to `%USERPROFILE%\.openclaw\backups\memory-merge-<YYYYMMDD-HHMMSS>\before\`
   - Ensures the **Bangla/Banglish Recall Rule** is present in the live file
   - Appends only deduplicated new/enriched entries (preserving existing bytes)
   - Archives the merged draft to `...\drafts-merged\` so `memory\drafts\` never double-indexes

3. **Re-index OpenClaw & verify live search:**

```powershell
openclaw memory index
openclaw memory status
openclaw memory search --agent clawdbot_agent --query "<sample query from newly merged content>" --max-results 3
```

   *(Use `openclaw memory index --force` only after large multi-file batches;
   standard `openclaw memory index` is faster for incremental single-group syncs.)*
