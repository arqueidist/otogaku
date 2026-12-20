# OtoGaku（音学工坊）项目进度
最后更新  2026-12-20 12:48 +08:00 · Antigravity 验收发布

当前阶段
- Wave 1–5 已全部通过 Antigravity 独立验收并推送至 `main`（GitHub Pages 自动部署）。未改存档结构或旧 ID，未增加外网运行时依赖。
- 共 15 篇长课及课后巩固面板、6 大自由乐理实验室、35 条图鉴、10 个 Arcade 玩法、8 章 32 关、五线谱调号/音程专项、10 套 Studio 预设。

本次完成与关键路径
- Wave 1：12 调/五度圈/音程引擎（`keyAnalysis.ts`、`intervals.ts`）+ 12 调构成拼调、五度圈、音程 3 大实验室（`TheoryLab.tsx`）。
- Wave 2：乐理长课 10 → 15 课（`coursesPart3.ts`）+ 课后巩固闭环（`PracticePanel.tsx`）+ 人话图鉴 20 → 35 条（`codex.ts`）。
- Wave 3：Arcade 7 → 10 玩法（`theoryRound.ts`，含 6 静音玩法）+ 闯关第 7 章 4 关（`lessonsCh7.ts`，8 章 32 关）。
- Wave 4：和弦转位与小调/调式引擎及实验室（`harmony.ts`、`HarmonyLabs.tsx`）+ Studio 6 → 10 套预设与 T/S/D/借用色标。
- Wave 5：五线谱调号速读/按调识谱/音程专项（`staffQuiz.ts`、`StaffTrainer.tsx`）+ 0–12 品指板全景实验室（`FretboardMap.tsx`）+ `vite.config.ts` 分包与 `public/sw.js` v5 原子预缓存。
- 独立验收：`npm test` 19 文件 98/98 全绿、`npm run typecheck` 0 错误、`npm run build` 4.28s（最大 JS 445.39 kB，无大包告警）、`src/` 无乱码与外网 CDN。

下一步
- 线上部署完成后可在手机真机抽查试听、窄屏谱面与断网离线回访。
