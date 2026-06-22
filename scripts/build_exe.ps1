# Image to ICO — Windows exe 빌드 (PyInstaller)
# 프로젝트 루트에서: .\scripts\build_exe.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Test-Path ".venv\Scripts\python.exe")) {
    Write-Error "Create venv first: python -m venv .venv"
}

.\.venv\Scripts\pip.exe install -q -r requirements.txt -r requirements-dev.txt

.\.venv\Scripts\pyinstaller.exe `
    --noconfirm `
    --distpath dist `
    --workpath build `
    (Join-Path $PSScriptRoot "ImageToIco.spec")

$exe = Join-Path $root "dist\ImageToIco.exe"
if (-not (Test-Path $exe)) {
    Write-Error "Build failed: $exe not found"
}

$sizeMb = [math]::Round((Get-Item $exe).Length / 1MB, 1)
Write-Host ""
Write-Host "Built: dist\ImageToIco.exe ($sizeMb MB)"
Write-Host "Custom icon: replace assets\app_icon.ico and rebuild"
