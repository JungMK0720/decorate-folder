# Image to ICO — Windows exe 빌드
# 프로젝트 루트에서 실행

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Test-Path ".venv\Scripts\python.exe")) {
    Write-Error "Create venv first: python -m venv .venv"
}

.\.venv\Scripts\pip.exe install -q -r requirements.txt pyinstaller

$icon = Join-Path $root "assets\app_icon.ico"
$iconArg = @()
if (Test-Path $icon) {
    $iconArg = @("--icon", $icon)
}

$env:PYTHONPATH = "src"
.\.venv\Scripts\pyinstaller.exe `
    --noconfirm `
    --windowed `
    --onefile `
    --name ImageToIco `
    --paths src `
    @iconArg `
    src/image_to_ico/__main__.py

Write-Host ""
Write-Host "Built: dist\ImageToIco.exe"
Write-Host "Custom icon: replace assets\app_icon.ico and rebuild"
