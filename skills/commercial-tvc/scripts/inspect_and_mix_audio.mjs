#!/usr/bin/env node
/**
 * Gate 2 Audio Purity Inspector & Commercial Beat-Synced Mixer (BGM + Pure Native ASMR Foley).
 *
 * Inspect mode (analyzes raw clips and extracts wav tracks for purity check):
 *   node inspect_and_mix_audio.mjs --inspect-dir assets/raw-clips --out-dir qa/audio-audit
 *
 * Mix mode (builds 22s final-mix.wav from BGM + approved pure ASMR clips with automatic BGM ducking):
 *   node inspect_and_mix_audio.mjs --mix-manifest clips-manifest.json --out assets/audio/final-mix.wav
 *
 * clips-manifest.json shape:
 * {
 *   "durationSec": 22.0,
 *   "bgm": { "file": "assets/audio/bgm.mp3", "startSec": 0, "volume": 0.72 },
 *   "foley": [
 *     { "slot": "s3", "file": "assets/raw-clips/s3.mp4", "trimStartSec": 1.2, "durationSec": 2.0, "placeAtSec": 3.8, "gain": 1.35, "pure": true }
 *   ]
 * }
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

if (args['inspect-dir']) {
  const dir = path.resolve(args['inspect-dir']);
  const outDir = path.resolve(args['out-dir'] || path.join(dir, 'audio-audit'));
  fs.mkdirSync(outDir, { recursive: true });

  const files = fs.readdirSync(dir).filter((f) => /\.(mp4|mov|webm|mkv)$/i.test(f));
  const report = [];

  for (const file of files) {
    const full = path.join(dir, file);
    const probe = JSON.parse(
      execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-select_streams', 'a', '-of', 'json', full], { encoding: 'utf8' })
    );
    const hasAudio = (probe.streams || []).length > 0;
    if (!hasAudio) {
      report.push({ file, hasAudio: false, recommendation: 'NO_AUDIO_STREAM' });
      continue;
    }

    const res = spawnSync('ffmpeg', ['-i', full, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
    const stderr = res.stderr || '';
    const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
    const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/);
    const meanDb = meanMatch ? parseFloat(meanMatch[1]) : null;
    const maxDb = maxMatch ? parseFloat(maxMatch[1]) : null;

    const wavOut = path.join(outDir, file.replace(/\.[^.]+$/, '.wav'));
    execFileSync('ffmpeg', ['-y', '-i', full, '-vn', '-ac', '2', '-ar', '48000', wavOut], { stdio: 'pipe' });

    const usable = meanDb !== null && meanDb > -52 && maxDb !== null && maxDb > -32;
    report.push({
      file,
      hasAudio: true,
      meanDb,
      maxDb,
      extractedWav: wavOut,
      recommendation: usable ? 'HAS_SIGNAL_CHECK_PURITY' : 'NEAR_SILENT_SKIP',
    });
  }

  const reportPath = path.join(outDir, 'audio-audit-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: true, reportPath, report }, null, 2));
  process.exit(0);
}

if (args['mix-manifest']) {
  const manifestPath = path.resolve(args['mix-manifest']);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const outWav = path.resolve(args.out || 'final-mix.wav');
  fs.mkdirSync(path.dirname(outWav), { recursive: true });

  const totalDur = Number(manifest.durationSec || 22.0);
  const bgmCfg = manifest.bgm || {};
  const bgmFile = bgmCfg.file ? path.resolve(path.dirname(manifestPath), bgmCfg.file) : null;
  if (!bgmFile || !fs.existsSync(bgmFile)) {
    throw new Error(`BGM file not found: ${bgmFile}`);
  }

  const pureFoley = (manifest.foley || []).filter((f) => f.pure !== false && fs.existsSync(path.resolve(path.dirname(manifestPath), f.file)));

  const ffmpegArgs = ['-y'];
  // Input 0: BGM trimmed to totalDur
  ffmpegArgs.push('-ss', String(bgmCfg.startSec || 0), '-t', String(totalDur), '-i', bgmFile);

  for (const f of pureFoley) {
    const absClip = path.resolve(path.dirname(manifestPath), f.file);
    ffmpegArgs.push('-ss', String(f.trimStartSec || 0), '-t', String(f.durationSec || 2.0), '-i', absClip);
  }

  // Build gentle BGM ducking volume expression during active foley windows
  const baseVol = Number(bgmCfg.volume ?? 0.72);
  let volExpr = `${baseVol}`;
  for (const f of pureFoley) {
    if (f.duckBgm !== false) {
      const s = Number(f.placeAtSec);
      const e = s + Number(f.durationSec || 2.0);
      const ducked = (baseVol * Number(f.duckFactor ?? 0.62)).toFixed(3);
      volExpr = `if(between(t,${s.toFixed(2)},${e.toFixed(2)}),${ducked},${volExpr})`;
    }
  }

  const filters = [];
  filters.push(
    `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume='${volExpr}':eval=frame,afade=t=in:st=0:d=0.35,afade=t=out:st=${(totalDur - 1.2).toFixed(2)}:d=1.2[bgm]`
  );

  const mixInputs = ['[bgm]'];
  pureFoley.forEach((f, idx) => {
    const inputIdx = idx + 1;
    const delayMs = Math.round(Number(f.placeAtSec || 0) * 1000);
    const gain = Number(f.gain ?? 1.25);
    const dur = Number(f.durationSec || 2.0);
    filters.push(
      `[${inputIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=90,volume=${gain},afade=t=in:st=0:d=0.12,afade=t=out:st=${Math.max(0.1, dur - 0.18).toFixed(2)}:d=0.18,adelay=${delayMs}|${delayMs}[f${idx}]`
    );
    mixInputs.push(`[f${idx}]`);
  });

  filters.push(
    `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95,atrim=0:${totalDur}[aout]`
  );

  ffmpegArgs.push('-filter_complex', filters.join(';'), '-map', '[aout]', '-ar', '48000', '-ac', '2', outWav);
  execFileSync('ffmpeg', ffmpegArgs, { stdio: 'inherit' });
  console.log(JSON.stringify({ ok: true, outWav, durationSec: totalDur, mixedFoleyCount: pureFoley.length }, null, 2));
  process.exit(0);
}

console.error('Specify either --inspect-dir <dir> or --mix-manifest <manifest.json>');
process.exit(1);
