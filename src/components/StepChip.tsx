import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, useEnter, useLayout } from '../theme.ts';

/** "01  Add your brand" label above the device; slides in when the step changes, out at the end of its Sequence. */
export const StepChip: React.FC<{ n: number; label: string }> = ({ n, label }) => {
  const frame = useCurrentFrame();
  const exitAt = useVideoConfig().durationInFrames;
  const { chipY, portrait, device, W } = useLayout();
  const enter = useEnter(0, 9)(frame);
  const exit = interpolate(frame, [exitAt - 6, exitAt], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const size = portrait ? 34 : 22;
  return (
    <div
      style={{
        position: 'absolute',
        top: chipY,
        left: portrait ? 0 : device.x,
        width: portrait ? W : undefined,
        display: 'flex',
        justifyContent: portrait ? 'center' : 'flex-start',
        opacity: enter * (1 - exit),
        transform: `translateY(${(1 - enter) * 14 - exit * 10}px)`,
      }}
    >
      <div
        data-guard="step-chip"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: size * 0.55,
          fontFamily: FONT,
          fontSize: size,
          fontWeight: 500,
          color: C.text,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          maxWidth: W - 80,
          padding: `${size * 0.32}px ${size * 0.7}px ${size * 0.32}px ${size * 0.32}px`,
          borderRadius: 999,
          background: 'rgba(22,25,27,0.85)',
          border: `1px solid ${C.border}`,
        }}
      >
        <span
          style={{
            fontSize: size * 0.78,
            color: C.successText,
            background: `${C.accent}55`,
            border: `1px solid ${C.accent}`,
            borderRadius: 999,
            padding: `${size * 0.12}px ${size * 0.45}px`,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {String(n).padStart(2, '0')}
        </span>
        {label}
      </div>
    </div>
  );
};
