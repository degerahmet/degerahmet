import { C, FONT, useLayout } from '../theme.ts';

/** Rounded browser window with a soft shadow and a gradient glow behind it. */
export const BrowserFrame: React.FC<{
  url: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  glow?: number;
}> = ({ url, children, style, glow = 1 }) => {
  const { frame, portrait } = useLayout();
  const radius = portrait ? 22 : 16;
  return (
    <div
      data-guard="browser-frame"
      style={{
        position: 'absolute',
        left: frame.x,
        top: frame.y,
        width: frame.w,
        height: frame.barH + frame.contentH,
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: -90,
          borderRadius: 200,
          opacity: 0.7 * glow,
          background: `radial-gradient(50% 50% at 50% 55%, ${C.accent}AA, ${C.success}33 45%, transparent 72%)`,
          filter: 'blur(50px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: radius,
          overflow: 'hidden',
          background: C.bgRaised,
          boxShadow: `0 0 0 1px ${C.border}, 0 30px 80px rgba(0,0,0,0.55), 0 8px 24px rgba(0,0,0,0.35)`,
        }}
      >
        <div
          style={{
            height: frame.barH,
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
                maxWidth: frame.w * 0.62,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'clip',
                fontFamily: FONT,
                fontWeight: 400,
                fontSize: portrait ? 17 : 15,
                color: C.textMuted,
                background: 'rgba(255,255,255,0.045)',
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: '4px 14px',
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
        <div style={{ position: 'relative', width: frame.w, height: frame.contentH, overflow: 'hidden' }}>{children}</div>
      </div>
    </div>
  );
};
