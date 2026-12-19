import { interpolate } from 'remotion';
import { C, FONT } from '../theme.ts';

type Box = { left: number; top: number; width: number; height: number };

/** Glowing outline around a region; optionally dims everything else. */
export const HighlightBox: React.FC<{ box: Box; color: string; progress: number; dim?: number; pad?: number }> = ({
  box,
  color,
  progress,
  dim = 0,
  pad = 10,
}) => {
  const s = interpolate(progress, [0, 1], [1.06, 1]);
  return (
    <div
      style={{
        position: 'absolute',
        left: box.left - pad,
        top: box.top - pad,
        width: box.width + pad * 2,
        height: box.height + pad * 2,
        borderRadius: 12,
        border: `2px solid ${color}`,
        opacity: progress,
        transform: `scale(${s})`,
        boxShadow: `0 0 0 9999px rgba(10,11,12,${dim * progress}), 0 0 28px ${color}88, inset 0 0 18px ${color}33`,
      }}
    />
  );
};

/** Small label chip used for tags and callouts. */
export const Tag: React.FC<{
  children: React.ReactNode;
  color: string;
  size?: number;
  style?: React.CSSProperties;
  index?: string;
  dot?: boolean;
}> = ({ children, color, size = 22, style, index, dot = true }) => (
  <div
    data-guard="tag"
    style={{
      position: 'absolute',
      display: 'flex',
      alignItems: 'center',
      gap: size * 0.5,
      whiteSpace: 'nowrap',
      fontFamily: FONT,
      fontWeight: 500,
      fontSize: size,
      lineHeight: 1,
      color: C.text,
      padding: `${size * 0.5}px ${size * 0.75}px`,
      borderRadius: size * 0.55,
      background: 'rgba(18,20,22,0.92)',
      border: `1px solid ${color}88`,
      boxShadow: `0 10px 30px rgba(0,0,0,0.45), 0 0 22px ${color}33`,
      ...style,
    }}
  >
    {index ? <span style={{ color: C.textMuted, fontWeight: 400 }}>{index}</span> : null}
    {dot ? <span style={{ width: size * 0.42, height: size * 0.42, borderRadius: 99, background: color, boxShadow: `0 0 10px ${color}` }} /> : null}
    {children}
  </div>
);
