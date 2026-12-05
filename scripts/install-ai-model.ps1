$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root 'android/app/src/main/assets/models'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$dest = Join-Path $dir 'super-resolution-10.onnx'
$temp = "$dest.download"
$url = 'https://huggingface.co/onnxmodelzoo/super-resolution-10/resolve/main/super-resolution-10.onnx'
$expected = '85f36ff88cc504a24af5e0602148bc56a8aa09a58eca8c0da2756f3e8186035e'
try {
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $temp
    if ((Get-FileHash $temp -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'Model SHA256 verification failed.' }
    Move-Item -Force $temp $dest
    Write-Host "Verified AI model installed: $dest"
} finally { if (Test-Path $temp) { Remove-Item $temp -Force } }
