// Pure timeline math shared by the compositions and the preview script.
// Converts config + manifest (detected narration timings) into frame numbers.
import { adConfig, SCENE_ORDER, type AdConfig, type ClipKey, type SceneKey, type SentenceId } from './ad.config.ts';

export type ClipInfo = { exists: boolean; duration?: number; width?: number | null; height?: number | null };
export type Manifest = {
  narration: {
    exists: boolean;
    source: 'silencedetect' | 'fallback';
    duration: number | null;
    sentences: Record<string, { start: number; end: number }>;
    speech: [number, number][];
  };
  music: { exists: boolean };
  clips: Record<string, ClipInfo>;
};

export type Span = { from: number; to: number };
export type SceneSpan = { key: SceneKey; from: number; duration: number };
export type CaptionCue = { text: string; from: number; to: number; sentence: SentenceId };

export type Timeline = {
  fps: number;
  totalFrames: number;
  sentences: Record<SentenceId, Span>;
  scenes: SceneSpan[];
  sceneByKey: Record<SceneKey, SceneSpan>;
  captions: CaptionCue[];
  speech: Span[];
  clips: Record<ClipKey, ClipInfo>;
  hasNarration: boolean;
  narrationFrom: number;
  hasMusic: boolean;
};

export function buildTimeline(manifest: Manifest, config: AdConfig = adConfig): Timeline {
  const fps = config.video.fps;
  const f = (s: number) => Math.round(s * fps);

  // Detected times are relative to the narration file, which starts at narrationOffsetSeconds.
  const offset = manifest.narration.exists ? config.audio.narrationOffsetSeconds : 0;
  const secs: Record<string, { start: number; end: number }> = {};
  for (const s of config.sentences) {
    const detected = manifest.narration.exists ? manifest.narration.sentences[s.id] : undefined;
    const base = detected ? { start: detected.start + offset, end: detected.end + offset } : { start: s.fallback[0], end: s.fallback[1] };
    const o = (config.timingOverrides as Record<string, [number, number] | undefined>)[s.id];
    secs[s.id] = o ? { start: o[0], end: o[1] } : base;
  }
  const sentences = Object.fromEntries(
    Object.entries(secs).map(([id, t]) => [id, { from: f(t.start), to: f(t.end) }]),
  ) as Record<SentenceId, Span>;

  const lastEnd = Math.max(...Object.values(secs).map((t) => t.end));
  const totalSeconds = Math.max(config.video.targetSeconds, lastEnd + config.video.tailSeconds, (manifest.narration.duration ?? 0) + offset);
  const totalFrames = Math.ceil(totalSeconds * fps);

  // Scenes cut in slightly before their first sentence. First scene starts at 0.
  const starts = SCENE_ORDER.map((key, i) => {
    if (i === 0) return 0;
    const first = config.scenes[key].sentences[0];
    return Math.max(0, sentences[first].from - f(config.video.sceneLeadSeconds));
  });
  for (let i = 1; i < starts.length; i++) starts[i] = Math.max(starts[i], starts[i - 1] + 1);
  const scenes: SceneSpan[] = SCENE_ORDER.map((key, i) => ({
    key,
    from: starts[i],
    duration: (i + 1 < starts.length ? starts[i + 1] : totalFrames) - starts[i],
  }));
  const sceneByKey = Object.fromEntries(scenes.map((s) => [s.key, s])) as Record<SceneKey, SceneSpan>;

  // Captions: phrases split each sentence by character share; the last phrase holds briefly.
  const captions: CaptionCue[] = [];
  const hidden = new Set<SentenceId>();
  for (const key of SCENE_ORDER) {
    const sc = config.scenes[key] as { sentences: SentenceId[]; showCaptions?: boolean };
    if (sc.showCaptions === false) sc.sentences.forEach((id) => hidden.add(id));
  }
  config.sentences.forEach((s, i) => {
    if (!config.captions.enabled || hidden.has(s.id)) return;
    const lead = f(config.captions.leadSeconds);
    const span = { from: Math.max(0, sentences[s.id].from - lead), to: sentences[s.id].to };
    const next = config.sentences[i + 1];
    const limit = next ? Math.max(0, sentences[next.id].from - lead) : totalFrames;
    const end = Math.min(limit, span.to + f(config.captions.holdAfterSentenceSeconds));
    const weights = s.captions.map((c) => c.length);
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    s.captions.forEach((text, j) => {
      const from = span.from + Math.round(((span.to - span.from) * acc) / total);
      acc += weights[j];
      const to = j === s.captions.length - 1 ? end : span.from + Math.round(((span.to - span.from) * acc) / total);
      captions.push({ text, from, to, sentence: s.id });
    });
  });

  const speech: Span[] = manifest.narration.exists && manifest.narration.speech.length
    ? manifest.narration.speech.map(([a, b]) => ({ from: f(a + offset), to: f(b + offset) }))
    : Object.values(sentences);

  return {
    fps,
    totalFrames,
    sentences,
    scenes,
    sceneByKey,
    captions,
    speech,
    clips: manifest.clips as Record<ClipKey, ClipInfo>,
    hasNarration: manifest.narration.exists,
    narrationFrom: f(offset),
    hasMusic: manifest.music.exists,
  };
}

/** Frame (relative to a scene start) at which a sentence starts, plus a share of its length. */
export function sentenceAt(t: Timeline, scene: SceneKey, id: SentenceId, share = 0): number {
  const s = t.sentences[id];
  return s.from + Math.round((s.to - s.from) * share) - t.sceneByKey[scene].from;
}
