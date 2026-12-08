#!/usr/bin/env node
/**
 * Render 9 key frames from a Remotion CommercialTVC project (single bundle + shared browser = super fast)
 * and stitch a 3x3 Gate 3 QA contact sheet.
 *
 * Usage:
 *   node build_9grid_preview.mjs --project tvc-brand/remotion --out tvc-brand/qa/gate3-9grid.png
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { findBrowserExecutable } from './platform_utils.mjs';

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
if (!args.project) {
  console.error('Missing --project <remotion-project-dir>');
  process.exit(1);
}
const projectDir = path.resolve(args.project);
const outPng = path.resolve(args.out || path.join(projectDir, '..', 'qa', 'gate3-9grid.png'));
const compositionId = args.composition || 'CommercialTVC';
const browserExec = findBrowserExecutable(args.browser || null);

const defaultFrames = [
  { frame: 45, tag: 'S1 Hook (0.9s)' },
  { frame: 140, tag: 'S2 Breakout (2.8s)' },
  { frame: 240, tag: 'S3 Macro 1 (4.8s)' },
  { frame: 340, tag: 'S4 Macro 2 (6.8s)' },
  { frame: 440, tag: 'S5 Macro 3 (8.8s)' },
  { frame: 545, tag: 'S6A Stage 1 (10.9s)' },
  { frame: 655, tag: 'S6B Stage 2 (13.1s)' },
  { frame: 780, tag: 'S7 Climax (15.6s)' },
  { frame: 975, tag: 'S8 Lockup KV (19.5s)' },
];

const req = createRequire(path.join(projectDir, 'package.json'));
const { bundle } = req('@remotion/bundler');
const { openBrowser, selectComposition, renderStill } = req('@remotion/renderer');

fs.mkdirSync(path.dirname(outPng), { recursive: true });
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grid9-'));

const serveUrl = await bundle({
  entryPoint: path.join(projectDir, 'src', 'index.ts'),
  publicDir: path.join(projectDir, 'public'),
});

const browser = await openBrowser('chrome', {
  browserExecutable: browserExec,
  chromiumOptions: { gl: 'angle' },
});

try {
  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    puppeteerInstance: browser,
  });

  const rendered = [];
  for (let i = 0; i < defaultFrames.length; i++) {
    const item = defaultFrames[i];
    const rawStill = path.join(tmpDir, `raw_${i}.png`);
    const labeledStill = path.join(tmpDir, `tile_${i}.png`);

    await renderStill({
      composition,
      serveUrl,
      output: rawStill,
      frame: item.frame,
      scale: 0.5,
      puppeteerInstance: browser,
    });

    execFileSync('ffmpeg', [
      '-y',
      '-i', rawStill,
      '-vf', `drawbox=x=0:y=0:w=iw:h=44:color=black@0.75:t=fill,drawtext=text='${item.tag}':fontcolor=white:fontsize=22:x=14:y=11`,
      labeledStill,
    ], { stdio: 'pipe' });

    rendered.push(labeledStill);
  }

  const ffArgs = ['-y'];
  rendered.forEach((f) => ffArgs.push('-i', f));
  const filter =
    `[0:v][1:v][2:v]hstack=inputs=3[r0];` +
    `[3:v][4:v][5:v]hstack=inputs=3[r1];` +
    `[6:v][7:v][8:v]hstack=inputs=3[r2];` +
    `[r0][r1][r2]vstack=inputs=3,pad=iw:ih+60:0:60:#111317,drawtext=text='GATE 3 · 9-GRID FULL COMMERCIAL PREVIEW':fontcolor=white:fontsize=26:x=24:y=16[outv]`;

  ffArgs.push('-filter_complex', filter, '-map', '[outv]', outPng);
  execFileSync('ffmpeg', ffArgs, { stdio: 'pipe' });
} finally {
  await browser.close({ silent: true });
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(JSON.stringify({ ok: true, outPng, frames: defaultFrames }, null, 2));
