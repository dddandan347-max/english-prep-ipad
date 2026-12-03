# 📱 研六精读 Pro (EngPrep Pro for iPadOS)

专为 **iPad + Apple Pencil** 打造的 **考研英语（一）& 大学英语六级（CET-6）** 纯本地沉浸式备考 App。

## ✨ 核心特性
- **真题全量内置**：开箱内置 **2010–2025（16年）考研英语（一）全套真题** + **近 5 年大学英语六级真题**（支持「单篇 18 分钟即刷即改」与「整套全真模考」双入口，并内置 AI 新题导入工作台）。
- **原生级 Apple Pencil 手笔分离**：基于 `PointerEvent` 严格区分 `pen`（落笔即画，支持压感粗细、直线吸附荧光笔与橡皮擦）与 `touch`（手指顺滑滚屏、点词、排除选项），支持可折叠「段落逻辑批注边栏」，做题笔迹与考后复盘红笔自动分图层隔离（支持无痕二刷/三刷与历次对比）。
- **严格模考盲标 vs 自由练习即查**：模考态轻点生词只打波浪线盲标不剧透词义；批改精读态 0 延迟展示大纲释义、真人发音、形近易混词对比、16年真题同源原句检索，并自动调用 **DeepSeek V3** 分析当前真题句中的**精准语境义与熟词僻义预警**（永久缓存）。
- **主观题双模输入 + DeepSeek R1 考纲精批**：支持键盘 / Apple Pencil 随手写 Scribble，以及 **纸质手写拍照 → iOS 原生离线 Vision OCR 转文字 → DeepSeek 按 0.5 分采分点/五档制精批**。
- **iPad AnkiMobile 双通道直连**：
  1. **单点秒跳回**：通过 `anki://x-callback-url/addnote` 0.3 秒在 iPad Anki 建卡并自动跳回本 App。
  2. **交卷批量直出 `.apkg`**：纯本地通过 `sql.js + JSZip` 生成带护眼/暗黑自适应样式的【语境熟词僻义卡】与【考研长难句拆解卡】`.apkg` 牌组包，一键分享导入 Anki。
- **免 Mac 云端打包 + SideStore 每周自动续签**：推送代码至 GitHub 自动产出 `.ipa` 并更新 `altsource.json` 无线更新源；详见 [docs/SIDESTORE_AUTO_RESIGN.md](./docs/SIDESTORE_AUTO_RESIGN.md)。

## 🚀 本地开发与预览
```bash
npm install
npm run dev
```
