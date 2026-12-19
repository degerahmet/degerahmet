# PromptSurface ad (Remotion)

40-second product ad, 1920x1080 at 30fps, plus a 9:16 variant that reuses the same scene components.

## Commands

```bash
npm install
npm run sync              # detect narration timings, probe clips, write src/generated/manifest.json
npm run stills            # still frames per scene for both formats + layout check (fails on overflow)
npm run render            # out/promptsurface-ad-16x9.mp4 (H.264 + AAC)
npm run render:vertical   # out/promptsurface-ad-9x16.mp4
npm run dev               # Remotion Studio
```

## Editing copy and timing

All on-screen text, caption phrases, callout and badge labels, highlight boxes, camera moves and
fallback timings live in `src/ad.config.ts`. Scene code reads from it and contains no copy.
On-screen text must not contain em or en dashes; `sync` and `stills` fail if it does.

## Inputs

| File | Status |
| --- | --- |
| `public/narration.wav` | Master timeline (33.6s read by Marcus). Starts `audio.narrationOffsetSeconds` (0.8s) into the video. |
| `public/clips/chatgpt-competitor.mp4` | Not included: renders as a placeholder card with the file name. |
| `public/clips/*.mp4` (other five) | Recorded from the PromptSurface app and site with `scripts/record-clips.mjs`. |
| `public/music.mp3` | Optional ambient bed, ducked under speech. Skipped when missing. |

After adding or replacing any input, run `npm run sync` (the render scripts run it too).

### How narration sync works

`scripts/sync-narration.mjs` reads the duration with ffprobe, finds pauses with ffmpeg
`silencedetect`, then aligns the known script sentences onto the speech with a small dynamic
program (`scripts/lib/align.mjs`). Comma pauses are modelled as optional breaks, so a pause after
"Every day," is not mistaken for a sentence end. If a boundary still lands wrong, tune with
`npm run sync -- --min-silence=0.15 --noise=-30dB`, or pin a sentence in `timingOverrides`
in the config.

### After dropping in chatgpt-competitor.mp4

Adjust `scenes.competitor.highlight` (clip-normalised x, y, w, h of the competitor name) and
`scenes.ask.pushTo` (where the push-in lands), then run `npm run stills` and check
`out/stills/PromptSurfaceAd16x9-sheet.jpg`.

### Re-recording app clips

```bash
PS_EMAIL=... PS_PASSWORD=... node scripts/record-clips.mjs            # all five
PS_EMAIL=... PS_PASSWORD=... node scripts/record-clips.mjs competitors
```

Credentials are read from the environment only. Captures are frame-by-frame at 2160x1350 with
eased scrolling, and the signed-in account row is hidden.

Geist is bundled in `public/fonts` under the SIL Open Font License (`public/fonts/OFL.txt`).
