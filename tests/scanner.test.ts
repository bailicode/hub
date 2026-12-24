import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  extractMetaFromText,
  normalizeGithubFullName,
  parseFolderName,
  scanShortsDirectory,
} from '../scripts/lib/scanner'

describe('scanner folder & metadata parsing', () => {
  it('parses integer and decimal numbered folders and rejects non-repo folders', () => {
    expect(parseFolderName('7.claude-seo')).toEqual({
      folderName: '7.claude-seo',
      episode: 7,
      episodeLabel: '7',
      slug: 'claude-seo',
    })
    expect(parseFolderName('14.5.semantica')).toEqual({
      folderName: '14.5.semantica',
      episode: 14.5,
      episodeLabel: '14.5',
      slug: 'semantica',
    })
    expect(parseFolderName('0.template')).toBeNull()
    expect(parseFolderName('_brand')).toBeNull()
    expect(parseFolderName('list-menu')).toBeNull()
  })

  it('extracts structured fields and filters remotion template noise URLs', () => {
    const sample = `
短标题:原生重写VS Code 内存省80%还兼容老插件
视频描述:用原生技术从头重写的开源 VS Code，打开两万文件大工程不到2秒
标签:#rscode #开源项目 #VSCode #Rust
github:https://github.com/rokartur/rscode.git
`
    const meta = extractMetaFromText(sample)
    expect(meta.fullName).toBe('rokartur/rscode')
    expect(meta.shortTitle).toBe('原生重写VS Code 内存省80%还兼容老插件')
    expect(meta.description).toContain('两万文件')
    expect(meta.rawTags).toEqual(['rscode', '开源项目', 'VSCode', 'Rust'])

    expect(normalizeGithubFullName('remotion-dev/logo')).toBeNull()
    expect(normalizeGithubFullName('rokartur/rscode/issues')).toBe('rokartur/rscode')
  })

  it('scans a directory strictly read-only in descending order while respecting ignore list', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shorts-scan-test-'))
    try {
      fs.mkdirSync(path.join(tmp, '0.template'))
      fs.mkdirSync(path.join(tmp, '7.claude-seo'))
      fs.mkdirSync(path.join(tmp, '14.5.semantica'))
      fs.mkdirSync(path.join(tmp, '147.rscode'))
      fs.mkdirSync(path.join(tmp, '141.liang-jiecai-donation'))
      fs.mkdirSync(path.join(tmp, '_tools'))

      fs.writeFileSync(
        path.join(tmp, '147.rscode', 'rscode.txt'),
        '短标题:原生重写VS Code\n视频描述:内存省80%的编辑器\ngithub:https://github.com/rokartur/rscode\n',
        'utf8',
      )

      const beforeEntries = fs.readdirSync(tmp).sort()
      const items = scanShortsDirectory(tmp, new Set(['0.template', '141.liang-jiecai-donation']))
      const afterEntries = fs.readdirSync(tmp).sort()

      expect(afterEntries).toEqual(beforeEntries)
      expect(items.map((x) => x.folderName)).toEqual([
        '147.rscode',
        '14.5.semantica',
        '7.claude-seo',
      ])
      expect(items[0].fullName).toBe('rokartur/rscode')
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('extracts metadata from release markdown templates and bare github.com references', () => {
    const releaseMd = `# 发布文稿 · horizon-rust/horizon

## 1. 标题（48 字）
1.5万星！大神用Rust从零重写《我的世界》，启动快3.5倍帧率再涨38%，还带百人满帧服务端

## 2. 短标题（14 字，要求 <16 字）
Rust重写我的世界帧率暴涨

## 3. 简介
开源项目 horizon-rust/horizon 斩获 15.0K ★ / 2.5K Forks，采用 LGPL-3.0 协议，用纯 Rust 从零重写《我的世界》Java 26.3 客户端与专用服务端。

## 4. 标签
#开源项目 #GitHub宝藏 #Rust #我的世界 #Minecraft #Horizon
`
    const meta = extractMetaFromText(releaseMd)
    expect(meta.fullName).toBe('horizon-rust/horizon')
    expect(meta.title).toBe('1.5万星！大神用Rust从零重写《我的世界》，启动快3.5倍帧率再涨38%，还带百人满帧服务端')
    expect(meta.shortTitle).toBe('Rust重写我的世界帧率暴涨')
    expect(meta.description).toContain('用纯 Rust 从零重写《我的世界》')
    expect(meta.rawTags).toEqual(['开源项目', 'GitHub宝藏', 'Rust', '我的世界', 'Minecraft', 'Horizon'])

    expect(extractMetaFromText('仓库：github.com/azakhary/humanoit').fullName).toBe('azakhary/humanoit')
    expect(extractMetaFromText('见 https://notgithub.com/foo/bar').fullName).toBeUndefined()
    expect(extractMetaFromText('见 https://github.com/topics/rust').fullName).toBeUndefined()
  })

  it('prioritizes *_发布文稿.md ahead of *_公众号文稿.md when scanning a folder', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shorts-release-md-test-'))
    try {
      const folder = path.join(tmp, '154.horizon')
      fs.mkdirSync(folder)
      fs.writeFileSync(
        path.join(folder, 'horizon_公众号文稿.md'),
        '# 公众号文章\n\n## 1. 标题\n公众号标题不应覆盖发布文稿标题\n\n开源项目：wrong/repo\n',
        'utf8',
      )
      fs.writeFileSync(
        path.join(folder, 'horizon_发布文稿.md'),
        '# 发布文稿 · horizon-rust/horizon\n\n## 1. 标题（48 字）\n纯 Rust 重写我的世界\n\n## 2. 短标题\nRust重写我的世界\n\n## 3. 简介\n纯 Rust 重写的客户端与服务端。\n\n## 4. 标签\n#Rust #Minecraft\n',
        'utf8',
      )

      const items = scanShortsDirectory(tmp, new Set())
      expect(items).toHaveLength(1)
      expect(items[0].fullName).toBe('horizon-rust/horizon')
      expect(items[0].title).toBe('纯 Rust 重写我的世界')
      expect(items[0].shortTitle).toBe('Rust重写我的世界')
      expect(items[0].description).toBe('纯 Rust 重写的客户端与服务端。')
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})
