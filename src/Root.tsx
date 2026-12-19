import { loadFont } from '@remotion/fonts';
import { Composition, staticFile } from 'remotion';
import { adConfig } from './ad.config.ts';
import manifest from './generated/manifest.json';
import { PromptSurfaceAd } from './PromptSurfaceAd.tsx';
import { buildTimeline, type Manifest } from './timeline.ts';

loadFont({ family: 'Geist', url: staticFile('fonts/Geist-Regular.woff2'), weight: '400' });
loadFont({ family: 'Geist', url: staticFile('fonts/Geist-Medium.woff2'), weight: '500' });

const timeline = buildTimeline(manifest as unknown as Manifest);
const { fps, landscape, portrait } = adConfig.video;

export const Root: React.FC = () => (
  <>
    <Composition
      id="PromptSurfaceAd16x9"
      component={PromptSurfaceAd}
      durationInFrames={timeline.totalFrames}
      fps={fps}
      width={landscape.width}
      height={landscape.height}
      defaultProps={{ timeline }}
    />
    {/* 9:16 variant: same scenes, layout adapts via useLayout() */}
    <Composition
      id="PromptSurfaceAd9x16"
      component={PromptSurfaceAd}
      durationInFrames={timeline.totalFrames}
      fps={fps}
      width={portrait.width}
      height={portrait.height}
      defaultProps={{ timeline }}
    />
  </>
);
