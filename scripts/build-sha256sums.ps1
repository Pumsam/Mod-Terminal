$ErrorActionPreference = 'Stop'
$root = 'C:\Users\aleks\Mod-Terminal'
$names = @(
  'MOD-Terminal-1.3.5-Windows.exe',
  'MOD-Terminal-1.3.5-Linux.deb',
  'MOD-Terminal-1.3.5-Linux.AppImage',
  'latest.json'
)
$rows = @()
foreach ($n in $names) {
  $p = Join-Path $root $n
  $bytes = [IO.File]::ReadAllBytes($p)
  $h = [System.Security.Cryptography.SHA256]::Create()
  $hb = $h.ComputeHash($bytes)
  $h.Dispose()
  $hex = -join (($hb | ForEach-Object { [int]$_ }) | ForEach-Object { ('{0:x2}' -f $_) })
  $rows += $hex + '  ' + $n
  Write-Output "done $n"
}
[System.IO.File]::WriteAllText((Join-Path $root 'SHA256SUMS'), ($rows | ForEach-Object { $_ + "`n" }), [Text.Encoding]::ASCII)
Get-Content (Join-Path $root 'SHA256SUMS')
