import { C, FONT, useLayout } from '../theme.ts';

/**
 * Browser window (16:9) or phone (9:16) with a soft shadow and an accent glow.
 * Children fill the screen area; `url` shows in the browser bar.
 */
export const DeviceFrame: React.FC<{ url: string; children: React.ReactNode; style?: React.CSSProperties; glow?: number }> = ({
  url,
  children,
  style,
  glow = 1,
}) => {
  const { device, screen, portrait, barH } = useLayout();
  return (
    <div data-guard="device-frame" style={{ position: 'absolute', left: device.x, top: device.y, width: device.w, height: device.h, ...style }}>
      <div
        style={{
          position: 'absolute',
          inset: portrait ? -110 : -90,
          borderRadius: 240,
          opacity: 0.72 * glow,
          background: `radial-gradient(50% 50% at 50% 55%, ${C.accent}AA, ${C.success}33 45%, transparent 72%)`,
          filter: 'blur(54px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: device.radius,
          overflow: 'hidden',
          background: portrait ? 'linear-gradient(160deg, #2A2E31, #17191B 40%, #202326)' : C.bgRaised,
          boxShadow: `0 0 0 1px ${portrait ? 'rgba(255,255,255,0.14)' : C.border}, 0 34px 90px rgba(0,0,0,0.6), 0 8px 24px rgba(0,0,0,0.35)`,
        }}
      >
        {portrait ? null : <BrowserBar url={url} w={device.w} h={barH} />}
        <div
          style={{
            position: 'absolute',
            left: screen.x,
            top: screen.y,
            width: screen.w,
            height: screen.h,
            borderRadius: screen.radius,
            overflow: 'hidden',
            background: '#0B0C0D',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

const BrowserBar: React.FC<{ url: string; w: number; h: number }> = ({ url, w, h }) => (
  <div
    style={{
      height: h,
      display: 'flex',
      alignItems: 'center',
      padding: '0 16px',
      gap: 8,
      borderBottom: `1px solid ${C.border}`,
      background: 'linear-gradient(#17191B, #131517)',
    }}
  >
    {[0, 1, 2].map((i) => (
      <div key={i} style={{ width: 11, height: 11, borderRadius: 6, background: '#2C2F33' }} />
    ))}
    <div style={{ flex: 1, display: 'flex', justifyContent: 'center', paddingRight: 52 }}>
      <div
        data-guard="url-pill"
        style={{
          maxWidth: w * 0.62,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          fontFamily: FONT,
          fontWeight: 400,
          fontSize: 15,
          color: C.textMuted,
          background: 'rgba(255,255,255,0.045)',
          border: `1px solid ${C.border}`,
          borderRadius: 8,
          padding: '3px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <svg width="11" height="12" viewBox="0 0 11 12" fill="none">
          <rect x="1" y="5" width="9" height="6.5" rx="1.5" fill={C.textMuted} />
          <path d="M3 5V3.6a2.5 2.5 0 0 1 5 0V5" stroke={C.textMuted} strokeWidth="1.3" />
        </svg>
        {url}
      </div>
    </div>
  </div>
);
