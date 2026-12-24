import fs from 'node:fs'
import path from 'node:path'

export interface ParsedFolderName {
  folderName: string
  episode: number
  episodeLabel: string
  slug: string
}

export interface LocalFolderMeta extends ParsedFolderName {
  githubUrl?: string
  fullName?: string
  title?: string
  shortTitle?: string
  description?: string
  scriptExcerpt?: string
  rawTags: string[]
  sourceFiles: string[]
}

const FOLDER_RE = /^(\d+(?:\.\d+)?)\.(.+)$/
const GITHUB_URL_RE = /(?:^|[^A-Za-z0-9.-])(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/gi
const RELEASE_HEADER_REPO_RE = /^#\s*发布文稿\s*[·•\-—:：]\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/m
const PROJECT_LABEL_REPO_RE = /(?:^|\n)\s*(?:开源)?项目(?:标识|名)\s*[:：]\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/m
const MD_TITLE_HEADING_RE = /^##\s+(?:1\.\s*)?标题(?:\s*[（(][^）)]*[）)])?\s*$/
const MD_SHORT_TITLE_HEADING_RE = /^##\s+(?:2\.\s*)?短标题(?:\s*[（(][^）)]*[）)])?\s*$/
const MD_DESC_HEADING_RE = /^##\s+(?:3\.\s*)?(?:简介|视频描述)(?:\s*[（(][^）)]*[）)])?\s*$/
const MD_TAGS_HEADING_RE = /^##\s+(?:4\.\s*)?标签(?:\s*[（(][^）)]*[）)])?\s*$/
const SKIP_DIRS = new Set(['node_modules', '.git', '.venv', '__pycache__', 'frames', 'frames2', 'voice'])
const TEXT_EXTS = new Set(['.txt', '.md', '.markdown', '.srt', '.url'])
const NOISE_REPOS = new Set(['remotion-dev/logo', 'remotion-dev/remotion'])
const RESERVED_GITHUB_OWNERS = new Set([
  'topics',
  'explore',
  'sponsors',
  'orgs',
  'users',
  'search',
  'settings',
  'marketplace',
  'features',
  'apps',
  'collections',
  'events',
  'trending',
  'login',
  'signup',
  'about',
  'pricing',
  'enterprise',
  'blog',
  'pulls',
  'issues',
])
const MAX_TEXT_BYTES = 1024 * 1024
const MAX_WALK_DEPTH = 2

export function parseFolderName(folderName: string): ParsedFolderName | null {
  const match = FOLDER_RE.exec(folderName.trim())
  if (!match) return null
  const episodeLabel = match[1]
  const slug = match[2].trim()
  const episode = Number.parseFloat(episodeLabel)
  if (!Number.isFinite(episode) || episode <= 0 || !slug) {
    return null
  }
  return { folderName: folderName.trim(), episode, episodeLabel, slug }
}

export function normalizeGithubFullName(rawSlug: string): string | null {
  const cleaned = rawSlug
    .trim()
    .replace(/[.,;:`'")\]}>]+$/, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '')
  const parts = cleaned.split('/')
  if (parts.length < 2) return null
  if (RESERVED_GITHUB_OWNERS.has(parts[0].toLowerCase())) return null
  const candidate = `${parts[0]}/${parts[1]}`
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(candidate)) return null
  if (NOISE_REPOS.has(candidate.toLowerCase())) return null
  return candidate
}

function extractMarkdownSection(text: string, headingRe: RegExp): string | undefined {
  const lines = text.split(/\r?\n/)
  let start = -1
  for (let i = 0; i < lines.length; i++) {
    if (headingRe.test(lines[i].trim())) {
      start = i + 1
      break
    }
  }
  if (start < 0) return undefined
  const body: string[] = []
  for (let i = start; i < lines.length; i++) {
    if (/^#{1,6}\s+/.test(lines[i])) break
    const trimmed = lines[i].trim()
    if (trimmed) body.push(trimmed)
  }
  return body.length > 0 ? body.join(' ').trim() : undefined
}

function parseRawTags(rawTagText: string): string[] {
  const rawTags: string[] = []
  const hashTokens = rawTagText.match(/#([^\s#,，、]+)/g)
  if (hashTokens) {
    for (const tok of hashTokens) {
      rawTags.push(tok.slice(1).trim())
    }
  } else {
    for (const tok of rawTagText.split(/[,，、\s]+/)) {
      const t = tok.replace(/^#/, '').trim()
      if (t) rawTags.push(t)
    }
  }
  return rawTags
}

function cleanTextField(raw: string): string {
  return raw
    .replace(/【[^】]*】/g, '')
    .replace(/（字幕[:：][^）]*）/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractMetaFromText(text: string): {
  fullName?: string
  title?: string
  shortTitle?: string
  description?: string
  scriptExcerpt?: string
  rawTags: string[]
} {
  let fullName: string | undefined
  GITHUB_URL_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = GITHUB_URL_RE.exec(text)) !== null) {
    const normalized = normalizeGithubFullName(m[1])
    if (normalized) {
      fullName = normalized
      break
    }
  }

  if (!fullName) {
    const headerMatch = RELEASE_HEADER_REPO_RE.exec(text)
    if (headerMatch?.[1]) {
      const normalized = normalizeGithubFullName(headerMatch[1])
      if (normalized) fullName = normalized
    }
  }
  if (!fullName) {
    const labelMatch = PROJECT_LABEL_REPO_RE.exec(text)
    if (labelMatch?.[1]) {
      const normalized = normalizeGithubFullName(labelMatch[1])
      if (normalized) fullName = normalized
    }
  }

  const mdTitle = extractMarkdownSection(text, MD_TITLE_HEADING_RE)
  const titleMatch = /(?:^|\n)\s*短标题[:：]\s*(.+)/m.exec(text)
  const shortTitleRaw = titleMatch?.[1] ?? extractMarkdownSection(text, MD_SHORT_TITLE_HEADING_RE)
  const descMatch = /(?:^|\n)\s*(?:视频描述|简介|description)[:：]\s*(.+)/im.exec(text)
  const descRaw = descMatch?.[1] ?? extractMarkdownSection(text, MD_DESC_HEADING_RE)
  const scriptMatch = /(?:^|\n)\s*(?:讲解文稿|口播稿|正文)[:：]\s*(.+)/m.exec(text)
  const tagMatch = /(?:^|\n)\s*标签[:：]\s*(.+)/m.exec(text)
  const tagRaw = tagMatch?.[1] ?? extractMarkdownSection(text, MD_TAGS_HEADING_RE)

  const rawTags = tagRaw ? parseRawTags(tagRaw) : []

  return {
    fullName,
    title: mdTitle ? cleanTextField(mdTitle) : undefined,
    shortTitle: shortTitleRaw ? cleanTextField(shortTitleRaw) : undefined,
    description: descRaw ? cleanTextField(descRaw) : undefined,
    scriptExcerpt: scriptMatch?.[1] ? cleanTextField(scriptMatch[1]).slice(0, 260) : undefined,
    rawTags,
  }
}

function collectTextFiles(rootDir: string): string[] {
  const found: string[] = []
  function walk(current: string, depth: number): void {
    if (depth > MAX_WALK_DEPTH) return
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(current, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name)
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
          walk(fullPath, depth + 1)
        }
        continue
      }
      if (!entry.isFile()) continue
      const ext = path.extname(entry.name).toLowerCase()
      if (!TEXT_EXTS.has(ext)) continue
      try {
        if (fs.statSync(fullPath).size > MAX_TEXT_BYTES) continue
      } catch {
        continue
      }
      found.push(fullPath)
    }
  }
  walk(rootDir, 0)

  // Prioritize .txt scripts, then ops/readme markdown, then shorter relative paths
  found.sort((a, b) => {
    const score = (p: string): number => {
      const base = path.basename(p).toLowerCase()
      if (base.endsWith('.txt') && !base.includes('concat')) return 0
      if (base.includes('发布文稿') && base.endsWith('.md')) return 1
      if (base.includes('_ops.md') || base === 'readme.md') return 2
      if (base.includes('wechat_guide')) return 3
      if (base.endsWith('.md')) return 4
      return 5
    }
    const diff = score(a) - score(b)
    return diff !== 0 ? diff : a.length - b.length
  })
  return found
}

export function scanFolderReadOnly(parentDir: string, parsed: ParsedFolderName): LocalFolderMeta {
  const dirPath = path.join(parentDir, parsed.folderName)
  const textFiles = collectTextFiles(dirPath)

  let fullName: string | undefined
  let title: string | undefined
  let shortTitle: string | undefined
  let description: string | undefined
  let scriptExcerpt: string | undefined
  const tagSet = new Set<string>()

  for (const filePath of textFiles) {
    let content: string
    try {
      content = fs.readFileSync(filePath, 'utf8')
    } catch {
      continue
    }
    const extracted = extractMetaFromText(content)
    if (!fullName && extracted.fullName) fullName = extracted.fullName
    if (!title && extracted.title) title = extracted.title
    if (!shortTitle && extracted.shortTitle) shortTitle = extracted.shortTitle
    if (!description && extracted.description) description = extracted.description
    if (!scriptExcerpt && extracted.scriptExcerpt) scriptExcerpt = extracted.scriptExcerpt
    for (const tag of extracted.rawTags) tagSet.add(tag)
  }

  return {
    ...parsed,
    fullName,
    githubUrl: fullName ? `https://github.com/${fullName}` : undefined,
    title,
    shortTitle,
    description,
    scriptExcerpt,
    rawTags: [...tagSet],
    sourceFiles: textFiles.map((f) => path.relative(dirPath, f)),
  }
}

export function scanShortsDirectory(
  sourceDir: string,
  ignoredFolders: ReadonlySet<string>,
): LocalFolderMeta[] {
  const entries = fs.readdirSync(sourceDir, { withFileTypes: true })
  const items: LocalFolderMeta[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (ignoredFolders.has(entry.name)) continue
    const parsed = parseFolderName(entry.name)
    if (!parsed) continue
    items.push(scanFolderReadOnly(sourceDir, parsed))
  }
  items.sort((a, b) => {
    if (b.episode !== a.episode) return b.episode - a.episode
    return b.folderName.localeCompare(a.folderName, 'en')
  })
  return items
}
