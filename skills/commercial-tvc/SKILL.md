---
name: commercial-tvc
description: >-
  Production-grade commercial brand TVC pipeline using a 3-layer hybrid workflow:
  4K transparent product stills + Google Flow (Veo 3.1 - Fast) macro footage with native ASMR foley
  + Remotion/FFmpeg 50fps code compositing. Includes 3 anti-failure quality gates (pre-shoot 0-credit blind audit,
  12-frame clip inspection & zero-credit truncation + audio purity filtering, pre-render 9-grid audit)
  and pluggable editing packs (pack_01, pack_02...).
  Use when creating a 9:16 commercial product video for beverage, dessert, bakery, coffee, or FMCG brands,
  analyzing a reference commercial video for pack expansion, or auditing commercial TVC assets.
---

# Commercial TVC — 三层混合商业大片总控 Skill

本 Skill 将商业 TVC 拆分为三个 100 分专精层：
1. **静帧锁品牌（~70% 画面）**：4K 双品静帧抠透明底 + 90° 正俯拍满版桌面 + 品牌定制字体与配色，保证 Logo、器型与中文字体零变形。
2. **Google Flow 拍核心肉片（~30% 画面）**：内置浏览器操控 `https://flow.google.com/`（`Veo 3.1 - Fast`）仅拍摄核心高速流体/微距动作片段，并通过英文控音咒语白薅纯净原生 ASMR 音效（水花、奶浪、脆壳咔嚓声）。
3. **代码精确合片（Remotion + FFmpeg）**：按选定剪辑包（如 `pack_01`）精确复刻商业转场、按鼓点混音、输出 `1080×1920 · 50fps` 商业成片。

> **核心原则**：底层物理底线与三道质检闸门固定不可破；配色、字体、文案与版式坚持**一牌一策**，严禁照搬参考片或旧品牌残留。

---

## 目录导航（按需读取，隔离上下文）

- 底层物理底线 & 4 档质地分级：[references/physics-and-textures.md](references/physics-and-textures.md)
- 流体 / 饮品镜头拍摄规范：[references/shot-rules-liquid.md](references/shot-rules-liquid.md)
- 固体 / 甜品 / 烘焙镜头拍摄规范：[references/shot-rules-solid.md](references/shot-rules-solid.md)
- 三道防翻车质检闸门规范：[references/quality-gates.md](references/quality-gates.md)
- 新爆款扩包规范（`pack_02`+）：[references/pack-expansion.md](references/pack-expansion.md)
- 剪辑包注册表：[packs/registry.json](packs/registry.json)
- 1 号剪辑包（8 幕快剪 22s 商业大片）：[packs/pack_01/spec.md](packs/pack_01/spec.md)

---

## 工作流总控（5 阶段 + 3 道闸门）

每次执行新品牌任务时，在工作区下创建独立项目目录（如 `tvc-<brand-slug>/`），并按以下顺序严格推进，**严禁跳过闸门直接烧视频积分**。

### Stage 0：选包路由与官网调研（0 积分）
1. 读取 [packs/registry.json](packs/registry.json) 选择剪辑包（默认 `pack_01`）并阅读其 `spec.md`。
2. 阅读 [references/physics-and-textures.md](references/physics-and-textures.md)。
3. **联网核实品牌与双品真相**（严禁靠记忆编造）：
   - 核实两款 SKU 的真实官方全称、核心配料（精确到茶底/奶底/果肉/配料长相）、器型外观（透明冰杯/纸杯/杯贴样式/热饮冷饮/固态甜品形态）。
   - 核实官网/当季官方海报色盘，提炼主背景色、主文字色、强调色、高反差辅助底色。**严禁照搬参考片颜色，严禁把企业 App Logo 主色生搬进当季风味画面。**
4. 按每个镜头的品类路由读取对应规则：
   - 含液体/茶汤/鲜奶/咖啡/冰块/水花/烘焙豆 → 读取 [references/shot-rules-liquid.md](references/shot-rules-liquid.md)
   - 含厚酸奶/干巴酪/芝士蛋糕/可颂/切苹果糖/固体蘸酱 → 读取 [references/shot-rules-solid.md](references/shot-rules-solid.md)

### Stage 1：静帧、字体样张与提示词草案（0 积分）
1. 生成双品 4K 静帧图（纯色干净背景便于精准抠图）与 90° 正俯拍大尺度满版桌面图（单颗主原料占画宽 ~20%，满版铺开让产品压在原料上）。
   - 若包含特殊造型成品（蛋糕、可颂、异形甜品），同步生成对应镜头的高清首帧参考图（供 Google Flow 图生视频用）。
2. 运行脚本做自动抠透明底并生成**深暗底防白边质检图**：
   ```powershell
   node .agents/skills/commercial-tvc/scripts/cutout_and_edge_check.mjs --inputs <cup1.png>,<cup2.png> --out-dir <project>/assets/stills
   ```
