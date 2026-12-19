import { AbsoluteFill, interpolate } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { Background } from '../components/Background.tsx';
import { BrowserFrame } from '../components/BrowserFrame.tsx';
import { ClipView, useDefaultCamera, usePlayback } from '../components/ClipView.tsx';
import { Logo } from '../components/Logo.tsx';
import { C, FONT, useEnter, useLayout } from '../theme.ts';
import { useScene } from './hooks.ts';

const cfg = adConfig.scenes.close;

// 8. "Less guessing. More evidence. PromptSurface. Try it free for 14 days." Hero, then end card.
export const CloseScene: React.FC = () => {
  const { frame, at } = useScene('close');
  const L = useLayout();
  const enter = useEnter();
  const endAt = Math.max(6, at(cfg.endCardAt, 0) - 3);
  const def = useDefaultCamera(cfg.clip);
  const { rate } = usePlayback(cfg.clip, endAt);
  const push = enter(frame);
  const camera = { ...def, zoom: def.zoom * interpolate(frame, [0, endAt], [1, 1.08], { extrapolateRight: 'clamp' }) };

  if (frame < endAt) {
    return (
      <AbsoluteFill>
        <Background />
        <BrowserFrame url={adConfig.clips[cfg.clip].url} style={{ transform: `scale(${1.02 - 0.02 * push})` }}>
          <ClipView clip={cfg.clip} w={L.frame.w} h={L.frame.contentH} camera={camera} rate={rate} />
        </BrowserFrame>
      </AbsoluteFill>
    );
  }

  const f = frame - endAt;
  const urlP = enter(f - 10);
  const pillP = enter(f - 16);
  const trialAt = at('trial', 0) - endAt;
  const pulse = enter(f - trialAt);
  const pulseScale = 1 + 0.05 * Math.sin(Math.min(1, pulse) * Math.PI);
  const logoSize = L.portrait ? 96 : 112;
  return (
    <AbsoluteFill>
      <Background bloom={1.3} />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: L.portrait ? 54 : 46, paddingBottom: L.portrait ? 160 : 70 }}>
        <Logo size={logoSize} frame={f} />
        <div
          data-guard="end-url"
          style={{
            fontFamily: FONT,
            fontWeight: 400,
            fontSize: L.portrait ? 46 : 42,
            letterSpacing: '-0.01em',
            color: C.textMuted,
            whiteSpace: 'nowrap',
            opacity: urlP,
            transform: `translateY(${(1 - urlP) * 14}px)`,
          }}
        >
          {adConfig.brand.url}
        </div>
        <div
          data-guard="end-pill"
          style={{
            fontFamily: FONT,
            fontWeight: 500,
            fontSize: L.portrait ? 40 : 34,
            color: '#F4FBF8',
            whiteSpace: 'nowrap',
            padding: L.portrait ? '20px 40px' : '16px 34px',
            borderRadius: 999,
            background: `linear-gradient(180deg, ${C.success}, ${C.accent})`,
            border: '1px solid rgba(255,255,255,0.14)',
            boxShadow: `0 12px 40px ${C.accent}88, 0 0 ${30 + 30 * pulse}px ${C.success}${pulse > 0 ? '66' : '22'}`,
            opacity: interpolate(pillP, [0, 0.5], [0, 1], { extrapolateRight: 'clamp' }),
            transform: `translateY(${(1 - pillP) * 18}px) scale(${pulseScale})`,
          }}
        >
          {adConfig.brand.trialLabel}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
