#!/usr/bin/env python3
"""Word-level transcript of the narration (optional; used by sync-narration.mjs when available).

Requires: pip install faster-whisper   (downloads the small "base.en" model on first run)
Usage:    python3 scripts/transcribe.py public/narration.mp3 > words.json
Output:   [{"word": "Your", "start": 0.0, "end": 0.14}, ...]
"""
import json
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel

path = sys.argv[1]
model_name = sys.argv[2] if len(sys.argv) > 2 else "base.en"
raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
    capture_output=True, check=True,
).stdout
audio = np.frombuffer(raw, np.float32)
model = WhisperModel(model_name, device="cpu", compute_type="int8")
segments, _ = model.transcribe(audio, word_timestamps=True, language="en")
words = [
    {"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)}
    for s in segments for w in s.words
]
json.dump(words, sys.stdout)
