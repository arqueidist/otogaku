# OtoGaku（音学工坊）项目进度
最后更新 2026-12-23 · Antigravity

## 当前阶段
- 功能 Wave 1–5 已上线 `main`（15 篇长课、6 大乐理实验室、35 条图鉴、10 个 Arcade 玩法、8 章 32 关、五线谱专项、10 套 Studio 预设）。
- 优化 Wave 1–3（P0/P1/P2）已在本地工作区落地并回归通过，**待用户确认后统一提交**。

## 优化 Wave 1–3 改动摘要
- Wave 1（P0）：路由级懒加载（`React.lazy` + `Suspense` + `TabErrorBoundary`）、构建期 `precache-manifest.json` 原子预缓存（`public/sw.js`）与标准 PNG PWA 图标补齐。
- Wave 2（P1）：补全无障碍/关闭交互（`CodexDrawer`、`SettingsModal`）、`FretboardMap` 弦序同步、`StaffTrainer` 专项统计与音频反馈、`LocalTranscriber` 波形拖拽与自动保存刷新保护（`wave2P1.test.tsx`）。
- Wave 3（P2）：
  - 扒谱台底部新增「已保存曲目草稿」折叠卡片，支持纯文本展开查看、一键复制和弦谱及删除单条草稿（`AppContext.tsx`、`presets.ts`、`LocalTranscriber.tsx`）。
  - Arcade 结算页新增「只练本局错题」针对性复练入口（`ArcadeGameSession.tsx`）。
  - `App.tsx` 监听已有 controller 场景下的 `controllerchange`，弹出非阻塞新版本刷新提示条。
  - 同步 `README.md`、`STATUS.md` 并补充 `src/__tests__/wave3P2.test.tsx`。

## 本地验证
- `npm test`、`npm run typecheck`、`npm run build` 全部通过（无类型错误、无构建告警）。

## 下一步
- 本地工作区修改待用户审查后 `git commit` / `push`；推送后在手机真机抽查 PWA 更新提示与离线回访。
