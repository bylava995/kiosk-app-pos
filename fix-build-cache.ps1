# Script to manually extract winCodeSign archive with admin privileges
# This fixes the symlink creation issue
# Run this script as Administrator

Write-Host "Fixing electron-builder cache..." -ForegroundColor Yellow
Write-Host ""

# Check if running as admin
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "ERROR: This script must be run as Administrator!" -ForegroundColor Red
    Write-Host "Right-click PowerShell and select 'Run as Administrator'" -ForegroundColor Yellow
    pause
    exit 1
}

$cacheDir = "$env:LOCALAPPDATA\electron-builder\Cache\winCodeSign"
$archivePath = Get-ChildItem -Path $cacheDir -Filter "*.7z" -Recurse | Select-Object -First 1 -ExpandProperty FullName

if ($archivePath) {
    Write-Host "Found archive: $archivePath" -ForegroundColor Cyan
    $extractDir = Join-Path $cacheDir ([System.IO.Path]::GetFileNameWithoutExtension($archivePath))
    
    Write-Host "Extracting archive with admin privileges..." -ForegroundColor Yellow
    
    # Use 7zip with admin privileges to extract
    $7zipPath = Join-Path $PSScriptRoot "node_modules\7zip-bin\win\x64\7za.exe"
    if (Test-Path $7zipPath) {
        & $7zipPath x -bd "$archivePath" "-o$extractDir"
        Write-Host "Extraction complete!" -ForegroundColor Green
    } else {
        Write-Host "7zip not found. Trying alternative method..." -ForegroundColor Yellow
        # Alternative: use Expand-Archive if available (but it doesn't handle symlinks well)
        Write-Host "Please enable Developer Mode instead (run enable-dev-mode.ps1)" -ForegroundColor Yellow
    }
} else {
    Write-Host "No archive found. The build will download it automatically." -ForegroundColor Yellow
    Write-Host "Run the build command and this script will extract it." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "After fixing, try: npm run build:win" -ForegroundColor Cyan
pause

