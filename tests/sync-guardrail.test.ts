import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildValidationHints, writeCatalogValidated } from '../scripts/lib/catalog-writer'
import type { RepoCatalog, RepoItem } from '../src/shared/schema'

function makeRepo(overrides: Partial<RepoItem> & Pick<RepoItem, 'id' | 'episode' | 'episodeLabel' | 'slug' | 'folderName' | 'name' | 'fullName'>): RepoItem {
  return {
    githubUrl: `https://github.com/${overrides.fullName}`,
    oneLiner: '这是一个足够长度的中文一句话定位示例',
    summary: '这是一个用于校验写盘护栏的中文项目简介示例。',
    category: 'dev-tools',
    tags: ['TypeScript'],
    language: 'TypeScript',
    stars: 100,
    forks: 10,
    license: 'MIT',
    pushedAt: '2026-12-24T00:00:00Z',
    archived: false,
    resolution: 'local',
    ...overrides,
  }
}

function makeCatalog(repos: RepoItem[]): RepoCatalog {
  return {
    version: 2,
    generatedAt: '2026-12-24T00:00:00.000Z',
    sourceName: '测试目录',
    totalCount: repos.length,
    categories: [
      {
        slug: 'dev-tools',
        name: '编程与开发工具',
        shortName: '开发工具',
        description: '测试分类',
        accent: '#1e66a8',
      },
    ],
    repos,
  }
}

describe('catalog-writer validation guardrail', () => {
  it('refuses to overwrite existing repos.json when duplicate GitHub repos exist', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-writer-dup-'))
    try {
      const outputPath = path.join(tmp, 'repos.json')
      const originalContent = '{"sentinel":"keep-me"}\n'
      fs.writeFileSync(outputPath, originalContent, 'utf8')

      const badCatalog = makeCatalog([
        makeRepo({
          id: '157.humanoit',
          episode: 157,
          episodeLabel: '157',
          slug: 'humanoit',
          folderName: '157.humanoit',
          name: 'humanoit',
          fullName: 'azakhary/humanoit',
        }),
        makeRepo({
          id: '156.humanoit',
          episode: 156,
          episodeLabel: '156',
          slug: 'humanoit',
          folderName: '156.humanoit',
          name: 'humanoit',
          fullName: 'azakhary/humanoit',
        }),
      ])

      const result = writeCatalogValidated(outputPath, badCatalog, new Set(['dev-tools']), new Set())
      expect(result.valid).toBe(false)
      expect(result.errors.some((e) => e.includes('duplicate GitHub repo "azakhary/humanoit"'))).toBe(true)
      expect(fs.readFileSync(outputPath, 'utf8')).toBe(originalContent)

      const hints = buildValidationHints(result.errors)
      expect(hints.some((h) => h.includes('config/ignore.json'))).toBe(true)
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('writes formatted JSON when the catalog passes validation', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-writer-ok-'))
    try {
      const outputPath = path.join(tmp, 'nested', 'repos.json')
      const goodCatalog = makeCatalog([
        makeRepo({
          id: '157.humanoit',
          episode: 157,
          episodeLabel: '157',
          slug: 'humanoit',
          folderName: '157.humanoit',
          name: 'humanoit',
          fullName: 'azakhary/humanoit',
        }),
      ])

      const result = writeCatalogValidated(outputPath, goodCatalog, new Set(['dev-tools']), new Set())
      expect(result.valid).toBe(true)
      expect(result.errors).toEqual([])
      const written = fs.readFileSync(outputPath, 'utf8')
      expect(written.endsWith('\n')).toBe(true)
      expect(JSON.parse(written)).toEqual(goodCatalog)
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})
