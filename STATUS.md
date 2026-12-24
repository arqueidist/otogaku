# OtoGaku（音学工坊）项目进度
最后更新 2026-12-24 · Antigravity

## 当前阶段
- Wave 1–5 业务内容与优化 Wave 1–3 已合入 `main`（`6dd4a4d`）。
- **Wave 4 功能与页面全面升级**已提交并推送至 `origin/main`（触发 GitHub Pages 自动部署）。

## Wave 4 功能与页面升级摘要
- **深色护眼主题 & 样式统一**：新增三态主题引擎（跟随系统 / 浅色谱纸 / 护眼深色，`index.html` 防闪烁 + `src/utils/theme.ts` + `color-scheme` 语义变量），五线谱采用护眼谱纸隔离，统一 `StaffTrainer`、`PracticePanel` 与 `labs.css` 视觉质感。
- **Hash 路由与全局交互**：接入 `#quest` / `#quest/lesson/:id` / `#learn/course/:id` / `#arcade` / `#staff` / `#studio/:tab` 路由（支持浏览器返回与刷新保持）；新增 `Ctrl/Cmd+K` 全局唤起图鉴、合成器主音量滑块（`audioEngine.setMasterVolume`）、无障碍弹窗语义与焦点环。
- **闯关与课堂体验**：`QuestMap` 新增 4 项学习概览条、关卡筛选（待通关/静音可刷/Boss）与章节折叠；`CourseHub` 新增实时全文搜索与仅看未读；`CourseReader` 新增粘性阅读进度条、小节快速目录及上一课/下一课导航。
- **乐器与工坊实战**：`PianoKeyboard` 桌面端支持 QWERTY 键帽提示；`JamSandbox` 新增实时 4 拍节奏灯、Space 播停、一键复制进行与恢复模板；`LocalTranscriber` 新增快捷键、复制当前草稿与历史草稿「载入编辑」。

## 本地验证
- `npm test`（22 个文件 112 项全通过）、`npm run typecheck`、`npm run build` 全部通过。

## 下一步
- 在桌面与手机端抽查线上 GitHub Pages 更新提示、护眼深色模式、Hash 路由与工坊快捷操作。