3. 运行脚本用本次真实产品主标题生成 **6–8 款本机字体同屏对比样张图**：
   ```powershell
   node .agents/skills/commercial-tvc/scripts/generate_font_sheet.mjs --title "<产品主标题>" --subtitle "<副标题>" --bg "<品牌主背景色>" --fg "<品牌主字色>" --out <project>/qa/gate1-font-sheet.png
   ```
4. 编写完整分镜文案表与 Google Flow 英文 Prompt 草案（5 段核心肉片，严格套用 5 块公式 + 控音后缀）。

### Gate 1：开拍前 0 积分独立盲审（必须过关才能进 Google Flow）
按 [references/quality-gates.md](references/quality-gates.md) 执行 Gate 1：
- 启动独立盲审（子代理或冷视角逐项核验），检查：配料与官网一致、色盘未串味、无旧品牌残留词、抠图深底零白边、俯拍桌面 90° 满版无光板木桌、白色食物未配纯白底、咖啡豆/坚果未泡水、手部卫生红线、特殊造型走首帧图生、Prompt 含顶部 26% 留白与控音后缀。
- **最多返修 1 轮**。将字体样张、深底抠图质检图、俯拍桌面与 Prompt 草案交由用户确认选定字体并拍板后，再进入 Stage 2。

### Stage 2：内置浏览器操控 Google Flow 拍 5 段核心肉片
1. 启动 `browser` 子代理打开 `https://flow.google.com/`；如未登录，暂停请用户在浏览器窗口手动登录一次并关闭欢迎弹窗，确认后继续全自动操作。
2. 新建项目，选择模型 **`Veo 3.1 - Fast`**，严格按剪辑包比例与风险倍数生成：
   - S3 / S4 / S5：竖屏 `9:16`
   - S6A / S6B 上半屏：横屏 `16:9`
   - 稳镜头（纯液体、奶浪、干态咖啡豆翻滚）设 `x1`；高风险动作/交互镜（切果、蘸酱、抛洒易穿帮）设 `x3` 并行盲选；特殊造型成品上传高清首帧图走 Image-to-Video。
3. 渲染完成后下载全部素材到本地 `<project>/assets/raw-clips/`。

### Gate 2：12 帧高密度验片 + 零积分截断 + 原声筛纯
按 [references/quality-gates.md](references/quality-gates.md) 执行 Gate 2：
1. 对每段原片运行 12 帧高密度抽帧拼图脚本：
   ```powershell
   node .agents/skills/commercial-tvc/scripts/extract_12frames.mjs --input <clip.mp4> --out <project>/qa/gate2-<slot>-12frames.png
   ```
2. 对照前景真实产品图逐帧验片，标出最稳、零穿帮的 **2.0s–2.2s 有效时间窗口**；后半段变形/冒籽/穿帮的镜头直接通过起止时间截断救回，**0 积分不重拍**（仅在全段严重穿帮时返修重拍，最多 1 轮）。
3. 运行音频筛纯与混音分析脚本：
   ```powershell
   node .agents/skills/commercial-tvc/scripts/inspect_and_mix_audio.mjs --clips-json <project>/clips-manifest.json --bgm <bgm.mp3> --out <project>/assets/audio/final-mix.wav
   ```
   剔除混入杂音/钢琴声/人声的轨，只保留 100% 纯净的水花/奶浪/咔嚓 ASMR 原声，在关键动作瞬间对 BGM 做轻度 ducking 后按鼓点混音。

### Stage 3 & Gate 3：代码合片 + 9 宫格终审 + 50fps 导出
1. 将 `<skill>/packs/pack_01/remotion-template/` 复制到 `<project>/remotion/`，写入本次品牌专属 `src/config.json`（确认 0 旧品牌残留），安装依赖并检查静态资源完整性。
2. 先用 Remotion 渲染 9 帧关键画面并拼出 **3×3 9 宫格全片质检预览图**：
   ```powershell
   node .agents/skills/commercial-tvc/scripts/build_9grid_preview.mjs --project <project>/remotion --out <project>/qa/gate3-9grid.png
   ```
3. 执行 Gate 3 机检（分辨率、帧率、音轨电平、文件齐全）+ 9 宫格终审（文字不遮挡、居中平衡、对比度足够、双杯比例协调，最多返修 1 轮），展示 9 宫格给用户确认。
4. 确认无误后导出 `1080×1920 · 50fps` 终版成片 `<project>/output/<brand>-tvc-50fps.mp4` 并用 `ffprobe` 校验输出规格。

---

## 扩充新爆款剪辑包（两步走）
当用户提供一条新的参考视频要求做成新风格模板（如 `pack_02`）时，严格按 [references/pack-expansion.md](references/pack-expansion.md) 执行：
- **第 1 步（只分析不改 Skill）**：运行 `scripts/analyze_reference.mjs` 输出 9 镜分镜总览与关键转场逐帧放大图，评估是否适合做成新剪辑包。
- **第 2 步（扩包与注册）**：用户确认后，按品牌中立规范构建 `packs/pack_02/` 并注册进 `packs/registry.json`，跑一遍结构自检。
