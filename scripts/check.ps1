$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "==> [1/6] Architecture & Safety Boundary Checks" -ForegroundColor Cyan

# Rule 1: Vue components must never call fetch() directly
$vueFiles = Get-ChildItem -Path "$Root\src" -Include "*.vue" -Recurse -ErrorAction SilentlyContinue
if ($vueFiles) {
    $badFetch = Select-String -Path $vueFiles.FullName -Pattern '\bfetch\s*\(' -ErrorAction SilentlyContinue
    if ($badFetch) {
        Write-Error "Boundary violation: Vue files must not call fetch() directly:`n$badFetch"
    }
}

# Rule 2: Scanner must remain strictly read-only (never write/delete/rename)
$scannerPath = "$Root\scripts\lib\scanner.ts"
if (Test-Path $scannerPath) {
    $badWrite = Select-String -Path $scannerPath -Pattern 'writeFile|rmSync|unlink|renameSync|mkdirSync|appendFile' -ErrorAction SilentlyContinue
    if ($badWrite) {
        Write-Error "Boundary violation: scanner.ts must remain strictly read-only:`n$badWrite"
    }
}

# Rule 3: Forbid eslint-disable bypasses in src/ and scripts/
$codeFiles = Get-ChildItem -Path "$Root\src", "$Root\scripts" -Include "*.ts", "*.vue" -Recurse -ErrorAction SilentlyContinue
if ($codeFiles) {
    $badDisable = Select-String -Path $codeFiles.FullName -Pattern 'eslint-disable' -ErrorAction SilentlyContinue
    if ($badDisable) {
        Write-Error "Guardrail violation: eslint-disable is forbidden:`n$badDisable"
    }
}

Push-Location $Root
try {
    Write-Host "==> [2/6] Data Catalog Contract Validation" -ForegroundColor Cyan
    pnpm run validate:data
    if ($LASTEXITCODE -ne 0) { throw "validate:data failed" }

    Write-Host "==> [3/6] TypeScript Typecheck (App + Scripts)" -ForegroundColor Cyan
    pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "typecheck failed" }

    Write-Host "==> [4/6] ESLint Static Analysis (0 warnings)" -ForegroundColor Cyan
    pnpm run lint
    if ($LASTEXITCODE -ne 0) { throw "lint failed" }

    Write-Host "==> [5/6] Unit & Invariant Tests (Vitest)" -ForegroundColor Cyan
    pnpm run test
    if ($LASTEXITCODE -ne 0) { throw "vitest failed" }

    Write-Host "==> [6/6] Production Vite Build" -ForegroundColor Cyan
    pnpm run build
    if ($LASTEXITCODE -ne 0) { throw "vite build failed" }

    if ($env:CF_PAGES -ne "1" -and -not $env:VITE_BASE_PATH) {
        $builtHtml = Get-Content -LiteralPath "$Root\dist\index.html" -Raw -Encoding UTF8
        if ($builtHtml -match '/github/assets/') {
            throw "Guardrail failure: dist/index.html contains legacy /github/assets/!"
        }
        if ($builtHtml -notmatch '"/hub/assets/') {
            throw "Guardrail failure: dist/index.html missing /hub/assets/ bundle reference!"
        }
    }
} finally {
    Pop-Location
}

Write-Host "`nALL L1-L2 POTETO GATES PASSED!" -ForegroundColor Green
