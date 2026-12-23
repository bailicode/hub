param(
    [string]$ProjectName = "baili-github",
    [string]$Branch = "main"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

Push-Location $Root
try {
    Write-Host "==> [1/4] Running L1-L2 static, data & unit checks" -ForegroundColor Cyan
    pnpm run validate:data
    if ($LASTEXITCODE -ne 0) { throw "validate:data failed" }
    pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "typecheck failed" }
    pnpm run lint
    if ($LASTEXITCODE -ne 0) { throw "lint failed" }
    pnpm run test
    if ($LASTEXITCODE -ne 0) { throw "vitest failed" }

    Write-Host "==> [2/4] Building Cloudflare Pages bundle (base: '/')" -ForegroundColor Cyan
    $prevBase = $env:VITE_BASE_PATH
    $env:VITE_BASE_PATH = "/"
    try {
        pnpm run build
        if ($LASTEXITCODE -ne 0) { throw "vite build failed" }
    } finally {
        if ($null -eq $prevBase) {
            Remove-Item Env:VITE_BASE_PATH -ErrorAction SilentlyContinue
        } else {
            $env:VITE_BASE_PATH = $prevBase
        }
    }

    Write-Host "==> [3/4] Verifying root asset paths in dist/index.html" -ForegroundColor Cyan
    $html = Get-Content -LiteralPath "$Root\dist\index.html" -Raw -Encoding UTF8
    if ($html -match '/(hub|github)/assets/') {
        throw "Guardrail failure: dist/index.html contains subpath assets instead of root /assets/!"
    }
    if ($html -notmatch '"/assets/') {
        throw "Guardrail failure: dist/index.html missing root /assets/ bundle reference!"
    }

    Write-Host "==> [4/4] Deploying to Cloudflare Pages project '$ProjectName'" -ForegroundColor Cyan
    pnpx wrangler pages deploy "$Root\dist" --project-name="$ProjectName" --branch="$Branch" --commit-dirty=true
    if ($LASTEXITCODE -ne 0) { throw "wrangler pages deploy failed" }

    Write-Host "`nCloudflare Pages deployment completed!" -ForegroundColor Green
} finally {
    Pop-Location
}
