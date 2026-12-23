# 项目概览：百里觅码 · 开源仓库全览 (`hub`)

## 一句话定位
面向「百里觅码」短视频观众与开发者的纯静态 GitHub 开源项目倒序索引站：按视频期号倒序呈现精选开源仓库，直出中文一句话用途，支持分类、多标签交并集与全文/`#期号`检索，一键直达源码仓库。

## 核心闭环（已有现状）
1. **离线内容采集**：通过 `pnpm sync` 严格只读扫描本地短视频素材目录（默认 `E:\剪辑\shorts`），合并 `config/` 人工精修配置与 GitHub API 元数据，生成倒序静态数据 `public/data/repos.json`。
2. **纯静态浏览与多维检索**：Vue 3 + Pinia 前端加载并校验 `repos.json`，支持 8 大分类、多标签 AND/OR 过滤、编程语言过滤、`/` 快捷键搜索、URL 查询参数分享、网格/清单双视图与原生 `<dialog>` 详情/视频号弹窗。
3. **双平台自动化发布与周更**：推送 `main` 自动部署 GitHub Pages 与 Cloudflare Pages；每周 GitHub Actions 定时刷新全站 Star 数并级联重部署。

## 明确不做（Out of Scope）
- 不接入运行时后端数据库或客户端直连 GitHub API（避免限流，全站坚持纯静态数据产物）。
- 同步脚本绝不修改、重命名或删除本地源素材目录中的任何文件（严格只读红线）。

## 护栏档位
- 当前档位：`strict`（沿用仓库既有 Poteto L1-L2 机械门禁 `scripts/check.ps1`）
- 升级说明：已处于 `strict` 完整护栏版；后续新增功能或修 Bug 均须保持 `check.ps1` 0 error 0 warning 并附可验证 Proof。

## 术语词典（统一叫法，防沟通跑偏）
| 术语 | 一句话定义 | 避免混用为 |
| :--- | :--- | :--- |
| 期号（Episode） | 短视频目录前缀数字（支持整数 `147` 与小数 `14.5`），全站默认严格倒序置顶最新一期 | 发布日期 / 数据库自增 ID |
| 一句话定位（One-liner） | 卡片主标题展示的 8~80 字中文用途摘要，必须含中文以便一眼看懂 | GitHub 原始英文 description |
| 人工覆盖（Overrides） | `config/overrides.json` 中按目录名锁定的仓库名、中文文案与分类标签，永不被 `pnpm sync` 覆盖 | 生成产物 `public/data/repos.json` |
| 仓库目录契约（Catalog Schema） | `src/shared/schema.ts` 定义的 `RepoCatalog` v2 类型与 `validateCatalog` 校验器，前端/脚本/测试共用 | 单侧临时接口类型 |
| 机械门禁（Check Gate） | `scripts/check.ps1` 串联的 6 步自动化校验（架构边界、数据契约、类型、零警告 Lint、单测、构建） | 手工目测检查 |
