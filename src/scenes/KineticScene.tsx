import { AbsoluteFill, interpolate } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { Background } from '../components/Background.tsx';
import { C, FONT, useEnter, useLayout } from '../theme.ts';
import { useScene } from './hooks.ts';

const cfg = adConfig.scenes.kinetic;

// 3. "Every day, AI models decide who gets recommended." Bold kinetic type on dark.
export const KineticScene: React.FC = () => {
  const { frame, at } = useScene('kinetic');
  const L = useLayout();
  const enter = useEnter(0, 8);
  const sentence = cfg.sentences[0];
  const start = at(sentence, 0);
  const end = at(sentence, 1);
  const words = cfg.lines.flatMap((line, li) => line.split(' ').map((w) => ({ w, li })));
  const total = words.reduce((a, x) => a + x.w.length + 1, 0);
  let acc = 0;
  const timed = words.map((x) => {
    const f = start + Math.round(((end - start) * acc) / total) - 2;
    acc += x.w.length + 1;
    return { ...x, f };
  });
  const size = L.portrait ? 112 : 132;
  return (
    <AbsoluteFill>
      <Background bloom={0.5} />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: size * 0.06 }}>
          {cfg.lines.map((_, li) => (
            <div key={li} data-guard="kinetic-line" style={{ display: 'flex', gap: size * 0.26, whiteSpace: 'nowrap' }}>
              {timed
                .filter((x) => x.li === li)
                .map((x, i) => {
                  const p = enter(frame - x.f);
                  const accent = cfg.accentWords.includes(x.w);
                  return (
                    <span
                      key={i}
                      style={{
                        fontFamily: FONT,
                        fontWeight: 500,
                        fontSize: size,
                        lineHeight: 1.02,
                        letterSpacing: '-0.045em',
                        color: accent ? C.successText : C.text,
                        opacity: interpolate(p, [0, 0.6], [0, 1], { extrapolateRight: 'clamp' }),
                        transform: `translateY(${(1 - p) * size * 0.32}px)`,
                        display: 'inline-block',
                      }}
                    >
                      {x.w}
                    </span>
                  );
                })}
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
