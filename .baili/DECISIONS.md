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

### [2026-12-30] 永久护栏：全站图标统一 SVG，品牌优先 thesvg.org mono LOGO 并兼容黑白模式
- **依据**：`https://thesvg.org/` 提供 8,171 个品牌/云服务 SVG（`/icons/<brand>/mono.svg`，GitHub 与 WeChat 均为 CC0-1.0），不含通用 UI 图标集，故品牌图标取自 thesvg.org、通用 UI 图标统一自绘。
- **改动范围**：新增 `src/components/UiIcon.vue`（24×24 viewBox、`currentColor` 着色、内联 thesvg.org `github`/`wechat` mono 路径）、`public/images/logo.svg`、`public/favicon.svg`；改造 `TopBar.vue` / `RepoCard.vue` / `FilterPanel.vue` / `RepoDetailDialog.vue` / `WechatQrDialog.vue` / `App.vue` / `index.html` / `src/style.css`，清除全部散落内联 `<svg>` 与 `★`/`↗`/`→`/`×` 字符图标；保留旧 `.webp`/`.png` 资产作回退与单测预算断言。
- **永久护栏**：`tests/brand-assets.test.ts` 新增断言——所有 `.vue` 仅允许 `UiIcon.vue` 内出现 `<svg>`、禁止 Unicode 字符图标与 `logo.webp`、须含 thesvg.org 品牌路径与 `currentColor`、`index.html` 须挂载 SVG favicon。今后所有图标改动沿用同一规范。
- **验证结果**：`pnpm exec eslint src tests`、`pnpm run test`（5 文件 22 测试）、`pnpm run build` 全绿；浏览器实测浅色/深色模式、详情弹窗、视频号二维码弹窗图标显示正常，控制台 0 error。注：`pnpm run lint` 全量扫描时 `promo/scripts/qa-stills.mjs`（未跟踪的既有文件）报 2 处 `console is not defined`，与本次改动无关。

### [2026-12-30] 交互升级：图标化顶栏/页脚、45° 主题斜扫与 Ctrl+K 搜索
- **变更**：右上角移除「博客」文字链接，改为图标化主站 Home（`https://www.bailicode.com`）与 X 关于（`https://x.com/bailicode`，thesvg.org `/icons/x/mono.svg` CC0-1.0）；视频号、网格/清单、主题按钮统一为 `.icon-btn` 图标按钮，均带 `aria-label` + `title`。右下角页脚链接与二维码放大操作全部图标化，主页指向 `https://www.bailicode.com`，博客保留在页脚与二维码弹窗。
- **45° 主题斜扫**：新增 `src/utils/theme-wipe.ts`（纯几何 `calcWipeGeometry` + `wipeTheme` 竞代安全与降级兜底）、`useTheme.ts` 接入 `toggleTheme(origin)`，`src/style.css` 加入 `::view-transition-new(root)` 的 `clip-path` 对角擦除动画与 `prefers-reduced-motion` 降级。
- **搜索快捷键**：由 `/` 改为 `Ctrl+K`（Mac 显示 `⌘ K`），聚焦并选中搜索框；同步更新 `README.md`。
- **护栏**：`tests/brand-assets.test.ts` 扩展断言（X 品牌路径、图标化顶栏/页脚、Ctrl+K、45° 动画 CSS 与几何计算）。
- **验证结果**：`pnpm exec eslint src tests`、`pnpm run typecheck`、`pnpm run test`（5 文件 23 测试）、`pnpm run build` 全绿；浏览器实测 Ctrl+K 聚焦 `#repo-search`、主题切换 `--wipe-*` 生成 45° 几何并从右上角斜扫、浅/深色页脚图标清晰可见。

### [2026-12-30] 变更：博客地址统一为 `https://blog.bailicode.com`
- **原因**：博客域名迁移至 bailicode 主域体系，原 `https://yezihack.github.io/` 不再作为站点博客入口。
- **改动范围**：`src/App.vue`（页脚博客图标按钮的 href / aria-label / title）、`src/components/WechatQrDialog.vue`（二维码弹窗博客链接与文案）、`tests/brand-assets.test.ts`（博客 URL 断言并禁旧域名残留）、`.baili/MAP.md`。
- **验证结果**：`pnpm exec eslint src tests`、`pnpm run typecheck`、`pnpm run test`（5 文件 23 测试）、`pnpm run build` 全绿。

### [2026-12-30] 变更：站点自有 LOGO 统一采用本地 Bailiwork SVG 包
- **来源**：`E:\剪辑\LOGO\bailiwork-b-logo-pack\svg`（百里工作台 · 榫卯归心），全量 8 个 SVG 变体拷贝至 `public/images/brand/`。
- **改动范围**：统一以 `logo-app-icon.svg`（深色圆角底 + 榫卯 B 标 + 琥珀圆心，兼容黑白模式）同步覆盖 `public/images/logo.svg` 与 `public/favicon.svg`，PNG 回退采用同包 `png/icon-64.png`；`TopBar.vue` / `App.vue` / `WechatQrDialog.vue` 原有 `images/logo.svg` 引用无需改动即全站生效；`src/style.css` 去掉 `.brand-logo` 外描边以呈现 SVG 自带细边；`tests/brand-assets.test.ts` 新增榫卯路径与品牌一致性断言。
- **刻意保留**：`public/images/wechat-channels-qr.webp` 为可扫码的微信视频号二维码素材，内嵌旧标识不替换，避免破坏扫码识别；`public/images/logo.webp` 保留作回退与既有测试资产。
- **验证结果**：`pnpm exec eslint src tests`、`pnpm run typecheck`、`pnpm run test`（5 文件 24 测试）、`pnpm run build` 全绿；浏览器实测浅色/深色模式顶栏、页脚、视频号弹窗 LOGO 清晰一致，控制台 0 error。
