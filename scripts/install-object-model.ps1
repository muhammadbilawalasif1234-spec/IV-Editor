$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root 'android/app/src/main/assets/models'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$dest = Join-Path $dir 'migan_pipeline_v2.onnx'
$temp = "$dest.download"
$url = 'https://huggingface.co/andraniksargsyan/migan/resolve/406830d0fa60666da0071c342ad2fbc8f30c5c64/migan_pipeline_v2.onnx'
$expected = '6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b'
try {
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $temp
    if ((Get-FileHash $temp -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'Model checksum mismatch. Do not install.' }
    Move-Item -Force $temp $dest
    Write-Host "Verified object removal model installed: $dest"
} finally { if (Test-Path $temp) { Remove-Item $temp -Force } }
