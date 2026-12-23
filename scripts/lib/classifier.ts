import type { TaxonomyConfig } from '../../src/shared/schema'

export interface ClassifyInput {
  slug: string
  name: string
  oneLiner: string
  summary: string
  githubDescription?: string | null
  language?: string | null
  topics?: string[]
  rawTags?: string[]
}

export function inferCategory(input: ClassifyInput, taxonomy: TaxonomyConfig): string {
  const haystack = [
    input.slug,
    input.name,
    input.oneLiner,
    input.summary,
    input.githubDescription ?? '',
    ...(input.topics ?? []),
    ...(input.rawTags ?? []),
  ]
    .join(' ')
    .toLowerCase()

  let bestSlug = taxonomy.categories[0]?.slug ?? 'dev-tools'
  let bestScore = -1

  for (const cat of taxonomy.categories) {
    let score = 0
    for (const kw of cat.keywords) {
      const normalized = kw.toLowerCase()
      if (input.slug.toLowerCase().includes(normalized)) {
        score += 5
      } else if (haystack.includes(normalized)) {
        score += 2
      }
    }
    if (score > bestScore) {
      bestScore = score
      bestSlug = cat.slug
    }
  }
  return bestSlug
}

export function normalizeTags(
  input: {
    rawTags?: string[]
    topics?: string[]
    language?: string | null
    oneLiner?: string
    category?: string
    slug?: string
  },
  taxonomy: TaxonomyConfig,
): string[] {
  const stopSet = new Set(taxonomy.stopTags.map((s) => s.toLowerCase()))
  const aliasMap = new Map<string, string>()
  for (const rule of taxonomy.tagRules) {
    aliasMap.set(rule.canonical.toLowerCase(), rule.canonical)
    for (const alias of rule.aliases) {
      aliasMap.set(alias.toLowerCase(), rule.canonical)
    }
  }

  const resolved: string[] = []
  const seen = new Set<string>()
  const pushTag = (tag: string): void => {
    const trimmed = tag.trim()
    if (!trimmed) return
    const key = trimmed.toLowerCase()
    if (stopSet.has(key)) return
    if (input.slug && key === input.slug.toLowerCase()) return
    if (seen.has(key)) return
    seen.add(key)
    resolved.push(trimmed)
  }

  // 1. Match explicit raw tags & GitHub topics against canonical aliases
  const candidates = [...(input.rawTags ?? []), ...(input.topics ?? [])]
  if (input.language) candidates.push(input.language)

  for (const raw of candidates) {
    const key = raw.trim().toLowerCase()
    if (!key || stopSet.has(key)) continue
    const canonical = aliasMap.get(key)
    if (canonical) {
      pushTag(canonical)
    }
  }

  // 2. Scan oneLiner & raw text for canonical tag keywords if we have fewer than 3 tags
  if (resolved.length < 3) {
    const blob = `${input.oneLiner ?? ''} ${candidates.join(' ')}`.toLowerCase()
    for (const rule of taxonomy.tagRules) {
      if (resolved.length >= 4) break
      if (rule.aliases.some((a) => a.length >= 2 && blob.includes(a.toLowerCase()))) {
        pushTag(rule.canonical)
      }
    }
  }

  // 3. Keep high-signal Chinese custom tags from rawTags if still below 4
  if (resolved.length < 4 && input.rawTags) {
    for (const raw of input.rawTags) {
      if (resolved.length >= 4) break
      const clean = raw.trim()
      if (/^[\u4e00-\u9fffA-Za-z0-9+/ -]{2,10}$/.test(clean) && /[\u4e00-\u9fff]/.test(clean)) {
        pushTag(clean)
      }
    }
  }

  // 4. Fallback to category shortName if still empty
  if (resolved.length === 0 && input.category) {
    const cat = taxonomy.categories.find((c) => c.slug === input.category)
    if (cat) pushTag(cat.shortName)
  }

  return resolved.slice(0, 5)
}

export function trimOneLiner(text: string, maxLen = 64): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLen) return clean
  // Cut at natural Chinese punctuation if available
  const slice = clean.slice(0, maxLen)
  const lastPunct = Math.max(slice.lastIndexOf('，'), slice.lastIndexOf('。'), slice.lastIndexOf('；'), slice.lastIndexOf('：'))
  if (lastPunct >= 18) {
    return slice.slice(0, lastPunct).trim()
  }
  return `${slice.slice(0, maxLen - 1).trim()}…`
}
