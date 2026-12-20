import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { adConfig } from '../ad.config.ts';
import { hookBeats } from '../beats.ts';
import { Cursor, Ripple } from '../components/Cursor.tsx';
import { C, FONT, clamp01, easeInOut, useEnter, useLayout, useTimeline } from '../theme.ts';

/**
 * "Your buyers ask ChatGPT what to use. Does it mention you? Let's find out."
 * A generic AI prompt box types a buyer's question and sends it; an answer streams in;
 * the big line asks whether you are in it; then everything zooms through into the demo.
 */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame(); // scene starts at 0, so this is absolute
  const t = useTimeline();
  const { W, H, portrait } = useLayout();
  const cfg = adConfig.scenes.hook;
  const b = hookBeats(t);
  const enter = useEnter();

  const boxW = portrait ? 920 : 1040;
  const boxH = portrait ? 110 : 88;
  const font = portrait ? 36 : 31;
  const cx = W / 2;
  const cy = H / 2 - (portrait ? 60 : 30);

  // Typing and send.
  const typed = Math.round(interpolate(frame, [b.typeFrom, b.typeTo], [0, cfg.prompt.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const sent = frame >= b.send;
  const lift = enter(frame - b.send - 2);
  const boxY = cy - boxH / 2 - lift * (portrait ? 330 : 190);

  // Answer card streams in after the send.
  const cardIn = enter(frame - b.send - 4);
  const cardY = boxY + boxH + 28;
  const cardH = portrait ? 520 : 300;
  const lines = portrait ? [0.92, 0.8, 0.88, 0.62, 0.9, 0.74, 0.84, 0.5] : [0.94, 0.86, 0.9, 0.7, 0.82];

  // "Does it mention you?"
  const m = b.mention;
  const pieces = cfg.question;
  let wi = 0;
  const pieceFrames = pieces.map((p) => {
    const w = m.words[Math.min(wi, m.words.length - 1)];
    wi += p.split(/\s+/).length;
    return w.from - 2;
  });
  const headIn = clamp01((frame - pieceFrames[0] + 4) / 8);
  const dim = headIn;
  const chipIn = enter(frame - (m.words[m.words.length - 1].to + 2));

  // Zoom through into the demo.
  const exit = easeInOut(clamp01((frame - b.exit) / 14));

  // Cursor glides to the send button.
  const sendX = cx + boxW / 2 - boxH / 2;
  const sendY = cy;
  const path = easeInOut(clamp01((frame - b.cursorIn) / Math.max(1, b.send - 2 - b.cursorIn)));
  const curX = W * 0.8 + (sendX - W * 0.8) * path;
  const curY = H * 0.86 + (sendY - H * 0.86) * path - Math.sin(Math.PI * path) * 50;
  const cursorOpacity = clamp01((frame - b.cursorIn) / 5) * (1 - clamp01((frame - b.send - 10) / 6));

  const headSize = portrait ? 112 : 104;
  const caret = frame >= b.typeFrom && !sent && Math.floor(frame / 8) % 2 === 0;

  return (
    <AbsoluteFill data-guard-off={exit > 0 ? '' : undefined} style={{ fontFamily: FONT, transform: `scale(${1 + exit * 0.9})`, opacity: 1 - exit, filter: exit ? `blur(${exit * 10}px)` : undefined }}>
      {/* engines */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: boxY - (portrait ? 92 : 74),
          display: 'flex',
          justifyContent: 'center',
          gap: 14,
          opacity: (1 - dim * 0.7) * enter(frame - 2),
        }}
      >
        {cfg.engines.map((e, i) => {
          const p = enter(frame - 4 - i * 3);
          return (
            <div
              key={e}
              data-guard="engine-chip"
              style={{
                fontSize: portrait ? 26 : 21,
                fontWeight: 500,
                color: C.textMuted,
                padding: portrait ? '9px 20px' : '7px 16px',
                borderRadius: 999,
                border: `1px solid ${C.border}`,
                background: 'rgba(255,255,255,0.03)',
                opacity: p,
                transform: `translateY(${(1 - p) * 10}px)`,
                whiteSpace: 'nowrap',
              }}
            >
              {e}
            </div>
          );
        })}
      </div>

      {/* answer card */}
      <div
        style={{
          position: 'absolute',
          left: cx - boxW / 2,
          top: cardY,
          width: boxW,
          height: cardH,
          borderRadius: 22,
          background: C.panel,
          border: `1px solid ${C.border}`,
          opacity: cardIn * (1 - dim * 0.65),
          transform: `translateY(${(1 - cardIn) * 24}px)`,
          filter: dim ? `blur(${dim * 3}px)` : undefined,
          padding: portrait ? 44 : 34,
          boxSizing: 'border-box',
        }}
      >
        {lines.map((len, i) => {
          const grow = clamp01((frame - b.send - 8 - i * 3) / 10);
          return (
            <div
              key={i}
              style={{
                height: portrait ? 20 : 16,
                width: `${len * 100 * grow}%`,
                borderRadius: 10,
                background: i % 3 === 1 ? '#2A2F33' : '#22262A',
                marginBottom: portrait ? 34 : 26,
              }}
            />
          );
        })}
      </div>

      {/* prompt box */}
      <div
        style={{
          position: 'absolute',
          left: cx - boxW / 2,
          top: boxY,
          width: boxW,
          height: boxH,
          borderRadius: boxH / 2,
          background: '#16191B',
          border: `1px solid ${sent ? C.accent : 'rgba(255,255,255,0.12)'}`,
          boxShadow: `0 24px 60px rgba(0,0,0,0.45), 0 0 0 ${sent ? 4 : 0}px ${C.accent}33`,
          display: 'flex',
          alignItems: 'center',
          padding: `0 ${boxH * 0.2}px 0 ${boxH * 0.42}px`,
          boxSizing: 'border-box',
          opacity: enter(frame) * (1 - dim * 0.65),
          filter: dim ? `blur(${dim * 3}px)` : undefined,
          transform: `scale(${0.96 + 0.04 * enter(frame)})`,
        }}
      >
        <div data-guard="prompt-text" style={{ flex: 1, fontSize: font, color: typed ? C.text : C.textMuted, whiteSpace: 'nowrap', overflow: 'hidden' }}>
          {typed ? cfg.prompt.slice(0, typed) : cfg.placeholder}
          <span style={{ display: 'inline-block', width: 3, height: font * 1.05, marginLeft: 3, verticalAlign: 'middle', background: C.successText, opacity: caret ? 1 : 0 }} />
        </div>
        <div
          style={{
            width: boxH * 0.64,
            height: boxH * 0.64,
            borderRadius: boxH,
            background: typed >= cfg.prompt.length ? C.text : '#2C3034',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `scale(${frame >= b.send && frame < b.send + 5 ? 0.88 : 1})`,
          }}
        >
          <svg width={boxH * 0.3} height={boxH * 0.3} viewBox="0 0 24 24" fill="none">
            <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" stroke={C.bg} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <Ripple x={sendX} y={sendY} age={frame - b.send} size={30} />
      <Cursor x={curX} y={curY} size={portrait ? 46 : 36} opacity={cursorOpacity} press={frame >= b.send - 1 && frame <= b.send + 3 ? 1 : 0} />

      {/* big line */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: cy - headSize * (portrait ? 1.55 : 0.9),
          display: 'flex',
          flexDirection: portrait ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: portrait ? 0 : headSize * 0.26,
          fontSize: headSize,
          fontWeight: 500,
          letterSpacing: '-0.04em',
          lineHeight: 1.05,
        }}
      >
        {pieces.map((p, i) => {
          const s = enter(frame - pieceFrames[i]);
          const last = i === pieces.length - 1;
          return (
            <div
              key={p}
              data-guard="hook-line"
              style={{
                color: last ? C.successText : C.text,
                opacity: s,
                transform: `translateY(${(1 - s) * 30}px) scale(${0.94 + 0.06 * s})`,
                whiteSpace: 'nowrap',
              }}
            >
              {p}
            </div>
          );
        })}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: cy + headSize * (portrait ? 1.9 : 0.55),
          display: 'flex',
          justifyContent: 'center',
          opacity: chipIn,
          transform: `translateY(${(1 - chipIn) * 16}px)`,
        }}
      >
        <div
          data-guard="brand-chip"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            fontSize: portrait ? 34 : 28,
            color: C.text,
            padding: portrait ? '14px 28px' : '11px 22px',
            borderRadius: 999,
            background: 'rgba(22,25,27,0.9)',
            border: `1px solid ${C.accent}`,
            whiteSpace: 'nowrap',
          }}
        >
          <svg width={portrait ? 30 : 24} height={portrait ? 30 : 24} viewBox="0 0 24 24" fill="none">
            <circle cx="10.5" cy="10.5" r="6.5" stroke={C.successText} strokeWidth="2.2" />
            <path d="m15.5 15.5 5 5" stroke={C.successText} strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          {cfg.brandChip}
        </div>
      </div>
    </AbsoluteFill>
  );
};
