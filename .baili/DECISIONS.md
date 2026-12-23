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
