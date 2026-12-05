$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root 'android/app/src/main/assets/models'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$dest = Join-Path $dir 'u2netp.onnx'
$temp = "$dest.download"
$url = 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx'
$expected = '8e83ca70e441ab06c318d82300c84806'
try {
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $temp
    if ((Get-FileHash $temp -Algorithm MD5).Hash.ToLowerInvariant() -ne $expected) { throw 'Model checksum mismatch. Do not install.' }
    Move-Item -Force $temp $dest
    Write-Host "Verified background AI model installed: $dest"
} finally { if (Test-Path $temp) { Remove-Item $temp -Force } }
