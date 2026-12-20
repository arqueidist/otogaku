# AGENTS.md — OtoGaku（音学工坊）

> 私人/个人仓库 `arqueidist/otogaku`（`main` 分支，GitHub Pages 自动部署）：零基础手机优先钢琴与 4 弦贝斯日系乐理/扒谱/五线谱离线 PWA。

## 核心红线
1. **纯前端离线 PWA**：严禁引入外网 CDN 运行时依赖（字体、脚本、音频等须离线可用）。
2. **本地音频不入库**：用户导入的扒谱音频仅留浏览器内存处理，严禁写入仓库或上传外部服务。
3. **乐理与音频边界**：升降号拼写、贝斯记谱音域（`E2–G4`）、固定唱名与首调级数切换需保持现有核心引擎（`src/theory/`）一致性。
4. **Git 边界**：未经用户明确指令，禁止自动执行 `git commit`、`git checkout`、`git reset`、`git rebase`、`git push`。

## 改动后必跑验证
```powershell
npm test
npm run typecheck
npm run build
```

## 协作与交接
- 阶段性完成后按协议更新根目录 `STATUS.md`（≤40 行）。
