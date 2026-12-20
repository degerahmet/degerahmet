import { useLayoutEffect, useState } from 'react';
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  getRemotionEnvironment,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { adConfig } from './ad.config.ts';
import { allClicks, allWhooshes } from './beats.ts';
import { Background } from './components/Background.tsx';
import { Captions } from './components/Captions.tsx';
import { CloseScene } from './scenes/CloseScene.tsx';
import { DemoStage } from './scenes/DemoStage.tsx';
import { HookScene } from './scenes/HookScene.tsx';
import { C, TimelineContext } from './theme.ts';
import type { Timeline } from './timeline.ts';

export type AdProps = { timeline: Timeline };

export const PromptSurfaceAd: React.FC<AdProps> = ({ timeline: t }) => {
  const cross = adConfig.video.crossFrames;
  const s = t.sceneByKey;
  const a = adConfig.audio;
  return (
    <TimelineContext.Provider value={t}>
      <AbsoluteFill data-ad-root style={{ backgroundColor: C.bg }}>
        <Background />
        <Sequence name="hook" from={0} durationInFrames={s.brand.from + cross}>
          <HookScene />
        </Sequence>
        <Sequence name="demo" from={s.brand.from} durationInFrames={s.close.from - s.brand.from + cross + 2} premountFor={30}>
          <DemoStage />
        </Sequence>
        <Sequence name="close" from={s.close.from} durationInFrames={t.totalFrames - s.close.from}>
          <CloseScene />
        </Sequence>
        <Captions />

        {/* Voice-over: each sentence is cut from the narration file and placed at its `at` time. */}
        {t.hasNarration
          ? Object.values(t.sentences).map((sen) =>
              sen.file ? (
                <Sequence key={sen.id} name={`vo-${sen.id}`} from={sen.audioFrom} layout="none">
                  <Audio
                    src={staticFile(a.narration)}
                    trimBefore={Math.round(sen.file.start * t.fps)}
                    trimAfter={Math.round(sen.file.end * t.fps)}
                    volume={a.narrationVolume}
                  />
                </Sequence>
              ) : null,
            )
          : null}
        {t.audio.music ? <Music timeline={t} /> : null}
        {t.audio.click
          ? allClicks(t).map((f, i) => (
              <Sequence key={`c${i}`} name="click" from={f} durationInFrames={6} layout="none">
                <Audio src={staticFile(a.clickSound)} volume={a.clickVolume} />
              </Sequence>
            ))
          : null}
        {t.audio.whoosh
          ? allWhooshes(t).map((f, i) => (
              <Sequence key={`w${i}`} name="whoosh" from={f} durationInFrames={16} layout="none">
                <Audio src={staticFile(a.whooshSound)} volume={a.whooshVolume} />
              </Sequence>
            ))
          : null}
        <LayoutGuard />
      </AbsoluteFill>
    </TimelineContext.Provider>
  );
};

/** Music bed, ducked while the narrator speaks. */
const Music: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const a = adConfig.audio;
  const fade = a.duckFadeFrames;
  const volume = (f: number) => {
    let d = Infinity;
    for (const s of timeline.speech) {
      if (f >= s.from - 3 && f <= s.to + 3) { d = 0; break; }
      d = Math.min(d, f < s.from ? s.from - 3 - f : f - s.to - 3);
    }
    const duck = interpolate(d, [0, fade], [1, 0], { extrapolateRight: 'clamp' });
    const base = a.musicVolume + (a.musicDuckedVolume - a.musicVolume) * duck;
    const fadeIn = interpolate(f, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
    const outFrames = a.musicFadeOutSeconds * timeline.fps;
    const fadeOut = interpolate(f, [timeline.totalFrames - outFrames, timeline.totalFrames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return base * fadeIn * fadeOut;
  };
  return <Audio src={staticFile(a.music)} loop volume={volume} />;
};

/**
 * While rendering, checks every element marked data-guard: text must not overflow its box
 * and elements must stay inside the canvas. Problems are logged as "[guard]" console warnings,
 * which scripts/preview-stills.mjs collects and turns into a failing report.
 */
const LayoutGuard: React.FC = () => {
  const frame = useCurrentFrame();
  const [handle] = useState(() => (getRemotionEnvironment().isRendering ? delayRender('layout guard') : null));
  useLayoutEffect(() => {
    if (!getRemotionEnvironment().isRendering) return;
    const h = handle ?? delayRender('layout guard');
    let tries = 0;
    const check = () => {
      const root = document.querySelector<HTMLElement>('[data-ad-root]');
      // Remotion sizes and positions the canvas a moment after mount: wait for it.
      if (root && root.offsetWidth === 0 && tries++ < 120) {
        requestAnimationFrame(check);
        return;
      }
      if (!root || root.offsetWidth === 0) {
        console.warn(`[guard] frame ${frame}: canvas never got a size, layout not checked`);
        continueRender(h);
        return;
      }
      const R = root.getBoundingClientRect();
      const k = R.width / root.offsetWidth || 1; // render scale
      const W = root.offsetWidth;
      const H = root.offsetHeight;
      root.querySelectorAll<HTMLElement>('[data-guard]').forEach((el) => {
        const name = el.dataset.guard;
        // Deliberate fly-through moments (the hook zooming into the demo) are not checked.
        if (el.closest('[data-guard-off]')) return;
        if (getComputedStyle(el).opacity === '0' || el.offsetParent === null) return;
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) return;
        const r = { left: (b.left - R.left) / k, top: (b.top - R.top) / k, right: (b.right - R.left) / k, bottom: (b.bottom - R.top) / k };
        const cs = getComputedStyle(el);
        const clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
        const dx = Math.max(0, el.scrollWidth - el.clientWidth);
        const dy = Math.max(0, el.scrollHeight - el.clientHeight);
        // Clipping boxes (captions, url pill, labels): content must fit or it is cut off.
        if (clips && (dx > 1 || dy > 1)) {
          console.warn(`[guard] frame ${frame}: ${name} text is cut off ("${el.innerText.slice(0, 40)}" ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight})`);
        }
        // Everything (including visible overflow, except the frame's deliberate glow) stays on canvas.
        const ex = clips || name === 'device-frame' ? 0 : dx;
        const ey = clips || name === 'device-frame' ? 0 : dy;
        const tol = 2;
        if (r.left < -tol || r.top < -tol || r.right + ex > W + tol || r.bottom + ey > H + tol) {
          console.warn(`[guard] frame ${frame}: ${name} leaves the canvas (x ${Math.round(r.left)}..${Math.round(r.right + ex)}, y ${Math.round(r.top)}..${Math.round(r.bottom + ey)})`);
        }
      });
      continueRender(h);
    };
    document.fonts.ready.then(() => requestAnimationFrame(check));
  }, [frame, handle]);
  return null;
};
