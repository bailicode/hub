import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

describe('brand assets and site links guardrails', () => {
  it('ships optimized logo, favicon, and WeChat Channels QR assets within size budget', () => {
    const assets = [
      { rel: 'public/images/logo.webp', maxBytes: 40_000 },
      { rel: 'public/images/wechat-channels-qr.webp', maxBytes: 120_000 },
      { rel: 'public/favicon.png', maxBytes: 30_000 },
    ]
    for (const asset of assets) {
      const fullPath = path.join(ROOT, asset.rel)
      expect(fs.existsSync(fullPath), `Missing ${asset.rel}`).toBe(true)
      const stat = fs.statSync(fullPath)
      expect(stat.size).toBeGreaterThan(500)
      expect(stat.size).toBeLessThanOrEqual(asset.maxBytes)
    }
  })

  it('wires the blog URL https://yezihack.github.io/ into header, footer, and QR dialog', () => {
    const files = ['src/components/TopBar.vue', 'src/components/WechatQrDialog.vue', 'src/App.vue']
    for (const rel of files) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
      expect(content, `${rel} must include blog URL`).toContain('https://yezihack.github.io/')
    }
  })

  it('prevents blank card repaint trap by forbidding content-visibility: auto on container-queried repo cards', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/style.css'), 'utf8')
    expect(css).not.toMatch(/\.repo-card[^{]*\{[^}]*content-visibility\s*:\s*auto/s)
  })

  it('resolves root base path for Cloudflare Pages while keeping /hub/ for GitHub Pages and preview', async () => {
    const { resolveBasePath } = await import('../vite.config')
    expect(resolveBasePath('build', {})).toBe('/hub/')
    expect(resolveBasePath('serve', {}, true)).toBe('/hub/')
    expect(resolveBasePath('serve', { CF_PAGES: '1' }, true)).toBe('/')
    expect(resolveBasePath('build', { CF_PAGES: '1' })).toBe('/')
    expect(resolveBasePath('build', { VITE_BASE_PATH: '/' })).toBe('/')
    expect(resolveBasePath('serve', {})).toBe('/')
  })

  it('pins canonical bailicode/hub repo URL and forbids legacy yezihack/github or /github/ base regressions', () => {
    const appVue = fs.readFileSync(path.join(ROOT, 'src/App.vue'), 'utf8')
    expect(appVue).toContain('https://github.com/bailicode/hub')
    expect(appVue).not.toContain('yezihack/github')

    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')
    expect(readme).toContain('https://bailicode.github.io/hub/')
    expect(readme).toContain('bailicode/hub')
    expect(readme).not.toContain('yezihack/github')
    expect(readme).not.toContain('/github/')

    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
      homepage?: string
      repository?: { url?: string }
    }
    expect(pkg.homepage).toBe('https://bailicode.github.io/hub/')
    expect(pkg.repository?.url).toBe('https://github.com/bailicode/hub.git')

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    expect(indexHtml).toContain('<link rel="canonical" href="https://bailicode.github.io/hub/" />')

    const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8')
    expect(viteConfig).not.toContain("'/github/'")

    const collectFiles = (dir: string): string[] => {
      const results: string[] = []
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          results.push(...collectFiles(full))
        } else {
          results.push(full)
        }
      }
      return results
    }

    const scannedFiles = [
      ...collectFiles(path.join(ROOT, 'src')),
      ...collectFiles(path.join(ROOT, 'scripts')),
      ...collectFiles(path.join(ROOT, '.github/workflows')),
      path.join(ROOT, 'index.html'),
      path.join(ROOT, 'README.md'),
      path.join(ROOT, 'package.json'),
      path.join(ROOT, 'vite.config.ts'),
    ]

    for (const filePath of scannedFiles) {
      const content = fs.readFileSync(filePath, 'utf8')
      const rel = path.relative(ROOT, filePath)
      expect(content, `${rel} must not contain legacy yezihack/github`).not.toContain('yezihack/github')
    }
  })

  it('enforces /hub/ asset path verification in GitHub Pages workflow and subpath leak checks in Cloudflare scripts', () => {
    const staticWorkflow = fs.readFileSync(path.join(ROOT, '.github/workflows/static.yml'), 'utf8')
    expect(staticWorkflow).toContain('"/hub/assets/')
    expect(staticWorkflow).toContain('/github/assets/')

    const cfWorkflow = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-cloudflare.yml'), 'utf8')
    expect(cfWorkflow).toContain('/(hub|github)/assets/')

    const deployCfPs1 = fs.readFileSync(path.join(ROOT, 'scripts/deploy-cf.ps1'), 'utf8')
    expect(deployCfPs1).toContain('/(hub|github)/assets/')
  })

  it('turns the top-left brand icon into a home-refresh link bound to BASE_URL', () => {
    const topBar = fs.readFileSync(path.join(ROOT, 'src/components/TopBar.vue'), 'utf8')
    expect(topBar).toContain('class="brand-group brand-home-link"')
    expect(topBar).toContain(':href="homeUrl"')
    expect(topBar).toContain('const homeUrl = import.meta.env.BASE_URL')
    expect(topBar).toContain('window.location.reload()')
    expect(topBar).toContain('window.location.assign(targetUrl)')
  })

  it('ships a GitHub Actions workflow deploying root-base builds to Cloudflare Pages and hooks weekly star refresh', () => {
    const cfWorkflowPath = path.join(ROOT, '.github/workflows/deploy-cloudflare.yml')
    expect(fs.existsSync(cfWorkflowPath), 'Missing .github/workflows/deploy-cloudflare.yml').toBe(true)
    const cfWorkflow = fs.readFileSync(cfWorkflowPath, 'utf8')
    expect(cfWorkflow).toContain('workflow_call:')
    expect(cfWorkflow).toContain('CF_PAGES: "1"')
    expect(cfWorkflow).toContain('VITE_BASE_PATH: "/"')
    expect(cfWorkflow).toContain('cloudflare/wrangler-action@v4')
    expect(cfWorkflow).toContain('pages deploy dist --project-name=baili-hub')
    expect(cfWorkflow).toContain('secrets.CLOUDFLARE_API_TOKEN')
    expect(cfWorkflow).toContain('secrets.CLOUDFLARE_ACCOUNT_ID')

    const deployCfPs1 = fs.readFileSync(path.join(ROOT, 'scripts/deploy-cf.ps1'), 'utf8')
    expect(deployCfPs1).toContain('[string]$ProjectName = "baili-hub"')

    const refreshWorkflow = fs.readFileSync(path.join(ROOT, '.github/workflows/refresh-stars.yml'), 'utf8')
    expect(refreshWorkflow).toContain('uses: ./.github/workflows/deploy-cloudflare.yml')
    expect(refreshWorkflow).toContain('secrets: inherit')
  })
})
