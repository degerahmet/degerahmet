// ─────────────────────────────────────────────────────────────────────────────
// PromptSurface ad (v2, interactive product demo): every piece of on-screen copy and
// every timing knob lives here. Scene code reads from this file and never hard-codes copy.
//
// Timing model
//  - public/narration.mp3 holds the voice-over. `npm run sync` finds where each sentence
//    (and each word) is in that file and writes src/generated/manifest.json.
//  - Each sentence is then placed in the video at its own `at` time (seconds), so the demo
//    can breathe between lines. Scenes start at their `start` time.
//  - Demo scenes play a slice of a recorded clip (public/clips/demo-*.mp4, made by
//    scripts/record-demo.mjs). The slice is stretched to fit the scene; `sync` pins clip
//    moments (marks written by the recorder) to spoken words.
//
// Rules: no em dashes (or en dashes) in on-screen text. `npm run sync` and
// `npm run stills` both fail if one sneaks in.
// ─────────────────────────────────────────────────────────────────────────────

export type SentenceId =
  | 'ask' | 'mention' | 'findOut' | 'brand' | 'questions' | 'generate' | 'results'
  | 'competitors' | 'agent' | 'fixes' | 'name' | 'trial';

export type Sentence = {
  id: SentenceId;
  /** Exactly what the narrator says, used to find the sentence in the transcript. */
  spoken: string;
  /** Burned-in caption phrases, shown one at a time; words light up as they are spoken. */
  captions: string[];
  /** Where the sentence starts in the video, in seconds. */
  at: number;
};

/** A moment in a clip: a mark name from the clip's JSON sidecar, or a clip frame number. */
export type ClipPoint = string | number;
export type ClipSlice = {
  /** Clip name without extension; the 9:16 version uses `${clip}-m`. */
  clip: string;
  from: ClipPoint;
  to: ClipPoint;
  /** Offsets in clip frames added to `from` / `to`. */
  fromOffset?: number;
  toOffset?: number;
  /** Pin clip marks to spoken words: the clip is retimed so `mark` lands `lead` frames before the word. */
  sync?: { mark: string; sentence: SentenceId; word: string; lead?: number }[];
};

