// Pure timeline math shared by the compositions and the preview script.
// Turns config + manifest (detected narration timings, clip sidecars) into frame numbers.
import {
  adConfig, DEMO_SCENES, SCENE_ORDER,
  type AdConfig, type ClipPoint, type ClipSlice, type DemoSceneKey, type SceneKey, type SentenceId,
} from './ad.config.ts';

export type Word = { text: string; start: number; end: number };
export type CameraKey = { f: number; zoom: number; x: number; y: number; dur: number };
export type ClipMeta = {
  exists: true;
  duration: number;
  width: number | null;
  height: number | null;
  frames: number | null;
  device: 'desktop' | 'mobile';
  cursor: ([number, number] | null)[];
  clicks: { f: number; x: number; y: number }[];
  camera: CameraKey[];
  marks: Record<string, number>;
  /** Clip frame spans where the recorder was typing. */
  typing?: [number, number][];
};
export type Manifest = {
  narration: {
    exists: boolean;
    source: string;
    duration: number | null;
    sentences: Record<string, { start: number; end: number; audioStart?: number; audioEnd?: number; words: Word[] }>;
  };
  audio: { music: boolean; click: boolean; whoosh: boolean };
  clips: Record<string, ClipMeta | { exists: false }>;
};

export type Span = { from: number; to: number };
export type SceneSpan = { key: SceneKey; from: number; duration: number };
export type WordSpan = { text: string; from: number; to: number };
export type SentenceSpan = Span & {
  id: SentenceId;
  words: WordSpan[];
  /** Cut of the narration file (seconds) and the frame where that cut starts playing. */
  file: { start: number; end: number } | null;
  audioFrom: number;
};
export type CaptionCue = { text: string; from: number; to: number; sentence: SentenceId; words: WordSpan[] };
export type DemoPlan = {
  clip: string;
  meta: ClipMeta | null;
  /** Piecewise-linear map from scene-local frame to clip frame: [[local, clip], ...]. */
  knots: [number, number][];
  /** Cursor presses shown in this scene: absolute video frame and clip-normalised point. */
  clicks: { frame: number; x: number; y: number }[];
};

export type Timeline = {
  fps: number;
  portrait: boolean;
  totalFrames: number;
  sentences: Record<SentenceId, SentenceSpan>;
  scenes: SceneSpan[];
  sceneByKey: Record<SceneKey, SceneSpan>;
  captions: CaptionCue[];
  speech: Span[];
  demo: Record<DemoSceneKey, DemoPlan>;
  hasNarration: boolean;
  audio: Manifest['audio'];
};

/** Clip frame shown at a scene-local frame. Extrapolates past the ends at the edge rates. */
export function clipFrameAt(knots: [number, number][], local: number, maxFrame = Infinity): number {
  if (knots.length < 2) return 0;
  let i = 0;
  while (i < knots.length - 2 && local > knots[i + 1][0]) i++;
  const [x0, y0] = knots[i];
  const [x1, y1] = knots[i + 1];
  const v = y0 + ((y1 - y0) * (local - x0)) / (x1 - x0 || 1);
  return Math.max(0, Math.min(maxFrame, v));
}

/** Inverse of clipFrameAt: scene-local frame at which a clip frame is shown (or null). */
function localFrameOf(knots: [number, number][], clip: number): number | null {
  for (let i = 0; i < knots.length - 1; i++) {
    const [x0, y0] = knots[i];
    const [x1, y1] = knots[i + 1];
    if (clip >= y0 && clip <= y1) return x0 + ((x1 - x0) * (clip - y0)) / (y1 - y0 || 1);
  }
  return null;
}

/**
 * Splits each knot segment so typing plays at `typingRate` (readable) and everything else
 * (waits, scrolls, cursor travel) speeds up to make room, never faster than `maxRate`.
 * If there is not enough room, typing speeds up too.
 */
