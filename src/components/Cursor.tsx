import { interpolate } from 'remotion';
import { C } from '../theme.ts';

/** Pointer arrow (desktop) or touch dot (mobile), with a press dip. `size` is the arrow height. */
export const Cursor: React.FC<{ x: number; y: number; size: number; press?: number; touch?: boolean; opacity?: number }> = ({
  x,
  y,
  size,
  press = 0,
  touch = false,
  opacity = 1,
}) => {
  const s = 1 - 0.16 * press;
  if (touch) {
    const r = size * 0.78;
    return (
      <div
        style={{
          position: 'absolute',
          left: x - r,
          top: y - r,
          width: r * 2,
          height: r * 2,
          borderRadius: r,
          opacity,
          transform: `scale(${s})`,
          background: 'rgba(255,255,255,0.28)',
          border: `${Math.max(2, size * 0.06)}px solid rgba(255,255,255,0.75)`,
          boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
        }}
      />
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ position: 'absolute', left: x - size * 0.2, top: y - size * 0.1, opacity, transform: `scale(${s})`, transformOrigin: '20% 10%', overflow: 'visible', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.45))' }}
    >
      <path d="M4.8 2.4 L19.2 13.6 L12.4 14.6 L9.0 21.2 Z" fill="#FFFFFF" stroke="#0C0D0E" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
};

/** Expanding ring where a press happened. `age` counts frames since the press. */
export const Ripple: React.FC<{ x: number; y: number; age: number; size: number }> = ({ x, y, age, size }) => {
  if (age < 0 || age > 16) return null;
  const p = interpolate(age, [0, 16], [0, 1], { extrapolateRight: 'clamp' });
  const r = size * (0.4 + 1.5 * (1 - Math.pow(1 - p, 3)));
  return (
    <div
      style={{
        position: 'absolute',
        left: x - r,
        top: y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: r,
        border: `${Math.max(2, size * 0.09)}px solid ${C.successText}`,
        background: `${C.successText}22`,
        opacity: 1 - p,
      }}
    />
  );
};
