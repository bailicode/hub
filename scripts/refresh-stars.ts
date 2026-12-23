import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareReposDesc, type RepoCatalog } from '../src/shared/schema'
import { fetchRepoMeta } from './lib/github-enrich'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

async function main(): Promise<void> {
  const dataPath = path.join(ROOT, 'public/data/repos.json')
  const catalog = JSON.parse(fs.readFileSync(dataPath, 'utf8')) as RepoCatalog

  let updated = 0
  let failed = 0
  const concurrency = 6
  let idx = 0

  async function worker(): Promise<void> {
    while (idx < catalog.repos.length) {
      const current = catalog.repos[idx++]
      const meta = await fetchRepoMeta(current.fullName)
      if (!meta) {
        failed++
        continue
      }
      if (
        meta.stars !== current.stars ||
        meta.forks !== current.forks ||
        meta.language !== current.language ||
        meta.pushedAt !== current.pushedAt ||
        meta.archived !== current.archived ||
        meta.fullName !== current.fullName
      ) {
        current.fullName = meta.fullName
        current.githubUrl = meta.htmlUrl
        current.stars = meta.stars
        current.forks = meta.forks
        current.language = meta.language
        current.license = meta.license ?? current.license
        current.pushedAt = meta.pushedAt
        current.archived = meta.archived
        if (!current.homepage && meta.homepage) {
          current.homepage = meta.homepage
        }
        updated++
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()))

  catalog.repos.sort(compareReposDesc)
  catalog.totalCount = catalog.repos.length
  if (updated > 0) {
    catalog.generatedAt = new Date().toISOString()
    fs.writeFileSync(dataPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
  }

  console.log(`Refresh complete: updated=${updated}, unchanged=${catalog.repos.length - updated - failed}, failed=${failed}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
