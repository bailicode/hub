import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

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

describe('brand assets and site links guardrails', () => {
  it('ships optimized logo, favicon, and WeChat Channels QR assets within size budget', () => {
    const assets = [
      { rel: 'public/images/logo.webp', maxBytes: 40_000 },
      { rel: 'public/images/brand/logo-app-icon.svg', maxBytes: 10_000 },
      { rel: 'public/images/logo.svg', maxBytes: 10_000 },
      { rel: 'public/images/wechat-channels-qr.webp', maxBytes: 120_000 },
      { rel: 'public/favicon.png', maxBytes: 30_000 },
      { rel: 'public/favicon.svg', maxBytes: 10_000 },
    ]
    for (const asset of assets) {
      const fullPath = path.join(ROOT, asset.rel)
      expect(fs.existsSync(fullPath), `Missing ${asset.rel}`).toBe(true)
      const stat = fs.statSync(fullPath)
      expect(stat.size).toBeGreaterThan(500)
      expect(stat.size).toBeLessThanOrEqual(asset.maxBytes)
    }
  })

  it('wires main site and X links into header/footer, and keeps the blog URL in footer and QR dialog', () => {
    for (const rel of ['src/components/TopBar.vue', 'src/App.vue']) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
      expect(content, `${rel} must include main site URL`).toContain('https://www.bailicode.com')
      expect(content, `${rel} must include X URL`).toContain('https://x.com/bailicode')
    }
    for (const rel of ['src/App.vue', 'src/components/WechatQrDialog.vue']) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
      expect(content, `${rel} must include blog URL`).toContain('https://blog.bailicode.com')
      expect(content, `${rel} must not keep legacy blog URL`).not.toContain('yezihack.github.io')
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

  it('uses unified theme-aware SVG icons with thesvg.org brand marks across the whole site', () => {
    const iconComponent = fs.readFileSync(path.join(ROOT, 'src/components/UiIcon.vue'), 'utf8')
    expect(iconComponent).toContain('https://thesvg.org/')
    expect(iconComponent).toContain('currentColor')
    expect(iconComponent).toContain('viewBox="0 0 24 24"')
    expect(iconComponent).toContain('M12 .297c-6.63 0-12 5.373-12 12')
    expect(iconComponent).toContain('M8.691 2.188C3.891 2.188 0 5.476 0 9.53')
    expect(iconComponent).toContain('M14.234 10.162 22.977 0h-2.072')

    for (const filePath of collectFiles(path.join(ROOT, 'src')).filter((f) => f.endsWith('.vue'))) {
      const content = fs.readFileSync(filePath, 'utf8')
      const rel = path.relative(ROOT, filePath).replaceAll('\\', '/')
      if (rel !== 'src/components/UiIcon.vue') {
        expect(content, `${rel} must use UiIcon instead of inline <svg>`).not.toContain('<svg')
      }
      expect(content, `${rel} must not use Unicode glyph icons`).not.toMatch(/[★↗→]/)
      expect(content, `${rel} must not use raster brand logo`).not.toContain('logo.webp')
    }

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    expect(indexHtml).toContain('type="image/svg+xml" href="./favicon.svg"')
    expect(indexHtml).toContain('type="image/png" href="./favicon.png"')
  })

  it('displays the official Bailiwork mortise-tenon SVG logo pack across site and favicon', () => {
    const appIcon = fs.readFileSync(path.join(ROOT, 'public/images/brand/logo-app-icon.svg'), 'utf8')
    const mortisePath = 'M 30 92 A 4 4 0 0 1 26 88 L 26 60 A 34 34 0 0 1 60 26'
    expect(appIcon).toContain(mortisePath)
    expect(appIcon).toContain('百里工作台 · 榫卯归心')

    for (const rel of ['public/images/logo.svg', 'public/favicon.svg']) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
      expect(content, `${rel} must match the Bailiwork logo pack`).toContain(mortisePath)
    }

    for (const rel of ['src/components/TopBar.vue', 'src/components/WechatQrDialog.vue', 'src/App.vue']) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
      expect(content, `${rel} must display SVG brand logo`).toContain('images/logo.svg')
    }
  })

  it('enforces icon-only header/footer links, Ctrl+K search, and 45° diagonal theme wipe', async () => {
    const topBar = fs.readFileSync(path.join(ROOT, 'src/components/TopBar.vue'), 'utf8')
    expect(topBar).toContain("e.key.toLowerCase() === 'k'")
    expect(topBar).toContain('e.ctrlKey || e.metaKey')
    expect(topBar).toContain('shortcutLabel')
    expect(topBar).not.toContain("e.key === '/'")
    expect(topBar).not.toContain('<span>博客</span>')
    expect(topBar).not.toContain('<span>视频号</span>')

    const appVue = fs.readFileSync(path.join(ROOT, 'src/App.vue'), 'utf8')
    expect(appVue).not.toContain('<span>个人博客')
    expect(appVue).not.toContain('<span>百里主页')
    expect(appVue).not.toContain('<span>放大二维码扫码')

    const css = fs.readFileSync(path.join(ROOT, 'src/style.css'), 'utf8')
    expect(css).toContain('::view-transition-new(root)')
    expect(css).toContain('@keyframes theme-wipe')
    expect(css).toContain('clip-path: polygon(')
    expect(css).toContain('var(--wipe-ax')

    const { calcWipeGeometry } = await import('../src/utils/theme-wipe')
    expect(calcWipeGeometry({ x: 100, y: 30 }, 1000, 800)).toEqual({
      x: 0,
      y: 0,
      ax: (1000 + 800) * 1.02,
      ay: 0,
      bx: 0,
      by: (1000 + 800) * 1.02,
    })
    expect(calcWipeGeometry({ x: 990, y: 790 }, 1000, 800)).toEqual({
      x: 1000,
      y: 800,
      ax: -(1000 + 800) * 1.02,
      ay: 0,
      bx: 0,
      by: -(1000 + 800) * 1.02,
    })
  })
})
