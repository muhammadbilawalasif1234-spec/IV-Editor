param(
    [Parameter(Mandatory=$false)][string]$Apk,
    [Parameter(Mandatory=$false)][string]$Baseline,
    [int]$LimitBytes = 35000000
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apkPath = if ($Apk) { (Resolve-Path $Apk).Path } else {
    $candidates = Get-ChildItem (Join-Path $root 'android/app/build/outputs/apk/release') -Filter '*arm64*v8a*release.apk' -File |
        Sort-Object LastWriteTime -Descending
    if (-not $candidates) { throw 'No ARM64 release APK found.' }
    $candidates[0].FullName
}
$size = (Get-Item $apkPath).Length
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($apkPath)
$entries = @($zip.Entries)
$groups = @{}
foreach ($entry in $entries) {
    $group = if ($entry.FullName.Contains('/')) { $entry.FullName.Split('/')[0] } else { '(root)' }
    $groups[$group] = $groups[$group] + $entry.CompressedLength
}
$zip.Dispose()
Write-Host "APK: $apkPath"
Write-Host ("Size: {0:N0} bytes ({1:N2} MB)" -f $size,($size/1048576))
Write-Host 'Groups by compressed bytes:'
$groups.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { Write-Host ("  {0}: {1:N0}" -f $_.Key,$_.Value) }
Write-Host '30 largest compressed entries:'
$zip = [System.IO.Compression.ZipFile]::OpenRead($apkPath)
$zip.Entries | Sort-Object CompressedLength -Descending | Select-Object -First 30 |
    ForEach-Object { Write-Host ("  {0}: {1:N0} bytes" -f $_.FullName,$_.CompressedLength) }
$zip.Dispose()
if ($Baseline) {
    $baselineSize = (Get-Item $Baseline).Length
    $reduction = $baselineSize - $size
    Write-Host ("Reduction: {0:N0} bytes ({1:N2} MB, {2:N1}%)" -f $reduction,($reduction/1048576),(100.0*$reduction/$baselineSize))
}
if ($size -gt $LimitBytes) { Write-Error ("APK exceeds 35 MB limit: {0:N0} bytes" -f $size); exit 2 }
