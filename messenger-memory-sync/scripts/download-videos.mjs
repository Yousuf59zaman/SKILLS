#!/usr/bin/env node
/**
 * download-videos.mjs
 *
 * Downloads video/reel URLs from new-vids-todo.json using yt-dlp (via uvx or PATH),
 * compresses each clip with ffmpeg (<=480p, 1.5fps, mono 48k audio, <=120s) for
 * fast multimodal Bangla/Hindi/English video+audio inspection, and supports
 * mandatory cleanup verifying Leftover mp4: 0.
 *
 * Usage:
 *   node download-videos.mjs --todo new-vids-todo.json --out-dir vids [--meta-out vids-meta.json] [--max-seconds 120]
 *   node download-videos.mjs --cleanup <WORK_DIR>
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function argVal(flag, def = '') {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : def;
}

function findMp4s(dir) {
  const found = [];
  if (!fs.existsSync(dir)) return found;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) found.push(...findMp4s(p));
    else if (ent.isFile() && /\.mp4$/i.test(ent.name)) found.push(p);
  }
  return found;
}

const cleanupDir = argVal('--cleanup');
if (cleanupDir) {
  const vidsSub = path.join(cleanupDir, 'vids');
  if (fs.existsSync(vidsSub)) fs.rmSync(vidsSub, { recursive: true, force: true });
  for (const f of findMp4s(cleanupDir)) {
    try { fs.unlinkSync(f); } catch {}
  }
  const leftover = findMp4s(cleanupDir).length;
  console.log(`Leftover mp4: ${leftover}`);
  process.exit(leftover === 0 ? 0 : 1);
}

const todoPath = argVal('--todo');
const outDir = argVal('--out-dir');
const metaOut = argVal('--meta-out', path.join(path.dirname(path.resolve(todoPath || '.')), 'vids-meta.json'));
const maxSeconds = String(Number(argVal('--max-seconds', '120')) || 120);

if (!todoPath || !outDir) {
  console.error('Usage: node download-videos.mjs --todo FILE --out-dir DIR [--meta-out FILE] [--max-seconds 120]');
  console.error('   or: node download-videos.mjs --cleanup WORK_DIR');
  process.exit(1);
}

function resolveBin(candidates, fallback) {
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return fallback;
}

const UVX = resolveBin([
  path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages', 'astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe', 'uvx.exe'),
], 'uvx');

const FFMPEG_CANDIDATE_DIR = path.join(
  process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages',
  'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe', 'ffmpeg-8.1-full_build', 'bin'
);
const FFMPEG_DIR = fs.existsSync(path.join(FFMPEG_CANDIDATE_DIR, 'ffmpeg.exe')) ? FFMPEG_CANDIDATE_DIR : '';
const FFMPEG = FFMPEG_DIR ? path.join(FFMPEG_DIR, 'ffmpeg.exe') : 'ffmpeg';

fs.mkdirSync(outDir, { recursive: true });
const todo = JSON.parse(fs.readFileSync(todoPath, 'utf8'));
const out = [];

for (let i = 0; i < todo.length; i++) {
  const v = todo[i];
  const id = i + 1;
  const prefix = path.join(outDir, `v_${String(id).padStart(2, '0')}`);
  const smallPath = `${prefix}_small.mp4`;
  try {
    const dlArgs = [
      'yt-dlp', '--no-playlist', '--no-warnings',
      ...(FFMPEG_DIR ? ['--ffmpeg-location', FFMPEG_DIR] : []),
      '--write-info-json', '--socket-timeout', '20', '--retries', '2',
      '-f', 'b[height<=480][ext=mp4]/b[ext=mp4]/wv*+wa/b',
      '--merge-output-format', 'mp4', '-o', `${prefix}.%(ext)s`, v.u,
    ];
    execFileSync(UVX, dlArgs, { stdio: ['ignore', 'pipe', 'pipe'], timeout: 90000, windowsHide: true });

    const infoPath = `${prefix}.info.json`;
    let meta = {};
    if (fs.existsSync(infoPath)) {
      const info = JSON.parse(fs.readFileSync(infoPath, 'utf8'));
      meta = {
        uploader: info.uploader || info.channel || info.uploader_id || '',
        title: (info.title || '').slice(0, 300),
        duration: info.duration || null,
      };
      try { fs.unlinkSync(infoPath); } catch {}
    }

    const rawFile = fs.readdirSync(outDir).find(f =>
      f.startsWith(`v_${String(id).padStart(2, '0')}.`) && !f.endsWith('.part') && !f.endsWith('.info.json')
    );
    if (!rawFile) throw new Error('No media file produced');
    const rawPath = path.join(outDir, rawFile);

    execFileSync(FFMPEG, [
      '-y', '-loglevel', 'error', '-i', rawPath, '-t', maxSeconds,
      '-vf', "scale='min(480,iw)':-2", '-r', '1.5',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '32',
      '-c:a', 'aac', '-b:a', '48k', '-ac', '1', '-movflags', '+faststart', smallPath,
    ], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 90000, windowsHide: true });
    try { fs.unlinkSync(rawPath); } catch {}

    const sizeKB = Math.round(fs.statSync(smallPath).size / 1024);
    console.log(`[OK ${id}/${todo.length}] ${v.d || ''} ${v.k || v.u} (${sizeKB}KB, ${meta.duration}s) ${meta.uploader}`);
    out.push({ id, ...v, ok: true, smallPath, sizeKB, meta });
  } catch (e) {
    const err = (e.stderr?.toString() || e.message || '').split(/\r?\n/).slice(-2).join(' | ').slice(0, 220);
    console.log(`[DL_FAIL ${id}/${todo.length}] ${v.d || ''} ${v.k || v.u}: ${err.slice(0, 110)}`);
    out.push({ id, ...v, ok: false, error: err });
  }
  fs.writeFileSync(metaOut, JSON.stringify(out, null, 2), 'utf8');
}

console.log(`\nDOWNLOAD DONE: ok=${out.filter(x => x.ok).length}/${todo.length}, dl_fail=${out.filter(x => !x.ok).length}`);
