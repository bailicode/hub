param(
    [string]$Source = "E:\剪辑\shorts",
    [switch]$RefreshGithub,
    [switch]$Push,
    [switch]$DeployCF
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

Push-Location $Root
try {
    Write-Host "==> [1/3] Syncing from $Source (read-only)" -ForegroundColor Cyan
    if ($RefreshGithub) {
        pnpm sync -- --source "$Source" --refresh-github
    } else {
        pnpm sync -- --source "$Source"
    }
    if ($LASTEXITCODE -ne 0) { throw "pnpm sync failed" }

    Write-Host "==> [2/3] Running full Poteto L1-L2 gate" -ForegroundColor Cyan
    & "$PSScriptRoot\check.ps1"
    if ($LASTEXITCODE -ne 0) { throw "check.ps1 failed" }

    Write-Host "==> [3/3] Git diff summary" -ForegroundColor Cyan
    git status -sb
    if ($Push) {
        $changes = git status --porcelain public/data/repos.json config/
        if (-not $changes) {
            Write-Host "No data/config changes to commit." -ForegroundColor Yellow
            return
        }
        git add public/data/repos.json config/
        $stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
        git commit -m "chore(data): sync shorts catalog ($stamp)"
        git push origin main
        Write-Host "Pushed to origin/main — GitHub Pages deploy triggered!" -ForegroundColor Green
    } else {
        Write-Host "Dry publish done. Re-run with -Push to commit & deploy to GitHub Pages." -ForegroundColor Yellow
    }

    if ($DeployCF) {
        & "$PSScriptRoot\deploy-cf.ps1"
        if ($LASTEXITCODE -ne 0) { throw "deploy-cf.ps1 failed" }
    }
} finally {
    Pop-Location
}
