import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  validateCatalog,
  type IgnoreConfig,
  type RepoCatalog,
  type TaxonomyConfig,
} from '../src/shared/schema'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

describe('public/data/repos.json production catalog invariants', () => {
  it('passes full schema, descending order, Chinese clarity, and ignore-list checks', () => {
    const taxonomy = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'config/taxonomy.json'), 'utf8'),
    ) as TaxonomyConfig
    const ignore = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'config/ignore.json'), 'utf8'),
    ) as IgnoreConfig
    const catalog = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public/data/repos.json'), 'utf8'),
    ) as RepoCatalog

    const result = validateCatalog(
      catalog,
      new Set(taxonomy.categories.map((c) => c.slug)),
      new Set(Object.keys(ignore.folders)),
    )

    expect(result.errors).toEqual([])
    expect(result.valid).toBe(true)
    expect(catalog.repos.length).toBeGreaterThanOrEqual(120)
    // Verify newest episode is strictly first
    expect(catalog.repos[0].episode).toBeGreaterThanOrEqual(147)
  })
})
