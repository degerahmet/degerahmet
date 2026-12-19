import { AbsoluteFill } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { Background } from '../components/Background.tsx';
import { BrowserFrame } from '../components/BrowserFrame.tsx';
import { ClipView, lerpCamera, useDefaultCamera, usePlayback } from '../components/ClipView.tsx';
import { HighlightBox, Tag } from '../components/Overlays.tsx';
import { C, useEnter, useLayout } from '../theme.ts';
import { useScene } from './hooks.ts';

const cfg = adConfig.scenes.agents;

// 6. "When AI agents hit your docs or your API, see exactly where they fail." Zoom on the failure.
export const AgentsScene: React.FC = () => {
  const { frame, span, at } = useScene('agents');
  const L = useLayout();
  const enter = useEnter();
  const zoomSpring = useEnter(0, 14);
  const def = useDefaultCamera(cfg.clip);
  const { rate } = usePlayback(cfg.clip, span.duration);
  const zoomAt = at(cfg.sentences[0], cfg.zoomAtShare) - 4;
  const z = zoomSpring(frame - zoomAt);
  const target = L.portrait ? cfg.portraitZoomTo : cfg.zoomTo;
  const rect = L.portrait ? cfg.portraitHighlight : cfg.highlight;
  const boxP = enter(frame - zoomAt - 8);
  const push = enter(frame);
  return (
    <AbsoluteFill>
      <Background />
      <BrowserFrame url={adConfig.clips[cfg.clip].url} style={{ transform: `scale(${1.02 - 0.02 * push})` }}>
        <ClipView
          clip={cfg.clip}
          w={L.frame.w}
          h={L.frame.contentH}
          camera={lerpCamera(def, target, z)}
          rate={rate}
          overlay={(map) => {
            const b = map(rect);
            return (
              <>
                <HighlightBox box={b} color={C.amber} progress={boxP} dim={0.45} pad={12} />
                <Tag color={C.amber} size={L.portrait ? 28 : 24} style={{ left: b.left - 12, top: b.top - (L.portrait ? 80 : 72), opacity: boxP }}>
                  {cfg.tag}
                </Tag>
              </>
            );
          }}
        />
      </BrowserFrame>
    </AbsoluteFill>
  );
};
