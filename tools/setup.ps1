param([switch]$Blender)
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '../.tools'
New-Item -ItemType Directory -Force $root | Out-Null
function Install-PortableArchive($base,$name,$sums) {
    $file = "$name.zip"
    $path = Join-Path $root $file
    if (Test-Path (Join-Path $root $name)) { return }
    $hashes = (Invoke-WebRequest "$base/$sums").Content
    if ($hashes -is [byte[]]) { $hashes = [Text.Encoding]::UTF8.GetString($hashes) }
    $entry = $hashes -split "\r?\n" | Where-Object { $_.EndsWith($file) }
    if (!$entry) { throw "Missing checksum for $file" }
    Invoke-WebRequest "$base/$file" -OutFile $path
    if ((Get-FileHash $path).Hash -ne $entry.Substring(0,64)) { throw "Invalid checksum for $file" }
    tar.exe -xf $path -C $root
    if ($LASTEXITCODE) { throw "Extraction failed for $file" }
    Remove-Item -LiteralPath $path
}
Install-PortableArchive 'https://nodejs.org/dist/v24.24.0' 'node-v24.24.0-win-x64' 'SHASUMS256.txt'
if ($Blender) {
    Install-PortableArchive 'https://download.blender.org/release/Blender4.5' 'blender-4.5.17-windows-x64' 'blender-4.5.17.sha256'
}
