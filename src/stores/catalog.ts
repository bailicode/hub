import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  compareReposDesc,
  type RepoCatalog,
  type RepoItem,
  type SortMode,
  type TagMatchMode,
  type ViewMode,
} from '../shared/schema'
import { fetchRepoCatalog } from '../data/repoClient'

export interface FilterCriteria {
  category: string
  selectedTags: string[]
  tagMatchMode: TagMatchMode
  searchQuery: string
  language: string
  sortMode: SortMode
}

export interface TagCount {
  tag: string
  count: number
}

export function matchesSearch(repo: RepoItem, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase()
  if (!q) return true

  // Explicit "#<num>" query performs exact episode lookup so "#7" does not drown in #70-#79
  if (/^#\d+(?:\.\d+)?$/.test(q)) {
    const epTarget = q.slice(1)
    return repo.episodeLabel === epTarget || String(repo.episode) === epTarget
  }

  // Plain numeric query matches exact episode or appears in text
  if (/^\d+(?:\.\d+)?$/.test(q)) {
    if (repo.episodeLabel === q || String(repo.episode) === q) {
      return true
    }
  }

  const tokens = q.split(/\s+/).filter(Boolean)
  const haystack = [
    repo.folderName,
    repo.name,
    repo.fullName,
    repo.oneLiner,
    repo.summary,
    repo.shortTitle ?? '',
    repo.language ?? '',
    ...repo.tags,
  ]
    .join(' ')
    .toLowerCase()

  return tokens.every((tok) => haystack.includes(tok))
}

export function filterAndSortRepos(repos: readonly RepoItem[], criteria: FilterCriteria): RepoItem[] {
  const filtered = repos.filter((repo) => {
    if (criteria.category !== 'all' && repo.category !== criteria.category) {
      return false
    }
    if (criteria.language !== 'all' && (repo.language ?? '其他') !== criteria.language) {
      return false
    }
    if (criteria.selectedTags.length > 0) {
      const repoTagSet = new Set(repo.tags.map((t) => t.toLowerCase()))
      if (criteria.tagMatchMode === 'and') {
        const allMatch = criteria.selectedTags.every((t) => repoTagSet.has(t.toLowerCase()))
        if (!allMatch) return false
      } else {
        const anyMatch = criteria.selectedTags.some((t) => repoTagSet.has(t.toLowerCase()))
        if (!anyMatch) return false
      }
    }
    if (!matchesSearch(repo, criteria.searchQuery)) {
      return false
    }
    return true
  })

  const sorted = [...filtered]
  switch (criteria.sortMode) {
    case 'episode-desc':
      sorted.sort(compareReposDesc)
      break
    case 'episode-asc':
      sorted.sort((a, b) => compareReposDesc(b, a))
      break
    case 'stars-desc':
      sorted.sort((a, b) => (b.stars - a.stars) || compareReposDesc(a, b))
      break
    case 'updated-desc':
      sorted.sort((a, b) => {
        const ta = a.pushedAt ? Date.parse(a.pushedAt) : 0
        const tb = b.pushedAt ? Date.parse(b.pushedAt) : 0
        return (tb - ta) || compareReposDesc(a, b)
      })
      break
  }
  return sorted
}