export const adConfig = {
  brand: {
    wordmark: 'promptsurface',
    url: 'promptsurface.com',
    cta: 'Start free trial',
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
    /** Final length in seconds. Extended automatically if the last sentence runs longer. */
    targetSeconds: 40,
    tailSeconds: 1.5,
    /** Enter transition length in frames (6 to 12). */
    enterFrames: 9,
    /** Frames the incoming demo scene overlaps the outgoing one (6 to 12). */
    crossFrames: 8,
    /** Typing in the demo clips plays at this speed (1 = as recorded, about 10 characters a second). */
    typingRate: 1,
    /** Waits, scrolls and cursor travel may be sped up to at most this rate to make room. */
    maxClipRate: 4,
  },

  audio: {
    narration: 'narration.mp3',
    narrationVolume: 1,
    /** Audio kept around each sentence when it is cut out of the narration file. */
    padBeforeSeconds: 0.06,
    padAfterSeconds: 0.18,
    /** Optional. Skipped if public/music.mp3 does not exist. */
    music: 'music.mp3',
    musicVolume: 0.26,
    musicDuckedVolume: 0.1,
    duckFadeFrames: 10,
    musicFadeOutSeconds: 1.8,
    /** Interface sounds (made by scripts/make-sfx.py). Skipped if the files are missing. */
    clickSound: 'sfx/click.wav',
    clickVolume: 0.22,
    whooshSound: 'sfx/whoosh.wav',
    whooshVolume: 0.28,
  },

  captions: {
    enabled: true,
    fadeFrames: 5,
    holdAfterSentenceSeconds: 0.7,
    /** Captions appear this much before the first word. */
    leadSeconds: 0.12,
    /** Words not yet spoken are shown at this opacity. */
    upcomingOpacity: 0.38,
  },

  sentences: [
    { id: 'ask', spoken: 'Your buyers ask ChatGPT what to use.', captions: ['Your buyers ask ChatGPT', 'what to use.'], at: 0.45 },
    { id: 'mention', spoken: 'Does it mention you?', captions: ['Does it mention you?'], at: 3.3 },
    { id: 'findOut', spoken: "Let's find out.", captions: ["Let's find out."], at: 4.12 },
    { id: 'brand', spoken: 'Add your brand.', captions: ['Add your brand.'], at: 5.25 },
    { id: 'questions', spoken: 'Add the questions your buyers actually ask.', captions: ['Add the questions', 'your buyers actually ask.'], at: 9.85 },
    { id: 'generate', spoken: 'Hit generate.', captions: ['Hit generate.'], at: 15.1 },
    { id: 'results', spoken: 'In minutes, see who ChatGPT, Claude, Gemini and Perplexity recommend.', captions: ['In minutes, see who', 'ChatGPT, Claude, Gemini', 'and Perplexity recommend.'], at: 17.2 },
    { id: 'competitors', spoken: 'And which competitors are winning.', captions: ['And which competitors', 'are winning.'], at: 22.85 },
    { id: 'agent', spoken: 'Send an AI agent to your site, and see exactly where it gets stuck.', captions: ['Send an AI agent to your site,', 'and see exactly', 'where it gets stuck.'], at: 25.6 },
    { id: 'fixes', spoken: 'Then fix what matters first.', captions: ['Then fix what matters first.'], at: 31.1 },
    { id: 'name', spoken: 'PromptSurface.', captions: ['PromptSurface.'], at: 34.8 },
    { id: 'trial', spoken: 'Try it free for fourteen days.', captions: ['Try it free for 14 days.'], at: 35.8 },
  ] satisfies Sentence[],

  scenes: {
    // "Your buyers ask ChatGPT what to use. Does it mention you? Let's find out."
    hook: {
      start: 0,
      /** Typed into a generic AI prompt box. */
      prompt: 'Best AI visibility tool?',
      placeholder: 'Ask anything',
      engines: ['ChatGPT', 'Claude', 'Gemini', 'Perplexity'],
      /** Big line on "Does it mention you?"; the last word turns emerald. */
      question: ['Does it', 'mention', 'you?'],
      brandChip: 'promptsurface.com',
      /** The big kinetic line already shows these words. */
      hideCaptions: ['mention'] as SentenceId[],
    },
    // "Add your brand."
    brand: {
      start: 4.75,
      step: 'Add your brand',
      url: 'app.promptsurface.com/brands/new',
      slice: { clip: 'demo-brand', from: 'new', fromOffset: -10, to: 'continue', toOffset: 4 } as ClipSlice,
    },
    // "Add the questions your buyers actually ask."
    questions: {
      start: 9.4,
      step: 'Add the questions buyers ask',
      url: 'app.promptsurface.com/brands/new',
      slice: { clip: 'demo-brand', from: 'continue', fromOffset: 2, to: 'confirm', toOffset: 20 } as ClipSlice,
    },
    // "Hit generate."
    generate: {
      start: 14.7,
      step: 'Generate a report',
      url: 'app.promptsurface.com/dashboard',
      slice: { clip: 'demo-generate', from: 0, to: 'press', toOffset: 44 } as ClipSlice,
    },
    // "In minutes, see who ChatGPT, Claude, Gemini and Perplexity recommend."
    results: {
      start: 16.9,
      step: 'See who AI recommends',
      url: 'app.promptsurface.com/dashboard',
      slice: {
        clip: 'demo-results',
        from: 0,
        fromOffset: 4,
        to: 'ranking',
        toOffset: 66,
        sync: [
          { mark: 'pick-ChatGPT', sentence: 'results', word: 'ChatGPT', lead: 6 },
          { mark: 'pick-Claude', sentence: 'results', word: 'Claude', lead: 6 },
          { mark: 'pick-Gemini', sentence: 'results', word: 'Gemini', lead: 6 },
          { mark: 'pick-Perplexity', sentence: 'results', word: 'Perplexity', lead: 6 },
        ],
      } as ClipSlice,
    },
    // "And which competitors are winning."
    competitors: {
      start: 22.6,
      step: 'Track competitors',
      url: 'app.promptsurface.com/competitors',
      slice: { clip: 'demo-competitors', from: 0, fromOffset: 8, to: 'table', toOffset: 112 } as ClipSlice,
    },
    // "Send an AI agent to your site, and see exactly where it gets stuck."
    agent: {
      start: 25.3,
      step: 'Test with an AI agent',
      url: 'app.promptsurface.com/reports/agent-tasks',
      slice: {
        clip: 'demo-agent',
        from: 0,
        fromOffset: 4,
        to: 'failed',
        toOffset: 48,
        sync: [{ mark: 'failed', sentence: 'agent', word: 'stuck', lead: 10 }],
      } as ClipSlice,
    },
    // "Then fix what matters first."
    fixes: {
      start: 30.8,
      step: 'Fix what matters first',
      url: 'app.promptsurface.com/reports/full?tab=actions',
      slice: { clip: 'demo-fixes', from: 0, fromOffset: 4, to: 'open', toOffset: 56 } as ClipSlice,
    },
    // "PromptSurface. Try it free for fourteen days."
    close: {
      start: 34.4,
      tagline: 'See what AI says about your brand.',
    },
  },
};

export type AdConfig = typeof adConfig;
export type SceneKey = keyof AdConfig['scenes'];
export const SCENE_ORDER: SceneKey[] = ['hook', 'brand', 'questions', 'generate', 'results', 'competitors', 'agent', 'fixes', 'close'];
export const DEMO_SCENES = ['brand', 'questions', 'generate', 'results', 'competitors', 'agent', 'fixes'] as const;
export type DemoSceneKey = (typeof DEMO_SCENES)[number];

/** Every string that ends up on screen, for the dash check. */
export function onScreenStrings(c: AdConfig = adConfig): string[] {
  const s = c.scenes;
  return [
    c.brand.wordmark, c.brand.url, c.brand.cta, c.brand.trialLabel,
    ...c.sentences.flatMap((x) => x.captions),
    s.hook.prompt, s.hook.placeholder, ...s.hook.engines, ...s.hook.question, s.hook.brandChip,
    ...DEMO_SCENES.flatMap((k) => [s[k].step, s[k].url]),
    s.close.tagline,
  ];
}
