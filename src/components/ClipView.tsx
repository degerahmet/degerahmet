import { OffthreadVideo, staticFile } from 'remotion';
import { adConfig, type Camera, type ClipKey, type Rect } from '../ad.config.ts';
import { C, FONT, useLayout, useTimeline } from '../theme.ts';

export type RectMapper = (r: Rect) => { left: number; top: number; width: number; height: number };

export function clipAspect(info: { width?: number | null; height?: number | null } | undefined) {
  return info?.width && info?.height ? info.width / info.height : 1.6;
}

/** Camera that frames the clip by default: centred in 16:9, on portraitFocus in 9:16. */
export function useDefaultCamera(clip: ClipKey): Camera {
  const { portrait } = useLayout();
  const f = adConfig.clips[clip].portraitFocus;
  return portrait ? { zoom: 1, cx: f.x, cy: f.y } : { zoom: 1, cx: 0.5, cy: 0.5 };
}

export const lerpCamera = (a: Camera, b: Camera, t: number): Camera => ({
  zoom: a.zoom + (b.zoom - a.zoom) * t,
  cx: a.cx + (b.cx - a.cx) * t,
  cy: a.cy + (b.cy - a.cy) * t,
});

/** Playback rate so a clip covers `frames` without running out (never faster than 1x). */
export function usePlayback(clip: ClipKey, frames: number, trimBeforeSeconds = 0) {
  const t = useTimeline();
  const info = t.clips[clip];
  if (!info?.exists || !info.duration) return { rate: 1, trimBefore: 0 };
  const available = Math.max(0.5, info.duration - trimBeforeSeconds - 0.1);
  const needed = frames / t.fps;
  return { rate: Math.min(1, available / needed), trimBefore: Math.round(trimBeforeSeconds * t.fps) };
}

/**
 * Shows a screen clip cover-fitted into a w x h box with a camera (zoom around a clip point).
 * `overlay` receives a mapper from clip-normalised rects to box pixels, so highlight boxes
 * track the footage exactly while their text stays crisp.
 */
export const ClipView: React.FC<{
  clip: ClipKey;
  w: number;
  h: number;
  camera: Camera;
  rate?: number;
  trimBefore?: number;
  overlay?: (map: RectMapper) => React.ReactNode;
}> = ({ clip, w, h, camera, rate = 1, trimBefore = 0, overlay }) => {
  const t = useTimeline();
  const info = t.clips[clip];
  const aspect = clipAspect(info);
  const baseW = Math.max(w, h * aspect);
  const baseH = baseW / aspect;
  const lw = baseW * camera.zoom;
  const lh = baseH * camera.zoom;
  const left = Math.min(0, Math.max(w - lw, w / 2 - camera.cx * lw));
  const top = Math.min(0, Math.max(h - lh, h / 2 - camera.cy * lh));
  const map: RectMapper = (r) => ({ left: left + r.x * lw, top: top + r.y * lh, width: r.w * lw, height: r.h * lh });
  const file = adConfig.clips[clip].file;

  return (
    <div style={{ position: 'absolute', inset: 0, width: w, height: h, overflow: 'hidden', background: C.bgRaised }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: baseW,
          height: baseH,
          transformOrigin: '0 0',
          transform: `translate(${left}px, ${top}px) scale(${camera.zoom})`,
        }}
      >
        {info?.exists ? (
          <OffthreadVideo
            src={staticFile(file)}
            muted
            playbackRate={rate}
            trimBefore={trimBefore || undefined}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        ) : (
          <Placeholder file={file} w={baseW} h={baseH} />
        )}
      </div>
      {overlay ? overlay(map) : null}
    </div>
  );
};

/** Stand-in for a missing clip: names the file so it can be dropped in later. */
const Placeholder: React.FC<{ file: string; w: number; h: number }> = ({ file, w, h }) => {
  const u = w / 1360;
  const name = file.split('/').pop();
  return (
    <div
      style={{
        width: w,
        height: h,
        position: 'relative',
        background: `repeating-linear-gradient(135deg, #141618 0 ${22 * u}px, #16181B ${22 * u}px ${44 * u}px)`,
        fontFamily: FONT,
      }}
    >
      {/* skeleton of a chat answer so push-ins and highlight boxes have something to frame */}
      <div style={{ position: 'absolute', left: '22%', top: '16%', width: '56%' }}>
        <div style={{ marginLeft: 'auto', width: '46%', height: 44 * u, borderRadius: 22 * u, background: '#23272B' }} />
        {[0.92, 0.84, 0.88, 0.6, 0.9, 0.72].map((len, i) => (
          <div key={i} style={{ marginTop: (i === 0 ? 56 : 22) * u, width: `${len * 100}%`, height: 16 * u, borderRadius: 8 * u, background: '#202326' }} />
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: '12%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10 * u,
          padding: `${22 * u}px ${36 * u}px`,
          borderRadius: 16 * u,
          border: `${2 * u}px dashed rgba(255,255,255,0.16)`,
          background: 'rgba(12,13,14,0.82)',
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{ fontSize: 30 * u, fontWeight: 500, color: C.text }}>{name}</div>
        <div style={{ fontSize: 20 * u, fontWeight: 400, color: C.textMuted }}>Placeholder: drop the file in public/clips/</div>
      </div>
    </div>
  );
};
