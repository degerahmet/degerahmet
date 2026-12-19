import { AbsoluteFill, Easing, interpolate } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { Background } from '../components/Background.tsx';
import { BrowserFrame } from '../components/BrowserFrame.tsx';
import { ClipView, lerpCamera, useDefaultCamera, usePlayback } from '../components/ClipView.tsx';
import { HighlightBox, Tag } from '../components/Overlays.tsx';
import { C, useEnter, useLayout } from '../theme.ts';
import { useScene } from './hooks.ts';

const ask = adConfig.scenes.ask;
const comp = adConfig.scenes.competitor;

function useChatCamera() {
  const L = useLayout();
  const def = useDefaultCamera(ask.clip);
  const from = L.portrait ? { ...ask.pushFrom, cx: def.cx, cy: def.cy } : ask.pushFrom;
  return { from, to: ask.pushTo };
}

// 1. "Ask ChatGPT about your product." Slow push-in on the answer.
export const AskScene: React.FC = () => {
  const { frame, span, t } = useScene('ask');
  const L = useLayout();
  const enter = useEnter();
  const cam = useChatCamera();
  const total = span.duration + t.sceneByKey.competitor.duration;
  const { rate } = usePlayback(ask.clip, total);
  const p = interpolate(frame, [0, span.duration], [0, 1], { extrapolateRight: 'clamp', easing: Easing.bezier(0.33, 0, 0.2, 1) });
  const e = enter(frame);
  return (
    <AbsoluteFill>
      <Background />
      <BrowserFrame url={adConfig.clips[ask.clip].url} style={{ opacity: e, transform: `scale(${0.97 + 0.03 * e})` }}>
        <ClipView clip={ask.clip} w={L.frame.w} h={L.frame.contentH} camera={lerpCamera(cam.from, cam.to, p)} rate={rate} />
      </BrowserFrame>
    </AbsoluteFill>
  );
};

// 2. "It names your competitor. Not you." Glowing box on the competitor name, rest dimmed.
export const CompetitorScene: React.FC = () => {
  const { frame, span, t, at } = useScene('competitor');
  const L = useLayout();
  const enter = useEnter();
  const cam = useChatCamera();
  const askDur = t.sceneByKey.ask.duration;
  const { rate } = usePlayback(ask.clip, askDur + span.duration);
  const extra = interpolate(frame, [0, span.duration], [0, 0.05], { extrapolateRight: 'clamp' });
  const camera = { ...cam.to, zoom: cam.to.zoom + extra };
  const boxP = enter(frame - Math.max(0, at('names', 0.45)));
  const notYouP = enter(frame - at('notYou', 0));
  return (
    <AbsoluteFill>
      <Background />
      <BrowserFrame url={adConfig.clips[ask.clip].url}>
        <ClipView
          clip={ask.clip}
          w={L.frame.w}
          h={L.frame.contentH}
          camera={camera}
          rate={rate}
          trimBefore={Math.round(askDur * rate)}
          overlay={(map) => {
            const b = map(comp.highlight);
            return (
              <>
                <HighlightBox box={b} color={C.amber} progress={boxP} dim={comp.dimOpacity} />
                <Tag color={C.amber} style={{ left: b.left - 10, top: b.top - 66, opacity: boxP }}>
                  {comp.tag}
                </Tag>
                <Tag
                  color={C.textMuted}
                  dot={false}
                  style={{ left: b.left - 10, top: b.top + b.height + 26, opacity: notYouP, transform: `translateY(${(1 - notYouP) * 10}px)` }}
                >
                  {comp.notYouTag}
                </Tag>
              </>
            );
          }}
        />
      </BrowserFrame>
    </AbsoluteFill>
  );
};
