// Aligns known script sentences onto detected speech segments (from silence detection).
//
// The script is split into phrases at sentence ends (required boundaries) and commas
// (optional boundaries: a reader may or may not pause there). Each phrase takes time
// proportional to (letters + BASE). Expected boundary times come from cumulative weights
// over speech-only time. A DP walks the detected pauses in order and decides for each one
// whether it is a phrase boundary or just a pause inside a phrase, minimising:
//   - distance between a boundary and its expected time,
//   - leaving long pauses unexplained,
//   - skipping boundaries (cheap for commas, expensive for sentence ends).
const DEFAULTS = {
  BASE: 8,
  SIGMA: 1.5,
  UNASSIGNED: 2.5, // cost per mean-gap length of a pause left inside a phrase
  SKIP_COMMA: 1.5,
  SKIP_SENTENCE: 12,
};

function phrasesOf(sentences) {
  const phrases = [];
  sentences.forEach((s, si) => {
    const parts = s.spoken.split(/(?<=,)\s+/);
    parts.forEach((p, pi) => phrases.push({ si, text: p, endsSentence: pi === parts.length - 1 }));
  });
  return phrases;
}

export function align(segs, sentences, opts = {}) {
  const { BASE, SIGMA, UNASSIGNED, SKIP_COMMA, SKIP_SENTENCE } = { ...DEFAULTS, ...opts };
  if (segs.length === 0) return null;
  const phrases = phrasesOf(sentences);
  const speechStart = segs[0][0];
  const speechEnd = segs[segs.length - 1][1];
  const weights = phrases.map((p) => p.text.replace(/[^a-z0-9]/gi, '').length + (p.endsSentence ? BASE : BASE / 2));
  const total = weights.reduce((a, b) => a + b, 0);
  const speechLen = segs.reduce((a, [x, y]) => a + (y - x), 0);
  const speechToReal = (st) => {
    let acc = 0;
    for (const [x, y] of segs) { if (acc + (y - x) >= st) return x + (st - acc); acc += y - x; }
    return speechEnd;
  };
  const B = phrases.length - 1; // boundary b sits after phrase b
  const expected = [];
  let cum = 0;
  for (let b = 0; b < B; b++) { cum += weights[b]; expected.push(speechToReal((cum / total) * speechLen)); }

  const gaps = [];
  for (let i = 0; i < segs.length - 1; i++) {
    gaps.push({ start: segs[i][1], end: segs[i + 1][0], mid: (segs[i][1] + segs[i + 1][0]) / 2, len: segs[i + 1][0] - segs[i][1] });
  }
  const G = gaps.length;
  const meanGap = G ? gaps.reduce((a, g) => a + g.len, 0) / G : 0.4;
  const assignCost = (g, b) => ((g.mid - expected[b]) / SIGMA) ** 2 - Math.log(g.len / meanGap);
  const leaveCost = (g) => UNASSIGNED * (g.len / meanGap);
  const skipCost = (b) => (phrases[b].endsSentence ? SKIP_SENTENCE : SKIP_COMMA);

  const INF = 1e18;
  const dp = Array.from({ length: G + 1 }, () => new Array(B + 1).fill(INF));
  const back = Array.from({ length: G + 1 }, () => new Array(B + 1).fill(null));
  dp[0][0] = 0;
  for (let g = 0; g <= G; g++) {
    for (let b = 0; b <= B; b++) {
      const cur = dp[g][b];
      if (cur >= INF) continue;
      if (b < B && cur + skipCost(b) < dp[g][b + 1]) { dp[g][b + 1] = cur + skipCost(b); back[g][b + 1] = 'skip'; }
      if (g < G) {
        const lv = cur + leaveCost(gaps[g]);
        if (lv < dp[g + 1][b]) { dp[g + 1][b] = lv; back[g + 1][b] = 'leave'; }
        if (b < B) {
          const as = cur + assignCost(gaps[g], b);
          if (as < dp[g + 1][b + 1]) { dp[g + 1][b + 1] = as; back[g + 1][b + 1] = 'assign'; }
        }
      }
    }
  }
  const bound = new Array(B).fill(null);
  let g = G, b = B;
  while (g > 0 || b > 0) {
    const op = back[g][b];
    if (op === 'assign') { bound[b - 1] = { end: gaps[g - 1].start, start: gaps[g - 1].end }; g--; b--; }
    else if (op === 'leave') g--;
    else { bound[b - 1] = null; b--; } // skipped
  }

  // Sentence boundaries that were skipped fall back to their expected time.
  const out = {};
  let missing = 0;
  const firstPhrase = sentences.map((_, si) => phrases.findIndex((p) => p.si === si));
  const lastPhrase = sentences.map((_, si) => phrases.map((p) => p.si).lastIndexOf(si));
  sentences.forEach((s, si) => {
    const fb = firstPhrase[si] - 1; // boundary before this sentence
    const lb = lastPhrase[si]; // boundary after this sentence
    let start = speechStart, end = speechEnd;
    if (fb >= 0) { start = bound[fb]?.start ?? expected[fb]; if (!bound[fb]) missing++; }
    if (lb < B) end = bound[lb]?.end ?? expected[lb];
    out[s.id] = { start: +start.toFixed(3), end: +Math.max(end, start + 0.2).toFixed(3) };
  });
  return { sentences: out, gapsFound: G, boundariesNeeded: sentences.length - 1, interpolated: missing };
}
