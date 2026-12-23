export type ResolutionSource = 'local' | 'override' | 'github-search'

export type SortMode = 'episode-desc' | 'stars-desc' | 'updated-desc' | 'episode-asc'
export type ViewMode = 'grid' | 'list'
export type TagMatchMode = 'and' | 'or'

export interface CategoryDef {
  slug: string
  name: string
  shortName: string
  description: string
  accent: string
  keywords: string[]
}

export interface TagRule {
  canonical: string
  aliases: string[]
}

export interface TaxonomyConfig {
  categories: CategoryDef[]
  tagRules: TagRule[]
  stopTags: string[]
}

export interface IgnoreEntry {
  reason: string
  duplicateOf?: string
}

export interface IgnoreConfig {
  description: string
  folders: Record<string, IgnoreEntry>
}

export interface RepoOverride {
  fullName?: string
  githubUrl?: string
  homepage?: string
  name?: string
  oneLiner?: string
  summary?: string
  shortTitle?: string
  category?: string
  tags?: string[]
  pinned?: boolean
}

export interface OverridesConfig {
  description: string
  items: Record<string, RepoOverride>
}

export interface RepoItem {
  id: string
  episode: number
  episodeLabel: string
  slug: string
  folderName: string
  name: string
  fullName: string
  githubUrl: string
  homepage?: string
  oneLiner: string
  summary: string
  shortTitle?: string
  category: string
  tags: string[]
  language: string | null
  stars: number
  forks: number
  license: string | null
  pushedAt: string | null
  archived: boolean
  pinned?: boolean
  resolution: ResolutionSource
}

export interface RepoCatalog {
  version: 2
  generatedAt: string
  sourceName: string
  totalCount: number
  categories: Pick<CategoryDef, 'slug' | 'name' | 'shortName' | 'description' | 'accent'>[]
  repos: RepoItem[]
}

export const GITHUB_REPO_URL_RE = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/
export const FULL_NAME_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/
const CJK_RE = /[\u4e00-\u9fff]/

/**
 * Deterministic descending comparator: episode DESC, then folderName DESC.
 */
export function compareReposDesc(a: Pick<RepoItem, 'episode' | 'folderName'>, b: Pick<RepoItem, 'episode' | 'folderName'>): number {
  if (b.episode !== a.episode) {
    return b.episode - a.episode
  }
  return b.folderName.localeCompare(a.folderName, 'en')
}

export interface ValidationResult {
  valid: boolean
  errors: string[]
}

export function validateCatalog(
  raw: unknown,
  allowedCategories?: ReadonlySet<string>,
  ignoredFolders?: ReadonlySet<string>,
): ValidationResult {
  const errors: string[] = []
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Catalog must be a non-null object'] }
  }
  const cat = raw as Partial<RepoCatalog>
  if (cat.version !== 2) {
    errors.push(`Catalog version must be 2, got ${String(cat.version)}`)
  }
  if (!cat.generatedAt || Number.isNaN(Date.parse(cat.generatedAt))) {
    errors.push('Catalog generatedAt must be a valid ISO timestamp')
  }
  if (!Array.isArray(cat.categories) || cat.categories.length === 0) {
    errors.push('Catalog categories must be a non-empty array')
  }
  if (!Array.isArray(cat.repos)) {
    return { valid: false, errors: [...errors, 'Catalog repos must be an array'] }
  }
  if (cat.totalCount !== cat.repos.length) {
    errors.push(`Catalog totalCount (${String(cat.totalCount)}) does not match repos.length (${cat.repos.length})`)
  }

  const categorySet = allowedCategories ?? new Set((cat.categories ?? []).map((c) => c.slug))
  const seenIds = new Set<string>()
  const seenFullNames = new Map<string, string>()

  for (let i = 0; i < cat.repos.length; i++) {
    const item = cat.repos[i]
    const prefix = `repos[${i}] (${item?.id ?? 'unknown'})`

    if (!item || typeof item !== 'object') {
      errors.push(`${prefix}: must be an object`)
      continue
    }
    if (!item.id || typeof item.id !== 'string') {
      errors.push(`${prefix}: missing string id`)
    } else {
      if (seenIds.has(item.id)) {
        errors.push(`${prefix}: duplicate id "${item.id}"`)
      }
      seenIds.add(item.id)
    }
    if (ignoredFolders && ignoredFolders.has(item.folderName)) {
      errors.push(`${prefix}: ignored folder "${item.folderName}" leaked into catalog`)
    }
    if (typeof item.episode !== 'number' || !Number.isFinite(item.episode) || item.episode <= 0) {
      errors.push(`${prefix}: invalid episode ${String(item.episode)}`)
    }
    if (!item.episodeLabel || typeof item.episodeLabel !== 'string') {
      errors.push(`${prefix}: missing episodeLabel`)
    }
    if (!item.name || typeof item.name !== 'string') {
      errors.push(`${prefix}: missing name`)
    }
    if (!FULL_NAME_RE.test(item.fullName ?? '')) {
      errors.push(`${prefix}: invalid fullName "${String(item.fullName)}"`)
    } else {
      const lower = item.fullName.toLowerCase()
      const existing = seenFullNames.get(lower)
      if (existing) {
        errors.push(`${prefix}: duplicate GitHub repo "${item.fullName}" (already in ${existing})`)
      }
      seenFullNames.set(lower, item.id)
    }
    if (!GITHUB_REPO_URL_RE.test(item.githubUrl ?? '')) {
      errors.push(`${prefix}: invalid githubUrl "${String(item.githubUrl)}"`)
    }
    if (typeof item.oneLiner !== 'string' || item.oneLiner.trim().length < 8 || item.oneLiner.trim().length > 80) {
      errors.push(`${prefix}: oneLiner must be 8-80 chars, got ${item.oneLiner?.length ?? 0}`)
    } else if (!CJK_RE.test(item.oneLiner)) {
      errors.push(`${prefix}: oneLiner must contain Chinese so viewers understand it at a glance`)
    }
    if (typeof item.summary !== 'string' || item.summary.trim().length < 8) {
      errors.push(`${prefix}: summary must be >= 8 chars`)
    }
    if (!categorySet.has(item.category)) {
      errors.push(`${prefix}: unknown category "${String(item.category)}"`)
    }
    if (!Array.isArray(item.tags) || item.tags.length < 1 || item.tags.length > 6) {
      errors.push(`${prefix}: tags must contain 1-6 entries`)
    } else {
      const uniq = new Set(item.tags.map((t) => t.toLowerCase()))
      if (uniq.size !== item.tags.length) {
        errors.push(`${prefix}: duplicate tags found`)
      }
    }
    if (typeof item.stars !== 'number' || item.stars < 0) {
      errors.push(`${prefix}: invalid stars ${String(item.stars)}`)
    }
    if (typeof item.forks !== 'number' || item.forks < 0) {
      errors.push(`${prefix}: invalid forks ${String(item.forks)}`)
    }
    if (i > 0) {
      const prev = cat.repos[i - 1]
      if (compareReposDesc(prev, item) > 0) {
        errors.push(`${prefix}: catalog is not strictly sorted descending (after ${prev.id})`)
      }
    }
  }

  return { valid: errors.length === 0, errors }
}
