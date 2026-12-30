# 项目结构地图

> 本文件在 `init` / `scan` 创建，在目录、入口、命令发生变化时同步刷新。

## 技术栈
- 运行环境 / 包管理：Node.js 22（CI 基准）、`pnpm@10.33.2`、TypeScript ~6.0.2（ESM）
- 前端框架 / 样式：Vue 3.5 + Pinia 3 + Vite 8 + 现代原生 CSS（`light-dark()`、`<meta name="color-scheme">`、原生 `<dialog>`、Container Queries，无第三方 UI 库）
- 数据同步与脚本：`tsx` 4 运行 `scripts/*.ts`；PowerShell 封装门禁与发布脚本
- 质量门禁与测试：`vue-tsc` + `tsc` 双 tsconfig 检查、ESLint 9 Flat Config（`--max-warnings=0`）、Vitest 3（Node 环境）
- 部署托管：GitHub Pages + Cloudflare Pages（纯静态打包，无后端服务）

## 目录职责表
| 路径 | 职责（人话） | 关键文件 |
| :--- | :--- | :--- |
| `src/` | 前端应用入口、主页面框架与全站样式表（1246 行） | `src/main.ts`, `src/App.vue`, `src/style.css` |
| `src/components/TopBar.vue` | 顶栏品牌回首页、`/` 快捷键搜索框、博客/视频号入口、双视图与主题切换 | `src/components/TopBar.vue` |
| `src/components/FilterPanel.vue` | 8 分类切换、多标签 AND/OR 交并集、编程语言与排序下拉、已选条件汇总 | `src/components/FilterPanel.vue` |
| `src/components/RepoCard.vue` | 网格/清单双视图仓库卡片，直出中文一句话用途、Star/语言/协议、复制链接 | `src/components/RepoCard.vue` |
| `src/components/*Dialog.vue` | 原生 `<dialog>` 详情弹窗与微信视频号二维码放大弹窗 | `RepoDetailDialog.vue`, `WechatQrDialog.vue` |
| `src/stores/` | Pinia 目录状态中心：纯函数过滤排序、计数统计、URL Query 双向同步 | `src/stores/catalog.ts` |
| `src/data/` | 前端唯一允许调用 `fetch()` 的数据客户端，拉取并校验静态 JSON | `src/data/repoClient.ts` |
| `src/shared/` | 前端、脚本、测试三方共享的 Schema 类型、倒序比较器与全量校验器 | `src/shared/schema.ts` |
| `src/composables/` | 双态主题切换（同步 `localStorage` 与 `meta[name=color-scheme]`，响应系统切换） | `src/composables/useTheme.ts` |
| `src/utils/` | Star 数量缩写、日期格式化与编程语言指示点配色 | `src/utils/format.ts` |
| `scripts/` | 离线增量同步、每周 Star 刷新、数据校验、6 步门禁与一键发布脚本 | `sync.ts`, `refresh-stars.ts`, `validate-data.ts`, `check.ps1`, `publish.ps1`, `deploy-cf.ps1` |
| `scripts/lib/` | 同步流水线核心模块：严格只读目录扫描、分类/标签归一、GitHub API 补全 | `scanner.ts`, `classifier.ts`, `github-enrich.ts` |
| `config/` | 人工精修配置（永不被 `pnpm sync` 覆盖）：分类词表、人工覆写、忽略名单 | `taxonomy.json`, `overrides.json`, `ignore.json` |
| `public/` | 静态输出数据快照、品牌图片资源与 Cloudflare Pages 响应安全/缓存头 | `public/data/repos.json`, `public/_headers`, `public/images/` |
| `tests/` | Vitest 单元测试与防回归护栏（资产/路径/样式、筛选、扫描、契约） | `brand-assets.test.ts`, `catalog-filter.test.ts`, `scanner.test.ts`, `schema-validation.test.ts` |
| `.github/workflows/` | GitHub Pages、Cloudflare Pages 自动部署与每周一刷新 Star 级联发布 | `static.yml`, `deploy-cloudflare.yml`, `refresh-stars.yml` |

## 关键配置文件与数据现状
- **TypeScript 多配置拆分**：`tsconfig.json` 引用 `tsconfig.app.json`（`src/`）与 `tsconfig.node.json`（`vite.config.ts`）；脚本/共享层/测试单独使用 `tsconfig.scripts.json`。
- **数据快照基线**（`public/data/repos.json`，更新于 `2026-12-21`）：共 **142** 个仓库（最新 `147.rscode` → 最早 `3.cf-computer`），覆盖 8 个一级分类。
- **人工规则基线**（`config/`）：8 个分类、24 条标签归一规则、18 个停用标签、126 条人工覆写（`overrides.json`）、8 个忽略目录（`ignore.json`）。
- **静态资源与缓存头**（`public/_headers`）：`/assets/*` 长期强缓存，`/images/*` 7 天，`/data/repos.json` 5 分钟并 `must-revalidate`，并附 `nosniff` / `DENY` 安全头。
- **CI 部署编排**（`.github/workflows/`）：`static.yml` 与 `deploy-cloudflare.yml` 均在推送 `main` 时先跑 4 项静态/数据/单测门禁再构建；`refresh-stars.yml` 每周一 06:00（UTC+8）执行刷新，有变动时提交并同时触发上述两条部署流。