export function computeTagCounts(repos: readonly RepoItem[]): TagCount[] {
  const map = new Map<string, number>()
  for (const repo of repos) {
    for (const tag of repo.tags) {
      map.set(tag, (map.get(tag) ?? 0) + 1)
    }
  }
  return [...map.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-CN'))
}

export function computeCategoryCounts(repos: readonly RepoItem[]): Record<string, number> {
  const counts: Record<string, number> = { all: repos.length }
  for (const repo of repos) {
    counts[repo.category] = (counts[repo.category] ?? 0) + 1
  }
  return counts
}

export const useCatalogStore = defineStore('catalog', () => {
  const catalog = ref<RepoCatalog | null>(null)
  const loading = ref(true)
  const error = ref<string | null>(null)

  const activeCategory = ref<string>('all')
  const selectedTags = ref<string[]>([])
  const tagMatchMode = ref<TagMatchMode>('and')
  const searchQuery = ref<string>('')
  const activeLanguage = ref<string>('all')
  const sortMode = ref<SortMode>('episode-desc')
  const viewMode = ref<ViewMode>('grid')
  const activeDetailRepo = ref<RepoItem | null>(null)

  const allRepos = computed<RepoItem[]>(() => catalog.value?.repos ?? [])
  const categories = computed(() => catalog.value?.categories ?? [])

  const categoryMap = computed(() => {
    const map = new Map<string, RepoCatalog['categories'][number]>()
    for (const c of categories.value) map.set(c.slug, c)
    return map
  })

  const categoryCounts = computed(() => {
    const searchFiltered = allRepos.value.filter((r) => matchesSearch(r, searchQuery.value))
    return computeCategoryCounts(searchFiltered)
  })

  const scopedForTags = computed(() =>
    allRepos.value.filter((r) => {
      if (activeCategory.value !== 'all' && r.category !== activeCategory.value) return false
      if (activeLanguage.value !== 'all' && (r.language ?? '其他') !== activeLanguage.value) return false
      return matchesSearch(r, searchQuery.value)
    }),
  )

  const availableTags = computed<TagCount[]>(() => computeTagCounts(scopedForTags.value))

  const availableLanguages = computed<TagCount[]>(() => {
    const map = new Map<string, number>()
    for (const r of allRepos.value) {
      const lang = r.language ?? '其他'
      map.set(lang, (map.get(lang) ?? 0) + 1)
    }
    return [...map.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'en'))
  })

  const filteredRepos = computed<RepoItem[]>(() =>
    filterAndSortRepos(allRepos.value, {
      category: activeCategory.value,
      selectedTags: selectedTags.value,
      tagMatchMode: tagMatchMode.value,
      searchQuery: searchQuery.value,
      language: activeLanguage.value,
      sortMode: sortMode.value,
    }),
  )

  const hasActiveFilters = computed(
    () =>
      activeCategory.value !== 'all' ||
      selectedTags.value.length > 0 ||
      activeLanguage.value !== 'all' ||
      searchQuery.value.trim().length > 0,
  )

  const totalStars = computed(() => allRepos.value.reduce((acc, r) => acc + r.stars, 0))

  function syncFromUrl(): void {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const cat = params.get('cat')
    const q = params.get('q')
    const tags = params.get('tags')
    const mode = params.get('mode')
    const lang = params.get('lang')
    const sort = params.get('sort')
    const view = params.get('view')

    if (cat && (cat === 'all' || categoryMap.value.has(cat))) activeCategory.value = cat
    if (q) searchQuery.value = q
    if (tags) {
      selectedTags.value = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    }
    if (mode === 'and' || mode === 'or') tagMatchMode.value = mode
    if (lang) activeLanguage.value = lang
    if (sort === 'episode-desc' || sort === 'stars-desc' || sort === 'updated-desc' || sort === 'episode-asc') {
      sortMode.value = sort
    }
    if (view === 'grid' || view === 'list') viewMode.value = view
  }

  function syncToUrl(): void {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams()
    if (activeCategory.value !== 'all') params.set('cat', activeCategory.value)
    if (searchQuery.value.trim()) params.set('q', searchQuery.value.trim())
    if (selectedTags.value.length > 0) params.set('tags', selectedTags.value.join(','))
    if (selectedTags.value.length > 1 && tagMatchMode.value !== 'and') params.set('mode', tagMatchMode.value)
    if (activeLanguage.value !== 'all') params.set('lang', activeLanguage.value)
    if (sortMode.value !== 'episode-desc') params.set('sort', sortMode.value)
    if (viewMode.value !== 'grid') params.set('view', viewMode.value)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, '', nextUrl)
  }

  async function init(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      catalog.value = await fetchRepoCatalog()
      syncFromUrl()
    } catch (err) {
      error.value = err instanceof Error ? err.message : '加载仓库目录失败'
    } finally {
      loading.value = false
    }
  }

  function setCategory(slug: string): void {
    activeCategory.value = slug
    syncToUrl()
  }

  function toggleTag(tag: string): void {
    const idx = selectedTags.value.findIndex((t) => t.toLowerCase() === tag.toLowerCase())
    if (idx >= 0) {
      selectedTags.value = selectedTags.value.filter((_, i) => i !== idx)
    } else {
      selectedTags.value = [...selectedTags.value, tag]
    }
    syncToUrl()
  }

  function setTagMatchMode(mode: TagMatchMode): void {
    tagMatchMode.value = mode
    syncToUrl()
  }

  function setSearchQuery(q: string): void {
    searchQuery.value = q
    syncToUrl()
  }

  function setLanguage(lang: string): void {
    activeLanguage.value = lang
    syncToUrl()
  }

  function setSortMode(mode: SortMode): void {
    sortMode.value = mode
    syncToUrl()
  }

  function setViewMode(mode: ViewMode): void {
    viewMode.value = mode
    syncToUrl()
  }

  function resetFilters(): void {
    activeCategory.value = 'all'
    selectedTags.value = []
    tagMatchMode.value = 'and'
    searchQuery.value = ''
    activeLanguage.value = 'all'
    syncToUrl()
  }

  function openDetail(repo: RepoItem): void {
    activeDetailRepo.value = repo
  }

  function closeDetail(): void {
    activeDetailRepo.value = null
  }

  return {
    catalog,
    loading,
    error,
    activeCategory,
    selectedTags,
    tagMatchMode,
    searchQuery,
    activeLanguage,
    sortMode,
    viewMode,
    activeDetailRepo,
    allRepos,
    categories,
    categoryMap,
    categoryCounts,
    availableTags,
    availableLanguages,
    filteredRepos,
    hasActiveFilters,
    totalStars,
    init,
    setCategory,
    toggleTag,
    setTagMatchMode,
    setSearchQuery,
    setLanguage,
    setSortMode,
    setViewMode,
    resetFilters,
    openDetail,
    closeDetail,
  }
})
