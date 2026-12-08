#!/usr/bin/env node
/**
 * Render final 1080x1920 50fps commercial TVC MP4 using @remotion/bundler + @remotion/renderer + local Chrome,
 * then automatically verify output specs via ffprobe.
 *
 * Usage:
 *   node render_tvc_mp4.mjs --project tvc-brand/remotion --out tvc-brand/output/brand-tvc-50fps.mp4
 */
import fs from 'node:fs';
import path from 'node:path';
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
const outMp4 = path.resolve(args.out || path.join(projectDir, '..', 'output', 'commercial-tvc-50fps.mp4'));
const compositionId = args.composition || 'CommercialTVC';
const browserExec = findBrowserExecutable(args.browser || null);
const crf = Number(args.crf || 16);
const concurrency = Number(args.concurrency || 4);

fs.mkdirSync(path.dirname(outMp4), { recursive: true });

const req = createRequire(path.join(projectDir, 'package.json'));
const { bundle } = req('@remotion/bundler');
const { openBrowser, selectComposition, renderMedia } = req('@remotion/renderer');

console.log('Bundling Remotion project...');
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

  console.log(`Rendering ${composition.width}x${composition.height} @ ${composition.fps}fps (${composition.durationInFrames} frames)...`);
  let lastPct = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    crf,
    pixelFormat: 'yuv420p',
    audioCodec: 'aac',
    audioBitrate: '192k',
    concurrency,
    outputLocation: outMp4,
    puppeteerInstance: browser,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 10) * 10;
      if (pct !== lastPct) {
        lastPct = pct;
        console.log(`Render progress: ${pct}%`);
      }
    },
  });
} finally {
  await browser.close({ silent: true });
}

const probe = JSON.parse(
  execFileSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels',
    '-of', 'json',
    outMp4,
  ], { encoding: 'utf8' })
);

console.log(JSON.stringify({ ok: true, outMp4, probe }, null, 2));
