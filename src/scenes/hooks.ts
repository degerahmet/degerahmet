import { useCurrentFrame } from 'remotion';
import type { SceneKey, SentenceId } from '../ad.config.ts';
import { sentenceAt } from '../timeline.ts';
import { useTimeline } from '../theme.ts';

/** Scene-relative helpers: current frame, scene span, and sentence-relative frames. */
export function useScene(key: SceneKey) {
  const frame = useCurrentFrame();
  const t = useTimeline();
  const span = t.sceneByKey[key];
  const at = (id: SentenceId, share = 0) => sentenceAt(t, key, id, share);
  return { frame, t, span, at };
}
