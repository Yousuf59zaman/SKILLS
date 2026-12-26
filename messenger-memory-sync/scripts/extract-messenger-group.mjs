#!/usr/bin/env node
/**
 * extract-messenger-group.mjs (READ-ONLY)
 *
 * Extracts messages, unwrapped links, and attached images from a Facebook Messenger
 * thread in Shared Live Muse Browser, stepping gradually up to a date/regex boundary
 * and sweeping cleanly downward, then producing raw-messages.json, new-vids-todo.json,
 * video-results.json (seeded from optional prior caches), and summary.json.
 *
 * Usage:
 *   node extract-messenger-group.mjs --thread-url URL --group-name NAME --out-dir DIR
 *     [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--stop-pattern REGEX]
 *     [--prior-video-cache "file1.json,file2.json"] [--max-up 200]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function argVal(flag, def = '') {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : def;
}

const threadUrl = argVal('--thread-url');
const groupName = argVal('--group-name', 'Messenger Group');
const outDir = argVal('--out-dir');
const sinceArg = argVal('--since'); // YYYY-MM-DD inclusive
const untilArg = argVal('--until'); // YYYY-MM-DD inclusive
const stopPatternArg = argVal('--stop-pattern');
const priorCachesArg = argVal('--prior-video-cache');
const maxUpSteps = Number(argVal('--max-up', '200')) || 200;

if (!threadUrl || !outDir) {
  console.error('Usage: node extract-messenger-group.mjs --thread-url URL --out-dir DIR [--group-name NAME] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--stop-pattern REGEX] [--prior-video-cache FILE1,FILE2]');
  process.exit(1);
}

const IMG_DIR = path.join(outDir, 'images');
fs.mkdirSync(IMG_DIR, { recursive: true });

function parseIsoBoundary(iso, endOfDay = false) {
  if (!iso) return 0;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error(`Invalid ISO date: ${iso}`);
  return endOfDay
    ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59)
    : Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0);
}

const sinceMs = parseIsoBoundary(sinceArg, false);
const untilMs = parseIsoBoundary(untilArg, true);
const stopRe = stopPatternArg ? new RegExp(stopPatternArg, 'i') : null;

function unwrapLink(href) {
  if (!href) return '';
  try {
    const u = new URL(href, 'https://www.messenger.com');
    if (/l\.(messenger|facebook)\.com$/i.test(u.hostname) && u.searchParams.get('u')) {
      return u.searchParams.get('u');
    }
    return u.href;
  } catch {
    return href;
  }
}

function canonUrl(u) {
  try {
    const x = new URL(u);
    const host = x.hostname.replace(/^(www\.|m\.|web\.)/i, '').toLowerCase();
    const p = x.pathname.replace(/\/+$/, '');
    if ((host === 'youtube.com' || host === 'facebook.com') && p === '/watch' && x.searchParams.get('v')) {
      return `${host}${p}?v=${x.searchParams.get('v')}`;
    }
    return `${host}${p}`;
  } catch {
    return u;
  }
}

const isVideoUrl = u =>
  /facebook\.com\/share\/[rv]\/|facebook\.com\/reel\/|\/videos\/|facebook\.com\/watch|fb\.watch|youtube\.com\/shorts\/|youtube\.com\/watch|youtu\.be\/|instagram\.com\/(reel|share)\/|tiktok\.com\//i.test(u);

const REF_NOW = new Date();
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function parseMsgDate(tsRaw) {
  const s = (tsRaw || '').replace(/\u202f/g, ' ').replace(/\s+/g, ' ').trim();
  let m = s.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})(?:,|\s+at)?\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m && MONTHS[m[1].toLowerCase()] !== undefined) {
    const mon = MONTHS[m[1].toLowerCase()];
    const day = Number(m[2]), year = Number(m[3]);
    let hr = Number(m[4]), min = Number(m[5]);
    const ap = m[6].toUpperCase();
    if (ap === 'PM' && hr < 12) hr += 12;
    if (ap === 'AM' && hr === 12) hr = 0;
    return {
      isoDate: `${year}-${String(mon + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      timeStr: `${m[4]}:${m[5]} ${ap}`,
      sortMs: Date.UTC(year, mon, day, hr, min),
      raw: s,
    };
  }
  m = s.match(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Today|Yesterday)(?:,|\s+at)?\s+(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (m) {
    const wd = m[1].toLowerCase();
    const d = new Date(REF_NOW.getTime());
    if (wd === 'yesterday') d.setDate(d.getDate() - 1);
    else if (wd !== 'today') {
      const target = WEEKDAYS.indexOf(wd);
      let diff = (d.getDay() - target + 7) % 7;
      if (diff === 0) diff = 7;
      d.setDate(d.getDate() - diff);
    }
    let hr = Number(m[2]), min = Number(m[3]);
    const ap = m[4].toUpperCase();
    if (ap === 'PM' && hr < 12) hr += 12;
    if (ap === 'AM' && hr === 12) hr = 0;
    const y = d.getFullYear(), mon = d.getMonth(), day = d.getDate();
    return {
      isoDate: `${y}-${String(mon + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      timeStr: `${m[2]}:${m[3]} ${ap}`,
      sortMs: Date.UTC(y, mon, day, hr, min),
      raw: s,
    };
  }
  m = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m) {
    const d = new Date(REF_NOW.getTime());
    let hr = Number(m[1]), min = Number(m[2]);
    const ap = m[3].toUpperCase();
    if (ap === 'PM' && hr < 12) hr += 12;
    if (ap === 'AM' && hr === 12) hr = 0;
    const y = d.getFullYear(), mon = d.getMonth(), day = d.getDate();
    return {
      isoDate: `${y}-${String(mon + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      timeStr: `${m[1]}:${m[2]} ${ap}`,
      sortMs: Date.UTC(y, mon, day, hr, min),
      raw: s,
    };
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m) {
    const mon = Number(m[1]) - 1, day = Number(m[2]);
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    let hr = Number(m[4]), min = Number(m[5]);
    const ap = m[6].toUpperCase();
    if (ap === 'PM' && hr < 12) hr += 12;
    if (ap === 'AM' && hr === 12) hr = 0;
    return {
      isoDate: `${year}-${String(mon + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      timeStr: `${m[4]}:${m[5]} ${ap}`,
      sortMs: Date.UTC(year, mon, day, hr, min),
      raw: s,
    };
  }
  return { isoDate: 'UNKNOWN', timeStr: s, sortMs: 0, raw: s };
}

const modUrl = pathToFileURL(path.join(os.homedir(), '.openclaw', 'workspace', 'scripts', 'muse-browse-ext.mjs')).href;
const { connectMuseBrowseExtension } = await import(modUrl);
const conn = await connectMuseBrowseExtension({ group: 'msg-sync-extract', timeoutMs: 45000 });
const page = await conn.context.newPage();

let reachedBoundary = false;
let pinDetected = false;

try {
  await page.goto(threadUrl, { timeout: 45000 });
  await page.waitForTimeout(4500);

  console.log(`Phase 1: Stepping gradually upward for "${groupName}"...`);
  let lastH = 0, stalledTop = 0;
  for (let step = 1; step <= maxUpSteps; step++) {
    const st = await page.evaluate(() => {
      const main = document.querySelector('[role="main"]');
      if (!main) return { ok: false };
      const scroller = [...main.querySelectorAll('div')].filter(d => {
        const cs = getComputedStyle(d);
        return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && d.scrollHeight > d.clientHeight + 50 && d.clientHeight > 200;
      }).sort((a, b) => b.scrollHeight - a.scrollHeight)[0] || main;

      const txt = (scroller.innerText || '').replace(/\u202f/g, ' ');
      const pinWall = /enter your pin|restore chat history|missing messages|verify your identity|enter.*6-digit/i.test(txt);
      const dates = [];
      for (const el of scroller.querySelectorAll('[role="button"][aria-label*="Message sent"]')) {
        const m = (el.getAttribute('aria-label') || '').replace(/\u202f/g, ' ').match(/Message sent\s+(.+?)\s+by\s+/i);
        if (m) dates.push(m[1].trim());
      }
      const curTop = scroller.scrollTop;
      const h = scroller.scrollHeight;
      const stepUp = Math.max(360, Math.floor(scroller.clientHeight * 0.72));
      return { ok: true, txt, pinWall, dates, curTop, h, stepUp };
    });

    if (!st.ok) break;
    if (st.pinWall) {
      pinDetected = true;
      console.log(`  [Up ${step}] E2EE PIN wall detected — stopping upward scroll.`);
      break;
    }
    if (stopRe && stopRe.test(st.txt)) {
      reachedBoundary = true;
      console.log(`  [Up ${step}] Reached --stop-pattern boundary at h=${st.h}`);
      break;
    }
    if (sinceMs > 0 && st.dates.some(d => {
      const p = parseMsgDate(d);
      return p.sortMs > 0 && p.sortMs < sinceMs;
    })) {
      reachedBoundary = true;
      console.log(`  [Up ${step}] Crossed --since ${sinceArg} boundary at h=${st.h}`);
      break;
    }

    await page.evaluate((delta) => {
      const main = document.querySelector('[role="main"]');
      const scroller = [...(main?.querySelectorAll('div') || [])].filter(d => {
        const cs = getComputedStyle(d);
        return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && d.scrollHeight > d.clientHeight + 50 && d.clientHeight > 200;
      }).sort((a, b) => b.scrollHeight - a.scrollHeight)[0] || main;
      if (scroller) scroller.scrollTop = Math.max(0, scroller.scrollTop - delta);
    }, st.stepUp);

    if (st.curTop <= 5 && st.h === lastH) {
      stalledTop++;
      if (stalledTop >= 6) {
        reachedBoundary = true;
        console.log(`  [Up ${step}] Reached very top of chat at h=${st.h}`);
        break;
      }
    } else {
      stalledTop = 0;
    }
    lastH = st.h;
    await page.waitForTimeout(320);
  }

  console.log('Phase 2: Sweeping downward in overlapping windows...');
  const capturedMap = new Map();
  const orderedKeys = [];
  const imgUrlToFile = new Map();
  const unmatchedSamples = [];
  let imgCounter = 0;
  let atBottomTicks = 0;

  for (let sweep = 1; sweep <= 400; sweep++) {
    const batch = await page.evaluate((forceBottom) => {
      const main = document.querySelector('[role="main"]');
      if (!main) return { ok: false };
      const scroller = [...main.querySelectorAll('div')].filter(d => {
        const cs = getComputedStyle(d);
        return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && d.scrollHeight > d.clientHeight + 50 && d.clientHeight > 200;
      }).sort((a, b) => b.scrollHeight - a.scrollHeight)[0] || main;

      if (forceBottom) scroller.scrollTop = scroller.scrollHeight;

      const records = [];
      const unmatched = [];
      for (const el of [...scroller.querySelectorAll('[role="article"]')]) {
        const btn = el.querySelector('[role="button"][aria-label*="Message sent"]');
        const text = (el.innerText || '').replace(/\u202f/g, ' ');
        const headerStr = (btn?.getAttribute('aria-label') || '').replace(/\u202f/g, ' ') || text;
        const m = headerStr.match(/(?:Enter,\s*)?Message sent\s+(.+?)\s+by\s+([^:\n]+):\s*([\s\S]*)/i);
        if (!m) {
          const compact = text.replace(/\s+/g, ' ').trim();
          if (compact && compact.length < 300) unmatched.push(compact.slice(0, 140));
          continue;
        }
        const tsRaw = m[1].trim();
        const senderRaw = m[2].trim();
        const summaryRaw = (m[3] || '').split(/\r?\n/)[0].trim();
        const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
          .filter(l => !/^(?:Enter,\s*)?Message sent/i.test(l) && l !== 'You sent' && l !== 'Tushar' && l !== 'Sent' && !/^Sent \d+[mhd] ago$/i.test(l));
        const links = [...el.querySelectorAll('a[href]')].map(a => a.getAttribute('href') || '')
          .filter(h => /^https?:\/\//i.test(h) && !/messenger\.com\/t\/|facebook\.com\/messages/i.test(h));
        const imgs = [...el.querySelectorAll('img')].filter(img => {
          const src = img.src || '';
          if (!src || /emoji|static\.xx\.fbcdn\.net\/images\/emoji|rsrc\.php/i.test(src)) return false;
          const r = img.getBoundingClientRect();
          const w = img.naturalWidth || img.width || r.width || 0;
          const h = img.naturalHeight || img.height || r.height || 0;
          if (w < 60 || h < 60) return false;
          if (r.width > 0 && r.height > 0 && (r.width < 50 || r.height < 50)) return false;
          return true;
        }).map(img => ({ src: img.src, alt: img.alt || '', w: img.naturalWidth || img.width, h: img.naturalHeight || img.height }));

        records.push({ tsRaw, senderRaw, summaryRaw, lines, links: [...new Set(links)], imgs });
      }

      const topBefore = scroller.scrollTop;
      const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const atBottom = topBefore >= maxTop - 15;
      const stepPx = Math.max(220, Math.floor(scroller.clientHeight * 0.65));
      scroller.scrollTop = Math.min(scroller.scrollHeight, topBefore + stepPx);

      return { ok: true, atBottom, records, unmatched: unmatched.slice(0, 5) };
    }, atBottomTicks >= 1);

    if (!batch.ok) break;
    for (const u of batch.unmatched) {
      if (unmatchedSamples.length < 20 && !unmatchedSamples.includes(u)) unmatchedSamples.push(u);
    }

    let dl = false;
    for (const r of batch.records) {
      const parsed = parseMsgDate(r.tsRaw);
      if (sinceMs > 0 && parsed.sortMs > 0 && parsed.sortMs < sinceMs) continue;
      if (untilMs > 0 && parsed.sortMs > 0 && parsed.sortMs > untilMs) continue;

      const cleanLinks = [...new Set(r.links.map(unwrapLink).filter(Boolean))];
      const urlRegex = /https?:\/\/[^\s<>"']+/gi;
      const inlineUrls = [...(r.summaryRaw.match(urlRegex) || []), ...r.lines.flatMap(l => l.match(urlRegex) || [])];
      const allUrls = [...new Set([...cleanLinks, ...inlineUrls.map(unwrapLink)])].filter(u => !/^https:\/\/(www\.)?messenger\.com\/?$/i.test(u));

      const sender = /^you$/i.test(r.senderRaw) ? 'Yousuf' : r.senderRaw;
      const sig = `${parsed.isoDate}|${parsed.timeStr}|${sender}|${r.summaryRaw.slice(0, 120)}|${allUrls[0] || ''}`;

      if (!capturedMap.has(sig)) {
        capturedMap.set(sig, {
          isoDate: parsed.isoDate,
          timeStr: parsed.timeStr,
          sortMs: parsed.sortMs,
          tsRaw: r.tsRaw,
          sender,
          summaryRaw: r.summaryRaw,
          lines: r.lines,
          urls: allUrls,
          imageSrcs: r.imgs.map(im => im.src),
          imageFiles: [],
        });
        orderedKeys.push(sig);
      } else {
        const existing = capturedMap.get(sig);
        if (r.imgs.length > existing.imageSrcs.length) existing.imageSrcs = [...new Set([...existing.imageSrcs, ...r.imgs.map(im => im.src)])];
        if (r.lines.length > existing.lines.length) existing.lines = r.lines;
        if (allUrls.length > existing.urls.length) existing.urls = [...new Set([...existing.urls, ...allUrls])];
      }

      const entry = capturedMap.get(sig);
      const hasVid = allUrls.some(isVideoUrl);
      const isImageMsg = /images?\s+attached|photos?/i.test(r.summaryRaw) || (!hasVid && entry.imageSrcs.length > 0);
      if (isImageMsg && entry.imageSrcs.length > 0) {
        for (const src of entry.imageSrcs) {
          if (!imgUrlToFile.has(src)) {
            dl = true;
            try {
              let buf = null;
              let ctype = 'image/jpeg';
              if (/^https?:\/\//i.test(src)) {
                const resp = await fetch(src, { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.messenger.com/' } });
                if (resp.ok) {
                  ctype = resp.headers.get('content-type') || 'image/jpeg';
                  buf = Buffer.from(await resp.arrayBuffer());
                }
              }
              if (!buf || buf.length < 200) {
                const dataUrl = await page.evaluate(async (u) => {
                  const resp = await fetch(u);
                  if (!resp.ok) return null;
                  const blob = await resp.blob();
                  return await new Promise((resolve) => {
                    const fr = new FileReader();
                    fr.onloadend = () => resolve(fr.result);
                    fr.readAsDataURL(blob);
                  });
                }, src);
                if (dataUrl && dataUrl.startsWith('data:image/')) {
                  ctype = dataUrl.slice(5, dataUrl.indexOf(';'));
                  buf = Buffer.from(dataUrl.split(',')[1], 'base64');
                }
              }
              if (buf && buf.length >= 200) {
                const ext = ctype.includes('png') ? 'png' : (ctype.includes('webp') ? 'webp' : 'jpg');
                imgCounter++;
                const fname = `img_${String(imgCounter).padStart(3, '0')}.${ext}`;
                fs.writeFileSync(path.join(IMG_DIR, fname), buf);
                imgUrlToFile.set(src, fname);
              }
            } catch {}
          }
          const fn = imgUrlToFile.get(src);
          if (fn && !entry.imageFiles.includes(fn)) entry.imageFiles.push(fn);
        }
      }
    }

    if (batch.atBottom) {
      atBottomTicks++;
      if (atBottomTicks >= 4) {
        console.log(`  [Down ${sweep}] Reached bottom cleanly! Captured=${capturedMap.size}, Images=${imgCounter}`);
        break;
      }
      await page.waitForTimeout(500);
    } else {
      atBottomTicks = 0;
      await page.waitForTimeout(dl ? 200 : 150);
    }
  }

  const rawList = orderedKeys.map((k, idx) => ({ ...capturedMap.get(k), _idx: idx }))
    .sort((a, b) => (a.sortMs - b.sortMs) || (a._idx - b._idx))
    .map(({ _idx, imageSrcs, ...rest }) => ({ ...rest, imageSrcCount: imageSrcs.length }));

  const out = {
    extractedAt: new Date().toISOString(),
    threadUrl,
    groupName,
    since: sinceArg || null,
    until: untilArg || null,
    reachedBoundary,
    pinDetected,
    totalCaptured: rawList.length,
    totalImagesSaved: imgCounter,
    firstDate: rawList[0]?.isoDate || '',
    lastDate: rawList[rawList.length - 1]?.isoDate || '',
    unmatchedSamples,
    messages: rawList,
  };
  fs.writeFileSync(path.join(outDir, 'raw-messages.json'), JSON.stringify(out, null, 2), 'utf8');

  // Build video todo list & timeline summary
  const priorVids = {};
  for (const fp of (priorCachesArg ? priorCachesArg.split(',').map(s => s.trim()).filter(Boolean) : [])) {
    if (fs.existsSync(fp)) {
      const d = JSON.parse(fs.readFileSync(fp, 'utf8'));
      for (const v of Object.values(d)) {
        if (v && v.status === 'ok' && v.url) {
          const k2 = canonUrl(v.url);
          if (!priorVids[k2]) priorVids[k2] = v;
        }
      }
    }
  }

  const uniqueVids = [];
  const seenV = new Set();
  let reusedCount = 0, otherLinks = 0, imgMsgs = 0, textOnly = 0;
  const timeline = [];

  rawList.forEach((m, i) => {
    const urls = m.urls || [];
    const prev = rawList[i - 1];
    const dp = prev ? Math.round((m.sortMs - prev.sortMs) / 60000) : 0;
    let kind = 'TXT';
    if (urls.some(isVideoUrl)) {
      kind = 'VID';
      const firstVid = urls.find(isVideoUrl);
      const k = canonUrl(firstVid);
      if (!seenV.has(k)) {
        seenV.add(k);
        const reused = !!priorVids[k];
        if (reused) reusedCount++;
        uniqueVids.push({ k, u: firstVid, d: m.isoDate, reused });
      }
    } else if (urls.length > 0) {
      kind = m.imageFiles.length ? `LNK+IMG(${m.imageFiles.join(',')})` : 'LNK';
      otherLinks++;
    } else if (m.imageFiles.length > 0) {
      kind = `IMG(${m.imageFiles.length}:${m.imageFiles.join(',')})`;
      imgMsgs++;
    } else {
      textOnly++;
    }
    timeline.push(`#${String(i + 1).padStart(2)} ${m.isoDate} ${m.timeStr.padStart(8)} (+${String(dp).padStart(5)}m) ${m.sender.padEnd(7)} ${kind.padEnd(24)} ${(m.lines || []).join(' | ').slice(0, 80) || m.summaryRaw.slice(0, 80)}`);
  });

  const seeded = {};
  for (const v of uniqueVids) {
    if (v.reused) seeded[v.k] = { ...priorVids[v.k], key: v.k, reused: true };
  }
  const summary = {
    groupName,
    totalCaptured: out.totalCaptured,
    totalImagesSaved: out.totalImagesSaved,
    firstDate: out.firstDate,
    lastDate: out.lastDate,
    pinDetected,
    uniqueVideosTotal: uniqueVids.length,
    reusedFromCache: reusedCount,
    newVideosToDownload: uniqueVids.length - reusedCount,
    otherLinks,
    imgMsgs,
    textOnly,
  };
  fs.writeFileSync(path.join(outDir, 'video-results.json'), JSON.stringify(seeded, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'new-vids-todo.json'), JSON.stringify(uniqueVids.filter(v => !v.reused), null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2), 'utf8');

  console.log('\n=== EXTRACTION SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
  console.log('\n--- Timeline ---');
  console.log(timeline.join('\n'));
} finally {
  await page.close().catch(() => {});
}
