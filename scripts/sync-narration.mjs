#!/usr/bin/env node
// Builds src/generated/manifest.json from what is actually in public/:
//  - narration duration, and where each sentence and each word sits in it. Word times
//    come from scripts/transcribe.py (faster-whisper) when it is installed; otherwise
//    sentence times come from silence detection and words are spread by length.
//  - which demo clips exist (16:9 and 9:16), with their cursor / camera / marks sidecars
//  - whether music.mp3 and the interface sounds exist
// Also fails if any on-screen text contains an em dash or en dash.
//
// Usage: node scripts/sync-narration.mjs [--no-whisper] [--noise=-35dB] [--min-silence=0.22]

import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { adConfig, DEMO_SCENES, onScreenStrings } from '../src/ad.config.ts';
import { align } from './lib/align.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const NOISE = args.noise ?? '-35dB';
const MIN_SILENCE = Number(args['min-silence'] ?? 0.22);
const PUBLIC = path.resolve('public');
const OUT = path.resolve('src/generated/manifest.json');
const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null;

// ── dash check ──────────────────────────────────────────────────────────────
const dashed = onScreenStrings().filter((s) => /[\u2013\u2014]/.test(s));
if (dashed.length) {
  console.error('On-screen text must not contain em or en dashes:\n  ' + dashed.join('\n  '));
  process.exit(1);
}

const probe = (file) => {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=width,height,codec_type', '-of', 'json', file]).toString();
  const j = JSON.parse(out);
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  return { duration: Number(j.format.duration), width: v?.width ?? null, height: v?.height ?? null };
};

// ── clips ───────────────────────────────────────────────────────────────────
const clipNames = [...new Set(DEMO_SCENES.map((k) => adConfig.scenes[k].slice.clip))].flatMap((c) => [c, `${c}-m`]);
const clips = {};
for (const name of clipNames) {
  const video = path.join(PUBLIC, 'clips', `${name}.mp4`);
  const side = path.join(PUBLIC, 'clips', `${name}.json`);
  if (!existsSync(video)) { clips[name] = { exists: false }; continue; }
  const meta = existsSync(side) ? JSON.parse(readFileSync(side, 'utf8')) : {};
  clips[name] = {
    exists: true,
    ...probe(video),
    frames: meta.frames ?? null,
    device: meta.device ?? (name.endsWith('-m') ? 'mobile' : 'desktop'),
    cursor: meta.cursor ?? [],
    clicks: meta.clicks ?? [],
    camera: meta.camera ?? [],
    marks: meta.marks ?? {},
    typing: meta.typing ?? [],
  };
}

// ── narration ───────────────────────────────────────────────────────────────
const sentences = adConfig.sentences;
const NUMBERS = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', twenty: '20', thirty: '30' };
const norm = (w) => { const k = w.toLowerCase().replace(/[^a-z0-9]/g, ''); return NUMBERS[k] ?? k; };
const spokenWords = (s) => s.spoken.split(/\s+/).filter(Boolean);

