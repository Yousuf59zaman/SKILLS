#!/usr/bin/env node
/**
 * probe-messenger-group.mjs (READ-ONLY)
 *
 * Opens a Facebook Messenger group in Shared Live Muse Browser (never Personal Chrome),
 * steps gradually upward to avoid DOM virtualization skipping rename/system messages,
 * detects E2EE PIN walls, and writes probe metadata to JSON.
 *
 * Usage:
 *   node probe-messenger-group.mjs --thread-url "https://www.messenger.com/t/..." [--stop-pattern "named the group ..."] [--max-steps 220] [--out probe.json]
 *   node probe-messenger-group.mjs --query "Story" --match "story[-_\\s]*post" [--stop-pattern "..."] [--out probe.json]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function argVal(flag, def = '') {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : def;
}

const threadUrlArg = argVal('--thread-url');
const queryArg = argVal('--query');
const matchArg = argVal('--match', queryArg);
const stopPatternArg = argVal('--stop-pattern');
const sinceArg = argVal('--since'); // optional YYYY-MM-DD stop boundary
const maxSteps = Number(argVal('--max-steps', '240')) || 240;
const outFile = argVal('--out');

if (!threadUrlArg && !queryArg) {
  console.error('Usage: node probe-messenger-group.mjs (--thread-url URL | --query WORD [--match REGEX]) [--stop-pattern REGEX] [--since YYYY-MM-DD] [--max-steps 240] [--out FILE]');
  process.exit(1);
}

const stopRe = stopPatternArg ? new RegExp(stopPatternArg, 'i') : null;
const sinceYear = sinceArg ? Number(sinceArg.slice(0, 4)) : 0;

const modUrl = pathToFileURL(path.join(os.homedir(), '.openclaw', 'workspace', 'scripts', 'muse-browse-ext.mjs')).href;
const { connectMuseBrowseExtension } = await import(modUrl);

const conn = await connectMuseBrowseExtension({ group: 'msg-sync-probe', timeoutMs: 45000 });
const page = await conn.context.newPage();

try {
  if (threadUrlArg) {
    await page.goto(threadUrlArg, { timeout: 45000 });
    await page.waitForTimeout(4500);
  } else {
    await page.goto('https://www.messenger.com/', { timeout: 45000 });
    await page.waitForTimeout(4500);

    const directClick = await page.evaluate((matchSrc) => {
      const re = new RegExp(matchSrc, 'i');
      for (const a of document.querySelectorAll('a[href*="/t/"]')) {
        const txt = (a.innerText || '').replace(/\s+/g, ' ').trim();
        if (re.test(txt)) {
          a.click();
          return { ok: true, matched: txt, href: a.getAttribute('href') };
        }
      }
      return { ok: false };
    }, matchArg);

    if (!directClick.ok) {
      const queries = [...new Set([queryArg, queryArg.split(/[-_\s]+/)[0]].filter(Boolean))];
      let clicked = { ok: false };
      for (const q of queries) {
        const typed = await page.evaluate((query) => {
          const inp = document.querySelector('input[aria-label*="Search" i], input[placeholder*="Search Messenger" i]');
          if (!inp) return false;
          inp.focus();
          inp.click();
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(inp, query);
          inp.dispatchEvent(new InputEvent('input', { bubbles: true, data: query, inputType: 'insertText' }));
          inp.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }, q);
        if (!typed) throw new Error('Messenger search input not found');
        await page.waitForTimeout(3800);

        clicked = await page.evaluate((matchSrc) => {
          const re = new RegExp(matchSrc, 'i');
          const items = [...document.querySelectorAll('li, [role="option"], [role="listitem"], a[href*="/t/"]')];
          const candidates = items.map(el => ({
            el,
            txt: (el.innerText || '').replace(/\s+/g, ' ').trim(),
            href: el.getAttribute('href') || el.querySelector('a[href*="/t/"]')?.getAttribute('href') || '',
          })).filter(x => re.test(x.txt) && !/search messages/i.test(x.txt) && x.txt.length < 160);
          candidates.sort((a, b) => (b.href ? 1 : 0) - (a.href ? 1 : 0) || a.txt.length - b.txt.length);
          if (candidates.length > 0) {
            const root = candidates[0].el;
            const target = root.querySelector('a[href*="/t/"], [role="link"], [role="button"], [tabindex="0"], [tabindex="-1"], span') || root;
            for (const ev of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
              target.dispatchEvent(new MouseEvent(ev, { bubbles: true, cancelable: true, view: window }));
            }
            return { ok: true, matched: candidates[0].txt, href: candidates[0].href, total: candidates.length };
          }
          return { ok: false };
        }, matchArg);
        console.log(`Search "${q}":`, JSON.stringify(clicked));
        if (clicked.ok) break;
      }
      if (!clicked.ok) throw new Error(`Could not find Messenger group matching /${matchArg}/i`);
    } else {
      console.log('Direct sidebar click:', JSON.stringify(directClick));
    }
    await page.waitForTimeout(4500);
  }

  const heading = await page.evaluate(() => {
    const main = document.querySelector('[role="main"]');
    const h = main?.querySelector('h1, h2, [role="heading"]');
    return { url: location.href, heading: (h?.innerText || '').trim(), title: document.title };
  });
  console.log('Opened thread:', JSON.stringify(heading));
  if (!/\/t\//.test(heading.url)) throw new Error('Did not navigate to a /t/ thread URL: ' + heading.url);

  let pinDetected = false;
  let stopMatched = false;
  const renameHits = [];
  const qaHits = [];
  let topDates = [];
  let stalledAtTop = 0;
  let lastH = 0;

  for (let step = 1; step <= maxSteps; step++) {
    const st = await page.evaluate(() => {
      const main = document.querySelector('[role="main"]');
      if (!main) return { ok: false };
      const scroller = [...main.querySelectorAll('div')].filter(d => {
        const cs = getComputedStyle(d);
        return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && d.scrollHeight > d.clientHeight + 50 && d.clientHeight > 200;
      }).sort((a, b) => b.scrollHeight - a.scrollHeight)[0] || main;

      const txt = (scroller.innerText || '').replace(/\u202f/g, ' ');
      const pinWall = /enter your pin|restore chat history|missing messages|verify your identity|enter.*6-digit/i.test(txt);
      const lines = txt.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const renames = [];
      for (let i = 0; i < lines.length; i++) {
        if (/named the group|created this group|changed the group|removed the group name|set the group/i.test(lines[i])) {
          renames.push(lines.slice(Math.max(0, i - 2), Math.min(lines.length, i + 3)).join(' || '));
        }
      }
      const qas = lines.filter(l => /QA Test|content routing/i.test(l));
      const dateLines = lines.filter(l => /Message sent\s+[A-Za-z]+\s+\d{1,2},\s+\d{4}/i.test(l));
      const curTop = scroller.scrollTop;
      const h = scroller.scrollHeight;
      const stepUp = Math.max(360, Math.floor(scroller.clientHeight * 0.75));
      scroller.scrollTop = Math.max(0, curTop - stepUp);
      return { ok: true, curTop, h, pinWall, renames, qas, txt, earliestDates: dateLines.slice(0, 4) };
    });

    if (!st.ok) break;
    for (const r of st.renames) {
      if (!renameHits.includes(r)) {
        renameHits.push(r);
        console.log(`  [Step ${step}] RENAME/SYSTEM: ${r.slice(0, 200)}`);
      }
    }
    for (const q of st.qas) {
      if (!qaHits.includes(q)) qaHits.push(q);
    }
    if (st.earliestDates.length) topDates = st.earliestDates;

    if (st.pinWall) {
      pinDetected = true;
      console.log(`  [Step ${step}] E2EE PIN WALL DETECTED! Stopping.`);
      break;
    }
    if (stopRe && stopRe.test(st.txt)) {
      stopMatched = true;
      console.log(`  [Step ${step}] Matched --stop-pattern! Stopping cleanly.`);
      break;
    }
    if (sinceYear && st.earliestDates.some(d => {
      const m = d.match(/\b(20\d{2})\b/);
      return m && Number(m[1]) < sinceYear;
    })) {
      console.log(`  [Step ${step}] Crossed before year ${sinceYear}. Stopping.`);
      break;
    }
    if (st.curTop <= 5 && st.h === lastH) {
      stalledAtTop++;
      if (stalledAtTop >= 8) {
        console.log(`  [Step ${step}] Reached top of thread cleanly at h=${st.h}`);
        break;
      }
    } else {
      stalledAtTop = 0;
    }
    lastH = st.h;
    await page.waitForTimeout(320);
  }

  const probeResult = {
    probedAt: new Date().toISOString(),
    threadUrl: heading.url,
    heading: heading.heading,
    pinDetected,
    stopMatched,
    maxScrollHeight: lastH,
    renameHits,
    qaHitsCount: qaHits.length,
    earliestDatesVisible: topDates,
  };
  if (outFile) {
    fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(probeResult, null, 2), 'utf8');
  }
  console.log('\n=== PROBE COMPLETE ===');
  console.log(JSON.stringify(probeResult, null, 2));
} finally {
  await page.close().catch(() => {});
}
