const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#e3c02b',
  Python: '#3572a5',
  Rust: '#dea584',
  Go: '#00add8',
  'C++': '#f34b7d',
  C: '#6e7681',
  'C#': '#178600',
  Swift: '#f05138',
  Kotlin: '#a97bff',
  Java: '#b07219',
  Shell: '#89e051',
  Vue: '#41b883',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Dart: '#00b4ab',
  Ruby: '#701516',
  PHP: '#4f5d95',
  Zig: '#ec915c',
}

export function getLanguageColor(lang: string | null): string {
  if (!lang) return '#8b949e'
  return LANG_COLORS[lang] ?? '#8b949e'
}

export function formatStars(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`
  if (count >= 100_000) return `${(count / 1000).toFixed(0)}k`
  if (count >= 1_000) return `${(count / 1000).toFixed(1)}k`
  return String(count)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '未知'
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return '未知'
  const d = new Date(parsed)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