## 核心链路
1. **访客浏览与检索链路**：
   - `index.html` 首屏内联脚本读取 `localStorage('color-scheme')` 写入 `meta[name="color-scheme"]`，避免主题闪烁。
   - `src/main.ts` 注册 Pinia 并挂载 `src/App.vue`，`onMounted` 触发 `catalog.init()`。
   - `src/data/repoClient.ts` 请求 `${BASE_URL}data/repos.json` 并执行 `validateCatalog()`。
   - `src/stores/catalog.ts` 解析 URL 参数（`cat`、`q`、`tags`、`mode`、`lang`、`sort`、`view`），驱动筛选与排序（支持 `#147` 精确期号检索与多关键词空格 AND），每次操作经 `history.replaceState` 写回 URL。
2. **内容同步与发布链路**：
   - 本地素材目录（默认 `E:\剪辑\shorts`）→ `pnpm sync`（`scripts/sync.ts`）调 `scanner.ts` 只读提取 `<期号>.<slug>` 文本（跳过 `node_modules`/`.git`/`frames`/`voice` 等目录，过滤模板噪声仓库）。
   - 合并 `config/ignore.json`、`config/overrides.json` 与 `github-enrich.ts`（GitHub API 元数据，支持并发拉取）。
   - 经 `classifier.ts` 归类与标签归一，按 `compareReposDesc` 严格倒序写入 `public/data/repos.json` 并自检。
   - 运行 `.\scripts\check.ps1` 全绿后推送 `main`，触发双平台 CI 部署；每周 `refresh-stars.yml` 定时刷新 Star 数并级联重部署。

## 常用命令
> 注：已于 `2026-12-23` 完成 `pnpm install --frozen-lockfile` 并实测通过 `.\scripts\check.ps1` 全 6 步门禁。

- 安装依赖：`pnpm install`（仓库指定 `pnpm@10.33.2`）
- 启动开发：`pnpm dev`
- 完整 6 步门禁：`.\scripts\check.ps1`（边界扫描 → `validate:data` → `typecheck` → `lint` → `test` → `build`）
- 单项检查：`pnpm run validate:data` / `pnpm run typecheck` / `pnpm run lint` / `pnpm run test`
- 构建 / 预览：`pnpm run build` / `pnpm run preview`
- 增量同步数据：`pnpm sync`（演练 `pnpm sync -- --dry-run`；仅增补新目录 `pnpm sync -- --only-new`；强制刷 GitHub 元数据 `pnpm sync -- --refresh-github`）
- 仅刷 Star 数：`pnpm run refresh:stars`
- 一键发布助手：`.\scripts\publish.ps1`（加 `-Push` 提交推送，加 `-DeployCF` 同步部署 CF；单独部署 CF 用 `.\scripts\deploy-cf.ps1`）

### 环境变量与 Secrets（仓库无 `.env.example`）
- 本地可选：`SHORTS_DIR`（覆盖默认 `E:\剪辑\shorts`）、`GITHUB_TOKEN` / `GH_TOKEN`（不设则尝试 `gh auth token`）、`VITE_BASE_PATH`、`CF_PAGES`
- CI Secrets（Cloudflare Pages 部署必需）：`CLOUDFLARE_API_TOKEN`（需 `Cloudflare Pages: Edit`）、`CLOUDFLARE_ACCOUNT_ID`

## 已知约束与雷区
1. **【已修复】仓库迁移路径错配（`yezihack/github` → `bailicode/hub`）**：
   - 已统一 `vite.config.ts`（生产及 `vite preview` 默认 `'/hub/'`）、`src/App.vue`、`README.md`、`package.json`、`index.html` canonical 指向 `bailicode/hub` 与 `https://bailicode.github.io/hub/`。
   - 已在 `static.yml` / `scripts/check.ps1` 固化 `"/hub/assets/` 强校验，并在 `deploy-cloudflare.yml` / `scripts/deploy-cf.ps1` 升级为 `/(hub|github)/assets/` 子路径泄漏拦截，`tests/brand-assets.test.ts` 已补齐回归断言。
   - 博客/主页链接已于 `2026-12-30` 统一迁移至 `https://blog.bailicode.com`（原 `yezihack.github.io` 不再出现在前端链路）；Cloudflare Pages 项目已于 `2026-12-24` 迁至 `baili-hub`。
2. **Git 未做首次提交**：当前 `main` 分支 0 次提交（全仓文件均未跟踪）；`node_modules/` 已安装并通过门禁。
3. **强制机械红线（改错会直接拦断 `check.ps1`）**：
   - `.vue` 文件禁止直接调用 `fetch()`（ESLint + `check.ps1` 双拦截），必须走 `src/data/repoClient.ts`。
   - `src/` 与 `scripts/` 禁止任何 `eslint-disable` 注释。
   - `scripts/lib/scanner.ts` 禁止任何写/删/改名文件系统 API（`writeFile|rmSync|unlink|renameSync|mkdirSync|appendFile`）。
   - `src/style.css` 单文件 1246 行集中管理样式，且 `.repo-card` 严禁 `content-visibility: auto`（与容器查询冲突引发空白重绘，`brand-assets.test.ts` 已加正则护栏）。
4. **数据契约与硬阈值**：
   - `src/shared/schema.ts` 的 `validateCatalog()` 强制校验：`version === 2`、严格倒序、中文 `oneLiner`（8~80 字）、`summary >= 8` 字、标签 1~6 个无重复、无重复 `fullName`、无忽略目录泄漏。
   - `tests/schema-validation.test.ts` 断言仓库总数 `>= 120` 且最新期号 `>= 147`。
   - `tests/brand-assets.test.ts` 对 `logo.webp`（40KB）、`wechat-channels-qr.webp`（120KB）、`favicon.png`（30KB）设置了体积上限与存在性断言。
5. **Windows 本机路径耦合**：`scripts/sync.ts` 与 `scripts/publish.ps1` 默认指向 `E:\剪辑\shorts`，跨机运行需通过 `SHORTS_DIR` 或 `--source` 指定。
