#!/usr/bin/env node
// Records the interactive PromptSurface demo clips frame by frame.
//
// Every frame is a screenshot taken after a scripted step (a cursor move, one typed
// character, a scroll increment), so the result is smooth at 30 fps whatever the machine
// speed. Waiting for the network is not filmed: the clock only advances when a frame is
// captured. Next to each public/clips/<name>.mp4 the recorder writes <name>.json with the
// cursor path, clicks, camera keyframes and named marks; the Remotion scenes draw the
// cursor from it and zoom where the action is.
//
// Usage:
//   PS_EMAIL=... PS_PASSWORD=... node scripts/record-demo.mjs [clip ...]
//   PS_CDP=http://127.0.0.1:9333 node scripts/record-demo.mjs ...   (reuse a signed-in tab)
//
// Clips: brand, generate, results, competitors, agent, fixes, each with a -m (mobile)
// variant. The "generate" clips only press "Generate new report" for real when
// PS_GENERATE=1; otherwise the cursor goes to the button and the press is left out.
// Credentials are read from the environment only and are never written to disk.

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

const FPS = 30;
const APP = 'https://app.promptsurface.com';
const OUT_DIR = path.resolve('public/clips');
const DEVICES = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1.5, mobile: false },
  mobile: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true },
};
const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

// Hide floating chrome and the signed-in account row (personal email) from captures.
const HIDE_CSS = `
  .shell-sidebar-bottom, a.fixed.bottom-4.right-4, .consent-banner, [class*="consent"] { visibility: hidden !important; }
  html { scroll-behavior: auto !important; }
  *::-webkit-scrollbar { display: none !important; }
  *, *::before, *::after { caret-color: #5BB58A; }
`;
async function prep(page) {
  await page.addStyleTag({ content: HIDE_CSS }).catch(() => {});
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('button, a')) {
      const t = (el.innerText || '').trim();
      const fixed = getComputedStyle(el).position === 'fixed';
      if ((fixed && t === 'Assistant') || /Personal account|@\w+\.\w+/.test(t)) el.style.visibility = 'hidden';
    }
  });
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const r4 = (v) => Math.round(v * 10000) / 10000;

