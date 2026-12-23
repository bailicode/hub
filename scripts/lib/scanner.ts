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
  shortTitle?: string
  description?: string
  scriptExcerpt?: string
  rawTags: string[]
  sourceFiles: string[]
}

const FOLDER_RE = /^(\d+(?:\.\d+)?)\.(.+)$/
const GITHUB_URL_RE = /https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/gi
const SKIP_DIRS = new Set(['node_modules', '.git', '.venv', '__pycache__', 'frames', 'frames2', 'voice'])
const TEXT_EXTS = new Set(['.txt', '.md', '.markdown', '.srt', '.url'])
const NOISE_REPOS = new Set(['remotion-dev/logo', 'remotion-dev/remotion'])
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
  const candidate = `${parts[0]}/${parts[1]}`
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(candidate)) return null
  if (NOISE_REPOS.has(candidate.toLowerCase())) return null
  return candidate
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

  const titleMatch = /(?:^|\n)\s*短标题[:：]\s*(.+)/m.exec(text)
  const descMatch = /(?:^|\n)\s*(?:视频描述|简介|description)[:：]\s*(.+)/im.exec(text)
  const scriptMatch = /(?:^|\n)\s*(?:讲解文稿|口播稿|正文)[:：]\s*(.+)/m.exec(text)
  const tagMatch = /(?:^|\n)\s*标签[:：]\s*(.+)/m.exec(text)

  const rawTags: string[] = []
  if (tagMatch?.[1]) {
    const hashTokens = tagMatch[1].match(/#([^\s#,，、]+)/g)
    if (hashTokens) {
      for (const tok of hashTokens) {
        rawTags.push(tok.slice(1).trim())
      }
    } else {
      for (const tok of tagMatch[1].split(/[,，、\s]+/)) {
        const t = tok.replace(/^#/, '').trim()
        if (t) rawTags.push(t)
      }
    }
  }

  return {
    fullName,
    shortTitle: titleMatch?.[1] ? cleanTextField(titleMatch[1]) : undefined,
    description: descMatch?.[1] ? cleanTextField(descMatch[1]) : undefined,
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
      if (base.includes('_ops.md') || base === 'readme.md') return 1
      if (base.includes('wechat_guide')) return 2
      if (base.endsWith('.md')) return 3
      return 4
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
    if (!shortTitle && extracted.shortTitle) shortTitle = extracted.shortTitle
    if (!description && extracted.description) description = extracted.description
    if (!scriptExcerpt && extracted.scriptExcerpt) scriptExcerpt = extracted.scriptExcerpt
    for (const tag of extracted.rawTags) tagSet.add(tag)
  }

  return {
    ...parsed,
    fullName,
    githubUrl: fullName ? `https://github.com/${fullName}` : undefined,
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
