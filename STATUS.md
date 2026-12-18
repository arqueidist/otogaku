# OtoGaku（音学工坊）状态

- **最后更新**：2026-12-18 10:05 +08:00（Antigravity）
- **项目路径**：`C:\Users\wangx\.gemini\antigravity\scratch\otogaku`（独立 Git 仓库 `arqueidist/otogaku`，`main` 分支，GitHub Pages 自动部署）
- **当前阶段**：**MVP 全部 8 任务完工 + 独立整库代码评审修复 + 375px 手机与 1280px 桌面实机浏览器验收通过！**

## 已交付核心功能（9 套单测 37/37 全绿，`tsc --noEmit` 与 `npm run build` 0 错误）
- **纯乐理核心引擎**（`src/theory/`）：音高/MIDI/VexFlow 按调号与借用和弦升降号拼写（含 `Gb` 大调 `Cb`）、固定唱名 vs 首调级数、12 大调+关系小调、日系和弦/分数和弦/借用 `IVm`/`bVI`/`bVII`、4 弦贝斯指板同音异品等价映射、5 种日系伴奏编译。
- **离线音频与持久化**（`src/audio/`、`src/store/`）：Tone.js 温暖钢琴/电贝斯/鼓分轨引擎（支持 0.75x 慢速、独奏贝斯、动态切 8/4 小节、外部停止同步）、本地音频原生 `preservesPitch` 变速 + 220Hz 贝斯透视滤波 + 高精度 rAF A-B 循环 + Tap Tempo、嵌套字段容错的 `localStorage` 与 `OTOGAKU1:` 存档码导入导出。
- **4 大核心页签 + 全局乐理图鉴**：
  1. **闯关（Quest）**：5 章 20 关（`1-1`～`5-4` 含 8 小节综合扒谱 + 顺序旋律槽位终极 Boss）、每题后“💡 刚刚这是啥？”人话揭晓卡、可折叠实时五线谱（答题前自动隐藏答案防剧透）。
  2. **练耳（Arcade）**：抓贝斯根音、日系套路盲盒、和弦情绪快猜、旋律音程捕手（4 模式 × 3 难度 + 连击 + 错题回放）。
  3. **五线谱（Staff）**：高/低/大谱表 × 4 级阶梯 + 无压力练习 / 2 分钟冲刺 + 贝斯有效音域保护（记谱 `E2–G4`）+ 4 级块状和弦。
  4. **工坊（Studio）**：自由实验台（6 套日系预设、可编辑 4/8 小节、12 调移调、钢琴/贝斯/鼓分轨、实时大谱表）+ 本地音频扒谱台（波形、A-B 循环、0.5x–1.0x 变速不变调、220Hz 贝斯透视、单曲草稿本）。
  5. **全局 `📖 人话乐理图鉴`**：20 条收集式解锁词条，每条均支持一键试听。

## 启动与后续
- 本地开发：`npm run dev`；预览构建产物：`npm run preview`（产物在 `dist/`，含 `manifest.webmanifest` 与 `sw.js`，可直接部署至 GitHub Pages / Cloudflare Pages）。
- 线上访问：在 GitHub 仓库 `Settings -> Pages -> Source` 选择 `GitHub Actions` 后自动发布至 `https://arqueidist.github.io/otogaku/`。
