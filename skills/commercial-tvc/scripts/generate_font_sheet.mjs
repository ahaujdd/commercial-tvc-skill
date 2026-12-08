#!/usr/bin/env node
/**
 * Generate an 8-font side-by-side comparison sheet using local installed CJK fonts.
 * Usage:
 *   node generate_font_sheet.mjs --title "新品商业主标题" --subtitle "原叶鲜饮 · 品牌双绝" --bg "#F4EFE6" --fg "#1F2E24" --out qa/gate1-font-sheet.png
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { discoverCjkFontCandidates, findBrowserExecutable } from './platform_utils.mjs';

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
const title = args.title || '新品商业大片主标题';
const subtitle = args.subtitle || 'SIGNATURE SEASONAL DUO · 真实原叶现泡';
const bg = args.bg || '#F5F0E6';
const fg = args.fg || '#1D2820';
const accent = args.accent || '#8B6D43';
const outPath = path.resolve(args.out || 'gate1-font-sheet.png');

const candidates = discoverCjkFontCandidates();

if (candidates.length === 0) {
  throw new Error('No local CJK fonts found. Install Noto Sans/Serif SC or system CJK fonts.');
}

const fontFacesCss = candidates
  .map((c, idx) => {
    const fileUrl = 'file:///' + c.fullPath.replace(/\\/g, '/');
    return `@font-face { font-family: "SampleFont${idx}"; src: url("${fileUrl}"); font-weight: 100 900; }`;
  })
  .join('\n');

const cardsHtml = candidates
  .map(
    (c, idx) => `
    <div class="card">
      <div class="meta">
        <span class="badge">${c.id}</span>
        <span class="name">${c.label}</span>
        <span class="file">${c.file} · w${c.weight}</span>
      </div>
      <div class="preview">
        <div class="eyebrow">SEASONAL SIGNATURE · GATE 1 FONT AUDIT</div>
        <div class="headline" style="font-family: 'SampleFont${idx}', sans-serif; font-weight: ${c.weight}; letter-spacing: ${c.tracking};">${title}</div>
        <div class="subline" style="font-family: 'SampleFont${idx}', sans-serif; font-weight: ${Math.min(c.weight, 400)};">${subtitle}</div>
      </div>
    </div>`
  )
  .join('\n');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  ${fontFacesCss}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1920px;
    background: #111317;
    color: #F4F4F5;
    font-family: "Microsoft YaHei", sans-serif;
    padding: 36px 40px 44px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 24px;
    border-bottom: 1px solid rgba(255,255,255,0.12);
    padding-bottom: 16px;
  }
  header h1 { font-size: 28px; font-weight: 600; letter-spacing: 0.04em; }
  header p { font-size: 16px; color: #A1A1AA; }
  .grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 22px;
  }
  .card {
    background: #181B22;
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 18px;
    overflow: hidden;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 18px;
    background: #1E222B;
    border-bottom: 1px solid rgba(255,255,255,0.08);
  }
  .badge {
    background: #EAB308;
    color: #111317;
    font-weight: 700;
    font-size: 15px;
    padding: 3px 10px;
    border-radius: 999px;
  }
  .name { font-size: 16px; font-weight: 500; color: #F4F4F5; flex: 1; }
  .file { font-size: 13px; color: #9CA3AF; font-family: Consolas, monospace; }
  .preview {
    background: ${bg};
    color: ${fg};
    padding: 38px 32px;
    text-align: center;
    min-height: 220px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
  }
  .eyebrow {
    font-size: 14px;
    letter-spacing: 0.24em;
    color: ${accent};
    margin-bottom: 14px;
    font-weight: 600;
  }
  .headline {
    font-size: 56px;
    line-height: 1.15;
    margin-bottom: 14px;
  }
  .subline {
    font-size: 22px;
    opacity: 0.82;
    letter-spacing: 0.08em;
  }
</style>
</head>
<body>
  <header>
    <h1>GATE 1 · 本机字体同屏对比样张（0 积分挑字）</h1>
    <p>背景色 ${bg} · 主字色 ${fg} · 共 ${candidates.length} 款候选</p>
  </header>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
const tmpHtml = path.join(os.tmpdir(), `font-sheet-${Date.now()}.html`);
fs.writeFileSync(tmpHtml, html, 'utf8');

const chrome = findChrome();
const rows = Math.ceil(candidates.length / 2);
const height = 140 + rows * 310;

execFileSync(chrome, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  `--window-size=1920,${height}`,
  '--hide-scrollbars',
  `--screenshot=${outPath}`,
  'file:///' + tmpHtml.replace(/\\/g, '/'),
], { stdio: 'inherit' });

fs.unlinkSync(tmpHtml);
console.log(JSON.stringify({ ok: true, outPath, count: candidates.length, fonts: candidates.map(c => ({ id: c.id, file: c.file, weight: c.weight, label: c.label })) }, null, 2));
