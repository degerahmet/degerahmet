import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { closeBeats } from '../beats.ts';
import { Cursor, Ripple } from '../components/Cursor.tsx';
import { Logo } from '../components/Logo.tsx';
import { C, FONT, clamp01, easeInOut, useEnter, useLayout, useTimeline } from '../theme.ts';

/** "PromptSurface. Try it free for fourteen days." Logo, tagline, and a pressed trial button. */
export const CloseScene: React.FC = () => {
  const local = useCurrentFrame();
  const t = useTimeline();
  const { W, H, portrait } = useLayout();
  const b = closeBeats(t);
  const frame = b.start + local; // absolute
  const enter = useEnter();

  const logoSize = portrait ? 92 : 96;
  const cy = H / 2 - (portrait ? 120 : 70);
  const tag = enter(frame - b.tagline);
  const cta = enter(frame - b.cta);
  const btnW = portrait ? 520 : 400;
  const btnH = portrait ? 104 : 80;
  const btnY = cy + logoSize * (portrait ? 2.6 : 2.1);
  const pressed = frame >= b.click && frame < b.click + 6;
  const done = frame >= b.click + 2;

  // Cursor comes in from the lower right and presses the button.
  const p = easeInOut(clamp01((frame - b.cursorIn) / Math.max(1, b.click - 2 - b.cursorIn)));
  const tx = W / 2 + btnW * 0.18;
  const ty = btnY + btnH * 0.55;
  const curX = W * 0.86 + (tx - W * 0.86) * p;
  const curY = H * 0.92 + (ty - H * 0.92) * p - Math.sin(Math.PI * p) * 40;

  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <div style={{ position: 'absolute', left: 0, width: W, top: cy - logoSize / 2, display: 'flex', justifyContent: 'center' }}>
        <Logo size={logoSize} frame={frame - b.logo} />
      </div>
      <div
        data-guard="tagline"
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: cy + logoSize * 0.95,
          textAlign: 'center',
          fontSize: portrait ? 42 : 36,
          color: C.textMuted,
          opacity: tag,
          transform: `translateY(${(1 - tag) * 12}px)`,
          whiteSpace: 'nowrap',
        }}
      >
        {adConfig.scenes.close.tagline}
      </div>
      <div
        data-guard="cta"
        style={{
          position: 'absolute',
          left: W / 2 - btnW / 2,
          top: btnY,
          width: btnW,
          height: btnH,
          borderRadius: btnH / 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          fontSize: portrait ? 40 : 31,
          fontWeight: 500,
          color: '#0C0D0E',
          background: done ? `linear-gradient(180deg, #7CCBA4, ${C.successText})` : `linear-gradient(180deg, #E9F5EE, #CFE7DA)`,
          boxShadow: `0 18px 50px ${C.accent}66, 0 0 0 ${done ? 8 : 0}px ${C.accent}44`,
          opacity: cta,
          transform: `translateY(${(1 - cta) * 18}px) scale(${pressed ? 0.95 : 1})`,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
        }}
      >
        {adConfig.brand.cta}
        <svg width={portrait ? 30 : 24} height={portrait ? 30 : 24} viewBox="0 0 24 24" fill="none">
          <path d="M5 12h13M12.5 6.5 18 12l-5.5 5.5" stroke="#0C0D0E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div
        data-guard="cta-sub"
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: btnY + btnH + (portrait ? 34 : 26),
          textAlign: 'center',
          fontSize: portrait ? 32 : 26,
          color: C.textMuted,
          opacity: cta,
          whiteSpace: 'nowrap',
        }}
      >
        {adConfig.brand.url} <span style={{ color: C.successText }}>·</span> {adConfig.brand.trialLabel}
      </div>
      <Ripple x={tx} y={ty} age={frame - b.click} size={34} />
      <Cursor x={curX} y={curY} size={portrait ? 46 : 36} opacity={clamp01((frame - b.cursorIn) / 5)} press={frame >= b.click - 1 && frame <= b.click + 3 ? 1 : 0} />
    </AbsoluteFill>
  );
};