function rampTyping(knots: [number, number][], typing: [number, number][], typingRate: number, maxRate: number): [number, number][] {
  if (!typing.length) return knots;
  const out: [number, number][] = [knots[0]];
  for (let i = 0; i < knots.length - 1; i++) {
    const [x0, y0] = knots[i];
    const [x1, y1] = knots[i + 1];
    // Boundaries of typing spans inside this segment, as alternating [from, to, isTyping] pieces.
    const cuts = [y0, ...typing.flat().filter((y) => y > y0 && y < y1), y1].sort((a, b) => a - b);
    const pieces = cuts.slice(0, -1).map((a, k) => {
      const b = cuts[k + 1];
      const mid = (a + b) / 2;
      return { a, b, typing: typing.some(([p, q]) => mid > p && mid < q) };
    });
    const T = pieces.filter((p) => p.typing).reduce((n, p) => n + p.b - p.a, 0);
    const O = y1 - y0 - T;
    const span = x1 - x0;
    let wt = 1 / typingRate; // video frames per clip frame while typing
    let wo = O > 0 ? (span - T * wt) / O : 0;
    if (O > 0 && wo < 1 / maxRate) {
      wo = 1 / maxRate;
      wt = (span - O * wo) / T;
    }
    if (T === 0 || wt <= 0 || (O > 0 && wo > wt)) {
      out.push([x1, y1]); // nothing to ramp, or plenty of time anyway
      continue;
    }
    let x = x0;
    for (const p of pieces) {
      x += (p.b - p.a) * (p.typing ? wt : wo);
      out.push([p === pieces[pieces.length - 1] ? x1 : x, p.b]);
    }
  }
  return out;
}

