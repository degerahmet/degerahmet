#!/usr/bin/env node
// Records the PromptSurface screen clips frame by frame (deterministic, smooth scroll)
// and encodes them to public/clips/<name>.mp4.
//
// Usage:
//   PS_EMAIL=you@example.com PS_PASSWORD=... node scripts/record-clips.mjs [clipName ...]
//
// Credentials are read from the environment only and are never written to disk.
// chatgpt-competitor.mp4 is not recorded here: drop your own ChatGPT capture in public/clips/.

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

// Playwright is preinstalled globally in many environments; fall back to a local install.
const { chromium } = createRequire(import.meta.url)('playwright');

const FPS = 30;
const VIEWPORT = { width: 1440, height: 900 };
const DPR = 1.5; // 2160x1350 output, sharp enough for push-ins
const OUT_DIR = path.resolve('public/clips');
const APP = 'https://app.promptsurface.com';
const SITE = 'https://promptsurface.com';

// Hide floating chrome and the signed-in account row (personal email) from captures.
const HIDE_CSS = `
  .shell-sidebar-bottom, a.fixed.bottom-4.right-4, .consent-banner, [class*="consent"] { visibility: hidden !important; }
  html { scroll-behavior: auto !important; }
  *::-webkit-scrollbar { display: none !important; }
`;

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// keyframes: [[seconds, scrollY], ...]; holds between keys are flat, moves are eased.
function scrollAt(keys, t) {
  if (!keys || keys.length === 0) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, y0] = keys[i];
    const [t1, y1] = keys[i + 1];
    if (t >= t0 && t <= t1) return y0 + (y1 - y0) * easeInOut((t - t0) / (t1 - t0 || 1));
  }
  return keys[keys.length - 1][1];
}

async function nav(page, route) {
  await page.evaluate((u) => {
    history.pushState({}, '', u);
    dispatchEvent(new PopStateEvent('popstate'));
  }, route);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2500);
}

async function login(page) {
  if (!process.env.PS_EMAIL || !process.env.PS_PASSWORD) {
    throw new Error('Set PS_EMAIL and PS_PASSWORD to record app clips.');
  }
  await page.goto(`${APP}/login`, { waitUntil: 'networkidle' });
  await page.click('text=Reject all').catch(() => {});
  await page.fill('input[type=email]', process.env.PS_EMAIL);
  await page.fill('input[type=password]', process.env.PS_PASSWORD);
  await page.keyboard.press('Enter');
  await page.waitForURL(/dashboard/, { timeout: 30000 });
  await page.waitForLoadState('networkidle').catch(() => {});
}

const CLIPS = [
  {
    name: 'dashboard-mentions',
    app: true,
    seconds: 7,
    setup: (p) => nav(p, '/dashboard'),
    scroll: [[0, 0], [1.2, 0], [6.5, 170]],
  },
  {
    name: 'competitors',
    app: true,
    seconds: 9,
    setup: (p) => nav(p, '/competitors'),
    scroll: [[0, 0], [0.8, 0], [3.4, 170], [4.4, 170], [8.2, 560]],
  },
  {
    name: 'agent-failure',
    app: true,
    seconds: 8,
    setup: async (p) => {
      await nav(p, '/reports/agent-tasks');
      await p.click('text=History');
      await p.waitForTimeout(1200);
      await p.locator('tr:has-text("Facts unavailable") >> text=View').click();
      await p.waitForTimeout(2500);
    },
    scroll: [[0, 0]],
  },
  {
    name: 'recommendations',
    app: true,
    seconds: 7,
    setup: async (p) => {
      await nav(p, '/reports/full?tab=actions');
      await p.waitForSelector('text=Action plan', { timeout: 60000 });
      await p.waitForTimeout(1500);
    },
    scroll: [[0, 300], [0.6, 300], [5.5, 610]],
  },
  {
    name: 'hero-trial',
    app: false,
    seconds: 7,
    setup: async (p) => {
      await p.goto(SITE, { waitUntil: 'networkidle' });
      await p.click('text=Reject all').catch(() => {});
      // Switch the marketing site to its dark theme to match the app captures.
      await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      await p.waitForTimeout(1200);
    },
    scroll: [[0, 0]],
    hoverAt: { seconds: 3.2, selector: 'text=Get started' },
  },
];

async function recordClip(browser, clip, appPage) {
  const page = clip.app
    ? appPage
    : await (await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DPR, colorScheme: 'dark' })).newPage();
  await clip.setup(page);
  await page.addStyleTag({ content: HIDE_CSS });
  await page.mouse.move(VIEWPORT.width - 4, VIEWPORT.height - 4);
  await page.waitForTimeout(500);

  const out = path.join(OUT_DIR, `${clip.name}.mp4`);
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  const total = Math.round(clip.seconds * FPS);
  let hovered = false;
  for (let f = 0; f < total; f++) {
    const t = f / FPS;
    const y = scrollAt(clip.scroll, t);
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    if (clip.hoverAt && !hovered && t >= clip.hoverAt.seconds) {
      await page.hover(clip.hoverAt.selector).catch(() => {});
      hovered = true;
      await page.waitForTimeout(250);
    }
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on('close', (c) => (c === 0 ? r() : j(new Error(`ffmpeg exit ${c}`)))));
  console.log(`recorded ${out}`);
  if (!clip.app) await page.context().close();
}

const only = process.argv.slice(2);
const todo = CLIPS.filter((c) => only.length === 0 || only.includes(c.name));
mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch();
let appPage = null;
if (todo.some((c) => c.app)) {
  appPage = await (await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DPR })).newPage();
  await login(appPage);
}
for (const clip of todo) await recordClip(browser, clip, appPage);
await browser.close();
