# 扩充新爆款剪辑包规范（Pack Expansion）

当用户在抖音、小红书等平台刷到新的商业广告节奏（如电影慢镜、大字快闪、产品拆解）并想加入本 Skill 时，严格按以下两步执行。

---

## 第 1 步：只分析，不改 Skill

1. 运行参考片逐帧拆解脚本：
   ```powershell
   node .agents/skills/commercial-tvc/scripts/analyze_reference.mjs --input <ref.mp4> --out-dir <work>/ref-analysis
   ```
   产出：
   - `overview-9grid.png`：全片等距分镜总览图（标起止时间）
   - `transitions/`：关键转场前后的逐帧放大条带图（用于看清硬切/擦除/位移/缩放模糊）
2. 人工+AI 审图拆解并向用户输出分析报告：
   - 全片分几幕、每幕时长与内容、节奏 BPM
   - 原片转场手法与是否可用 Remotion/代码 100% 复刻
   - 明确分工：哪些镜头需 Google Flow 实拍（及比例 `9:16` / `16:9`），哪些用 4K 静帧+代码合成
   - 评估结论：适不适合沉淀为通用新剪辑包（`pack_02`、`pack_03`…）
3. **停下来等待用户确认**，本步严禁改动 `.agents/skills/commercial-tvc/` 内任何文件。

---

## 第 2 步：品牌中立化封装并注册路由

收到用户确认后：
1. 在 `packs/pack_XX/` 下新建：
   - `spec.md`：纯品牌中立的分镜表、幕数、时间轴、槽位比例、转场参数与文字安全区说明。
   - `remotion-template/`：完全由 `config.json` 驱动的 Remotion 工程模板，**不得出现任何参考片品牌名、固定配色、特定配料名或粒子硬编码**。
2. 在 `packs/registry.json` 中注册新包条目（`id`, `name`, `durationSec`, `fps`, `resolution`, `flowSlots`, `bestFor`, `path`）。
3. 跑一遍自检：
   - 校验 `packs/registry.json` 为合法 JSON 且指向路径全部存在。
   - 检索新 `remotion-template/` 中无参考片品牌残留词。
   - 确认底层 [references/physics-and-textures.md](physics-and-textures.md) 与三道质检闸门自动生效。
