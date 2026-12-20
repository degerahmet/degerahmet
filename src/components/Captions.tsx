import { interpolate, useCurrentFrame } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { C, FONT, useLayout, useTimeline } from '../theme.ts';

/** Burned-in caption, bottom centre: one phrase at a time, words light up as they are spoken. */
export const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const t = useTimeline();
  const { captionBottom, captionSize, W } = useLayout();
  const cfg = adConfig.captions;
  const i = t.captions.findIndex((c) => frame >= c.from && frame < c.to);
  if (i < 0) return null;
  const cue = t.captions[i];
  const next = t.captions[i + 1];
  const prev = t.captions[i - 1];
  const chainedIn = prev && cue.from - prev.to <= 1;
  const chainedOut = next && next.from - cue.to <= 1;
  const inP = interpolate(frame - cue.from, [0, chainedIn ? 3 : cfg.fadeFrames], [0, 1], { extrapolateRight: 'clamp' });
  const outP = chainedOut ? 1 : interpolate(cue.to - frame, [0, cfg.fadeFrames], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: captionBottom, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <div
        data-guard="caption"
        style={{
          maxWidth: W - 100,
          fontFamily: FONT,
          fontWeight: 500,
          fontSize: captionSize,
          lineHeight: 1.2,
          letterSpacing: '-0.01em',
          color: C.text,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          padding: '12px 26px 14px',
          borderRadius: 14,
          background: 'rgba(12,13,14,0.78)',
          border: `1px solid ${C.border}`,
          boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
          opacity: Math.min(inP, outP),
          transform: `translateY(${(1 - inP) * 10}px)`,
        }}
      >
        {cue.words.map((w, k) => {
          const lit = interpolate(frame, [w.from - 2, w.from + 2], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <span key={k} style={{ opacity: cfg.upcomingOpacity + (1 - cfg.upcomingOpacity) * lit }}>
              {k ? ' ' : ''}
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
