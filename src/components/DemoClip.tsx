import { Freeze, OffthreadVideo, staticFile, useCurrentFrame } from 'remotion';
import { clipFrameAt, type CameraKey, type DemoPlan } from '../timeline.ts';
import { C, FONT, easeInOut, clamp01, useTimeline } from '../theme.ts';
import { Cursor, Ripple } from './Cursor.tsx';

type Cam = { zoom: number; x: number; y: number };

/** Camera from the recorder's keyframes at a (fractional) clip frame. */
export function cameraAt(keys: CameraKey[], f: number): Cam {
  let cur: Cam = { zoom: 1, x: 0.5, y: 0.5 };
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    const t = easeInOut(clamp01((f - k.f) / Math.max(1, k.dur)));
    // `cur` is where the camera was when this move started (the previous move may still have been running).
    const start = i === 0 ? { zoom: 1, x: 0.5, y: 0.5 } : cameraAt(keys.slice(0, i), k.f);
    cur = { zoom: start.zoom + (k.zoom - start.zoom) * t, x: start.x + (k.x - start.x) * t, y: start.y + (k.y - start.y) * t };
  }
  return cur;
}

/**
 * Plays a recorded demo clip in a w x h screen: the clip is retimed by the plan's knots,
 * framed by the recorder's camera keyframes, and the cursor and presses are drawn on top.
 * `sceneFrom` is the scene's absolute start frame (useCurrentFrame is scene-local here).
 */
export const DemoClip: React.FC<{ plan: DemoPlan; w: number; h: number; sceneFrom: number; extraZoom?: number }> = ({
  plan,
  w,
  h,
  sceneFrom,
  extraZoom = 1,
}) => {
  const local = useCurrentFrame();
  const t = useTimeline();
  const meta = plan.meta;
  if (!meta) return <Placeholder file={`clips/${plan.clip}.mp4`} w={w} h={h} />;

  const last = (meta.frames ?? Math.round(meta.duration * t.fps)) - 1;
  const cf = clipFrameAt(plan.knots, local, last);
  const touch = meta.device === 'mobile';
  const raw = cameraAt(meta.camera, cf);
  // A phone screen is narrow: zooming in would cut lines of text, so mobile pushes in gently.
  const cam = touch ? { zoom: 1 + (raw.zoom - 1) * 0.35, x: raw.x, y: raw.y } : raw;
  const zoom = cam.zoom * extraZoom;
  const lw = w * zoom;
  const lh = h * zoom;
  const left = Math.min(0, Math.max(w - lw, w / 2 - cam.x * lw));
  const top = Math.min(0, Math.max(h - lh, h / 2 - cam.y * lh));
  const map = (x: number, y: number) => ({ x: left + x * lw, y: top + y * lh });

  // Cursor: interpolate between recorded frames for smooth motion at any playback rate.
  const i0 = Math.floor(cf);
  const a = meta.cursor[i0];
  const b = meta.cursor[Math.min(last, i0 + 1)] ?? a;
  const viewportW = touch ? 390 : 1440;
  const cssScale = (w / viewportW) * Math.pow(zoom, 0.6);
  const abs = sceneFrom + local;
  let cursor: React.ReactNode = null;
  if (a) {
    const fr = cf - i0;
    const bb = b ?? a;
    const p = map(a[0] + (bb[0] - a[0]) * fr, a[1] + (bb[1] - a[1]) * fr);
    const recent = plan.clicks.filter((c) => abs - c.frame >= -2 && abs - c.frame <= 5);
    const press = recent.length ? 1 - Math.abs(abs - recent[0].frame - 1) / 4 : 0;
    // Touch dots only show around taps, like a finger.
    const near = plan.clicks.reduce((d, c) => Math.min(d, Math.abs(abs - c.frame)), Infinity);
    const opacity = touch ? clamp01((14 - near) / 6) : 1;
    cursor = <Cursor x={p.x} y={p.y} size={(touch ? 34 : 26) * cssScale} press={Math.max(0, press)} touch={touch} opacity={opacity} />;
  }

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.bgRaised }}>
      <div style={{ position: 'absolute', left, top, width: lw, height: lh }}>
        <Freeze frame={Math.round(cf)}>
          <OffthreadVideo src={staticFile(`clips/${plan.clip}.mp4`)} muted style={{ width: '100%', height: '100%', display: 'block' }} />
        </Freeze>
      </div>
      {plan.clicks.map((c, k) => {
        const p = map(c.x, c.y);
        return <Ripple key={k} x={p.x} y={p.y} age={abs - c.frame} size={22 * cssScale} />;
      })}
      {cursor}
    </div>
  );
};

/** Stand-in for a missing clip: names the file so it can be recorded or dropped in later. */
const Placeholder: React.FC<{ file: string; w: number; h: number }> = ({ file, w, h }) => {
  const u = Math.min(w / 1312, h / 820) * (w < h ? 1.6 : 1);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: `repeating-linear-gradient(135deg, #141618 0 ${22 * u}px, #16181B ${22 * u}px ${44 * u}px)`,
        fontFamily: FONT,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        data-guard="placeholder"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10 * u,
          padding: `${22 * u}px ${30 * u}px`,
          borderRadius: 16 * u,
          border: `${2 * u}px dashed rgba(255,255,255,0.16)`,
          background: 'rgba(12,13,14,0.82)',
          maxWidth: w - 40,
          overflow: 'hidden',
        }}
      >
        <div style={{ fontSize: 28 * u, fontWeight: 500, color: C.text, whiteSpace: 'nowrap' }}>{file.split('/').pop()}</div>
        <div style={{ fontSize: 18 * u, fontWeight: 400, color: C.textMuted, whiteSpace: 'nowrap' }}>Placeholder: record it with scripts/record-demo.mjs</div>
      </div>
    </div>
  );
};
