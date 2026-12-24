import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  compareReposDesc,
  validateCatalog,
  type IgnoreConfig,
  type OverridesConfig,
  type RepoCatalog,
  type RepoItem,
  type ResolutionSource,
  type TaxonomyConfig,
} from '../src/shared/schema'
import { scanShortsDirectory } from './lib/scanner'
import { inferCategory, normalizeTags, trimOneLiner } from './lib/classifier'
import { fetchRepoMeta, searchBestGithubRepo, type GithubRepoMeta } from './lib/github-enrich'
import { buildValidationHints, writeCatalogValidated } from './lib/catalog-writer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DEFAULT_SOURCE = process.env.SHORTS_DIR || 'E:\\剪辑\\shorts'

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8')) as T
}

function parseArgs(): {
  source: string
  dryRun: boolean
  refreshGithub: boolean
  onlyNew: boolean
} {
  const args = process.argv.slice(2)
  let source = DEFAULT_SOURCE
  const srcIdx = args.indexOf('--source')
  if (srcIdx >= 0 && args[srcIdx + 1]) {
    source = args[srcIdx + 1]
  } else {
    const eqArg = args.find((a) => a.startsWith('--source='))
    if (eqArg) source = eqArg.slice('--source='.length)
  }
  return {
    source,
    dryRun: args.includes('--dry-run'),
    refreshGithub: args.includes('--refresh-github'),
    onlyNew: args.includes('--only-new'),
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0
  async function next(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor++
      results[idx] = await worker(items[idx], idx)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()))
  return results
}

