import { AbsoluteFill } from 'remotion';
import { C } from '../theme.ts';

/** Graphite base with a faint top light and a soft accent bloom. */
export const Background: React.FC<{ bloom?: number }> = ({ bloom = 1 }) => (
  <AbsoluteFill style={{ backgroundColor: C.bg }}>
    <AbsoluteFill
      style={{
        background: `radial-gradient(120% 70% at 50% -10%, rgba(255,255,255,0.055), transparent 60%)`,
      }}
    />
    <AbsoluteFill
      style={{
        opacity: 0.55 * bloom,
        background: `radial-gradient(55% 45% at 50% 55%, ${C.accent}55, transparent 70%)`,
      }}
    />
    <AbsoluteFill style={{ background: 'radial-gradient(130% 100% at 50% 50%, transparent 55%, rgba(0,0,0,0.45))' }} />
  </AbsoluteFill>
);
