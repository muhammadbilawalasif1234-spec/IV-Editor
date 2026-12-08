$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$names = @('IV_UPLOAD_STORE_FILE','IV_UPLOAD_STORE_PASSWORD','IV_UPLOAD_KEY_ALIAS','IV_UPLOAD_KEY_PASSWORD')
foreach ($name in $names) { if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name))) { throw "Set $name in this terminal first." } }
if (-not (Test-Path -LiteralPath $env:IV_UPLOAD_STORE_FILE -PathType Leaf)) { throw 'Upload keystore not found.' }
if ($env:IV_UPLOAD_KEY_ALIAS -eq 'androiddebugkey' -or (Split-Path -Leaf $env:IV_UPLOAD_STORE_FILE) -eq 'debug.keystore') { throw 'Debug signing is not allowed.' }
$gradle = Join-Path $root 'android/app/build.gradle'
if (-not (Select-String -LiteralPath $gradle -Pattern '^[\s]*apply from:\s*["'']iv-release-signing\.gradle["'']\s*$' -Quiet)) { throw 'Apply iv-release-signing.gradle at the end of android/app/build.gradle first.' }
$modelsDir = Join-Path $root 'android/app/src/main/assets/models'
if (Test-Path -LiteralPath $modelsDir -PathType Container) {
    $bundledModels = Get-ChildItem -LiteralPath $modelsDir -File -Filter '*.onnx' -ErrorAction SilentlyContinue
    if ($bundledModels.Count -gt 0) { throw 'Release audit: ONNX models must use the private on-demand model manager.' }
}
Push-Location (Join-Path $root 'android')
try {
    & .\gradlew.bat :app:assembleRelease :app:bundleRelease
    if ($LASTEXITCODE -ne 0) { throw "Gradle release build failed ($LASTEXITCODE)." }
} finally { Pop-Location }
Write-Host 'Release build completed. Verify signatures, manifest, ELF and APK alignment before distribution.'
