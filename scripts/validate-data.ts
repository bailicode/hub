import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  validateCatalog,
  type IgnoreConfig,
  type TaxonomyConfig,
} from '../src/shared/schema'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function readJson<T>(relPath: string): T {
  const full = path.join(ROOT, relPath)
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T
}

function main(): void {
  const taxonomy = readJson<TaxonomyConfig>('config/taxonomy.json')
  const ignore = readJson<IgnoreConfig>('config/ignore.json')
  const catalogPath = path.join(ROOT, 'public/data/repos.json')

  if (!fs.existsSync(catalogPath)) {
    console.error('FAIL: public/data/repos.json does not exist. Run `pnpm sync` first.')
    process.exit(1)
  }

  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as unknown
  const allowedCategories = new Set(taxonomy.categories.map((c) => c.slug))
  const ignoredFolders = new Set(Object.keys(ignore.folders))

  const result = validateCatalog(catalog, allowedCategories, ignoredFolders)
  if (!result.valid) {
    console.error(`FAIL: Data catalog validation failed with ${result.errors.length} error(s):`)
    for (const err of result.errors.slice(0, 30)) {
      console.error(`  - ${err}`)
    }
    if (result.errors.length > 30) {
      console.error(`  ... and ${result.errors.length - 30} more`)
    }
    process.exit(1)
  }

  const parsed = catalog as { totalCount: number; generatedAt: string; repos: { episodeLabel: string; name: string }[] }
  const first = parsed.repos[0]
  const last = parsed.repos[parsed.repos.length - 1]
  console.log(
    `OK: public/data/repos.json valid (${parsed.totalCount} repos, #${first?.episodeLabel} ${first?.name} -> #${last?.episodeLabel} ${last?.name}, updated ${parsed.generatedAt})`,
  )
}

main()
