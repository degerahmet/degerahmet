#!/usr/bin/env node
// Builds src/generated/manifest.json from what is actually in public/:
//  - narration duration and per-sentence start/end (silence detection + script alignment)
//  - which clips exist, with duration and size
//  - whether music.mp3 exists
// Also fails if any on-screen text contains an em dash or en dash.
//
// Usage: node scripts/sync-narration.mjs [--noise=-35dB] [--min-silence=0.22]

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { adConfig, onScreenStrings } from '../src/ad.config.ts';
import { align } from './lib/align.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const NOISE = args.noise ?? '-35dB';
const MIN_SILENCE = Number(args['min-silence'] ?? 0.22);
const PUBLIC = path.resolve('public');
const OUT = path.resolve('src/generated/manifest.json');

// ── dash check ──────────────────────────────────────────────────────────────
const dashed = onScreenStrings().filter((s) => /[\u2013\u2014]/.test(s));
if (dashed.length) {
  console.error('On-screen text must not contain em or en dashes:\n  ' + dashed.join('\n  '));
  process.exit(1);
}

const probe = (file) => {
  const out = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration:stream=width,height,codec_type', '-of', 'json', file,
  ]).toString();
  const j = JSON.parse(out);
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  return { duration: Number(j.format.duration), width: v?.width ?? null, height: v?.height ?? null };
};

// ── clips ───────────────────────────────────────────────────────────────────
const clips = {};
for (const [key, c] of Object.entries(adConfig.clips)) {
  const f = path.join(PUBLIC, c.file);
  clips[key] = existsSync(f) ? { exists: true, ...probe(f) } : { exists: false };
}

// ── narration ───────────────────────────────────────────────────────────────
const sentences = adConfig.sentences;
const fallbackTimes = Object.fromEntries(sentences.map((s) => [s.id, { start: s.fallback[0], end: s.fallback[1] }]));
const narrationFile = path.join(PUBLIC, adConfig.audio.narration);
let narration = { exists: false, source: 'fallback', duration: null, sentences: fallbackTimes, speech: [] };

function detectSilences(file, duration) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=noise=${NOISE}:d=${MIN_SILENCE}`, '-f', 'null', '-'], { encoding: 'utf8' });
  const log = r.stderr;
  const silences = [];
  let cur = null;
  for (const line of log.split('\n')) {
    const s = line.match(/silence_start: (-?[\d.]+)/);
    const e = line.match(/silence_end: ([\d.]+)/);
    if (s) cur = Math.max(0, Number(s[1]));
    if (e && cur !== null) { silences.push([cur, Number(e[1])]); cur = null; }
  }
  if (cur !== null) silences.push([cur, duration]);
  return silences;
}

// Speech = complement of silences.
function speechSegments(silences, duration) {
  const segs = [];
  let t = 0;
  for (const [a, b] of silences) { if (a - t > 0.04) segs.push([t, a]); t = b; }
  if (duration - t > 0.04) segs.push([t, duration]);
  return segs;
}

if (existsSync(narrationFile)) {
  const { duration } = probe(narrationFile);
  const silences = detectSilences(narrationFile, duration);
  const segs = speechSegments(silences, duration);
  const a = align(segs, sentences);
  if (a) {
    narration = { exists: true, source: 'silencedetect', duration, sentences: a.sentences, speech: segs.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]) };
    console.log(`narration: ${duration.toFixed(2)}s, ${segs.length} speech segments, ${a.gapsFound} pauses for ${a.boundariesNeeded} sentence boundaries`);
    if (a.gapsFound < a.boundariesNeeded) console.warn('  warning: fewer pauses than sentences; some boundaries were interpolated. Try --min-silence=0.15 or --noise=-30dB.');
  } else {
    narration = { ...narration, exists: true, duration };
    console.warn('narration: no speech detected, using fallback timings');
  }
} else {
  console.warn(`narration: public/${adConfig.audio.narration} not found, using fallback timings from src/ad.config.ts`);
}

const music = { exists: existsSync(path.join(PUBLIC, adConfig.audio.music)) };

const manifest = { narration, music, clips };
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(manifest, null, 2) + '\n');

for (const s of sentences) {
  const t = narration.sentences[s.id];
  console.log(`  ${t.start.toFixed(2).padStart(6)}  ${t.end.toFixed(2).padStart(6)}  ${s.spoken}`);
}
for (const [k, c] of Object.entries(clips)) console.log(`clip ${k.padEnd(16)} ${c.exists ? `${c.duration.toFixed(2)}s ${c.width}x${c.height}` : 'MISSING (placeholder card)'}`);
console.log(`music: ${music.exists ? 'yes' : 'none (skipped)'}`);
console.log(`wrote ${path.relative(process.cwd(), OUT)}`);
