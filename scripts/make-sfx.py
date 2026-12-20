#!/usr/bin/env python3
"""Synthesises the interface sounds used by the ad (no samples, no licences needed).

  public/sfx/click.wav   soft UI click for cursor presses
  public/sfx/whoosh.wav  short air sweep for scene changes

Usage: python3 scripts/make-sfx.py
"""
import wave
from pathlib import Path

import numpy as np

SR = 48000
rng = np.random.default_rng(7)
out = Path(__file__).resolve().parent.parent / "public" / "sfx"
out.mkdir(parents=True, exist_ok=True)


def one_pole_lowpass(x, cutoff):
    """Lowpass with a per-sample cutoff (Hz) array or scalar."""
    cutoff = np.broadcast_to(cutoff, x.shape)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    prev = 0.0
    for i in range(len(x)):
        prev = (1 - a[i]) * x[i] + a[i] * prev
        y[i] = prev
    return y


def write(name, x):
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.89
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(out / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print("wrote", out / name)


# Click: a tiny bright transient on top of a short damped "thock".
n = int(0.07 * SR)
t = np.arange(n) / SR
noise = rng.standard_normal(n)
bright = (noise - one_pole_lowpass(noise, 2500)) * np.exp(-t / 0.0025)
thock = np.sin(2 * np.pi * 1350 * t) * np.exp(-t / 0.012) * 0.6
body = np.sin(2 * np.pi * 420 * t) * np.exp(-t / 0.02) * 0.35
fade = np.minimum(1, t / 0.0004)
write("click.wav", (bright * 0.7 + thock + body) * fade)

# Whoosh: noise through a lowpass that sweeps up and back, with a swelling envelope.
n = int(0.5 * SR)
t = np.arange(n) / SR
p = t / t[-1]
noise = rng.standard_normal(n)
cutoff = 300 + 5200 * np.sin(np.pi * p) ** 2
air = one_pole_lowpass(one_pole_lowpass(noise, cutoff), cutoff)
env = np.sin(np.pi * p) ** 1.6 * (1 - 0.35 * p)
write("whoosh.wav", air * env)
