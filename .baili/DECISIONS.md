# 决策、变更与护栏台账

> 记录“为什么这么选”、中途变更、过夜默认假设，以及修 Bug 沉淀的永久护栏。

## 记录列表

### [2026-12-23] 二开摸底基线（baili-scan）
- **基线提交**：无提交记录（`main` 为初始未提交分支，全部源码未跟踪；`origin` 指向 `https://github.com/bailicode/hub.git`）
- **护栏档位建议**：`strict`（仓库已内置 `scripts/check.ps1` 6 步机械门禁、双 tsconfig、零警告 ESLint 与 4 组 Vitest 护栏测试，直接沿用即可零成本承接防回归能力）
- **当前环境状态**：未安装 `node_modules/`，本次只读扫描未改动业务源码与依赖，待执行 `pnpm install` 后实测门禁
- **待决策风险项**：仓库已迁移至 `bailicode/hub`，但 `vite.config.ts` 默认 base、CI、测试断言与页脚链接仍残留 `/github/` 与 `yezihack/github`（含 Cloudflare Pages 项目名 `baili-github` 是否保留），建议优先通过 `/baili-fix` 统一对齐

### [2026-12-23] 永久护栏：统一仓库至 `bailicode/hub` 并修复 GitHub Pages 根路径与预览配置
- **根因**：仓库迁至 `github.com/bailicode/hub` 后，`vite.config.ts` 默认生产 `base` 仍硬编码 `'/github/'`（且 `vite preview` 误走 `'/'`），`src/App.vue` / `README.md` 仍残留旧仓库地址，CI 与本地门禁未校验 `/hub/assets/`，同时 `deploy-cloudflare.yml` 与 `deploy-cf.ps1` 仅拦 `/github/assets/` 未拦 `/hub/assets/`。
- **改动范围**：`vite.config.ts`、`src/App.vue`、`README.md`、`package.json`（补充 `homepage`/`repository`，`name` 改为 `baili-hub`）、`index.html`（补充 canonical）、`eslint.config.mjs`（忽略 `.baili/**`）、`.github/workflows/static.yml`、`.github/workflows/deploy-cloudflare.yml`、`scripts/deploy-cf.ps1`、`scripts/check.ps1`。
- **刻意保留项**：`https://yezihack.github.io/` 与 `https://yezihack.github.io/home/`（作者个人博客/主页，非本仓库 URL）；Cloudflare Pages 项目名 `baili-github`（对应既有云端项目，暂保留防部署失败）。
- **新增护栏**：
  - `tests/brand-assets.test.ts`：新增 `isPreview` base 断言、`bailicode/hub` 规范地址与全局禁 `yezihack/github` / `/github/` 回归扫描、双平台工作流路径护栏断言（共 8 项）。
  - `.github/workflows/static.yml` & `scripts/check.ps1`：GitHub Pages 默认构建后强校验 `dist/index.html` 含 `"/hub/assets/` 且不含 `/github/assets/`。
  - `.github/workflows/deploy-cloudflare.yml` & `scripts/deploy-cf.ps1`：升级为同时拦截 `/(hub|github)/assets/` 子路径泄漏。
- **验证结果**：`CF_PAGES=1` 构建输出 `"/assets/`；`.\scripts\check.ps1` 6 步全绿（142 仓库校验通过、0 error 0 warning、4 文件 17 测试全过、默认构建输出 `"/hub/assets/`）；`pnpm install --frozen-lockfile` 通过。

### [2026-12-24] 永久护栏：拦截 `sync.ts` 脏数据写盘并适配新版 `*_发布文稿.md` 解析
- **根因**：
  1. `E:\剪辑\shorts` 同时存在 `156.humanoit` 与 `157.humanoit`（均指向 `azakhary/humanoit`），触发 `validateCatalog()` 重复仓库报错，导致前端加载中断；同批 `158.prompt-5tips` 为非仓库技巧视频。
  2. `scripts/sync.ts` 先写盘 `public/data/repos.json` 后校验，且校验失败仅 `console.warn` 仍退出 `0`，导致脏数据覆盖本地有效快照。
  3. `scripts/lib/scanner.ts` 未识别新版 `*_发布文稿.md` 模板（`# 发布文稿 · owner/repo` + `## 1. 标题 / ## 2. 短标题 / ## 3. 简介 / ## 4. 标签`）及无协议前缀 `github.com/owner/repo`，导致 `154.horizon` 误搜索匹配为 `Thysrael/Horizon`、`148–159` 丢失中文文案。
- **改动范围**：`config/ignore.json`、`scripts/lib/scanner.ts`、`scripts/lib/catalog-writer.ts`（新增）、`scripts/sync.ts`、`tests/scanner.test.ts`、`tests/sync-guardrail.test.ts`（新增）、`public/data/repos.json`（重建同步）。
- **新增护栏**：
  - `scripts/lib/catalog-writer.ts`：`writeCatalogValidated()` 先执行 `validateCatalog()`，不通过则直接返回错误、不碰目标文件；`buildValidationHints()` 在重复仓库时输出 `config/ignore.json` / `config/overrides.json` 修复提示。
  - `scripts/sync.ts`：写盘前与 `--dry-run` 均强制校验，失败即报错并 `process.exit(1)`；仓库 `fullName` 变更时重置 `safePrev`，杜绝旧仓库元数据残留。
  - `scripts/lib/scanner.ts`：保持严格只读，新增 `*_发布文稿.md` 高优先级解析、无协议 `github.com/owner/repo` 匹配及 GitHub 保留路径过滤（`RESERVED_GITHUB_OWNERS`）。
  - `tests/sync-guardrail.test.ts` & `tests/scanner.test.ts`：新增 4 项防回归单测（重复仓库拒写盘保原文、合法快照可写盘、`*_发布文稿.md` 解析与排序优先级、裸链接及保留路径过滤）。
- **验证结果**：`pnpm sync` 无警告产出 152 仓库（较 `HEAD` 既有 142 条零回归）；`.\scripts\check.ps1` 6 步全绿（5 文件 21 测试全过、0 error 0 warning）；`http://localhost:5174/` 浏览器实测无报错并截图核验 `#159`、`#157`（无 `#156`）与 `#154 horizon-rust/horizon`。

### [2026-12-24] 变更：Cloudflare Pages 项目迁移至 `baili-hub`
- **原因**：原 Cloudflare Pages 项目 `baili-github` 在当前账号及 GitHub Actions 部署中均报不存在（run `51537720879` 失败）。
- **改动范围**：新建 Cloudflare Pages 项目 `baili-hub`（`https://baili-hub.pages.dev/`，生产分支 `main`）；同步更新 `scripts/deploy-cf.ps1`、`.github/workflows/deploy-cloudflare.yml`、`tests/brand-assets.test.ts`（新增本地脚本项目名一致性断言）、`README.md` 与 `.baili/MAP.md`（保留 `scripts/lib/github-enrich.ts` 的 `User-Agent` 字符串不动）。
- **验证结果**：`.\scripts\deploy-cf.ps1` 4 步全绿，成功部署至 `https://958964f1.baili-hub.pages.dev`（生产域 `https://baili-hub.pages.dev/`）；`.\scripts\check.ps1` 6 步门禁全绿。
