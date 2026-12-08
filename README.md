# commercial-tvc-skill

> 面向 AI Agent（Antigravity / Codex / Claude Code 等）的 **9:16 商业品牌 TVC 三层混合生产 Skill**。  
> 全程无需 After Effects，零 Python 依赖，开箱支持 Windows / macOS / Linux。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## 灵感致谢

本 Skill 的三层混合管线思路、8 幕快剪结构与三道防翻车质检方法论，源于 **Serena 木瓜（[@369Serena](https://x.com/369Serena)）** 的实操长文：[《超干货 | Gemini 4 Neon + Google Flow，一键搞定 TVC 品牌大片》](https://x.com/369Serena/status/2129845197198827522)。  
本仓库是在该思路基础上，用纯 Node.js + FFmpeg + Chrome + Remotion 工程化落地的**品牌中立、可复用开源实现**（实测演示参考：[@AHAUJDD 实测帖](https://x.com/AHAUJDD/status/2130182731112054951)）。

---

## 核心特性

1. **三层分工（省积分、稳 Logo、不乱码）**
   - **~70% 静帧锁品牌**：2K/4K 双品透明底抠图 + 90° 满版俯拍桌面 + 本地真实 CJK 字体，保证杯身 Logo 与中文字体零变形。
   - **~30% 核心肉片**：通过浏览器操控 Google Flow（`Veo 3.1 - Fast`）仅生成 **5 段 2 秒**微距高速镜头（S3–S5 `9:16`、S6A–S6B `16:9`），并附英文控音后缀提取原生 ASMR 音效（水花、奶浪、脆壳咔嚓声）。
   - **Remotion + FFmpeg 代码合片**：精确复刻商业转场（悬浮钩子、破框展示、电梯换杯、三栏反向滚屏、5 秒定版 KV），按鼓点混音并导出 `1080×1920 · 50fps` 成片。
2. **三道防翻车质检闸门（每关最多返修 1 轮，防死循环）**
   - **Gate 1（开拍前 0 积分独立盲审）**：8 款本地字体同屏对比卡 + `#0B0D12` 深暗底 2.2× 放大抠图白边质检 + 官网配料与色盘核实。
   - **Gate 2（下片后 12 帧高密度验片 + 原声筛纯）**：每段自动抽 12 帧标精准秒数，后半段变形直接代码截断（0 积分救片）；拆分 `.wav` 筛掉 AI 偷加的钢琴/背景音乐轨，只留纯净物理 ASMR。
   - **Gate 3（出片前 9 宫格终审）**：单次 bundle 极速渲染全片 8 幕 9 宫格预览，确认文字零遮挡、对比度充足后再导出 50fps MP4。
3. **零 Python 依赖 · 跨平台自动化脚本**
   - `scripts/cutout_and_edge_check.mjs`：针对浅色/象牙白杯盖易被普通色差抠穿的实测暗坑，内置中性灰识别 + Sobel 边缘墙 + 轴对称包络 + 杯底灰影削平算法。
   - `scripts/platform_utils.mjs`：自动发现 Windows / macOS / Linux 本机 Chrome/Edge 与 CJK 字体目录。
4. **可插拔剪辑包架构（`packs/registry.json`）**
   - 内置品牌中立的 1 号模板 `pack_01`（22s · 8 幕商业快剪）。
   - 配套 `scripts/analyze_reference.mjs` 与 `references/pack-expansion.md`，刷到新爆款参考视频时可两步扩充 `pack_02`、`pack_03`，底层物理与质检规则自动复用。

---

## 前置依赖

- **Node.js** `>= 20`（自带 `npm`）
- **FFmpeg & ffprobe**（已加入系统 `PATH`）
- **Google Chrome / Chromium / Edge**（供无头脚本渲染样张、抠图与 Remotion 出片；非默认路径可通过 `CHROME_PATH` 环境变量指定）
- **Google Flow 账号**（[https://flow.google.com/](https://flow.google.com/)，用于生成 5 段核心微距肉片，亦可在内置生图不可用时用 `Nano Banana 2.1` 0 积分出 2K 静帧）

---

## 快速安装

### 方式 A：使用 Skills CLI 一键安装（推荐）

```bash
npx skills add ahaujdd/commercial-tvc-skill
```

### 方式 B：手动复制进项目或全局 Skill 目录

```bash
git clone https://github.com/ahaujdd/commercial-tvc-skill.git
# 复制到你的项目 .agents/skills/ 目录（或个人全局 skills 目录）
cp -r commercial-tvc-skill/skills/commercial-tvc <your-workspace>/.agents/skills/commercial-tvc
```

---

## 使用方式

安装完成后，新开一个对话，直接对你的 AI Agent 说：

> 「用 `commercial-tvc` Skill，帮 [品牌名] 的「[SKU 1] × [SKU 2]」做一支 9:16 商业大片。」

或者当你刷到一条新风格参考视频想扩充 2 号模板时：

> 「按 `commercial-tvc` Skill 的扩包规范，先逐帧分析这条参考视频 `<本地路径.mp4>`，只分析不改 Skill。」

---

## 仓库目录结构

```text
skills/commercial-tvc/
├── SKILL.md                           # 总控入口（5 阶段流程 + 三道闸门路由）
├── references/
│   ├── physics-and-textures.md        # 底层物理底线、4 档质地分级、卫生红线与控音规则
│   ├── shot-rules-liquid.md           # 流体 / 饮品 / 干态烘焙豆拍摄规范与英文 Prompt 公式
│   ├── shot-rules-solid.md            # 固体甜品 / 厚酪 / 烘焙首帧图生视频拍摄规范
│   ├── quality-gates.md               # Gate 1 / Gate 2 / Gate 3 逐项检查表
│   └── pack-expansion.md              # 刷到新爆款扩充 pack_02+ 的两步规范
├── packs/
│   ├── registry.json                  # 可插拔剪辑包注册表
│   └── pack_01/
│       ├── spec.md                    # 22s 8 幕商业快剪分镜时间轴（品牌中立）
│       └── remotion-template/         # 1080x1920 50fps Remotion 工程模板（config.json 驱动）
└── scripts/
    ├── platform_utils.mjs             # Windows / macOS / Linux 浏览器与 CJK 字体探测
    ├── generate_font_sheet.mjs        # Gate 1：8 款本机字体同屏对比样张生成器
    ├── cutout_and_edge_check.mjs      # Gate 1：边缘保护抠图 + #0B0D12 深暗底防白边质检
    ├── extract_12frames.mjs           # Gate 2：12 帧带精确秒数高密度验片拼图
    ├── inspect_and_mix_audio.mjs      # Gate 2：原声信号检测提取 + BGM ducking 混音
    ├── build_9grid_preview.mjs        # Gate 3：单次 bundle 9 宫格全片终审图
    ├── render_tvc_mp4.mjs             # 终版 1080x1920 50fps MP4 渲染 + ffprobe 校验
    └── analyze_reference.mjs          # 参考视频 9 镜拆解与转场逐帧放大（扩包用）
```

---

## 免责声明与合规说明

- 本仓库仅包含品牌中立的工作流说明、代码模板与自动化脚本，**不包含任何第三方品牌的商标、静帧或视频素材**。
- 使用本 Skill 生成真实品牌的练习/演示作品并在公开平台发布时，请务必明确标注「个人 AI 工作流学习实测 / 非官方广告」，避免侵犯品牌商标或版权。

## License

[MIT](LICENSE)