async function main(): Promise<void> {
  const opts = parseArgs()
  if (!fs.existsSync(opts.source)) {
    console.error(`Source directory not found: ${opts.source}`)
    process.exit(1)
  }

  const taxonomy = readJson<TaxonomyConfig>('config/taxonomy.json')
  const ignore = readJson<IgnoreConfig>('config/ignore.json')
  const overrides = readJson<OverridesConfig>('config/overrides.json')
  const outputPath = path.join(ROOT, 'public/data/repos.json')

  const existingById = new Map<string, RepoItem>()
  if (fs.existsSync(outputPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(outputPath, 'utf8')) as RepoCatalog
      for (const item of prev.repos ?? []) {
        existingById.set(item.id, item)
      }
    } catch {
      // Ignore corrupt prior file; rebuild cleanly
    }
  }

  const ignoredSet = new Set(Object.keys(ignore.folders))
  const localFolders = scanShortsDirectory(opts.source, ignoredSet)
  console.log(`Scanned ${localFolders.length} active folders from ${opts.source} (ignored ${ignoredSet.size})`)

  const unresolved: string[] = []
  const newEntries: string[] = []

  const built = await runWithConcurrency(localFolders, 10, async (folder): Promise<RepoItem | null> => {
    const prev = existingById.get(folder.folderName)
    const ov = overrides.items[folder.folderName]
    if (!prev) newEntries.push(folder.folderName)

    if (opts.onlyNew && prev && !ov) {
      return prev
    }

    let fullName = ov?.fullName ?? folder.fullName ?? prev?.fullName
    let resolution: ResolutionSource = ov?.fullName
      ? 'override'
      : folder.fullName
        ? 'local'
        : prev?.resolution ?? 'github-search'

    let ghMeta: GithubRepoMeta | null = null
    const shouldFetchGh = opts.refreshGithub || !prev || prev.fullName !== fullName || !fullName

    if (shouldFetchGh) {
      if (fullName) {
        ghMeta = await fetchRepoMeta(fullName)
      } else {
        const found = await searchBestGithubRepo(
          folder.slug,
          `${folder.shortTitle ?? ''} ${folder.description ?? ''}`,
        )
        if (found) {
          ghMeta = found
          fullName = found.fullName
          resolution = 'github-search'
        }
      }
    }

    if (!fullName) {
      unresolved.push(folder.folderName)
      return null
    }

    const canonicalFullName = ghMeta?.fullName ?? fullName
    const repoChanged = Boolean(prev && prev.fullName.toLowerCase() !== canonicalFullName.toLowerCase())
    const safePrev = repoChanged ? undefined : prev
    const githubUrl = ov?.githubUrl ?? `https://github.com/${canonicalFullName}`
    const name = ov?.name ?? ghMeta?.name ?? safePrev?.name ?? folder.slug
    const rawOneLiner =
      ov?.oneLiner ??
      (folder.title && folder.title.length >= 8 ? folder.title : undefined) ??
      (folder.description && folder.description.length >= 10 ? folder.description : undefined) ??
      (folder.shortTitle && folder.shortTitle.length >= 8 ? folder.shortTitle : undefined) ??
      safePrev?.oneLiner ??
      (ghMeta?.description ? `开源项目 ${name}：${ghMeta.description}` : `${name} 开源项目`)
    const oneLiner = trimOneLiner(rawOneLiner, 58)
    const summary =
      ov?.summary ??
      folder.description ??
      folder.scriptExcerpt ??
      safePrev?.summary ??
      ghMeta?.description ??
      oneLiner

    const category =
      ov?.category ??
      safePrev?.category ??
      inferCategory(
        {
          slug: folder.slug,
          name,
          oneLiner,
          summary,
          githubDescription: ghMeta?.description,
          language: ghMeta?.language ?? safePrev?.language,
          topics: ghMeta?.topics,
          rawTags: folder.rawTags,
        },
        taxonomy,
      )

    const tags =
      ov?.tags ??
      normalizeTags(
        {
          rawTags: folder.rawTags,
          topics: ghMeta?.topics,
          language: ghMeta?.language ?? safePrev?.language,
          oneLiner: `${oneLiner} ${summary}`,
          category,
          slug: folder.slug,
        },
        taxonomy,
      )

    return {
      id: folder.folderName,
      episode: folder.episode,
      episodeLabel: folder.episodeLabel,
      slug: folder.slug,
      folderName: folder.folderName,
      name,
      fullName: canonicalFullName,
      githubUrl,
      homepage: ov?.homepage ?? ghMeta?.homepage ?? safePrev?.homepage,
      oneLiner,
      summary: summary.slice(0, 260),
      shortTitle: ov?.shortTitle ?? folder.shortTitle ?? safePrev?.shortTitle,
      category,
      tags,
      language: ghMeta?.language ?? safePrev?.language ?? null,
      stars: ghMeta?.stars ?? safePrev?.stars ?? 0,
      forks: ghMeta?.forks ?? safePrev?.forks ?? 0,
      license: ghMeta?.license ?? safePrev?.license ?? null,
      pushedAt: ghMeta?.pushedAt ?? safePrev?.pushedAt ?? null,
      archived: ghMeta?.archived ?? safePrev?.archived ?? false,
      pinned: ov?.pinned ?? safePrev?.pinned,
      resolution,
    }
  })

  const repos = built.filter((x): x is RepoItem => x !== null).sort(compareReposDesc)
  const catalog: RepoCatalog = {
    version: 2,
    generatedAt: new Date().toISOString(),
    sourceName: '百里觅码 · 开源仓库精选',
    totalCount: repos.length,
    categories: taxonomy.categories.map(({ slug, name, shortName, description, accent }) => ({
      slug,
      name,
      shortName,
      description,
      accent,
    })),
    repos,
  }

  if (unresolved.length > 0) {
    console.warn(`WARN: ${unresolved.length} folder(s) could not resolve a GitHub repo:`, unresolved)
  }

  const allowedCategories = new Set(taxonomy.categories.map((c) => c.slug))

  if (opts.dryRun) {
    const dryValidation = validateCatalog(catalog, allowedCategories, ignoredSet)
    if (!dryValidation.valid) {
      console.error(`FAIL: [dry-run] Catalog validation failed with ${dryValidation.errors.length} error(s):`)
      for (const err of dryValidation.errors.slice(0, 30)) console.error(`  - ${err}`)
      for (const hint of buildValidationHints(dryValidation.errors)) console.error(hint)
      process.exit(1)
    }
    console.log(`[dry-run] Would write ${repos.length} repos (new: ${newEntries.length})`)
    return
  }

  const validation = writeCatalogValidated(outputPath, catalog, allowedCategories, ignoredSet)
  if (!validation.valid) {
    console.error(`FAIL: Catalog validation failed with ${validation.errors.length} error(s):`)
    for (const err of validation.errors.slice(0, 30)) console.error(`  - ${err}`)
    for (const hint of buildValidationHints(validation.errors)) console.error(hint)
    console.error('Aborted: public/data/repos.json was NOT modified.')
    process.exit(1)
  }

  console.log(`Wrote ${repos.length} repos to public/data/repos.json (new: ${newEntries.length})`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
