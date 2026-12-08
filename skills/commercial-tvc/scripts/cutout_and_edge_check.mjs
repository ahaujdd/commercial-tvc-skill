#!/usr/bin/env node
/**
 * High-precision studio cutout & dark-background (#0B0D12) Gate 1 edge inspection tool.
 * Upgrades over naive flood-fill:
 *  - Neutral-chroma + luminance background modeling (protects warm ivory lids & white cup highlights)
 *  - Sobel gradient edge barrier (prevents flood-fill leaking across crisp product edges)
 *  - Optional --symmetric-cup mode (mirrors cleanly detected right/left edge around cup axis to protect bright lit lids & strips floor shadow cleanly)
 *  - Interior hole filling + soft edge color decontamination
 *
 * Usage:
 *   node cutout_and_edge_check.mjs --inputs sku1.jpg,sku2.jpg --out-dir assets/stills --qa-out qa/gate1-cutout-check.png --symmetric-cup
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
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

function findChrome() {
  const exe = findBrowserExecutable();
  if (!exe) throw new Error('Chrome, Chromium, or Edge executable not found. Set CHROME_PATH env var.');
  return exe;
}

const args = parseArgs(process.argv);
if (!args.inputs) {
  console.error('Missing --inputs file1.png,file2.png');
  process.exit(1);
}
const inputFiles = args.inputs.split(',').map((s) => path.resolve(s.trim()));
const outDir = path.resolve(args['out-dir'] || path.dirname(inputFiles[0]));
const qaOut = path.resolve(args['qa-out'] || path.join(outDir, 'gate1-cutout-check.png'));
const symmetricCup = args['symmetric-cup'] !== 'false';
const tolerance = Number(args.tolerance || 16);
const chromaMax = Number(args['chroma-max'] || 7);

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.dirname(qaOut), { recursive: true });

const chrome = findChrome();
const results = [];

for (const inputFile of inputFiles) {
  const ext = path.extname(inputFile).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
  const dataUri = `data:${mime};base64,${fs.readFileSync(inputFile).toString('base64')}`;
  const baseName = path.basename(inputFile, ext).replace(/-raw$/i, '');
  const outPng = path.join(outDir, `${baseName}-cutout.png`);

  const html = `<!DOCTYPE html><html><body>
<pre id="out">PENDING</pre>
<script>
const img = new Image();
img.onload = () => {
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Estimate per-row background RGB from left/right 24px border strips (handles smooth studio vertical gradient!)
  const rowBg = new Float32Array(h * 3);
  for (let y = 0; y < h; y++) {
    let sr = 0, sg = 0, sb = 0, cnt = 0;
    for (let x = 2; x < 26; x++) {
      const i = (y * w + x) * 4; sr += d[i]; sg += d[i+1]; sb += d[i+2]; cnt++;
      const j = (y * w + (w - 1 - x)) * 4; sr += d[j]; sg += d[j+1]; sb += d[j+2]; cnt++;
    }
    rowBg[y*3] = sr / cnt;
    rowBg[y*3+1] = sg / cnt;
    rowBg[y*3+2] = sb / cnt;
  }

  // Compute grayscale & Sobel edge magnitude
  const gray = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    gray[p] = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
  }
  const edge = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const gx = -gray[(y-1)*w+(x-1)] + gray[(y-1)*w+(x+1)]
                 -2*gray[y*w+(x-1)]   + 2*gray[y*w+(x+1)]
                 -gray[(y+1)*w+(x-1)] + gray[(y+1)*w+(x+1)];
      const gy = -gray[(y-1)*w+(x-1)] - 2*gray[(y-1)*w+x] - gray[(y-1)*w+(x+1)]
                 +gray[(y+1)*w+(x-1)] + 2*gray[(y+1)*w+x] + gray[(y+1)*w+(x+1)];
      edge[y*w+x] = Math.sqrt(gx*gx + gy*gy);
    }
  }

  const tol = ${tolerance};
  const maxC = ${chromaMax};

  function isBgPixel(x, y) {
    const p = y * w + x;
    const i = p * 4;
    const r = d[i], g = d[i+1], b = d[i+2];
    const br = rowBg[y*3], bg = rowBg[y*3+1], bb = rowBg[y*3+2];

    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const warmBias = r - b; // warm ivory lids/cups have R > B; neutral studio gray has R ~= B
    const dr = r - br, dg = g - bg, db = b - bb;
    const dist = Math.sqrt(dr*dr + dg*dg + db*db);

    // Protect warm ivory / colored cup areas and crisp edges
    if (edge[p] > 18) return false;
    if (chroma > maxC) return false;
    if (warmBias > 5) return false;

    // Neutral gray background OR soft neutral gray floor shadow (slightly darker than bg, still neutral gray)
    const lum = (r + g + b) / 3;
    const bgLum = (br + bg + bb) / 3;
    const isFloorShadow = (y > h * 0.72) && (lum < bgLum + 4) && (lum > bgLum - 48) && chroma <= 5 && Math.abs(warmBias) <= 3;

    return dist <= tol || isFloorShadow;
  }

  // BFS flood-fill strictly from outside borders
  const bgMask = new Uint8Array(w * h);
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;

  function tryPush(x, y) {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (isBgPixel(x, y)) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  }

  for (let x = 0; x < w; x++) { tryPush(x, 0); tryPush(x, h - 1); }
  for (let y = 0; y < h; y++) { tryPush(0, y); tryPush(w - 1, y); }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) tryPush(x - 1, y);
    if (x + 1 < w) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y + 1 < h) tryPush(x, y + 1);
  }

  // Build foreground mask (1 = fg, 0 = bg)
  const fg = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) fg[p] = bgMask[p] ? 0 : 1;

  // For upright symmetrical studio cups/bottles:
  // 1) Compute exact horizontal symmetry axis from the crisp mid-body rows (y in 38%..74% of height)
  // 2) For each row where cup exists, enforce clean symmetric span + kill any off-axis floor-shadow tail on the right/left
  if (${symmetricCup}) {
    const rowLeft = new Int32Array(h).fill(-1);
    const rowRight = new Int32Array(h).fill(-1);
    const centers = [];

    for (let y = 0; y < h; y++) {
      let lx = -1, rx = -1;
      for (let x = 0; x < w; x++) {
        if (fg[y * w + x]) { lx = x; break; }
      }
      for (let x = w - 1; x >= 0; x--) {
        if (fg[y * w + x]) { rx = x; break; }
      }
      if (lx >= 0 && rx > lx + 20) {
        rowLeft[y] = lx;
        rowRight[y] = rx;
        if (y > h * 0.36 && y < h * 0.72) {
          centers.push((lx + rx) / 2);
        }
      }
    }

    centers.sort((a, b) => a - b);
    const axisX = centers.length > 0 ? centers[Math.floor(centers.length / 2)] : w / 2;

    // Find vertical bounds of the main cup body (rows with solid width near axis)
    let topY = h, botY = 0;
    for (let y = 0; y < h; y++) {
      if (rowLeft[y] >= 0 && rowLeft[y] < axisX && rowRight[y] > axisX) {
        if (y < topY) topY = y;
        if (y > botY) botY = y;
      }
    }

    // Estimate cup base width from rows just above the bottom shadow zone (82%..92% of cup height)
    const cupH = botY - topY;
    const baseHalfWidths = [];
    for (let y = Math.round(topY + cupH * 0.78); y < Math.round(topY + cupH * 0.90); y++) {
      if (rowLeft[y] >= 0 && rowRight[y] >= 0) {
        const hw = Math.min(axisX - rowLeft[y], rowRight[y] - axisX);
        if (hw > 40) baseHalfWidths.push(hw);
      }
    }
    baseHalfWidths.sort((a, b) => a - b);
    const maxBottomHalfW = baseHalfWidths.length > 0 ? baseHalfWidths[Math.floor(baseHalfWidths.length / 2)] * 1.03 : w * 0.25;

    // Trim neutral-gray contact shadow rows beneath the real cup base
    while (botY > topY + 200) {
      const lx = Math.max(0, Math.round(axisX - maxBottomHalfW * 0.7));
      const rx = Math.min(w - 1, Math.round(axisX + maxBottomHalfW * 0.7));
      let chromaSum = 0, cnt = 0;
      for (let x = lx; x <= rx; x++) {
        const i = (botY * w + x) * 4;
        chromaSum += Math.max(d[i], d[i+1], d[i+2]) - Math.min(d[i], d[i+1], d[i+2]);
        cnt++;
      }
      if (cnt > 0 && (chromaSum / cnt) < 10) {
        botY--;
      } else {
        break;
      }
    }

    // Reconstruct clean symmetric row spans:
    // - Upper 22% (lid zone, where bright left highlight may touch bg): use max(leftDist, rightDist) so shadowed right lid restores bright left lid!
    // - Bottom 18% (shadow zone, where cast shadow sticks out on one side): use min(leftDist, rightDist) capped by tapered cup base width!
    // - Middle body (22%..82%): fill full span [lx, rx] cleanly and cap asymmetry!
    const halfW = new Float32Array(h);
    for (let y = topY; y <= botY; y++) {
      if (rowLeft[y] < 0) continue;
      const dL = Math.max(0, axisX - rowLeft[y]);
      const dR = Math.max(0, rowRight[y] - axisX);
      const relY = (y - topY) / Math.max(1, cupH);

      if (relY < 0.24) {
        // Lid zone: take the wider valid side (usually crisp shadowed right side) so white highlight on left is 100% intact
        halfW[y] = Math.max(dL, dR);
      } else if (relY > 0.80) {
        // Bottom base zone: take the narrower side (removes cast shadow protruding on right) and cap at cup taper
        halfW[y] = Math.min(Math.min(dL, dR), maxBottomHalfW);
      } else {
        // Main body: use max if one side got slightly clipped, unless way wider than neighbor
        halfW[y] = Math.max(dL, dR);
      }
    }

    // Median smooth halfW vertically (window 7) to remove any 1-2px jaggies
    const smoothHW = new Float32Array(h);
    for (let y = topY; y <= botY; y++) {
      const win = [];
      for (let dy = -3; dy <= 3; dy++) {
        const yy = Math.max(topY, Math.min(botY, y + dy));
        if (halfW[yy] > 0) win.push(halfW[yy]);
      }
      win.sort((a, b) => a - b);
      smoothHW[y] = win.length ? win[Math.floor(win.length / 2)] : 0;
    }

    // Rebuild crisp solid fg mask from smooth symmetric envelope
    fg.fill(0);
    for (let y = topY; y <= botY; y++) {
      const hw = smoothHW[y];
      if (hw < 12) continue;
      // Slightly trim 1.5px inward to completely kill studio white rim halo
      const lx = Math.max(0, Math.round(axisX - hw + 1.5));
      const rx = Math.min(w - 1, Math.round(axisX + hw - 1.5));
      for (let x = lx; x <= rx; x++) {
        fg[y * w + x] = 1;
      }
    }
  }

  // Compute smooth anti-aliased alpha (1px feather + edge color decontamination)
  const alpha = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (!fg[p]) {
        alpha[p] = 0;
        continue;
      }
      // Count 3x3 fg neighbors for crisp 1px anti-aliasing
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          sum += fg[(y + dy) * w + (x + dx)];
        }
      }
      if (sum === 9) {
        alpha[p] = 255;
      } else {
        alpha[p] = Math.round((sum / 9) * 235);
      }
    }
  }

  // Apply alpha + unmix studio gray from semi-transparent edge pixels + tight crop
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    const br = rowBg[y*3], bg = rowBg[y*3+1], bb = rowBg[y*3+2];
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const a = alpha[p];
      d[p * 4 + 3] = a;
      if (a > 0 && a < 250) {
        const af = a / 255;
        const bArr = [br, bg, bb];
        for (let ch = 0; ch < 3; ch++) {
          const unmixed = (d[p * 4 + ch] - (1 - af) * bArr[ch]) / Math.max(af, 0.35);
          d[p * 4 + ch] = Math.max(0, Math.min(255, Math.round(unmixed)));
        }
      }
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.03);
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(w - cx, (maxX - minX + 1) + pad * 2);
  const ch = Math.min(h - cy, (maxY - minY + 1) + pad * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cw;
  outCanvas.height = ch;
  outCanvas.getContext('2d').drawImage(c, cx, cy, cw, ch, 0, 0, cw, ch);

  document.getElementById('out').textContent = JSON.stringify({
    w: cw, h: ch,
    bg: [Math.round(rowBg[12]), Math.round(rowBg[13]), Math.round(rowBg[14])],
    dataUrl: outCanvas.toDataURL('image/png')
  });
};
img.src = ${JSON.stringify(dataUri)};
</script></body></html>`;

  const tmpHtml = path.join(os.tmpdir(), `cutout-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmpHtml, html, 'utf8');

  const dumped = execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--dump-dom',
    'file:///' + tmpHtml.replace(/\\/g, '/'),
  ], { maxBuffer: 80 * 1024 * 1024, encoding: 'utf8' });

  fs.unlinkSync(tmpHtml);

  const match = dumped.match(/<pre id="out">([\s\S]*?)<\/pre>/);
  if (!match || match[1] === 'PENDING') {
    throw new Error(`Cutout failed for ${inputFile}`);
  }
  const parsed = JSON.parse(match[1]);
  const b64 = parsed.dataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(outPng, Buffer.from(b64, 'base64'));
  results.push({ input: inputFile, output: outPng, width: parsed.w, height: parsed.h, detectedBg: parsed.bg });
}

// Render dark-background (#0B0D12) Gate 1 cutout white-fringe audit sheet
const cards = results.map((r, i) => {
  const uri = 'data:image/png;base64,' + fs.readFileSync(r.output).toString('base64');
  return `
  <div class="panel">
    <div class="label">SKU ${i + 1}: ${path.basename(r.output)} (${r.width}×${r.height}) · 检测底色 rgb(${r.detectedBg.join(',')})</div>
    <div class="stage">
      <img class="full" src="${uri}" />
      <div class="zoom-box">
        <span>杯盖边缘 2.2× 放大</span>
        <img class="zoom" src="${uri}" />
      </div>
    </div>
  </div>`;
}).join('\n');

const qaHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { width: 1800px; background: #0B0D12; color: #E4E4E7; font-family: "Microsoft YaHei", sans-serif; padding: 36px; }
  h1 { font-size: 26px; margin-bottom: 22px; letter-spacing: 0.04em; }
  .row { display: grid; grid-template-columns: repeat(${results.length}, 1fr); gap: 28px; }
  .panel { background: #0B0D12; border: 1px solid #27272A; border-radius: 16px; overflow: hidden; }
  .label { background: #18181B; padding: 12px 18px; font-size: 15px; border-bottom: 1px solid #27272A; }
  .stage { position: relative; height: 820px; display: flex; align-items: center; justify-content: center; padding: 36px; background: #0B0D12; }
  .full { max-width: 82%; max-height: 740px; object-fit: contain; }
  .zoom-box {
    position: absolute; right: 18px; bottom: 18px; width: 250px; height: 250px;
    border: 2px solid #FACC15; border-radius: 12px; overflow: hidden; background: #0B0D12;
  }
  .zoom-box span {
    position: absolute; top: 6px; left: 8px; z-index: 2; font-size: 12px;
    background: rgba(0,0,0,0.75); color: #FACC15; padding: 2px 8px; border-radius: 6px;
  }
  .zoom { position: absolute; width: 210%; left: -12%; top: -6%; }
</style></head><body>
  <h1>GATE 1 · 深暗底 (#0B0D12) 抠图白边质检图 — 确认杯盖完整、零白边、零底影</h1>
  <div class="row">${cards}</div>
</body></html>`;

const qaTmp = path.join(os.tmpdir(), `qa-cutout-${Date.now()}.html`);
fs.writeFileSync(qaTmp, qaHtml, 'utf8');
execFileSync(chrome, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--window-size=1800,980',
  '--hide-scrollbars',
  `--screenshot=${qaOut}`,
  'file:///' + qaTmp.replace(/\\/g, '/'),
], { stdio: 'inherit' });
fs.unlinkSync(qaTmp);

console.log(JSON.stringify({ ok: true, qaOut, results }, null, 2));
