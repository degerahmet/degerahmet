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

export type Box = { x: number; y: number; w: number; h: number };
export type Layout = {
  W: number;
  H: number;
  portrait: boolean;
  /** Outer box of the device (browser window in 16:9, phone in 9:16). */
  device: Box & { radius: number };
  /** Screen area inside the device, relative to the device box. */
  screen: Box & { radius: number };
  /** Browser top bar height (16:9 only). */
  barH: number;
  /** Top of the step chip. */
  chipY: number;
  captionBottom: number;
  captionSize: number;
};

/** Shared geometry for both aspect ratios. */
export function useLayout(): Layout {
  const { width: W, height: H } = useVideoConfig();
  const portrait = H > W;
  if (!portrait) {
    const w = 1312;
    const barH = 38;
    const contentH = Math.round(w / 1.6); // the 16:10 desktop captures, uncropped
    const device = { x: (W - w) / 2, y: 76, w, h: barH + contentH, radius: 16 };
    return { W, H, portrait, device, screen: { x: 0, y: barH, w, h: contentH, radius: 0 }, barH, chipY: 22, captionBottom: 30, captionSize: 36 };
  }
  // Phone: the 390x844 mobile captures, uncropped.
  const sw = 690;
  const sh = Math.round(sw * (844 / 390));
  const bezel = 14;
  const device = { x: (W - sw - 2 * bezel) / 2, y: 196, w: sw + 2 * bezel, h: sh + 2 * bezel, radius: 76 };
  return { W, H, portrait, device, screen: { x: bezel, y: bezel, w: sw, h: sh, radius: 62 }, barH: 0, chipY: 108, captionBottom: 64, captionSize: 44 };
}

/** Fast ease-out spring with no overshoot, sized for 6 to 12 frame moves. */
export function useEnter(delay = 0, frames = adConfig.video.enterFrames) {
  const { fps } = useVideoConfig();
  return (frame: number) =>
    spring({ frame: frame - delay, fps, durationInFrames: frames, config: { damping: 200, stiffness: 260, mass: 0.6 } });
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
