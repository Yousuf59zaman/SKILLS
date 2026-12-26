# Messenger Group Catalog & Option C Memory Format

Canonical reference for `messenger-memory-sync` (verified `2026-12-26`). Always
cross-check `%USERPROFILE%\.openclaw\workspace\memory\fb-messenger-groups.md`
in case Yousuf added or renamed a group after this date.

## 1. Verified Active Messenger Groups (14 Groups)

| Group Name | Thread URL | Primary Live Memory File | Companion Dedupe Files |
|---|---|---|---|
| `birthday-education-laga_bidesh boi` | *(lookup via Messenger search: `bidesh`)* | `birthday-education-laga_bidesh.md` | — |
| `meme boi` | *(lookup via Messenger search: `meme boi`)* | `meme.md` | `punchlines.md`, `office-funny-prompts.md`, `friend-group-funny-prompts.md` |
| `Gift-shopping-biye boi` | *(lookup via Messenger search: `Gift`)* | `Gift-shopping-biye.md` | `wife-shopping-references.md`, `baby-gift-ideas.md`, `self-clothing-references.md`, `relationship-lines.md`, `crush-lines.md`, `relationship-drama-prompts.md`, `marriage-rules.md` |
| `Meme-template boi` | *(lookup via Messenger search: `template`)* | `Meme-template.md` | — |
| `Perform boi` | *(lookup via Messenger search: `Perform`)* | `Perform.md` | — |
| `Job-Anda_Bacca-Khela` | *(lookup via Messenger search: `Anda`)* | `Job-Anda_Bacca-Khela.md` | — |
| `Travel-Ghuraghuri boi` | *(lookup via Messenger search: `Ghuraghuri`)* | `Travel-Ghuraghuri.md` | `travel-photogenic-places.md`, `travel-memories.md` |
| `caption-pose-song boi` | *(lookup via Messenger search: `caption`)* | `caption-pose-song.md` | `song-boi.md`, `audio.md` |
| `Ghotona-Kobita boi` | `https://www.messenger.com/t/7324313660916666` | `Ghotona-Kobita.md` | `kobita-boi.md` |
| `Food-Health-vlog` | `https://www.messenger.com/t/4851660248261037` | `Food-Health-vlog.md` | `food-to-try.md` |
| `Favorite boi` | `https://www.messenger.com/t/5191438344274479` | `Favorite.md` | — |
| `Story-Post boi` | `https://www.messenger.com/t/4369599163052762` | `Story-Post.md` | — |
| `Others boi` | `https://www.messenger.com/t/3844216685700620` | `Others.md` | — |
| `friends_colleagues_relatives-boi` | `https://www.messenger.com/t/5179823072078838` | `friends_colleagues_relatives.md` | — |

> Live memory directory: `%USERPROFILE%\.openclaw\workspace\memory\`
> Drafts directory: `%USERPROFILE%\.openclaw\workspace\memory\drafts\`
> Merge backups directory: `%USERPROFILE%\.openclaw\backups\`

## 2. Option C Hybrid Draft Template

Use English `Context`, `Sub-topic`, and `Tags` for reliable Ollama/OpenClaw
semantic search, paired with **verbatim original Bangla/Banglish text, captions,
spoken punchlines, and owner notes** so recall replies stay authentic.

```markdown
# Draft — Messenger `<Exact Group Name>` (<scope>: <YYYY-MM-DD> to <YYYY-MM-DD>)

> **Status:** DRAFT only — NOT merged into live `memory/<LiveFile.md>` yet.
> **Prepared:** <YYYY-MM-DD> Asia/Dhaka
> **Source:** Messenger web chat history (`https://www.messenger.com/t/<ID>`), read-only capture.
> **Merge target (when owner approves):** `%USERPROFILE%\.openclaw\workspace\memory\<LiveFile.md>` (skip entries flagged `Already in live memory`).

## Scope & verification summary

- **Boundary:** <rename system message or incremental start date> → <latest captured date>.
- **E2EE PIN:** Not required / Locked at <date>.
- **Totals:** `<N>` raw messages → `<M>` clean entries (`<X>` images inspected, `<Y>/<Z>` videos analyzed, `<K>` duplicates flagged, `<0>` leftover `.mp4`).

---

## <YYYY-MM-DD>

### 1) <Clear Searchable English Title With Key Bangla Phrase> (`<Creator/Page>`)
- **Time:** <h:mm AM/PM>
- **Sender:** Yousuf | Tushar
- **Type:** Facebook Reel (`0:14`) | 1 image | Facebook Post + image | Standalone note
- **Sub-topic:** `<narrow-sub-topic>`
- **Already in live memory:** Yes — `memory/<File>.md` (<short note>)   <!-- omit if new -->
- **Link:** <canonical share URL>                                      <!-- omit if image/text only -->
- **Creator / Page:** <uploader or page name>
- **Owner note (verbatim, merged from immediate follow-up):**          <!-- omit if none -->
  > <exact Bangla/Banglish note>
- **Caption / Visible text (verbatim):** <exact Bangla/English caption or on-screen text>
- **Audio / Spoken (Bangla/Hindi/English):** <verbatim punchline or concise dialogue transcript>
- **Context (<image/video + audio inspected>):** <2-3 sentence English semantic summary preserving key Bangla terms>
- **Evidence:** <attached image inspected directly | full video & Bangla audio inspected directly (temporary `.mp4` deleted) | context unverified>
- **Tags:** tag1, tag2, tag3, bangla-phrase-romanized
```

## 3. Standing Bangla/Banglish Recall Rule

Ensure every merged live memory file includes this rule (automatically added by
`merge-memory-drafts.mjs --apply` if absent):

```markdown
**Recall / reply rule:** When Yousuf asks to recall, find, or show any saved post, meme, reel, or note from this file, reply in natural Bangla or Banglish matching his prompt, quote the original Bangla/Banglish text, caption, or punchline verbatim (never flatten original Bangla humor into dry English), and include the direct link and Yousuf's personal note when present.
```

## 4. URL Normalization & Dedupe Rules

- Always unwrap `l.messenger.com` / `l.facebook.com` `?u=` redirect wrappers.
- Strip `www.`, `m.`, `web.` prefixes and trailing slashes for canonical URL comparison.
- **ALWAYS preserve `?v=<id>`** on `youtube.com/watch` and `facebook.com/watch`
  URLs — stripping query params there collapses distinct videos into one key!
- Never treat placeholder QA URLs (e.g., `example.org`, `example.com`, or
  repeated `youtube.com/watch?v=kJQP7kiw5Fk` QA routing stubs) as real media.
