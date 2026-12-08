/**
 * Cross-platform browser executable & CJK font discovery utilities (Windows / macOS / Linux).
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

export function findBrowserExecutable(explicitPath = null) {
  if (explicitPath && fs.existsSync(explicitPath)) return explicitPath;

  const envVars = ['CHROME_PATH', 'REMOTION_BROWSER_EXECUTABLE', 'PUPPETEER_EXECUTABLE_PATH'];
  for (const k of envVars) {
    if (process.env[k] && fs.existsSync(process.env[k])) return process.env[k];
  }

  const platform = process.platform;
  const candidates = [];

  if (platform === 'win32') {
    candidates.push(
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(os.homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
    );
  } else if (platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/snap/bin/chromium',
      '/usr/bin/microsoft-edge'
    );
  }

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }

  // Fallback PATH lookup on Unix
  if (platform !== 'win32') {
    for (const bin of ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']) {
      try {
        const resolved = execFileSync('which', [bin], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        if (resolved && fs.existsSync(resolved)) return resolved;
      } catch {
        // ignore
      }
    }
  }

  return null;
}

export function getFontSearchDirs() {
  const home = os.homedir();
  if (process.platform === 'win32') {
    return [
      'C:\\Windows\\Fonts',
      path.join(home, 'AppData', 'Local', 'Microsoft', 'Windows', 'Fonts'),
    ].filter((d) => fs.existsSync(d));
  }
  if (process.platform === 'darwin') {
    return [
      '/System/Library/Fonts',
      '/System/Library/Fonts/Supplemental',
      '/Library/Fonts',
      path.join(home, 'Library', 'Fonts'),
    ].filter((d) => fs.existsSync(d));
  }
  return [
    '/usr/share/fonts',
    '/usr/local/share/fonts',
    path.join(home, '.local', 'share', 'fonts'),
    path.join(home, '.fonts'),
  ].filter((d) => fs.existsSync(d));
}

function collectFontFiles(dir, maxDepth = 3, depth = 0, out = []) {
  if (depth > maxDepth) return out;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      collectFontFiles(full, maxDepth, depth + 1, out);
    } else if (/\.(ttf|otf|ttc)$/i.test(e.name)) {
      out.push(full);
    }
  }
  return out;
}

export function discoverCjkFontCandidates() {
  const dirs = getFontSearchDirs();
  const allFiles = [];
  for (const d of dirs) collectFontFiles(d, 3, 0, allFiles);

  const byBaseLower = new Map();
  for (const f of allFiles) {
    const key = path.basename(f).toLowerCase();
    if (!byBaseLower.has(key)) byBaseLower.set(key, f);
  }

  const findAny = (names) => {
    for (const n of names) {
      const exact = byBaseLower.get(n.toLowerCase());
      if (exact) return exact;
      const partial = allFiles.find((f) => path.basename(f).toLowerCase().includes(n.toLowerCase()));
      if (partial) return partial;
    }
    return null;
  };

  const presets = [
    { id: 'F1', label: '思源宋体 / 华文宋体 SemiBold (东方雅致/高端茶饮)', names: ['NotoSerifSC-VF.ttf', 'NotoSerifCJKsc-SemiBold.otf', 'NotoSerifCJK-Regular.ttc', 'Songti.ttc', 'STSong.ttf', 'simsun.ttc'], weight: 600, tracking: '0.08em' },
    { id: 'F2', label: '思源宋体 / 宋体 Light (纤细杂志/轻盈高级)', names: ['NotoSerifSC-VF.ttf', 'NotoSerifCJKsc-Light.otf', 'Songti.ttc', 'STSong.ttf'], weight: 300, tracking: '0.12em' },
    { id: 'F3', label: '思源黑体 / 苹方 Light (现代极简/清爽感)', names: ['NotoSansSC-VF.ttf', 'PingFang.ttc', 'NotoSansCJKsc-Light.otf', 'NotoSansCJK-Regular.ttc', 'Hiragino Sans GB.ttc'], weight: 300, tracking: '0.10em' },
    { id: 'F4', label: '思源黑体 / 苹方 Medium (干净商业/全能稳健)', names: ['NotoSansSC-VF.ttf', 'PingFang.ttc', 'NotoSansCJKsc-Medium.otf', 'Hiragino Sans GB.ttc', 'msyh.ttc'], weight: 500, tracking: '0.08em' },
    { id: 'F5', label: '思源黑体 / 黑体 Bold (醒目冲击/快消爆品)', names: ['NotoSansSC-VF.ttf', 'NotoSansCJKsc-Bold.otf', 'PingFang.ttc', 'STHeiti Medium.ttc', 'simhei.ttf'], weight: 700, tracking: '0.06em' },
    { id: 'F6', label: '等线细体 / 华文细黑 (修长纤细)', names: ['Dengl.ttf', 'STHeiti Light.ttc', 'YuGothL.ttc', 'wqy-microhei.ttc'], weight: 300, tracking: '0.12em' },
    { id: 'F7', label: '微软雅黑 Light / 冬青黑体 (通透清爽/轻饮)', names: ['msyhl.ttc', 'Hiragino Sans GB.ttc', 'Deng.ttf', 'wqy-zenhei.ttc'], weight: 300, tracking: '0.10em' },
    { id: 'F8', label: '仿宋 / 楷体 (古风诗意/东方茶韵)', names: ['simfang.ttf', 'STFangsong.ttf', 'Kaiti.ttc', 'simkai.ttf', 'STKaiti.ttf'], weight: 400, tracking: '0.12em' },
  ];

  const found = [];
  const seenKey = new Set();
  for (const p of presets) {
    const fullPath = findAny(p.names);
    if (!fullPath) continue;
    const dedup = `${path.basename(fullPath)}@${p.weight}`;
    if (seenKey.has(dedup)) continue;
    seenKey.add(dedup);
    found.push({
      id: `F${found.length + 1}`,
      label: p.label,
      file: path.basename(fullPath),
      fullPath,
      weight: p.weight,
      tracking: p.tracking,
    });
  }

  return found;
}
