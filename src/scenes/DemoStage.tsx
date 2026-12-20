import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from 'remotion';
import { adConfig, DEMO_SCENES } from '../ad.config.ts';
import { DemoClip } from '../components/DemoClip.tsx';
import { DeviceFrame } from '../components/DeviceFrame.tsx';
import { StepChip } from '../components/StepChip.tsx';
import { useEnter, useLayout, useTimeline } from '../theme.ts';

/**
 * One device (browser or phone) on screen for the whole product demo. Inside it each demo
 * scene plays its slice of a recorded clip; scenes cross over in `crossFrames` frames.
 * useCurrentFrame() is relative to the stage start.
 */
export const DemoStage: React.FC = () => {
  const frame = useCurrentFrame();
  const t = useTimeline();
  const { screen } = useLayout();
  const cross = adConfig.video.crossFrames;
  const stageFrom = t.sceneByKey.brand.from;
  const stageEnd = t.sceneByKey.close.from - stageFrom; // local frame where the close scene starts
  const abs = stageFrom + frame;
  const current = [...DEMO_SCENES].reverse().find((k) => abs >= t.sceneByKey[k].from) ?? 'brand';

  // Device comes toward the viewer at the start and drops back at the end.
  const enter = useEnter(0, 11)(frame);
  const exit = interpolate(frame, [stageEnd - 2, stageEnd + cross], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const scale = (1.08 - 0.08 * enter) * (1 - 0.1 * exit);
  const opacity = Math.min(enter, 1 - exit);

  return (
    <AbsoluteFill>
      {DEMO_SCENES.map((k, i) => {
        const s = t.sceneByKey[k];
        return (
          <Sequence key={k} name={`step-${k}`} from={s.from - stageFrom} durationInFrames={s.duration} layout="none">
            <StepChip n={i + 1} label={adConfig.scenes[k].step} />
          </Sequence>
        );
      })}
      <DeviceFrame
        url={adConfig.scenes[current].url}
        style={{ opacity, transform: `scale(${scale})`, filter: exit > 0 ? `blur(${exit * 6}px)` : undefined }}
      >
        {DEMO_SCENES.map((k) => {
          const s = t.sceneByKey[k];
          return (
            <Sequence key={k} name={k} from={s.from - stageFrom} durationInFrames={s.duration + cross} premountFor={20}>
              <CrossIn>
                <DemoClip plan={t.demo[k]} w={screen.w} h={screen.h} sceneFrom={s.from} />
              </CrossIn>
            </Sequence>
          );
        })}
      </DeviceFrame>
    </AbsoluteFill>
  );
};

/** Incoming scene settles from a slight zoom and blur over crossFrames. */
const CrossIn: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const p = useEnter(0, adConfig.video.crossFrames + 2)(frame);
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: p, transform: `scale(${1.04 - 0.04 * p})`, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined }}>
      {children}
    </div>
  );
};
