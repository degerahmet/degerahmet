# PromptSurface ad (v2, interactive product demo)

A 40-second product-demo ad for [PromptSurface](https://promptsurface.com), built with Remotion.
It comes in two formats that share the same scenes and components:

| Output | Size | Screen footage |
| --- | --- | --- |
| `out/promptsurface-ad-16x9.mp4` | 1920x1080, 30 fps, H.264 + AAC | desktop captures (1440x900 at 1.5x) in a browser window |
| `out/promptsurface-ad-9x16.mp4` | 1080x1920, 30 fps, H.264 + AAC | mobile captures (390x844 at 3x) in a phone |

## Story

| # | Scene | Narration | On screen |
| --- | --- | --- | --- |
| | hook | "Your buyers ask ChatGPT what to use. Does it mention you? Let's find out." | A generic AI prompt box types a buyer's question and sends it, then "Does it mention you?" |
| 01 | brand | "Add your brand." | Brands, then **+ New Brand**; the wizard is filled in (promptsurface.com, PromptSurface, Worldwide, English), then **Continue** |
| 02 | questions | "Add the questions your buyers actually ask." | The questions the AI wrote, plus one typed in and **Add**, then **Continue** to the confirm step |
| 03 | generate | "Hit generate." | **Generate new report** is pressed and the report starts running |
| 04 | results | "In minutes, see who ChatGPT, Claude, Gemini and Perplexity recommend." | The engine filter switches on each spoken engine name and the brand ranking changes |
| 05 | competitors | "And which competitors are winning." | Competitor chart and ranked comparison |
| 06 | agent | "Send an AI agent to your site, and see exactly where it gets stuck." | New agent task panel with a typed goal, then History and the failed run |
| 07 | fixes | "Then fix what matters first." | Recommendations: **High** filter, then **Prompt and next steps** |
| | close | "PromptSurface. Try it free for fourteen days." | Logo, tagline, and a pressed **Start free trial** button |

Captions are burned in one phrase at a time, and each word lights up as it is spoken.
The cursor, press ripples, click sounds and camera moves all come from the recording.
In 9:16 the cursor is a touch dot that shows only around taps.

## How it works

- **`src/ad.config.ts`** holds every piece of on-screen text and every timing knob:
  - sentence placement (`at`, in seconds) and scene starts;
  - which slice of which clip each scene plays, and the `sync` pins that land a clip moment on a spoken word;
  - colours and audio levels.
- **`scripts/record-demo.mjs`** drives the real app frame by frame.
  - Every frame is a screenshot taken after one scripted step: a cursor move, one typed character, a scroll increment. The footage is smooth at 30 fps on any machine, and network waits are not filmed.
  - Each clip gets a JSON sidecar next to it with the cursor path, presses, camera keyframes and named marks.
- **`scripts/sync-narration.mjs`** writes `src/generated/manifest.json`:
  - word timings from `scripts/transcribe.py` (faster-whisper); if that is not installed, it falls back to silence detection;
  - the clip sidecars, and which audio files exist.
- **`src/timeline.ts`** places each narration sentence at its `at` time and retimes each clip slice to fill its scene. The retiming is piecewise linear through the `sync` pins.
- **`scripts/master-audio.mjs`** loudness-normalises each render to -15 LUFS.

## Commands

```bash
npm install
npx remotion browser ensure
```

Record the demo clips. You need a trial account. Credentials are read from the environment and never written to disk:

```bash
PS_EMAIL=you@example.com PS_PASSWORD=... npm run record -- brand brand-m results results-m
```

The **generate** clips only press **Generate new report** for real with `PS_GENERATE=1`. Each real take starts a report run on the account:

```bash
PS_GENERATE=1 PS_EMAIL=... PS_PASSWORD=... npm run record -- generate generate-m
```

Check the layout, then render:

```bash
npm run stills
```

```bash
npm run render
```

```bash
npm run render:vertical
```

- `npm run stills` renders preview stills for both formats into `out/stills/`. It fails if any text overflows or anything leaves the canvas.
- `npm run render` and `npm run render:vertical` run sync, render, and loudness mastering.

`npm run dev` opens Remotion Studio. `npm run sfx` regenerates the synthesised click and whoosh sounds.

## Notes

- The brand wizard take is real up to the confirm step. It stops before **Create brand** because the account already tracks PromptSurface. Each take discards its own unsaved wizard draft and nothing else.
- A missing clip renders as a placeholder card that names the file.
- Voice: ElevenLabs v4 Turbo, voice "Orion". Music: ElevenLabs music. Both were generated for this ad.
- No em or en dashes in on-screen text: sync and stills both fail if one appears.
