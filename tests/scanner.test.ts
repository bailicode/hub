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
})
