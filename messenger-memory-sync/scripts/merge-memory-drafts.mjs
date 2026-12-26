#!/usr/bin/env node
/**
 * merge-memory-drafts.mjs
 *
 * Safely merges a verified Option C Messenger memory draft into its canonical
 * OpenClaw live memory file with dry-run preview by default, timestamped pre-merge
 * backup, canonical URL + flag deduplication (preserving ?v= on YouTube/FB watch),
 * Bangla/Banglish Recall Rule enforcement, and draft archiving.
 *
 * Usage:
 *   node merge-memory-drafts.mjs --draft FILE --target LiveFile.md --group "Group Name"
 *     [--companions "a.md,b.md"] [--range "2026-12-01 to 2026-12-26"]
 *     [--allow-enrich] [--audit-only] [--apply]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function argVal(flag, def = '') {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : def;
}

const HOME_DIR = os.homedir();
const draftPath = argVal('--draft');
const targetName = argVal('--target');
const groupName = argVal('--group');
const companionsArg = argVal('--companions');
const rangeArg = argVal('--range', 'incremental sync');
const memDir = argVal('--memory-dir', path.join(HOME_DIR, '.openclaw', 'workspace', 'memory'));
const allowEnrich = process.argv.includes('--allow-enrich');
const auditOnly = process.argv.includes('--audit-only');
const apply = process.argv.includes('--apply');

if (!draftPath || !targetName || !groupName) {
  console.error('Usage: node merge-memory-drafts.mjs --draft FILE --target LiveFile.md --group "Group Name" [--companions "a.md,b.md"] [--range "..."] [--allow-enrich] [--audit-only] [--apply]');
  process.exit(1);
}

const RECALL_RULE = `**Recall / reply rule:** When Yousuf asks to recall, find, or show any saved post, meme, reel, or note from this file, reply in natural Bangla or Banglish matching his prompt, quote the original Bangla/Banglish text, caption, or punchline verbatim (never flatten original Bangla humor into dry English), and include the direct link and Yousuf's personal note when present.`;

function canonUrl(u) {
  try {
    const clean = u.replace(/[),.;\]>]+$/, '');
    const x = new URL(clean);
    const host = x.hostname.replace(/^(www\.|m\.|web\.)/i, '').toLowerCase();
    const p = x.pathname.replace(/\/+$/, '');
    if ((host === 'youtube.com' || host === 'facebook.com') && p === '/watch' && x.searchParams.get('v')) {
      return `${host}${p}?v=${x.searchParams.get('v')}`;
    }
    return `${host}${p}`;
  } catch {
    return u.toLowerCase();
  }
}

function extractUrls(text) {
  const m = text.match(/https?:\/\/[^\s<>"'`)\]]+/gi) || [];
  return [...new Set(m.map(canonUrl))].filter(u => !/^messenger\.com\/t\//i.test(u));
}

function parseDraftEntries(mdText) {
  const lines = mdText.split(/\r?\n/);
  let startIdx = lines.findIndex(l => /^##\s+202\d-\d{2}-\d{2}\b/.test(l.trim()));
  if (startIdx < 0) startIdx = lines.findIndex(l => /^###\s+/.test(l.trim()));
  if (startIdx < 0) return { sections: [], totalEntries: 0 };

  const sections = [];
  let curDate = 'Undated';
  let curSec = null;
  let curEntry = null;

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    const dateM = line.match(/^##\s+(202\d-\d{2}-\d{2}.*)$/);
    if (dateM) {
      if (curEntry) { curSec.entries.push(curEntry); curEntry = null; }
      curDate = dateM[1].trim();
      curSec = { dateHeading: curDate, entries: [] };
      sections.push(curSec);
      continue;
    }
    if (/^###\s+/.test(line)) {
      if (!curSec) {
        curSec = { dateHeading: curDate, entries: [] };
        sections.push(curSec);
      }
      if (curEntry) curSec.entries.push(curEntry);
      curEntry = { heading: line.trim(), lines: [line] };
      continue;
    }
    if (/^##\s+/.test(line)) {
      if (curEntry) { curSec.entries.push(curEntry); curEntry = null; }
      break;
    }
    if (curEntry) curEntry.lines.push(line);
  }
  if (curEntry && curSec) curSec.entries.push(curEntry);

  const totalEntries = sections.reduce((acc, s) => acc + s.entries.length, 0);
  return { sections, totalEntries };
}

if (!fs.existsSync(draftPath)) throw new Error(`Draft not found: ${draftPath}`);
const targetPath = path.join(memDir, targetName);
const draftText = fs.readFileSync(draftPath, 'utf8');
const { sections, totalEntries } = parseDraftEntries(draftText);

const liveExists = fs.existsSync(targetPath);
const liveText = liveExists
  ? fs.readFileSync(targetPath, 'utf8')
  : `# ${path.basename(targetName, '.md')}\n\nMessenger group — \`${groupName}\`\n`;

function normHeading(h) {
  return h
    .replace(/^###\s*\d+\)\s*/i, '')
    .replace(/^###\s*/i, '')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extractHeadings(text) {
  const out = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (/^###\s+/.test(line.trim())) {
      const n = normHeading(line.trim());
      if (n.length >= 12) out.add(n);
    }
  }
  return out;
}

