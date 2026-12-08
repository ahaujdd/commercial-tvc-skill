#!/usr/bin/env node
/**
 * Analyze a reference commercial video for Step 1 of Pack Expansion:
 * 1) Generates a 9-panel evenly spaced overview sheet with timestamps.
 * 2) Detects major scene cuts via FFmpeg scene score and exports frame-by-frame transition strips.
 *
 * Usage:
 *   node analyze_reference.mjs --input ref.mp4 --out-dir ref-analysis
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';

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
  console.error('Missing --input <ref.mp4>');
  process.exit(1);
}
const input = path.resolve(args.input);
const outDir = path.resolve(args['out-dir'] || path.join(path.dirname(input), 'ref-analysis'));
fs.mkdirSync(outDir, { recursive: true });

const probe = JSON.parse(
  execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=width,height,r_frame_rate', '-of', 'json', input], { encoding: 'utf8' })
);
const duration = parseFloat(probe.format.duration || '20');
const vStream = (probe.streams || []).find((s) => s.width && s.height) || { width: 1080, height: 1920 };
const thumbW = vStream.height >= vStream.width ? 360 : 480;
const thumbH = vStream.height >= vStream.width ? 640 : 270;

// 1. 9-panel overview
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ref-an-'));
const tiles = [];
for (let i = 0; i < 9; i++) {
  const ts = Math.min(duration - 0.08, (duration * i) / 9 + duration / 18);
  const fOut = path.join(tmpDir, `ov_${i}.png`);
  execFileSync('ffmpeg', [
    '-y', '-ss', ts.toFixed(3), '-i', input, '-frames:v', '1',
    '-vf', `scale=${thumbW}:${thumbH}:force_original_aspect_ratio=decrease,pad=${thumbW}:${thumbH}:(ow-iw)/2:(oh-ih)/2:black,drawbox=x=0:y=0:w=iw:h=36:color=black@0.75:t=fill,drawtext=text='Shot ${i + 1} · ${ts.toFixed(2)}s':fontcolor=yellow:fontsize=20:x=10:y=8`,
    fOut,
  ], { stdio: 'pipe' });
  tiles.push(fOut);
}

const overviewOut = path.join(outDir, 'overview-9grid.png');
const ffOv = ['-y', ...tiles.flatMap((t) => ['-i', t]), '-filter_complex',
  '[0:v][1:v][2:v]hstack=inputs=3[r0];[3:v][4:v][5:v]hstack=inputs=3[r1];[6:v][7:v][8:v]hstack=inputs=3[r2];[r0][r1][r2]vstack=inputs=3[outv]',
  '-map', '[outv]', overviewOut];
execFileSync('ffmpeg', ffOv, { stdio: 'pipe' });

// 2. Detect scene cuts (threshold 0.35)
const detect = spawnSync('ffmpeg', ['-i', input, '-vf', "select='gt(scene,0.35)',showinfo", '-f', 'null', '-'], { encoding: 'utf8' });
const cutTimes = [];
for (const line of (detect.stderr || '').split('\n')) {
  const m = line.match(/pts_time:([\d.]+)/);
  if (m) {
    const t = parseFloat(m[1]);
    if (cutTimes.length === 0 || t - cutTimes[cutTimes.length - 1] > 0.6) {
      cutTimes.push(Number(t.toFixed(2)));
    }
  }
}

// Export first 4 transition strips (5 frames around each cut: -0.08, -0.04, 0, +0.04, +0.08)
const transDir = path.join(outDir, 'transitions');
fs.mkdirSync(transDir, { recursive: true });
const strips = [];
for (let c = 0; c < Math.min(4, cutTimes.length); c++) {
  const ct = cutTimes[c];
  const offsets = [-0.08, -0.04, 0, 0.04, 0.08];
  const stripFrames = [];
  for (let j = 0; j < offsets.length; j++) {
    const ts = Math.max(0.01, Math.min(duration - 0.02, ct + offsets[j]));
    const fp = path.join(tmpDir, `tr_${c}_${j}.png`);
    execFileSync('ffmpeg', [
      '-y', '-ss', ts.toFixed(3), '-i', input, '-frames:v', '1',
      '-vf', `scale=${Math.round(thumbW * 0.75)}:${Math.round(thumbH * 0.75)}:force_original_aspect_ratio=decrease,drawbox=x=0:y=0:w=iw:h=30:color=black@0.75:t=fill,drawtext=text='${ts.toFixed(2)}s':fontcolor=white:fontsize=18:x=8:y=6`,
      fp,
    ], { stdio: 'pipe' });
    stripFrames.push(fp);
  }
  const stripOut = path.join(transDir, `cut_${c + 1}_${ct.toFixed(2)}s.png`);
  execFileSync('ffmpeg', ['-y', ...stripFrames.flatMap((f) => ['-i', f]), '-filter_complex', 'hstack=inputs=5', stripOut], { stdio: 'pipe' });
  strips.push(stripOut);
}

fs.rmSync(tmpDir, { recursive: true, force: true });
const summary = { ok: true, input, durationSec: Number(duration.toFixed(2)), resolution: `${vStream.width}x${vStream.height}`, overviewOut, cutTimes, strips };
fs.writeFileSync(path.join(outDir, 'analysis.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
