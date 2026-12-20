#!/usr/bin/env node
// Renders a few still frames per scene for both compositions, builds contact sheets and
// fails if the in-render layout guard reports overflowing text or off-canvas elements.
//
// Usage: node scripts/preview-stills.mjs [--only=16x9|9x16] [--scale=0.5]
// Output: out/stills/<composition>/<scene>-<frame>.jpg and out/stills/<composition>-sheet.jpg

import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { adConfig, onScreenStrings } from '../src/ad.config.ts';
import { buildTimeline } from '../src/timeline.ts';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const scale = Number(args.scale ?? 0.5);
const comps = ['PromptSurfaceAd16x9', 'PromptSurfaceAd9x16'].filter((c) => !args.only || c.endsWith(args.only));

const dashed = onScreenStrings().filter((s) => /[\u2013\u2014]/.test(s));
if (dashed.length) {
  console.error('Em or en dash in on-screen text:', dashed);
  process.exit(1);
}

const manifest = JSON.parse(readFileSync('src/generated/manifest.json', 'utf8'));

// Frames per scene: just after the enter, the middle, just before the cut, plus story beats.
function picksFor(t) {
  const word = (id, i) => t.sentences[id].words[Math.min(i, t.sentences[id].words.length - 1)].from;
  const end = (id) => t.sentences[id].to;
  const picks = {};
  for (const s of t.scenes) picks[s.key] = new Set([s.from + adConfig.video.enterFrames + 2, s.from + Math.floor(s.duration / 2), s.from + s.duration - 3]);
  const beats = {
    hook: [end('ask') + 10, end('mention') + 6],
    brand: [word('brand', 2) + 4],
    questions: [end('questions')],
    results: [word('results', 5) + 8, word('results', 9) + 8],
    agent: [end('agent') + 4],
    close: [word('name', 0) + 10, end('trial') + 10],
  };
  for (const [k, fs] of Object.entries(beats)) fs.forEach((f) => picks[k].add(f));
  return picks;
}

console.log('bundling...');
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const browser = await openBrowser('chrome');
const problems = [];

for (const id of comps) {
  const composition = await selectComposition({ serveUrl, id, puppeteerInstance: browser });
  const t = buildTimeline(manifest, id.endsWith('9x16'));
  const picks = picksFor(t);
  const dir = path.resolve('out/stills', id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const files = [];
  for (const s of t.scenes) {
    for (const frame of [...picks[s.key]].sort((a, b) => a - b)) {
      const f = Math.min(Math.max(frame, s.from), s.from + s.duration - 1);
      const out = path.join(dir, `${String(f).padStart(4, '0')}-${s.key}.jpg`);
      await renderStill({
        composition,
        serveUrl,
        output: out,
        frame: f,
        scale,
        imageFormat: 'jpeg',
        jpegQuality: 85,
        puppeteerInstance: browser,
        onBrowserLog: (log) => {
          if (log.text.includes('[guard]')) problems.push(`${id} ${s.key}: ${log.text}`);
        },
      });
      files.push(out);
    }
  }
  // contact sheet
  const cols = id.endsWith('9x16') ? 8 : 5;
  const sheet = path.resolve('out/stills', `${id}-sheet.jpg`);
  const tileW = id.endsWith('9x16') ? 270 : 480;
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', path.join(dir, '*.jpg'),
    '-vf', `scale=${tileW}:-1,tile=${cols}x${Math.ceil(files.length / cols)}:padding=6:color=0x222222`,
    '-frames:v', '1', '-q:v', '3', sheet,
  ]);
  console.log(`${id}: ${files.length} stills, sheet at ${path.relative(process.cwd(), sheet)}`);
}
await browser.close({ silent: true });

if (problems.length) {
  console.error(`\nLayout guard found ${problems.length} problem(s):`);
  for (const p of [...new Set(problems)]) console.error('  ' + p);
  process.exit(1);
}
console.log('\nLayout guard: no overflowing text, nothing off-canvas.');
