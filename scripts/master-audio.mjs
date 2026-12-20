#!/usr/bin/env node
// Loudness-normalises a rendered ad in place (two-pass EBU R128 loudnorm, video copied as is).
// Usage: node scripts/master-audio.mjs out/promptsurface-ad-16x9.mp4 [--lufs=-15]
import { execFileSync, spawnSync } from 'node:child_process';
import { renameSync } from 'node:fs';

const file = process.argv[2];
const lufs = Number((process.argv.find((a) => a.startsWith('--lufs=')) ?? '--lufs=-15').split('=')[1]);
if (!file) throw new Error('usage: master-audio.mjs <file.mp4> [--lufs=-15]');
const target = `I=${lufs}:TP=-1.5:LRA=11`;

const pass1 = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', `loudnorm=${target}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
const m = JSON.parse(pass1.stderr.slice(pass1.stderr.lastIndexOf('{')));
const filter = `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
const tmp = file.replace(/\.mp4$/, '.master.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-c:v', 'copy', '-af', filter, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp]);
renameSync(tmp, file);
console.log(`mastered ${file}: ${m.input_i} LUFS -> ${lufs} LUFS`);
