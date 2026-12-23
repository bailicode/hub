import { execFileSync } from 'node:child_process'

export interface GithubRepoMeta {
  name: string
  fullName: string
  htmlUrl: string
  homepage?: string
  description: string | null
  language: string | null
  stars: number
  forks: number
  license: string | null
  topics: string[]
  pushedAt: string | null
  archived: boolean
}

interface RawGithubRepo {
  name: string
  full_name: string
  html_url: string
  homepage?: string | null
  description?: string | null
  language?: string | null
  stargazers_count?: number
  forks_count?: number
  license?: { spdx_id?: string | null } | null
  topics?: string[]
  pushed_at?: string | null
  archived?: boolean
}

let cachedToken: string | null | undefined

function getGithubToken(): string | null {
  if (cachedToken !== undefined) return cachedToken
  const envToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  if (envToken) {
    cachedToken = envToken.trim()
    return cachedToken
  }
  try {
    const out = execFileSync('gh', ['auth', 'token'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5_000,
    }).trim()
    cachedToken = out || null
  } catch {
    cachedToken = null
  }
  return cachedToken
}

function mapRawRepo(raw: RawGithubRepo): GithubRepoMeta {
  const spdx = raw.license?.spdx_id
  return {
    name: raw.name,
    fullName: raw.full_name,
    htmlUrl: `https://github.com/${raw.full_name}`,
    homepage: raw.homepage && /^https?:\/\//i.test(raw.homepage.trim()) ? raw.homepage.trim() : undefined,
    description: raw.description ?? null,
    language: raw.language ?? null,
    stars: raw.stargazers_count ?? 0,
    forks: raw.forks_count ?? 0,
    license: spdx && spdx !== 'NOASSERTION' ? spdx : null,
    topics: Array.isArray(raw.topics) ? raw.topics : [],
    pushedAt: raw.pushed_at ?? null,
    archived: Boolean(raw.archived),
  }
}

async function fetchGithubJson<T>(endpoint: string): Promise<T | null> {
  const token = getGithubToken()
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'baili-github-catalog-sync',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  try {
    const res = await fetch(`https://api.github.com/${endpoint.replace(/^\/+/, '')}`, {
      headers,
      signal: AbortSignal.timeout(12_000),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export async function fetchRepoMeta(fullName: string): Promise<GithubRepoMeta | null> {
  const raw = await fetchGithubJson<RawGithubRepo>(`repos/${fullName}`)
  if (!raw || !raw.full_name) return null
  return mapRawRepo(raw)
}

export async function searchBestGithubRepo(
  slug: string,
  hintText = '',
): Promise<GithubRepoMeta | null> {
  const query = encodeURIComponent(`${slug} in:name`)
  const data = await fetchGithubJson<{ items?: RawGithubRepo[] }>(
    `search/repositories?q=${query}&sort=stars&order=desc&per_page=8`,
  )
  const items = data?.items ?? []
  if (items.length === 0) {
    const fallback = await fetchGithubJson<{ items?: RawGithubRepo[] }>(
      `search/repositories?q=${encodeURIComponent(slug)}&sort=stars&order=desc&per_page=5`,
    )
    const fbItems = fallback?.items ?? []
    return fbItems[0] ? mapRawRepo(fbItems[0]) : null
  }

  const target = slug.toLowerCase().replace(/[-_]/g, '')
  const hintLower = hintText.toLowerCase()
  let best = items[0]
  let bestScore = -1

  for (const item of items) {
    let score = Math.log10((item.stargazers_count ?? 0) + 10) * 10
    const repoNorm = item.name.toLowerCase().replace(/[-_]/g, '')
    if (item.name.toLowerCase() === slug.toLowerCase()) score += 45
    else if (repoNorm === target) score += 35
    if (hintLower && item.description) {
      const words = item.description.toLowerCase().split(/\W+/).filter((w) => w.length >= 4)
      for (const w of words) {
        if (hintLower.includes(w)) score += 3
      }
    }
    if (score > bestScore) {
      bestScore = score
      best = item
    }
  }
  return mapRawRepo(best)
}
