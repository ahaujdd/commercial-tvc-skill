#!/usr/bin/env node
/**
 * Extract 12 evenly spaced frames with exact timestamps from a video clip into a 4x3 inspection grid (Gate 2).
 * Usage:
 *   node extract_12frames.mjs --input raw-clips/s3.mp4 --out qa/gate2-s3-12frames.png --label "S3 Tea Splash"
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      args[key] = val;
    }
  }
  return args;
}

const args = parseArgs(process.argv);
if (!args.input) {
  console.error('Missing --input <video.mp4>');
  process.exit(1);
}
const input = path.resolve(args.input);
const out = path.resolve(args.out || input.replace(/\.[^.]+$/, '-12frames.png'));
const label = args.label || path.basename(input);
fs.mkdirSync(path.dirname(out), { recursive: true });

const probeRaw = execFileSync('ffprobe', [
  '-v', 'error',
  '-show_entries', 'format=duration:stream=width,height,r_frame_rate',
  '-of', 'json',
  input,
], { encoding: 'utf8' });

const probe = JSON.parse(probeRaw);
const duration = parseFloat(probe.format.duration || '8');
const vStream = (probe.streams || []).find((s) => s.width && s.height) || { width: 720, height: 1280 };
const isVertical = vStream.height >= vStream.width;
const thumbW = isVertical ? 360 : 480;
const thumbH = isVertical ? 640 : 270;

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'frames12-'));
const frameFiles = [];

for (let i = 0; i < 12; i++) {
  const ts = Math.min(Math.max(0.05, (duration * i) / 12 + (duration / 24)), Math.max(0.05, duration - 0.08));
  const outFrame = path.join(tmpDir, `f_${String(i).padStart(2, '0')}.png`);
  const tsText = `#${String(i + 1).padStart(2, '0')}  ${ts.toFixed(2)}s`;

  execFileSync('ffmpeg', [
    '-y',
    '-ss', ts.toFixed(3),
    '-i', input,
    '-frames:v', '1',
    '-vf', `scale=${thumbW}:${thumbH}:force_original_aspect_ratio=decrease,pad=${thumbW}:${thumbH}:(ow-iw)/2:(oh-ih)/2:black,drawbox=x=0:y=0:w=iw:h=38:color=black@0.72:t=fill,drawtext=text='${tsText}':fontcolor=yellow:fontsize=22:x=12:y=9`,
    outFrame,
  ], { stdio: 'pipe' });

  frameFiles.push({ index: i + 1, timestampSec: Number(ts.toFixed(2)), file: outFrame });
}

const ffmpegArgs = ['-y'];
for (const f of frameFiles) ffmpegArgs.push('-i', f.file);
const filter =
  `[0:v][1:v][2:v][3:v]hstack=inputs=4[r0];` +
  `[4:v][5:v][6:v][7:v]hstack=inputs=4[r1];` +
  `[8:v][9:v][10:v][11:v]hstack=inputs=4[r2];` +
  `[r0][r1][r2]vstack=inputs=3,pad=iw:ih+56:0:56:#111317,drawtext=text='GATE 2 12-FRAME AUDIT | ${label.replace(/[:'\\]/g, '')} | duration ${duration.toFixed(2)}s':fontcolor=white:fontsize=26:x=20:y=14[outv]`;

ffmpegArgs.push('-filter_complex', filter, '-map', '[outv]', out);
execFileSync('ffmpeg', ffmpegArgs, { stdio: 'pipe' });

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(JSON.stringify({ ok: true, input, out, durationSec: Number(duration.toFixed(2)), frames: frameFiles.map(f => ({ idx: f.index, ts: f.timestampSec })) }, null, 2));
