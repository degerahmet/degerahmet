// ─────────────────────────────────────────────────────────────────────────────
// PromptSurface ad: every piece of on-screen copy and every timing knob lives here.
// Edit this file to change text; scene code reads from it and never hard-codes copy.
//
// Timing model
//  - The narration (public/narration.wav) is the master timeline.
//  - `npm run sync` detects narration duration + per-sentence start/end times and writes
//    src/generated/manifest.json. Scenes and captions follow those sentence times.
//  - `fallback` times below are used only when narration.wav is missing.
//
// Rules: no em dashes (or en dashes) in on-screen text. `npm run sync` and
// `npm run stills` both fail if one sneaks in.
// ─────────────────────────────────────────────────────────────────────────────

export type SentenceId =
  | 'ask' | 'names' | 'notYou' | 'everyDay' | 'shows' | 'cite' | 'pick' | 'link'
  | 'agents' | 'fixes' | 'lessGuessing' | 'moreEvidence' | 'brand' | 'trial';

export type Sentence = {
  id: SentenceId;
  /** Exactly what Marcus says. Used for alignment weights. */
  spoken: string;
  /** Burned-in caption phrases, shown one at a time across the sentence. */
  captions: string[];
  /** [start, end] seconds, used only when narration.wav is missing. */
  fallback: [number, number];
};

export type Camera = { zoom: number; cx: number; cy: number };
/** Rect in clip-normalised coordinates (0..1 of the clip's width / height). */
export type Rect = { x: number; y: number; w: number; h: number };
export type BadgeLevel = 'high' | 'medium' | 'low';