export function buildTimeline(manifest: Manifest, portrait: boolean, config: AdConfig = adConfig): Timeline {
  const fps = config.video.fps;
  const f = (s: number) => Math.round(s * fps);
  const a = config.audio;

  // ── sentences: detected (or estimated) words, placed at their `at` time ──
  const fileSens = config.sentences.map((s) => manifest.narration.exists ? manifest.narration.sentences[s.id] : undefined);
  const sentences = {} as Record<SentenceId, SentenceSpan>;
  config.sentences.forEach((s, i) => {
    const det = fileSens[i];
    let words: Word[];
    let start: number;
    if (det) {
      words = det.words;
      start = det.start;
    } else {
      // No narration: about 15 characters a second.
      const ws = s.spoken.split(/\s+/);
      let t = 0;
      words = ws.map((w) => ({ text: w, start: t, end: (t += (w.length + 1) / 15) }));
      start = 0;
    }
    const wordSpans = words.map((w) => ({ text: w.text, from: f(s.at + w.start - start), to: f(s.at + w.end - start) }));
    let file: SentenceSpan['file'] = null;
    let audioFrom = f(s.at);
    if (det) {
      // Cut at the detected speech edges (silence-refined) plus a little room, never into a neighbour.
      const aStart = det.audioStart ?? det.start;
      const aEnd = det.audioEnd ?? det.end;
      const prevEnd = fileSens[i - 1]?.audioEnd ?? fileSens[i - 1]?.end ?? 0;
      const nextStart = fileSens[i + 1]?.audioStart ?? fileSens[i + 1]?.start ?? manifest.narration.duration ?? aEnd + 1;
      const fs = Math.max((prevEnd + aStart) / 2, aStart - a.padBeforeSeconds, 0);
      const fe = Math.min((aEnd + nextStart) / 2, aEnd + a.padAfterSeconds);
      file = { start: fs, end: fe };
      audioFrom = f(s.at - (det.start - fs));
    }
    // The sentence lasts until its audio really ends (whisper word ends run early).
    const end = det ? Math.max(wordSpans[wordSpans.length - 1].to, f(s.at + (det.audioEnd ?? det.end) - start)) : wordSpans[wordSpans.length - 1].to;
    sentences[s.id] = { id: s.id, from: wordSpans[0].from, to: end, words: wordSpans, file, audioFrom };
  });

  const lastEnd = Math.max(...Object.values(sentences).map((s) => s.to));
  const totalFrames = Math.max(f(config.video.targetSeconds), lastEnd + f(config.video.tailSeconds));

  // ── scenes ──
  const starts = SCENE_ORDER.map((k) => f(config.scenes[k].start));
  const scenes: SceneSpan[] = SCENE_ORDER.map((key, i) => ({
    key,
    from: starts[i],
    duration: (i + 1 < starts.length ? starts[i + 1] : totalFrames) - starts[i],
  }));
  const sceneByKey = Object.fromEntries(scenes.map((s) => [s.key, s])) as Record<SceneKey, SceneSpan>;

  // ── captions: phrases, words lit as spoken ──
  const captions: CaptionCue[] = [];
  const lead = f(config.captions.leadSeconds);
  const hidden = new Set<SentenceId>(config.scenes.hook.hideCaptions);
  config.sentences.forEach((s, i) => {
    if (!config.captions.enabled || hidden.has(s.id)) return;
    const sp = sentences[s.id];
    const next = config.sentences[i + 1];
    const limit = next ? sentences[next.id].from - lead : totalFrames;
    const phraseWords = s.captions.map((c) => c.split(/\s+/).filter(Boolean));
    const count = phraseWords.reduce((n, p) => n + p.length, 0);
    let k = 0;
    s.captions.forEach((text, j) => {
      let words: WordSpan[];
      if (count === sp.words.length) {
        words = phraseWords[j].map((w) => ({ ...sp.words[k++], text: w }));
      } else {
        // Caption wording differs from the spoken words: spread by length instead.
        const share = (n: number) => sp.from + Math.round(((sp.to - sp.from) * n) / count);
        const before = phraseWords.slice(0, j).reduce((n, p) => n + p.length, 0);
        words = phraseWords[j].map((w, m) => ({ text: w, from: share(before + m), to: share(before + m + 1) }));
      }
      captions.push({ text, sentence: s.id, words, from: words[0].from - lead, to: words[words.length - 1].to });
    });
    // Each phrase stays until the next one of the sentence; the last holds briefly.
    const own = captions.filter((c) => c.sentence === s.id);
    own.forEach((c, j) => {
      c.to = j + 1 < own.length ? own[j + 1].from : Math.min(limit, c.to + f(config.captions.holdAfterSentenceSeconds));
    });
  });

  const speech = Object.values(sentences).map((s) => ({ from: s.from, to: s.to }));

  // ── demo scenes: which clip frames play when ──
  const demo = {} as Record<DemoSceneKey, DemoPlan>;
  for (const key of DEMO_SCENES) {
    const slice = config.scenes[key].slice as ClipSlice;
    const clip = portrait ? `${slice.clip}-m` : slice.clip;
    const m = manifest.clips[clip];
    const meta = m && m.exists ? (m as ClipMeta) : null;
    const scene = sceneByKey[key];
    const last = meta ? (meta.frames ?? Math.round(meta.duration * fps)) - 1 : 0;
    const point = (p: ClipPoint, off = 0) => {
      const base = typeof p === 'number' ? p : meta?.marks[p];
      return base === undefined ? null : Math.max(0, Math.min(last, base + off));
    };
    const from = point(slice.from, slice.fromOffset) ?? 0;
    const to = point(slice.to, slice.toOffset) ?? last;
    const knots: [number, number][] = [[0, from]];
    for (const s of slice.sync ?? []) {
      const mark = point(s.mark);
      const word = sentences[s.sentence].words.find((w) => w.text.replace(/[^\w]/g, '') === s.word);
      if (mark === null || !word) continue;
      const local = word.from - (s.lead ?? 0) - scene.from;
      const [px, py] = knots[knots.length - 1];
      if (local > px + 2 && local < scene.duration - 2 && mark > py && mark < to) knots.push([local, mark]);
    }
    knots.push([scene.duration, to]);
    const ramped = rampTyping(knots, meta?.typing ?? [], config.video.typingRate, config.video.maxClipRate);
    const clicks = (meta?.clicks ?? []).flatMap((c) => {
      const local = localFrameOf(ramped, c.f);
      return local === null ? [] : [{ frame: scene.from + Math.round(local), x: c.x, y: c.y }];
    });
    demo[key] = { clip, meta, knots: ramped, clicks };
  }

  return {
    fps,
    portrait,
    totalFrames,
    sentences,
    scenes,
    sceneByKey,
    captions,
    speech,
    demo,
    hasNarration: manifest.narration.exists,
    audio: manifest.audio,
  };
}
