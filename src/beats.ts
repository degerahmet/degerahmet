// Frames of the scripted moments in the hook and close scenes, shared by the scenes
// (for the motion) and the main composition (for the click sounds).
import { adConfig } from './ad.config.ts';
import type { Timeline } from './timeline.ts';

export function hookBeats(t: Timeline) {
  const ask = t.sentences.ask;
  const mention = t.sentences.mention;
  const findOut = t.sentences.findOut;
  // Typing starts just before the voice and runs at a readable pace.
  const typeFrom = Math.max(2, ask.from - 6);
  const typeTo = Math.max(typeFrom + 10, ask.to - 10);
  const send = ask.to + 4;
  return { typeFrom, typeTo, send, cursorIn: ask.from + 8, mention, findOut, exit: findOut.words[1]?.from ?? findOut.from };
}

export function closeBeats(t: Timeline) {
  const name = t.sentences.name;
  const trial = t.sentences.trial;
  const start = t.sceneByKey.close.from;
  return {
    start,
    logo: Math.max(start + 4, name.from - 6),
    tagline: name.to + 8,
    cta: trial.from - 2,
    cursorIn: trial.from + 4,
    click: trial.to + 4,
  };
}

/** Absolute frames of every press with a click sound. */
export function allClicks(t: Timeline): number[] {
  const demo = Object.values(t.demo).flatMap((d) => d.clicks.map((c) => c.frame));
  return [hookBeats(t).send, ...demo, closeBeats(t).click].sort((a, b) => a - b);
}

/** Absolute frames for the scene-change whooshes. */
export function allWhooshes(t: Timeline): number[] {
  const s = t.sceneByKey;
  const cuts = [s.brand.from - 6, s.questions.from - 3, s.generate.from - 3, s.results.from - 3, s.competitors.from - 3, s.agent.from - 3, s.fixes.from - 3, s.close.from - 2];
  return cuts.filter((f) => f >= 0 && f < t.totalFrames - adConfig.video.fps * 0.5);
}