export const adConfig = {
  brand: {
    wordmark: 'promptsurface',
    url: 'promptsurface.com',
    trialLabel: '14-day free trial',
  },

  colors: {
    bg: '#0C0D0E',
    bgRaised: '#131517',
    panel: '#16191B',
    border: 'rgba(255,255,255,0.08)',
    text: '#EDEEF0',
    textMuted: '#8B9096',
    accent: '#176B5B',
    success: '#2D7D57',
    successText: '#5BB58A',
    amber: '#C9A25B',
    amberText: '#E0BD7A',
  },

  video: {
    fps: 30,
    landscape: { width: 1920, height: 1080 },
    portrait: { width: 1080, height: 1920 },
    /** Final length in seconds. Extended automatically if the narration runs longer. */
    targetSeconds: 40,
    /** Seconds kept after the last spoken word when the narration runs long. */
    tailSeconds: 1.5,
    /** Scenes cut in this many seconds before their first sentence starts. */
    sceneLeadSeconds: 0.2,
    /** Enter transition length in frames (6 to 12). */
    enterFrames: 9,
  },

  audio: {
    narration: 'narration.wav',
    narrationVolume: 1,
    /** Narration starts this many seconds into the video, so the first shot can land first. */
    narrationOffsetSeconds: 0.8,
    /** Optional. Skipped if public/music.mp3 does not exist. */
    music: 'music.mp3',
    musicVolume: 0.07,
    musicDuckedVolume: 0.022,
    duckFadeFrames: 8,
    musicFadeOutSeconds: 1.5,
  },

  /**
   * Manual per-sentence timing fixes, in seconds: { agents: [20.1, 24.9] }.
   * Applied on top of the detected (or fallback) times. Leave empty normally.
   */
  timingOverrides: {} as Partial<Record<SentenceId, [number, number]>>,

  captions: {
    enabled: true,
    /** Phrases switch with a short fade; small gaps between sentences hide the caption. */
    fadeFrames: 5,
    holdAfterSentenceSeconds: 0.25,
    /** Captions appear this much before the word, so they are fully visible as it is spoken. */
    leadSeconds: 0.1,
  },

  sentences: [
    { id: 'ask', spoken: 'Ask ChatGPT about your product.', captions: ['Ask ChatGPT', 'about your product.'], fallback: [0.4, 2.3] },
    { id: 'names', spoken: 'It names your competitor.', captions: ['It names your competitor.'], fallback: [2.8, 4.4] },
    { id: 'notYou', spoken: 'Not you.', captions: ['Not you.'], fallback: [4.6, 5.5] },
    { id: 'everyDay', spoken: 'Every day, AI models decide who gets recommended.', captions: ['Every day, AI models decide', 'who gets recommended.'], fallback: [6.1, 9.6] },
    { id: 'shows', spoken: 'PromptSurface shows what they actually say about your brand.', captions: ['PromptSurface shows', 'what they actually say', 'about your brand.'], fallback: [10.2, 13.9] },
    { id: 'cite', spoken: 'Who they cite.', captions: ['Who they cite.'], fallback: [14.5, 15.5] },
    { id: 'pick', spoken: 'Which competitors they pick.', captions: ['Which competitors they pick.'], fallback: [15.9, 17.5] },
    { id: 'link', spoken: 'Which pages they link.', captions: ['Which pages they link.'], fallback: [17.9, 19.4] },
    { id: 'agents', spoken: 'When AI agents hit your docs or your API, see exactly where they fail.', captions: ['When AI agents hit', 'your docs or your API,', 'see exactly where they fail.'], fallback: [20.1, 24.8] },
    { id: 'fixes', spoken: 'Then get ranked fixes, not guesswork.', captions: ['Then get ranked fixes,', 'not guesswork.'], fallback: [25.4, 27.8] },
    { id: 'lessGuessing', spoken: 'Less guessing.', captions: ['Less guessing.'], fallback: [28.5, 29.5] },
    { id: 'moreEvidence', spoken: 'More evidence.', captions: ['More evidence.'], fallback: [29.9, 31.0] },
    { id: 'brand', spoken: 'PromptSurface.', captions: ['PromptSurface.'], fallback: [31.6, 32.7] },
    { id: 'trial', spoken: 'Try it free for fourteen days.', captions: ['Try it free for 14 days.'], fallback: [33.1, 35.4] },
  ] satisfies Sentence[],

  // Clip files live in public/clips/. Missing files render as a placeholder card.
  // portraitFocus: which part of the clip stays visible in the 9:16 crop (0..1).
  clips: {
    chatgpt: { file: 'clips/chatgpt-competitor.mp4', url: 'chatgpt.com', portraitFocus: { x: 0.5, y: 0.5 } },
    dashboard: { file: 'clips/dashboard-mentions.mp4', url: 'app.promptsurface.com/dashboard', portraitFocus: { x: 0.62, y: 0.45 } },
    competitors: { file: 'clips/competitors.mp4', url: 'app.promptsurface.com/competitors', portraitFocus: { x: 0.42, y: 0.5 } },
    agentFailure: { file: 'clips/agent-failure.mp4', url: 'app.promptsurface.com/reports/agent-tasks', portraitFocus: { x: 0.45, y: 0.42 } },
    recommendations: { file: 'clips/recommendations.mp4', url: 'app.promptsurface.com/reports/full?tab=actions', portraitFocus: { x: 0.37, y: 0.5 } },
    heroTrial: { file: 'clips/hero-trial.mp4', url: 'promptsurface.com', portraitFocus: { x: 0.5, y: 0.4 } },
  },

  scenes: {
    // 1. "Ask ChatGPT about your product."
    ask: {
      sentences: ['ask'] as SentenceId[],
      clip: 'chatgpt' as const,
      /** Slow push-in on the answer. Camera centre (cx, cy) is in clip coordinates. */
      pushFrom: { zoom: 1, cx: 0.5, cy: 0.5 } as Camera,
      pushTo: { zoom: 1.22, cx: 0.48, cy: 0.56 } as Camera,
    },
    // 2. "It names your competitor. Not you."
    competitor: {
      sentences: ['names', 'notYou'] as SentenceId[],
      clip: 'chatgpt' as const,
      /** Where the competitor name sits in chatgpt-competitor.mp4. Adjust after dropping the clip in. */
      highlight: { x: 0.3, y: 0.52, w: 0.2, h: 0.055 } as Rect,
      dimOpacity: 0.62,
      /** Small tag pinned to the highlight box. */
      tag: 'Competitor',
      notYouTag: 'Your brand: not mentioned',
    },
    // 3. "Every day, AI models decide who gets recommended."
    kinetic: {
      sentences: ['everyDay'] as SentenceId[],
      /** Each line is revealed word by word in sync with the line. `accent` words turn emerald. */
      lines: ['Every day,', 'AI models decide', 'who gets', 'recommended.'],
      accentWords: ['recommended.'],
      showCaptions: false, // the kinetic text already is the caption
    },
    // 4. "PromptSurface shows what they actually say about your brand."
    reveal: {
      sentences: ['shows'] as SentenceId[],
      clip: 'dashboard' as const,
      /** Logo holds alone for this share of the sentence, then the dashboard frame floats in. */
      logoShare: 0.3,
    },
    // 5. "Who they cite. Which competitors they pick. Which pages they link."
    cite: {
      sentences: ['cite', 'pick', 'link'] as SentenceId[],
      clip: 'competitors' as const,
      /** One callout per phrase, appearing on that sentence. */
      callouts: [
        { sentence: 'cite' as SentenceId, label: 'Cited sources' },
        { sentence: 'pick' as SentenceId, label: 'Competitors picked' },
        { sentence: 'link' as SentenceId, label: 'Pages linked' },
      ],
    },
    // 6. "When AI agents hit your docs or your API, see exactly where they fail."
    agents: {
      sentences: ['agents'] as SentenceId[],
      clip: 'agentFailure' as const,
      /** Zoom lands on the failed run when this share of the sentence has been spoken. */
      zoomAtShare: 0.52,
      zoomTo: { zoom: 1.55, cx: 0.4725, cy: 0.45 } as Camera,
      /** The failed outcome (status, explanation, goal) inside agent-failure.mp4. */
      highlight: { x: 0.185, y: 0.362, w: 0.575, h: 0.163 } as Rect,
      /** 9:16 crops the clip, so it uses a gentler zoom and a narrower box. */
      portraitZoomTo: { zoom: 1.05, cx: 0.44, cy: 0.45 } as Camera,
      portraitHighlight: { x: 0.205, y: 0.362, w: 0.47, h: 0.163 } as Rect,
      tag: 'Agent run failed',
    },
    // 7. "Then get ranked fixes, not guesswork."
    fixes: {
      sentences: ['fixes'] as SentenceId[],
      clip: 'recommendations' as const,
      title: 'Ranked fixes',
      badges: [
        { level: 'high' as BadgeLevel, label: 'Close competitor citation gaps' },
        { level: 'medium' as BadgeLevel, label: 'Fix broken internal links' },
        { level: 'low' as BadgeLevel, label: 'Fill in missing answer details' },
      ],
      badgeLabels: { high: 'High', medium: 'Medium', low: 'Low' } as Record<BadgeLevel, string>,
    },
    // 8. "Less guessing. More evidence. PromptSurface. Try it free for 14 days."
    close: {
      sentences: ['lessGuessing', 'moreEvidence', 'brand', 'trial'] as SentenceId[],
      clip: 'heroTrial' as const,
      /** End card replaces the hero clip when this sentence starts. */
      endCardAt: 'brand' as SentenceId,
    },
  },
};

export type AdConfig = typeof adConfig;
export type ClipKey = keyof AdConfig['clips'];
export type SceneKey = keyof AdConfig['scenes'];
export const SCENE_ORDER: SceneKey[] = ['ask', 'competitor', 'kinetic', 'reveal', 'cite', 'agents', 'fixes', 'close'];

/** Every string that ends up on screen, for the dash check. */
export function onScreenStrings(c: AdConfig = adConfig): string[] {
  const s = c.scenes;
  return [
    c.brand.wordmark, c.brand.url, c.brand.trialLabel,
    ...c.sentences.flatMap((x) => x.captions),
    ...Object.values(c.clips).map((x) => x.url),
    s.competitor.tag, s.competitor.notYouTag, ...s.kinetic.lines, ...s.cite.callouts.map((x) => x.label),
    s.agents.tag, s.fixes.title, ...s.fixes.badges.map((x) => x.label), ...Object.values(s.fixes.badgeLabels),
  ];
}
