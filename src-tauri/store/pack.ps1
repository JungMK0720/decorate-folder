# Microsoft Store에 올릴 MSIX를 만든다. 서명은 스토어가 한다. Windows SDK가 필요하다.
#   npx tauri build 뒤에: pwsh src-tauri/store/pack.ps1 decorate-folder.msix
param([Parameter(Mandatory)] [string] $To)
$ErrorActionPreference = 'Stop'
$repo = Resolve-Path "$PSScriptRoot/../.."
$sdk = Get-ChildItem "${env:ProgramFiles(x86)}/Windows Kits/10/bin/10.*/x64/makeappx.exe" | Sort-Object { [version] $_.Directory.Parent.Name } | Select-Object -Last 1
if (!$sdk) { throw 'Windows SDK(makeappx)가 없어요' }
function Invoke-Sdk($name) {
    & "$($sdk.DirectoryName)/$name.exe" @args | Out-Host
    if ($LASTEXITCODE) { throw "$name 실패 ($LASTEXITCODE)" }
}

$work = Join-Path ([IO.Path]::GetTempPath()) "decorate-folder-msix-$PID"
$files = New-Item -ItemType Directory "$work/files"
try {
    Copy-Item -Recurse "$PSScriptRoot/Assets", "$PSScriptRoot/Strings" $files
    Copy-Item "$repo/src-tauri/target/release/decorate-folder.exe", "$repo/THIRD-PARTY-LICENSES.txt" $files
    Copy-Item "$repo/LICENSE" "$files/LICENSE.txt"
    [xml] $manifest = Get-Content -Raw "$PSScriptRoot/AppxManifest.xml"
    # 넷째 자리는 스토어가 쓰므로 늘 0이다
    $manifest.Package.Identity.Version = (Get-Content -Raw "$repo/package.json" | ConvertFrom-Json).version + '.0'
    $manifest.Save("$files/AppxManifest.xml")

    # 언어별 이름과 크기별 아이콘의 목록(resources.pri)
    Invoke-Sdk makepri createconfig /cf "$work/pri.xml" /dq en-US /pv 10.0.0 /o
    # 언어별로 쪼개지 않고 한 파일에 모두 담는다
    [xml] $config = Get-Content -Raw "$work/pri.xml"
    $packaging = $config.SelectSingleNode('//packaging')
    if ($packaging) { [void] $packaging.ParentNode.RemoveChild($packaging) }
    $config.Save("$work/pri.xml")
    Invoke-Sdk makepri new /pr "$files" /cf "$work/pri.xml" /mn "$files/AppxManifest.xml" /of "$files/resources.pri" /o
    Remove-Item -Recurse "$files/Strings"
    Invoke-Sdk makeappx pack /d "$files" /p $To /o
} finally {
    Remove-Item -Recurse -Force $work
}
