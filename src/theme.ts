import { createContext, useContext } from 'react';
import { spring, useVideoConfig } from 'remotion';
import { adConfig } from './ad.config.ts';
import type { Timeline } from './timeline.ts';

export const C = adConfig.colors;
export const FONT = 'Geist, ui-sans-serif, system-ui, sans-serif';

export const TimelineContext = createContext<Timeline | null>(null);
export const useTimeline = () => {
  const t = useContext(TimelineContext);
  if (!t) throw new Error('TimelineContext missing');
  return t;
};

export type Layout = {
  W: number;
  H: number;
  portrait: boolean;
  /** Browser frame geometry (content area excludes the top bar). */
  frame: { x: number; y: number; w: number; barH: number; contentH: number; aspect: number };
  captionBottom: number;
  captionSize: number;
};

/** Shared geometry for both aspect ratios. */
export function useLayout(): Layout {
  const { width: W, height: H } = useVideoConfig();
  const portrait = H > W;
  if (!portrait) {
    const w = 1360;
    const aspect = 1.6; // matches the 16:10 captures; clips are shown uncropped
    const barH = 40;
    const contentH = Math.round(w / aspect);
    return { W, H, portrait, frame: { x: (W - w) / 2, y: 52, w, barH, contentH, aspect }, captionBottom: 46, captionSize: 38 };
  }
  const w = 960;
  const aspect = 0.8; // 4:5 window, clips are cover-cropped around their portraitFocus
  const barH = 44;
  const contentH = Math.round(w / aspect);
  return { W, H, portrait, frame: { x: (W - w) / 2, y: 250, w, barH, contentH, aspect }, captionBottom: 230, captionSize: 46 };
}

/** Fast ease-out spring with no overshoot, sized for 6 to 12 frame moves. */
export function useEnter(delay = 0, frames = adConfig.video.enterFrames) {
  const { fps } = useVideoConfig();
  return (frame: number) =>
    spring({ frame: frame - delay, fps, durationInFrames: frames, config: { damping: 200, stiffness: 260, mass: 0.6 } });
}
