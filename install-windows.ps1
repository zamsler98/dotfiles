#Requires -Version 5.1
<#
.SYNOPSIS
    Creates symlinks from Windows config locations to dotfiles in this repo.
.DESCRIPTION
    Run this script from the repo, or from anywhere — it auto-detects the repo root.
    Requires either Administrator privileges or Developer Mode enabled.
    Existing targets are left alone unless -Force is given.
.PARAMETER Force
    Move an existing file or folder at a target to <target>.bak-<timestamp>,
    then create the link in its place.
.EXAMPLE
    .\install-windows.ps1
.EXAMPLE
    .\install-windows.ps1 -Force
#>

param(
    [switch]$Force
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# --- Configuration: Add new mappings here ---
# Each entry: @{ Source = path relative to repo root; Target = absolute Windows path }
#
# Apps that write their own files (state, plugins, generated mods) next to
# their config get per-file links, so that output stays out of the repo.
$HerdrApp = "$env:USERPROFILE\.config\herdr-app"
$YaziConfig = "$env:APPDATA\yazi\config"

$Mappings = @(
    @{ Source = ".config\nvim";                          Target = "$env:LOCALAPPDATA\nvim" }

    @{ Source = ".config\lazygit\config.yml";            Target = "$env:LOCALAPPDATA\lazygit\config.yml" }

    @{ Source = ".config\yazi\package.toml";             Target = "$YaziConfig\package.toml" }
    @{ Source = ".config\yazi\theme.toml";               Target = "$YaziConfig\theme.toml" }

    @{ Source = ".config\herdr-app\keys.json";           Target = "$HerdrApp\keys.json" }
    @{ Source = ".config\herdr-app\settings.json";       Target = "$HerdrApp\settings.json" }
    @{ Source = ".config\herdr-app\AGENTS.local.md";     Target = "$HerdrApp\AGENTS.local.md" }
    @{ Source = ".config\herdr-app\layouts\personal.json"; Target = "$HerdrApp\layouts\personal.json" }
    @{ Source = ".config\herdr-app\mods\my-tabs";        Target = "$HerdrApp\mods\my-tabs" }
    @{ Source = ".config\herdr-app\mods\prefix";         Target = "$HerdrApp\mods\prefix" }
    @{ Source = ".config\herdr-app\mods\switcher";       Target = "$HerdrApp\mods\switcher" }
    @{ Source = ".config\herdr-app\mods\nvim-full";      Target = "$HerdrApp\mods\nvim-full" }
    @{ Source = ".config\herdr-app\mods\nvim-split";     Target = "$HerdrApp\mods\nvim-split" }

    @{ Source = ".config\herdr-nvim\config.toml";        Target = "$env:USERPROFILE\.config\herdr-nvim\config.toml" }
)

# --- Helper Functions ---

function Test-SymlinkCapability {
    # Check if we can create symlinks (admin or developer mode)
    $devMode = $false
    try {
        $regPath = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock"
        $val = Get-ItemProperty -Path $regPath -Name AllowDevelopmentWithoutDevLicense -ErrorAction SilentlyContinue
        if ($val.AllowDevelopmentWithoutDevLicense -eq 1) {
            $devMode = $true
        }
    } catch {}

    $isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator
    )

    if (-not $isAdmin -and -not $devMode) {
        Write-Error "Cannot create symlinks. Either run as Administrator or enable Developer Mode in Windows Settings."
        exit 1
    }
}

function New-SymlinkMapping {
    param(
        [string]$Source,
        [string]$Target
    )

    if (-not (Test-Path $Source)) {
        Write-Warning "Source not found, skipping: $Source"
        return
    }

    if (Test-Path $Target) {
        $item = Get-Item $Target -Force
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            $existingTarget = $item.Target
            if ($existingTarget -eq $Source) {
                Write-Host "  [OK] Already linked: $Target -> $Source" -ForegroundColor Green
                return
            }
        }
        if (-not $Force) {
            Write-Warning "Target already exists, skipping: $Target"
            Write-Warning "  Re-run with -Force to back it up and link over it."
            return
        }
        $backup = "$Target.bak-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
        Move-Item -LiteralPath $Target -Destination $backup
        Write-Host "  [BACKUP] $Target -> $backup" -ForegroundColor Magenta
    }

    # Ensure parent directory exists
    $parent = Split-Path -Parent $Target
    if (-not (Test-Path $parent)) {
        New-Item -ItemType Directory -Path $parent -Force | Out-Null
    }

    New-Item -ItemType SymbolicLink -Path $Target -Target $Source | Out-Null

    Write-Host "  [LINKED] $Target -> $Source" -ForegroundColor Cyan
}

# --- Main ---

$RepoRoot = $PSScriptRoot
Write-Host "Dotfiles repo: $RepoRoot" -ForegroundColor Yellow
Write-Host ""

Test-SymlinkCapability

Write-Host "Creating symlinks..." -ForegroundColor Yellow
Write-Host ""

foreach ($mapping in $Mappings) {
    $source = Join-Path $RepoRoot $mapping.Source
    $target = $mapping.Target

    Write-Host "  $($mapping.Source)" -ForegroundColor White -NoNewline
    Write-Host " -> " -NoNewline
    Write-Host "$target" -ForegroundColor White
    New-SymlinkMapping -Source $source -Target $target
    Write-Host ""
}

# Links this script made whose source was later renamed or removed in the
# repo: they sit beside the current targets and point at nothing.
$repoPrefix = $RepoRoot.TrimEnd('\') + '\'
$dirs = $Mappings | ForEach-Object { Split-Path -Parent $_.Target } | Sort-Object -Unique
foreach ($dir in $dirs) {
    if (-not (Test-Path -LiteralPath $dir)) { continue }
    foreach ($item in Get-ChildItem -LiteralPath $dir -Force) {
        if (-not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { continue }
        # Not every reparse point is a link (herdr-app.sock is a socket): no target.
        $linkTarget = @($item.Target) | Select-Object -First 1
        if (-not $linkTarget) { continue }
        if (-not $linkTarget.StartsWith($repoPrefix, [StringComparison]::OrdinalIgnoreCase)) { continue }
        if (Test-Path -LiteralPath $linkTarget) { continue }
        # Delete only the link itself, never anything it once pointed to.
        if ($item.PSIsContainer) { [IO.Directory]::Delete($item.FullName) } else { [IO.File]::Delete($item.FullName) }
        Write-Host "  [REMOVED] stale link $($item.FullName) -> $linkTarget" -ForegroundColor Magenta
    }
}
Write-Host ""

Write-Host "Done!" -ForegroundColor Green
