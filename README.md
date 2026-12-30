<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="百里觅码 · 开源仓库全览（bailicode/hub）：按期号倒序整理的 GitHub 宝藏开源项目索引站，共收录 142 个精选仓库与 8 大领域">
</p>

<p align="center">
  <a href="https://bailicode.github.io/hub/"><strong>线上浏览 ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/bailicode/hub">仓库 bailicode/hub</a>
  &nbsp;·&nbsp;
  <a href="LICENSE">GPL-3.0</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/preview-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="./assets/readme/preview-light.png">
    <img src="./assets/readme/preview-light.png" width="100%" alt="百里觅码 · 开源仓库全览真实界面预览：展示分类导航、多标签 AND/OR 过滤与按期号倒序排列的开源项目卡片">
  </picture>
</p>

<p align="center">
  <sub>真实构建界面实录（142 个仓库 · 最新 #147 → 最早 #3），随 GitHub 外观自动切换浅色 / 深色模式。</sub>
</p>

## 解决什么问题

刷完开源推荐短视频后，回头找仓库往往只记得模糊印象，还得翻英文 README 确认用途。**百里觅码 · 开源仓库全览** 把每期项目整理为纯静态倒序索引：

- **期号严格倒序，中文一眼看懂**：最新一期永远置顶（支持整数及小数期号），每张卡片直接给出中文一句话定位、`owner/repo`、主语言、Star 数、协议与详情弹窗。
- **多维组合检索，筛选结果可分享**：支持 8 大分类、多标签 `AND / OR` 交并集、编程语言过滤、`Ctrl+K` 快捷键全文检索与 `#期号` 精确查找；筛选状态同步写入 URL，可直接发给他人。
- **双视图与双主题**：一键切换卡片网格 / 高密度清单视图；跟随系统或手动切换浅色 / 深色模式，零首屏闪烁。
- **纯静态零限流，数据持续保鲜**：所有仓库元数据预构建为静态快照托管，访客端不直连 GitHub API；每周自动刷新全站 Star 数并重新发布。

## 收录范围（当前 142 个仓库）

| 分类 | 数量 | 涵盖方向 |
| :--- | :---: | :--- |
| Agent / 技能 | 25 | Claude Code / Codex 技能包、Agent 编排与 MCP 工具链 |
| 系统 / 网络 | 24 | 远程控制、文件管理、下载加速、监控运维与网络工具 |
| 开发工具 | 21 | 高性能编辑器、终端、虚拟机、前端工程化与代码设施 |
| 影音 / 设计 | 21 | 音视频下载剪辑、语音合成、PPT 与图表生成、图像处理 |
| 大模型 / RAG | 15 | 模型训练微调、推理路由、自托管知识库与语义图谱 |
| 逆向 / 安全 | 15 | AI 辅助逆向分析、身份认证、漏洞审计与隐私防护 |
| 清单 / 学习 | 12 | 精选开源导航、实战教程书籍、翻译词典与学习工具 |
| 数据 / 量化 | 9 | 量化交易、K 线预测、金融可视化、爬虫抓取与舆情监控 |

## 快速开始（本地运行）

前置环境：Node.js 22+ 与 `pnpm`（仓库锁定 `pnpm@10.33.2`）。

```bash
pnpm install
pnpm dev
```

## 内容更新流水线

<p align="center">
  <img src="./assets/readme/workflow.svg" width="100%" alt="四步纯静态内容更新流水线：pnpm sync 只读扫描、config 人工精修、validate:data 契约校验、GitHub Actions 自动双端发布与每周刷新 Star">
</p>

新增一期项目素材后，只需指定本地素材目录并运行增量同步（脚本严格只读，绝不修改源目录）：

```powershell
# 指定包含 <期号>.<名称> 子目录的素材路径并增量同步
$env:SHORTS_DIR = "<你的素材目录>"
pnpm sync
```

人工精修配置独立存放在 `config/`，**永远不会被 `pnpm sync` 覆盖**：

- `config/overrides.json`：锁定指定期号的精确 `fullName`、中文 `oneLiner` / `summary`、分类与标签。
- `config/ignore.json`：排除非开源项目或重复期号目录（删掉条目即可恢复）。
- `config/taxonomy.json`：维护 8 大一级分类与标签归一映射规则。

<details>
<summary><strong>维护者指南：本地校验、预览与双平台部署</strong></summary>

### 本地预览与发布脚本

```powershell
pnpm run preview          # 本地预览 GitHub Pages 构建（/hub/）
.\scripts\check.ps1       # 完整门禁：边界检查 + 数据契约 + 类型 + Lint + 单测 + 构建
.\scripts\publish.ps1     # 预览同步与校验结果（加 -Push 提交推送，加 -DeployCF 同步部署 CF）
.\scripts\deploy-cf.ps1   # 单独部署 Cloudflare Pages
```

### Cloudflare Pages 自动部署 Secrets

`.github/workflows/deploy-cloudflare.yml` 会在推送 `main`、手动触发或每周自动刷新 Star 后构建根路径版本（`CF_PAGES=1`）并部署至项目 `baili-hub`。请在仓库 `Settings -> Secrets and variables -> Actions` 中配置：

- `CLOUDFLARE_API_TOKEN`（需包含 `Cloudflare Pages: Edit` 权限）
- `CLOUDFLARE_ACCOUNT_ID`（Cloudflare 控制台右侧 Account ID）

</details>

## 开源协议

本项目基于 [GPL-3.0](LICENSE) 协议开源。
