import { AbsoluteFill, interpolate } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { Background } from '../components/Background.tsx';
import { BrowserFrame } from '../components/BrowserFrame.tsx';
import { ClipView, useDefaultCamera, usePlayback } from '../components/ClipView.tsx';
import { Tag } from '../components/Overlays.tsx';
import { C, useEnter, useLayout } from '../theme.ts';
import { useScene } from './hooks.ts';

const cfg = adConfig.scenes.cite;

// 5. "Who they cite. Which competitors they pick. Which pages they link." One callout per phrase.
export const CiteScene: React.FC = () => {
  const { frame, span, at } = useScene('cite');
  const L = useLayout();
  const enter = useEnter();
  const cam = useDefaultCamera(cfg.clip);
  const { rate } = usePlayback(cfg.clip, span.duration);
  const push = enter(frame);
  const camera = { ...cam, zoom: cam.zoom * interpolate(frame, [0, span.duration], [1, 1.05], { extrapolateRight: 'clamp' }) };
  const starts = cfg.callouts.map((c) => at(c.sentence, 0));
  const active = starts.reduce((a, s, i) => (frame >= s ? i : a), -1);
  const size = L.portrait ? 32 : 28;
  const rowH = size * 2.9;
  const frameRight = L.frame.x + L.frame.w;
  const frameBottom = L.frame.y + L.frame.barH + L.frame.contentH;
  return (
    <AbsoluteFill>
      <Background />
      <BrowserFrame url={adConfig.clips[cfg.clip].url} style={{ transform: `scale(${1.02 - 0.02 * push})` }}>
        <ClipView clip={cfg.clip} w={L.frame.w} h={L.frame.contentH} camera={camera} rate={rate} />
      </BrowserFrame>
      {cfg.callouts.map((c, i) => {
        const p = enter(frame - starts[i]);
        if (p <= 0) return null;
        const isActive = i === active;
        const pos: React.CSSProperties = L.portrait
          ? { left: L.frame.x + 36, top: frameBottom - 40 - (cfg.callouts.length - i) * rowH }
          : { right: L.W - frameRight - 70, top: L.frame.y + 150 + i * rowH };
        return (
          <Tag
            key={c.label}
            color={isActive ? C.successText : C.textMuted}
            size={size}
            index={`0${i + 1}`}
            style={{
              ...pos,
              opacity: interpolate(p, [0, 0.5], [0, 1], { extrapolateRight: 'clamp' }) * (isActive ? 1 : 0.78),
              transform: `translateX(${(1 - p) * (L.portrait ? -30 : 30)}px)`,
              borderColor: isActive ? `${C.successText}AA` : C.border,
            }}
          >
            {c.label}
          </Tag>
        );
      })}
    </AbsoluteFill>
  );
};