function detectSilences(file, duration, noise = NOISE, minSilence = MIN_SILENCE) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=noise=${noise}:d=${minSilence}`, '-f', 'null', '-'], { encoding: 'utf8' });
  const silences = [];
  let cur = null;
  for (const line of r.stderr.split('\n')) {
    const s = line.match(/silence_start: (-?[\d.]+)/);
    const e = line.match(/silence_end: ([\d.]+)/);
    if (s) cur = Math.max(0, Number(s[1]));
    if (e && cur !== null) { silences.push([cur, Number(e[1])]); cur = null; }
  }
  if (cur !== null) silences.push([cur, duration]);
  return silences;
}
function speechSegments(silences, duration) {
  const segs = [];
  let t = 0;
  for (const [a, b] of silences) { if (a - t > 0.04) segs.push([t, a]); t = b; }
  if (duration - t > 0.04) segs.push([t, duration]);
  return segs;
}

/** Word transcript from faster-whisper, cached by file hash. Null if unavailable. */
function transcribe(file, hash) {
  if (args['no-whisper'] !== undefined) return null;
  if (previous?.narration?.hash === hash && previous?.narration?.source === 'whisper') return previous.narration.transcript;
  const r = spawnSync('python3', [path.resolve('scripts/transcribe.py'), file], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) {
    console.warn('narration: word transcript unavailable (pip install faster-whisper for word-level captions); using silence detection');
    return null;
  }
  return JSON.parse(r.stdout);
}

/** Walk the script and the transcript together; each script word gets the time of the tokens it spans. */
function matchWords(transcript) {
  let j = 0;
  const out = {};
  for (const s of sentences) {
    const words = [];
    for (const w of spokenWords(s)) {
      const key = norm(w);
      let acc = '';
      const first = j;
      while (j < transcript.length && acc.length < key.length) acc += norm(transcript[j++].word);
      if (acc !== key) return { ok: false, at: `${s.id}: "${w}" vs "${transcript.slice(first, j).map((t) => t.word).join(' ')}"` };
      words.push({ text: w, start: transcript[first].start, end: transcript[j - 1].end });
    }
    out[s.id] = { start: words[0].start, end: words[words.length - 1].end, words };
  }
  return { ok: true, sentences: out };
}

/** Words spread over a sentence span by character count. */
function spreadWords(s, start, end) {
  const words = spokenWords(s);
  const total = words.reduce((a, w) => a + w.length + 1, 0);
  let acc = 0;
  return words.map((w) => {
    const a = start + ((end - start) * acc) / total;
    acc += w.length + 1;
    return { text: w, start: a, end: start + ((end - start) * acc) / total };
  });
}

const narrationFile = path.join(PUBLIC, adConfig.audio.narration);
let narration = { exists: false, source: 'none', duration: null, hash: null, transcript: null, sentences: {} };
if (existsSync(narrationFile)) {
  const { duration } = probe(narrationFile);
  const hash = createHash('sha1').update(readFileSync(narrationFile)).digest('hex');
  const transcript = transcribe(narrationFile, hash);
  const matched = transcript ? matchWords(transcript) : null;
  if (matched?.ok) {
    // Whisper tends to end words early (and sometimes start them late). Widen each sentence's
    // audio to the surrounding silences so no cut clips the last syllable.
    const silences = detectSilences(narrationFile, duration, '-45dB', 0.1);
    const ids = sentences.map((s) => s.id);
    ids.forEach((id, i) => {
      const s = matched.sentences[id];
      const prevEnd = i ? matched.sentences[ids[i - 1]].end : 0;
      const nextStart = i + 1 < ids.length ? matched.sentences[ids[i + 1]].start : duration;
      const after = silences.find(([a]) => a >= s.end - 0.05);
      const before = [...silences].reverse().find(([, b]) => b <= s.start + 0.05);
      s.audioEnd = after && after[0] < nextStart ? after[0] : Math.min(nextStart, s.end + 0.3);
      s.audioStart = before && before[1] > prevEnd ? Math.min(s.start, before[1]) : s.start;
    });
    narration = { exists: true, source: 'whisper', duration, hash, transcript, sentences: matched.sentences };
    console.log(`narration: ${duration.toFixed(2)}s, ${transcript.length} words (faster-whisper)`);
  } else {
    if (matched && !matched.ok) console.warn(`narration: transcript does not match the script (${matched.at}); using silence detection`);
    const segs = speechSegments(detectSilences(narrationFile, duration), duration);
    const a = align(segs, sentences);
    const sens = {};
    for (const s of sentences) {
      const t = a ? a.sentences[s.id] : { start: 0, end: 0 };
      sens[s.id] = { start: t.start, end: t.end, audioStart: t.start, audioEnd: t.end, words: spreadWords(s, t.start, t.end) };
    }
    narration = { exists: Boolean(a), source: 'silencedetect', duration, hash, transcript: null, sentences: sens };
    console.log(`narration: ${duration.toFixed(2)}s, ${segs.length} speech segments (silence detection)`);
  }
} else {
  console.warn(`narration: public/${adConfig.audio.narration} not found; captions use estimated timings`);
}

const exists = (f) => existsSync(path.join(PUBLIC, f));
const audio = {
  music: exists(adConfig.audio.music),
  click: exists(adConfig.audio.clickSound),
  whoosh: exists(adConfig.audio.whooshSound),
};

const manifest = { narration, audio, clips };
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(manifest) + '\n');

for (const s of sentences) {
  const t = narration.sentences[s.id];
  console.log(t ? `  ${t.audioStart.toFixed(2).padStart(6)}  ${t.audioEnd.toFixed(2).padStart(6)}  ${s.spoken}` : `  (estimated)     ${s.spoken}`);
}
for (const [k, c] of Object.entries(clips)) console.log(`clip ${k.padEnd(22)} ${c.exists ? `${c.duration.toFixed(2)}s ${c.width}x${c.height}, ${Object.keys(c.marks).length} marks` : 'MISSING (placeholder card)'}`);
console.log(`music: ${audio.music ? 'yes' : 'none (skipped)'}, sfx: ${audio.click && audio.whoosh ? 'yes' : 'missing (skipped)'}`);
console.log(`wrote ${path.relative(process.cwd(), OUT)}`);
