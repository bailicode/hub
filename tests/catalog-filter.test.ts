import { describe, expect, it } from 'vitest'
import type { RepoItem } from '../src/shared/schema'
import { computeCategoryCounts, computeTagCounts, filterAndSortRepos } from '../src/stores/catalog'

const SAMPLE_REPOS: RepoItem[] = [
  {
    id: '147.rscode',
    episode: 147,
    episodeLabel: '147',
    slug: 'rscode',
    folderName: '147.rscode',
    name: 'RSCode',
    fullName: 'rokartur/rscode',
    githubUrl: 'https://github.com/rokartur/rscode',
    oneLiner: 'Rust + GPUI 原生重写 VS Code，内存省 80% 还兼容插件',
    summary: '用原生技术重写的 VS Code，启动快且内存极低。',
    category: 'dev-tools',
    tags: ['Rust', '编辑器', '效率工具'],
    language: 'Rust',
    stars: 8500,
    forks: 300,
    license: 'MIT',
    pushedAt: '2026-12-14T10:00:00Z',
    archived: false,
    resolution: 'local',
  },
  {
    id: '14.5.semantica',
    episode: 14.5,
    episodeLabel: '14.5',
    slug: 'semantica',
    folderName: '14.5.semantica',
    name: 'Semantica',
    fullName: 'Hawksight-AI/semantica',
    githubUrl: 'https://github.com/Hawksight-AI/semantica',
    oneLiner: '给大模型加一层可追溯的上下文图谱，每次决策都有证据链',
    summary: '开源语义图谱引擎，支持决策留痕与确定性推理。',
    category: 'ai-llm',
    tags: ['大模型', '知识库/RAG', 'Python'],
    language: 'Python',
    stars: 9200,
    forks: 410,
    license: 'MIT',
    pushedAt: '2026-11-20T08:00:00Z',
    archived: false,
    resolution: 'override',
  },
  {
    id: '7.claude-seo',
    episode: 7,
    episodeLabel: '7',
    slug: 'claude-seo',
    folderName: '7.claude-seo',
    name: 'claude-seo',
    fullName: 'AgriciDaniel/claude-seo',
    githubUrl: 'https://github.com/AgriciDaniel/claude-seo',
    oneLiner: 'Claude Code 开源 SEO 审计插件，内置多技能并行分析网站',
    summary: '把技术 SEO 审查、结构化数据检测与内容优化打包为 Claude 技能。',
    category: 'ai-agent',
    tags: ['Claude Code', 'Skill 技能', 'AI Agent'],
    language: 'Python',
    stars: 14000,
    forks: 1200,
    license: 'MIT',
    pushedAt: '2026-12-01T12:00:00Z',
    archived: false,
    resolution: 'override',
  },
]

describe('catalog filtering and sorting invariants', () => {
  it('defaults to strict descending episode order including decimals', () => {
    const out = filterAndSortRepos(SAMPLE_REPOS, {
      category: 'all',
      selectedTags: [],
      tagMatchMode: 'and',
      searchQuery: '',
      language: 'all',
      sortMode: 'episode-desc',
    })
    expect(out.map((r) => r.id)).toEqual(['147.rscode', '14.5.semantica', '7.claude-seo'])
  })

  it('supports stars-desc and episode-asc sorting', () => {
    const byStars = filterAndSortRepos(SAMPLE_REPOS, {
      category: 'all',
      selectedTags: [],
      tagMatchMode: 'and',
      searchQuery: '',
      language: 'all',
      sortMode: 'stars-desc',
    })
    expect(byStars.map((r) => r.id)).toEqual(['7.claude-seo', '14.5.semantica', '147.rscode'])

    const asc = filterAndSortRepos(SAMPLE_REPOS, {
      category: 'all',
      selectedTags: [],
      tagMatchMode: 'and',
      searchQuery: '',
      language: 'all',
      sortMode: 'episode-asc',
    })
    expect(asc.map((r) => r.id)).toEqual(['7.claude-seo', '14.5.semantica', '147.rscode'])
  })

  it('filters by category and supports multi-tag AND vs OR modes', () => {
    const byCat = filterAndSortRepos(SAMPLE_REPOS, {
      category: 'ai-agent',
      selectedTags: [],
      tagMatchMode: 'and',
      searchQuery: '',
      language: 'all',
      sortMode: 'episode-desc',
    })
    expect(byCat.map((r) => r.id)).toEqual(['7.claude-seo'])

    const andMode = filterAndSortRepos(SAMPLE_REPOS, {
      category: 'all',
      selectedTags: ['Rust', 'Python'],
      tagMatchMode: 'and',
      searchQuery: '',
      language: 'all',
      sortMode: 'episode-desc',
    })
    expect(andMode).toHaveLength(0)

    const orMode = filterAndSortRepos(SAMPLE_REPOS, {
      category: 'all',
      selectedTags: ['Rust', 'Claude Code'],
      tagMatchMode: 'or',
      searchQuery: '',
      language: 'all',
      sortMode: 'episode-desc',
    })
    expect(orMode.map((r) => r.id)).toEqual(['147.rscode', '7.claude-seo'])
  })

  it('matches exact #episode queries without leaking #70-#79 into #7', () => {
    const withSeventies: RepoItem[] = [
      {
        ...SAMPLE_REPOS[0],
        id: '79.tradingagents',
        episode: 79,
        episodeLabel: '79',
        folderName: '79.tradingagents',
        slug: 'tradingagents',
        name: 'TradingAgents',
      },
      ...SAMPLE_REPOS,
    ]

    expect(
      filterAndSortRepos(withSeventies, {
        category: 'all',
        selectedTags: [],
        tagMatchMode: 'and',
        searchQuery: '#7',
        language: 'all',
        sortMode: 'episode-desc',
      }).map((r) => r.id),
    ).toEqual(['7.claude-seo'])

    expect(
      filterAndSortRepos(withSeventies, {
        category: 'all',
        selectedTags: [],
        tagMatchMode: 'and',
        searchQuery: '证据链',
        language: 'all',
        sortMode: 'episode-desc',
      }).map((r) => r.id),
    ).toEqual(['14.5.semantica'])
  })

  it('computes category and tag frequency counts accurately', () => {
    expect(computeCategoryCounts(SAMPLE_REPOS)).toEqual({
      all: 3,
      'dev-tools': 1,
      'ai-llm': 1,
      'ai-agent': 1,
    })
    const tags = computeTagCounts(SAMPLE_REPOS)
    expect(tags.find((t) => t.tag === 'Rust')?.count).toBe(1)
    expect(tags.length).toBe(9)
  })
})
