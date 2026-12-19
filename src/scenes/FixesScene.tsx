import { AbsoluteFill, interpolate } from 'remotion';
import { adConfig, type BadgeLevel } from '../ad.config.ts';
import { Background } from '../components/Background.tsx';
import { BrowserFrame } from '../components/BrowserFrame.tsx';
import { ClipView, useDefaultCamera, usePlayback } from '../components/ClipView.tsx';
import { C, FONT, useEnter, useLayout } from '../theme.ts';
import { useScene } from './hooks.ts';

const cfg = adConfig.scenes.fixes;

const BADGE: Record<BadgeLevel, { fg: string; bg: string; border: string }> = {
  high: { fg: '#F0CB86', bg: 'rgba(201,162,91,0.22)', border: 'rgba(224,189,122,0.65)' },
  medium: { fg: '#D8C29A', bg: 'rgba(201,162,91,0.10)', border: 'rgba(201,162,91,0.35)' },
  low: { fg: '#8FCBAA', bg: 'rgba(45,125,87,0.16)', border: 'rgba(91,181,138,0.40)' },
};

// 7. "Then get ranked fixes, not guesswork." Priority badges animate in.
export const FixesScene: React.FC = () => {
  const { frame, span, at } = useScene('fixes');
  const L = useLayout();
  const enter = useEnter();
  const cam = useDefaultCamera(cfg.clip);
  const { rate } = usePlayback(cfg.clip, span.duration);
  const push = enter(frame);
  const panelAt = Math.max(2, at(cfg.sentences[0], 0) + 4);
  const panelP = enter(frame - panelAt);
  const s = L.portrait ? 1.15 : 1;
  const panelW = L.portrait ? L.frame.w - 72 : 620;
  const frameBottom = L.frame.y + L.frame.barH + L.frame.contentH;
  const panelPos: React.CSSProperties = L.portrait
    ? { left: L.frame.x + 36, top: frameBottom - 36 - 360 * s }
    : { left: L.frame.x + L.frame.w - panelW + 80, top: L.frame.y + 250 };
  return (
    <AbsoluteFill>
      <Background />
      <BrowserFrame url={adConfig.clips[cfg.clip].url} style={{ transform: `scale(${1.02 - 0.02 * push})` }}>
        <ClipView clip={cfg.clip} w={L.frame.w} h={L.frame.contentH} camera={cam} rate={rate} />
      </BrowserFrame>
      <div
        data-guard="fixes-panel"
        style={{
          position: 'absolute',
          ...panelPos,
          width: panelW,
          padding: 28 * s,
          borderRadius: 20,
          background: 'rgba(19,21,23,0.94)',
          border: `1px solid ${C.border}`,
          boxShadow: `0 30px 80px rgba(0,0,0,0.6), 0 0 40px ${C.accent}33`,
          fontFamily: FONT,
          opacity: interpolate(panelP, [0, 0.5], [0, 1], { extrapolateRight: 'clamp' }),
          transform: `translateY(${(1 - panelP) * 30}px)`,
        }}
      >
        <div style={{ fontSize: 20 * s, fontWeight: 500, color: C.textMuted, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 18 * s }}>
          {cfg.title}
        </div>
        {cfg.badges.map((b, i) => {
          const p = enter(frame - panelAt - 5 - i * 6);
          const st = BADGE[b.level];
          return (
            <div
              key={b.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18 * s,
                padding: `${16 * s}px 0`,
                borderTop: i === 0 ? 'none' : `1px solid ${C.border}`,
                opacity: interpolate(p, [0, 0.4], [0, 1], { extrapolateRight: 'clamp' }),
                transform: `translateX(${(1 - p) * 24}px)`,
              }}
            >
              <span style={{ width: 26 * s, fontSize: 22 * s, color: C.textMuted, fontWeight: 400 }}>{i + 1}</span>
              <span
                style={{
                  minWidth: 104 * s,
                  textAlign: 'center',
                  fontSize: 19 * s,
                  fontWeight: 500,
                  color: st.fg,
                  background: st.bg,
                  border: `1px solid ${st.border}`,
                  borderRadius: 8,
                  padding: `${6 * s}px ${12 * s}px`,
                  transform: `scale(${0.7 + 0.3 * p})`,
                  whiteSpace: 'nowrap',
                }}
              >
                {cfg.badgeLabels[b.level]}
              </span>
              <span data-guard="badge-label" style={{ fontSize: 24 * s, color: C.text, fontWeight: 400, whiteSpace: 'nowrap', overflow: 'hidden' }}>
                {b.label}
              </span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
