import { interpolate } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { C, FONT, useEnter } from '../theme.ts';

/** PromptSurface mark (three rising bars) plus the Geist wordmark, with a build-in. */
export const Logo: React.FC<{ size: number; frame: number; animate?: boolean; showWordmark?: boolean }> = ({
  size,
  frame,
  animate = true,
  showWordmark = true,
}) => {
  const enter = useEnter();
  const bars = [0.46, 0.72, 1];
  const barW = size * 0.24;
  const gap = size * 0.12;
  const word = animate ? enter(frame - 8) : 1;
  return (
    <div data-guard="logo" style={{ display: 'flex', alignItems: 'center', gap: size * 0.34 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap, height: size }}>
        {bars.map((h, i) => {
          const p = animate ? enter(frame - i * 3) : 1;
          return (
            <div
              key={i}
              style={{
                width: barW,
                height: size * h * p,
                borderRadius: size * 0.07,
                background: `linear-gradient(180deg, ${C.successText}, ${C.success})`,
                opacity: interpolate(p, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
              }}
            />
          );
        })}
      </div>
      {showWordmark ? (
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 500,
            fontSize: size * 0.98,
            letterSpacing: '-0.035em',
            color: C.text,
            lineHeight: 1,
            whiteSpace: 'nowrap',
            opacity: word,
            transform: `translateX(${(1 - word) * -size * 0.25}px)`,
            clipPath: `inset(-20% ${(1 - word) * 100}% -20% 0)`,
          }}
        >
          {adConfig.brand.wordmark}
        </div>
      ) : null}
    </div>
  );
};