const existingUrls = new Set(extractUrls(liveText));
const existingHeadings = new Set(extractHeadings(liveText));
for (const comp of (companionsArg ? companionsArg.split(',').map(s => s.trim()).filter(Boolean) : [])) {
  const cp = path.join(memDir, comp);
  if (fs.existsSync(cp)) {
    const ct = fs.readFileSync(cp, 'utf8');
    for (const u of extractUrls(ct)) existingUrls.add(u);
    for (const h of extractHeadings(ct)) existingHeadings.add(h);
  }
}

let keptCount = 0, skippedFlagged = 0, skippedUrlDup = 0, skippedHeadingDup = 0;
const skippedSamples = [];
const keptSections = [];

for (const sec of sections) {
  const keptEntries = [];
  for (const ent of sec.entries) {
    const body = ent.lines.join('\n').trim();
    const isFlaggedLive = /\*\*Already in live memory:\*\*\s*Yes\b/i.test(body);
    const isEnrich = allowEnrich && /\*\*Live memory status:\*\*\s*Enriches/i.test(body);
    const entUrls = extractUrls(body);
    const hasUrlDup = !isEnrich && entUrls.length > 0 && entUrls.some(u => existingUrls.has(u));
    const normH = normHeading(ent.heading);
    const hasHeadingDup = !isEnrich && normH.length >= 12 && existingHeadings.has(normH);

    if (auditOnly || isFlaggedLive) {
      skippedFlagged++;
      if (skippedSamples.length < 6) skippedSamples.push(`[FLAG] ${ent.heading.slice(0, 75)}`);
      continue;
    }
    if (hasUrlDup) {
      skippedUrlDup++;
      if (skippedSamples.length < 6) skippedSamples.push(`[URL] ${ent.heading.slice(0, 75)}`);
      continue;
    }
    if (hasHeadingDup) {
      skippedHeadingDup++;
      if (skippedSamples.length < 6) skippedSamples.push(`[TITLE] ${ent.heading.slice(0, 75)}`);
      continue;
    }
    for (const u of entUrls) existingUrls.add(u);
    if (normH.length >= 12) existingHeadings.add(normH);
    keptEntries.push(body);
    keptCount++;
  }
  if (keptEntries.length > 0) keptSections.push({ dateHeading: sec.dateHeading, entries: keptEntries });
}

const todayIso = new Date().toISOString().slice(0, 10);
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const backupRoot = path.join(HOME_DIR, '.openclaw', 'backups', `memory-merge-${stamp}`);

if (apply) {
  const backupBefore = path.join(backupRoot, 'before');
  const backupDrafts = path.join(backupRoot, 'drafts-merged');
  fs.mkdirSync(backupBefore, { recursive: true });
  fs.mkdirSync(backupDrafts, { recursive: true });

  if (liveExists) fs.copyFileSync(targetPath, path.join(backupBefore, targetName));

  if (keptCount > 0) {
    const chunks = [];
    let base = liveText.replace(/\s+$/, '');
    if (!base.includes('**Recall / reply rule:**')) base += `\n\n${RECALL_RULE}`;
    chunks.push(base);
    chunks.push('\n---\n');
    chunks.push(`## Messenger \`${groupName}\` Archive (${rangeArg} — merged ${todayIso})\n`);
    chunks.push(`- **Merged totals:** ${keptCount} new/enriched entries merged from \`${path.basename(draftPath)}\` (${skippedFlagged + skippedUrlDup + skippedHeadingDup} duplicate(s) skipped).`);
    for (const ks of keptSections) {
      chunks.push(`\n## ${ks.dateHeading}\n`);
      for (const body of ks.entries) chunks.push(body + '\n');
    }
    fs.writeFileSync(targetPath, chunks.join('\n').replace(/\n{3,}/g, '\n\n') + '\n', 'utf8');
  }
  fs.renameSync(draftPath, path.join(backupDrafts, path.basename(draftPath)));
}

console.log(JSON.stringify({
  mode: apply ? 'APPLIED' : 'DRY_RUN',
  group: groupName,
  target: targetPath,
  liveExisted: liveExists,
  draftEntries: totalEntries,
  added: keptCount,
  skippedFlagged,
  skippedUrlDup,
  skippedHeadingDup,
  skippedSamples,
  backupDir: apply ? backupRoot : null,
}, null, 2));