class Recorder {
  constructor(page, session, device, name) {
    Object.assign(this, { page, session, device, name });
    this.f = 0;
    this.pos = { x: device.width * 0.72, y: device.height * 0.86 };
    this.visible = false;
    this.cursor = [];
    this.clicks = [];
    this.camera = [];
    this.marks = {};
    this.typing = [];
    const out = path.join(OUT_DIR, `${name}.mp4`);
    this.out = out;
    this.ff = spawn('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      out,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });
  }

  async shot() {
    const { data } = await this.session.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
    const buf = Buffer.from(data, 'base64');
    if (!this.ff.stdin.write(buf)) await new Promise((r) => this.ff.stdin.once('drain', r));
    const { width: w, height: h } = this.device;
    this.cursor.push(this.visible ? [r4(this.pos.x / w), r4(this.pos.y / h)] : null);
    this.f++;
  }

  async hold(n) {
    for (let i = 0; i < n; i++) await this.shot();
  }

  mark(name) {
    this.marks[name] = this.f;
  }

  show(on = true) {
    this.visible = on;
  }

  loc(target) {
    return typeof target === 'string' ? this.page.locator(target).first() : target;
  }

  // Centre of a target in CSS pixels (viewport coordinates).
  async point(target, dx = 0, dy = 0) {
    if (target && typeof target.x === 'number') return { x: target.x, y: target.y };
    const b = await this.loc(target).boundingBox();
    if (!b) throw new Error(`${this.name}: no box for ${target}`);
    return { x: b.x + b.width / 2 + dx, y: b.y + b.height / 2 + dy };
  }

  // Camera keyframe: from this frame, ease to `zoom` centred on the target over `dur` frames.
  async cam(zoom, target = null, dur = 16) {
    let x = 0.5;
    let y = 0.5;
    if (target) {
      const p = await this.point(target);
      x = p.x / this.device.width;
      y = p.y / this.device.height;
    }
    this.camera.push({ f: this.f, zoom, x: r4(x), y: r4(y), dur });
  }

  async move(target, frames = 16, { dx = 0, dy = 0 } = {}) {
    this.show(true);
    const to = await this.point(target, dx, dy);
    const from = { ...this.pos };
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    // Slight arc, like a hand moving a mouse.
    const nx = dist ? -(to.y - from.y) / dist : 0;
    const ny = dist ? (to.x - from.x) / dist : 0;
    const bow = Math.min(60, dist * 0.12);
    for (let i = 1; i <= frames; i++) {
      const t = ease(i / frames);
      const arc = Math.sin(Math.PI * t) * bow;
      this.pos = { x: from.x + (to.x - from.x) * t + nx * arc, y: from.y + (to.y - from.y) * t + ny * arc };
      await this.page.mouse.move(this.pos.x, this.pos.y);
      await this.shot();
    }
  }

  // Press at the cursor. `real: false` draws the press without sending it to the page.
  async click({ real = true, after = 4 } = {}) {
    this.clicks.push({ f: this.f, x: r4(this.pos.x / this.device.width), y: r4(this.pos.y / this.device.height) });
    if (real) {
      await this.page.mouse.down();
      await this.shot();
      await this.page.mouse.up();
    } else {
      await this.shot();
    }
    await this.hold(after);
  }

  // Types at a readable pace (about 10 characters a second at 1x). The span is logged as
  // `typing` so the ad plays it at normal speed while it speeds through the waiting parts.
  async type(text) {
    const start = this.f;
    let i = 0;
    for (const ch of text) {
      await this.page.keyboard.type(ch);
      // Deterministic, slightly uneven rhythm: 3 frames a character, a beat after spaces.
      const n = ch === ' ' ? 4 : i % 4 === 3 ? 2 : 3;
      await this.hold(n);
      i++;
    }
    await this.hold(4);
    this.typing.push([start, this.f]);
  }

  async scrollY() {
    return this.page.evaluate(() => window.scrollY);
  }

  async scrollTo(y, frames = 20) {
    const max = await this.page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const to = Math.max(0, Math.min(max, y));
    const from = await this.scrollY();
    for (let i = 1; i <= frames; i++) {
      const v = from + (to - from) * ease(i / frames);
      await this.page.evaluate((yy) => window.scrollTo(0, yy), v);
      await this.shot();
    }
  }

  // Scroll so the target's centre sits at `at` (0 top, 1 bottom) of the viewport.
  async scrollToEl(target, frames = 20, at = 0.45) {
    const b = await this.loc(target).boundingBox();
    if (!b) throw new Error(`${this.name}: no box for ${target}`);
    const y = (await this.scrollY()) + b.y + b.height / 2 - this.device.height * at;
    await this.scrollTo(y, frames);
  }

  // Wait off camera (time does not advance), optionally filming a few frames first.
  async wait(fn, { film = 0 } = {}) {
    await this.hold(film);
    await fn();
  }

  async finish() {
    this.ff.stdin.end();
    await new Promise((r, j) => this.ff.on('close', (c) => (c === 0 ? r() : j(new Error(`ffmpeg exit ${c}`)))));
    const { width, height, deviceScaleFactor, mobile } = this.device;
    const meta = {
      name: this.name,
      fps: FPS,
      frames: this.f,
      device: mobile ? 'mobile' : 'desktop',
      viewport: { width, height, deviceScaleFactor },
      cursor: this.cursor,
      clicks: this.clicks,
      camera: this.camera,
      marks: this.marks,
      typing: this.typing,
    };
    writeFileSync(this.out.replace(/\.mp4$/, '.json'), JSON.stringify(meta));
    console.log(`recorded ${path.relative(process.cwd(), this.out)} (${this.f} frames, ${(this.f / FPS).toFixed(1)}s)`);
  }
}

async function go(page, route) {
  await page.goto(APP + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  // Filters persist between pages; start every take from "All providers".
  // The app restores the saved filter after load, so check a few times.
  const select = page.locator('select.mp-select:has(option:text-is("All providers"))').first();
  for (let i = 0; i < 3 && (await select.count()); i++) {
    const label = await select.evaluate((el) => el.options[el.selectedIndex]?.text ?? '');
    if (label === 'All providers') break;
    await select.selectOption({ index: 0 });
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(800);
  }
  await prep(page);
}

const isMobile = (r) => r.device.mobile;

// ---------------------------------------------------------------- clips

async function brand(r) {
  const { page } = r;
  // Start from an empty wizard: step back and drop the draft left by an earlier take.
  // This only throws away the unsaved wizard draft, never an existing brand.
  await go(page, '/brands/new');
  const back = page.locator('button:has-text("Back")');
  while (await back.isVisible().catch(() => false)) {
    await back.click();
    await page.waitForTimeout(600);
  }
  const discard = page.locator('button:has-text("Discard draft")');
  if (await discard.isVisible().catch(() => false)) {
    await discard.click();
    await page.waitForURL(/\/brands$/, { timeout: 15000 }).catch(() => {});
  }
  await go(page, '/brands');
  await page.evaluate(() => window.scrollTo(0, 0));
  const domain = page.locator('input[placeholder="example.com"]');
  const name = page.locator('input[placeholder="Example Inc."]');

  await r.hold(6);
  const newBrand = page.locator('text=New Brand').first();
  await r.cam(isMobile(r) ? 1.2 : 1.5, newBrand, 16);
  await r.move(newBrand, 16);
  r.mark('new');
  await r.click({ after: 2 });
  await r.wait(() => domain.waitFor({ timeout: 15000 }));
  await page.waitForTimeout(400);
  await prep(page);
  r.mark('wizard');
  await r.hold(8);
  await r.cam(isMobile(r) ? 1.25 : 1.55, domain, 18);
  await r.move(domain, 16);
  await r.click();
  await r.type('promptsurface.com');
  await r.move(name, 10);
  await r.click();
  await r.type('PromptSurface');
  r.mark('typed');
  await r.hold(6);
  await r.cam(1, null, 18);
  const world = page.locator('input[type=radio]').first();
  await r.scrollToEl(world, 16, 0.5);
  await r.move(world, 12);
  await r.click();
  const english = page.locator('label:has(span:text-is("English")) input').first();
  if (!(await english.isChecked())) {
    // The language list scrolls inside its own box: bring English to the top of it first.
    await english.evaluate((el) => {
      const label = el.closest('label');
      let box = label.parentElement;
      while (box && box.scrollHeight <= box.clientHeight + 1) box = box.parentElement;
      if (box && box !== document.documentElement && box !== document.body) box.scrollTop += label.getBoundingClientRect().top - box.getBoundingClientRect().top - 4;
    });
    await r.scrollToEl(english, 18, 0.5);
    await r.move(english, 12);
    await r.click();
  }
  const cont = page.locator('button:has-text("Continue")');
  await r.scrollToEl(cont, 22, 0.7);
  await r.move(cont, 14);
  r.mark('continue');
  await r.click({ after: 2 });
  // AI writes the questions and finds competitors: film a moment of it, skip the wait.
  await r.wait(() => page.waitForSelector('text=Questions to track', { timeout: 120000 }), { film: 6 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await prep(page);
  r.mark('questions');
  await r.hold(6);
  const list = page.locator('text=Questions to track').first();
  await r.cam(isMobile(r) ? 1.15 : 1.35, list, 16);
  await r.move(page.locator('input[type=checkbox]').nth(1), 18);
  await r.hold(4);
  const own = page.locator('input[placeholder="Add your own question"], textarea[placeholder="Add your own question"]').first();
  await r.scrollToEl(own, 34, 0.55);
  await r.cam(isMobile(r) ? 1.3 : 1.6, own, 14);
  await r.move(own, 12);
  await r.click();
  r.mark('own');
  await r.type('Best AI visibility tool for SaaS?');
  const add = page.locator('button:text-is("Add")').first();
  await r.move(add, 10);
  await r.click({ after: 10 });
  r.mark('added');
  await r.cam(1, null, 18);
  const cont2 = page.locator('button:has-text("Continue")');
  await r.scrollToEl(cont2, 30, 0.75);
  await r.move(cont2, 14);
  await r.click({ after: 2 });
  await r.wait(() => page.waitForSelector('button:has-text("Create brand")', { timeout: 30000 }));
  await page.evaluate(() => window.scrollTo(0, 0));
  await prep(page);
  r.mark('confirm');
  await r.hold(10);
  const create = page.locator('button:has-text("Create brand")');
  await r.scrollToEl(create, 18, 0.6);
  await r.cam(isMobile(r) ? 1.2 : 1.35, create, 14);
  await r.move(create, 16);
  await r.hold(14);
}

async function generate(r) {
  const { page } = r;
  await go(page, '/dashboard');
  await page.evaluate(() => window.scrollTo(0, 0));
  const btn = page.locator('button:has-text("Generate new report"), button:has-text("Generating report")').first();
  const real = process.env.PS_GENERATE === '1' && !(await btn.isDisabled());
  if (process.env.PS_GENERATE === '1' && !real) console.warn('generate: button disabled (a report is already running), press drawn only');
  if (!real && process.env.PS_GENERATE !== '1') console.warn('generate: dry take, set PS_GENERATE=1 to really start a report');
  await r.hold(8);
  await r.cam(isMobile(r) ? 1.3 : 1.7, btn, 18);
  await r.move(btn, 18);
  r.mark('press');
  await r.click({ real, after: 2 });
  if (real) {
    await r.wait(() => page.waitForSelector('text=/Generating report|Running/', { timeout: 20000 }).catch(() => {}));
    await prep(page);
  }
  await r.hold(30);
  await r.cam(1, null, 20);
  await r.hold(20);
}

// The engine filter is a native <select>; its popup is not painted in screenshots, so
// the press is drawn and the option is chosen directly. The page updates for real.
async function pickProvider(r, label) {
  const { page } = r;
  const select = page.locator('select.mp-select:has(option:text-is("All providers"))').first();
  await r.move(select, 12);
  r.mark(`pick-${label}`);
  await r.click({ real: false, after: 3 });
  await select.selectOption({ label });
  await r.wait(() => page.waitForLoadState('networkidle').catch(() => {}));
  await page.waitForTimeout(600);
  await prep(page);
  await r.hold(16);
}

async function results(r) {
  const { page } = r;
  await go(page, '/dashboard');
  await page.evaluate(() => window.scrollTo(0, 0));
  await r.hold(6);
  const rate = page.locator('text=Brand citation rate').first();
  await r.cam(isMobile(r) ? 1.15 : 1.25, rate, 18);
  await r.move(rate, 16, { dy: 40 });
  await r.hold(8);
  // Switch engines and watch the ranking change.
  for (const p of ['ChatGPT', 'Claude', 'Gemini', 'Perplexity']) await pickProvider(r, p);
  r.mark('ranking');
  const ranking = page.locator('text=Brand ranking').first();
  await r.scrollToEl(ranking, 26, 0.18);
  await r.cam(isMobile(r) ? 1.2 : 1.45, page.locator('text=You').first(), 18);
  await r.move(page.locator('text=You').first(), 18, { dx: isMobile(r) ? 0 : -120 });
  await r.hold(24);
}

async function competitors(r) {
  const { page } = r;
  await go(page, '/competitors');
  await page.evaluate(() => window.scrollTo(0, 0));
  await r.hold(6);
  const chart = page.locator('text=Brand citation rate over time').first();
  await r.cam(isMobile(r) ? 1.1 : 1.2, chart, 18);
  await r.move(chart, 16, { dy: 120 });
  await r.hold(10);
  const ranked = page.locator('text=Ranked comparison').first();
  await r.scrollToEl(ranked, 30, 0.15);
  r.mark('table');
  const rows = page.locator('table tbody tr');
  await r.cam(isMobile(r) ? 1.2 : 1.35, rows.nth(1), 18);
  for (let i = 0; i < 3; i++) {
    await r.move(rows.nth(i), 12, { dx: isMobile(r) ? 0 : -260 });
    await r.hold(8);
  }
  const you = page.locator('table tbody tr:has-text("You")').first();
  await r.cam(isMobile(r) ? 1.25 : 1.45, you, 18);
  await r.move(you, 16, { dx: isMobile(r) ? 0 : -260 });
  await r.hold(20);
}

async function agent(r) {
  const { page } = r;
  await go(page, '/reports/agent-tasks');
  await page.evaluate(() => window.scrollTo(0, 0));
  await r.hold(6);
  const newTask = page.locator('button:has-text("New task")');
  await r.cam(isMobile(r) ? 1.2 : 1.3, newTask, 16);
  await r.move(newTask, 16);
  await r.click({ after: 2 });
  const goal = page.locator('textarea').first();
  await r.wait(() => goal.waitFor({ timeout: 10000 }));
  await prep(page);
  await r.hold(6);
  await r.cam(isMobile(r) ? 1.25 : 1.45, goal, 16);
  await r.move(goal, 14);
  await r.click();
  r.mark('goal');
  await r.type('Find the free trial');
  await r.hold(12);
  // Not started here: the run below is a real one from this account's history.
  const cancel = page.locator('button:text-is("Cancel")').first();
  await r.move(cancel, 12);
  await r.click({ after: 4 });
  await r.cam(1, null, 16);
  const history = page.locator('button[role=tab]:has-text("History")');
  await r.move(history, 14);
  await r.click({ after: 6 });
  r.mark('history');
  const row = page.locator('tr:has-text("Facts unavailable")');
  await r.cam(isMobile(r) ? 1.2 : 1.35, row, 16);
  await r.move(row.locator('text=Facts unavailable'), 14);
  await r.hold(10);
  const view = row.locator('button:has-text("View")');
  await r.move(view, 12);
  await r.click({ after: 2 });
  await r.wait(() => page.waitForLoadState('networkidle').catch(() => {}));
  await page.waitForTimeout(800);
  await prep(page);
  r.mark('failed');
  const outcome = page.locator('text=Facts unavailable').first();
  await r.cam(isMobile(r) ? 1.3 : 1.55, outcome, 18);
  await r.move(outcome, 16, { dx: 40, dy: 20 });
  await r.hold(30);
}

async function fixes(r) {
  const { page } = r;
  await go(page, '/reports/full?tab=actions');
  await page.waitForSelector('text=Action plan', { timeout: 60000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await prep(page);
  const high = page.locator('button:has-text("High")').first();
  await r.hold(4);
  await r.scrollToEl(high, 24, 0.28);
  await r.cam(isMobile(r) ? 1.25 : 1.4, high, 16);
  await r.move(high, 16);
  await r.click({ after: 10 });
  r.mark('high');
  const steps = page.locator('button:has-text("Prompt and next steps")').first();
  await r.scrollToEl(steps, 24, 0.62);
  await r.cam(isMobile(r) ? 1.2 : 1.3, steps, 16);
  await r.move(steps, 14);
  await r.click({ after: 6 });
  r.mark('open');
  await r.scrollTo((await r.scrollY()) + (isMobile(r) ? 260 : 220), 30);
  await r.hold(24);
}

const FLOWS = { brand, generate, results, competitors, agent, fixes };

// ---------------------------------------------------------------- session

async function signIn(page) {
  await page.goto(`${APP}/dashboard`, { waitUntil: 'networkidle' });
  if (!/login/.test(page.url())) return;
  if (!process.env.PS_EMAIL || !process.env.PS_PASSWORD) throw new Error('Set PS_EMAIL and PS_PASSWORD (or PS_CDP).');
  await page.click('text=Reject all').catch(() => {});
  await page.fill('input[type=email]', process.env.PS_EMAIL);
  await page.fill('input[type=password]', process.env.PS_PASSWORD);
  await page.keyboard.press('Enter');
  for (let i = 0; i < 60 && /login/.test(page.url()); i++) await page.waitForTimeout(500);
  if (/login/.test(page.url())) throw new Error('Sign-in failed');
}

async function openPage() {
  if (process.env.PS_CDP) {
    const browser = await chromium.connectOverCDP(process.env.PS_CDP);
    const ctx = browser.contexts()[0];
    const pages = ctx.pages().filter((p) => p.url().startsWith(APP));
    const page = pages[0] || (await ctx.newPage());
    return { browser, page, keep: true };
  }
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  return { browser, page, keep: false };
}

const all = Object.keys(FLOWS).flatMap((k) => [k, `${k}-m`]);
const todo = process.argv.slice(2).length ? process.argv.slice(2) : all;
mkdirSync(OUT_DIR, { recursive: true });
const { browser, page, keep } = await openPage();
await signIn(page);
const session = await page.context().newCDPSession(page);
const desktopUA = (await page.evaluate(() => navigator.userAgent)).replace('HeadlessChrome', 'Chrome');
try {
  for (const clip of todo) {
    const mobile = clip.endsWith('-m');
    const flow = FLOWS[clip.replace(/-m$/, '')];
    if (!flow) throw new Error(`unknown clip ${clip}; known: ${all.join(', ')}`);
    const device = DEVICES[mobile ? 'mobile' : 'desktop'];
    await session.send('Emulation.setDeviceMetricsOverride', device);
    await session.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
    await session.send('Emulation.setUserAgentOverride', { userAgent: mobile ? MOBILE_UA : desktopUA });
    const r = new Recorder(page, session, device, `demo-${clip}`);
    try {
      await flow(r);
    } finally {
      await r.finish();
    }
  }
} finally {
  await session.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: false }).catch(() => {});
  await browser.close(); // with PS_CDP this only disconnects; the signed-in tab stays open
}
