import { AbsoluteFill, interpolate } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { Background } from '../components/Background.tsx';
import { BrowserFrame } from '../components/BrowserFrame.tsx';
import { ClipView, useDefaultCamera, usePlayback } from '../components/ClipView.tsx';
import { Logo } from '../components/Logo.tsx';
import { useEnter, useLayout } from '../theme.ts';
import { useScene } from './hooks.ts';

const cfg = adConfig.scenes.reveal;

// 4. "PromptSurface shows what they actually say about your brand." Logo, then dashboard.
export const RevealScene: React.FC = () => {
  const { frame, span, at, t } = useScene('reveal');
  const L = useLayout();
  const enter = useEnter();
  const swap = Math.max(10, at(cfg.sentences[0], cfg.logoShare));
  const out = enter(frame - swap);
  const inP = enter(frame - swap - 2);
  const cam = useDefaultCamera(cfg.clip);
  const { rate } = usePlayback(cfg.clip, span.duration - swap);
  const bob = Math.sin((frame / t.fps) * Math.PI * 0.5) * 4;
  return (
    <AbsoluteFill>
      <Background />
      {out < 1 ? (
        <AbsoluteFill
          style={{ justifyContent: 'center', alignItems: 'center', opacity: 1 - out, transform: `scale(${1 - 0.05 * out})` }}
        >
          <Logo size={L.portrait ? 92 : 104} frame={frame} />
        </AbsoluteFill>
      ) : null}
      {frame >= swap ? (
        <BrowserFrame
          url={adConfig.clips[cfg.clip].url}
          style={{
            opacity: interpolate(inP, [0, 0.5], [0, 1], { extrapolateRight: 'clamp' }),
            transform: `translateY(${(1 - inP) * 70 + bob}px) scale(${0.96 + 0.04 * inP})`,
          }}
        >
          <ClipView clip={cfg.clip} w={L.frame.w} h={L.frame.contentH} camera={cam} rate={rate} />
        </BrowserFrame>
      ) : null}
    </AbsoluteFill>
  );
};
