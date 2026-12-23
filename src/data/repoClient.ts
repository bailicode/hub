import { validateCatalog, type RepoCatalog } from '../shared/schema'

const DATA_URL = `${import.meta.env.BASE_URL}data/repos.json`

export async function fetchRepoCatalog(): Promise<RepoCatalog> {
  const response = await fetch(DATA_URL, {
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`无法加载仓库目录数据 (HTTP ${response.status})`)
  }
  const raw = (await response.json()) as unknown
  const check = validateCatalog(raw)
  if (!check.valid) {
    throw new Error(`仓库数据校验未通过: ${check.errors[0] ?? '未知格式错误'}`)
  }
  return raw as RepoCatalog
}
