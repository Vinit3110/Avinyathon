#requires -Version 7.4
param([Parameter(Mandatory)][string]$Destination, [switch]$Local)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:WRANGLER_HIDE_BANNER = 'true'
$env:npm_config_loglevel = 'error'
$mode = if ($Local) { '--local' } else { '--remote' }
$target = [IO.Path]::GetFullPath($Destination)
$repo = (Resolve-Path "$PSScriptRoot/..").Path
if ($target.StartsWith($repo,[StringComparison]::OrdinalIgnoreCase)) {throw 'Choose private storage outside the repository.'}
New-Item -ItemType Directory -Path $target | Out-Null
Push-Location $repo
try {
  $sql = Join-Path $target 'registrations.sql'
  npx.cmd --yes wrangler@4.176.2 d1 export DB $mode --table=registrations --output=$sql | Out-Null
  # Only include keys referenced by the snapshot. Never print registration details.
  $keys = @(node --input-type=module -e @'
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(process.argv[1],"utf8"));
for(const {files} of db.prepare("SELECT files FROM registrations").iterate()){
  for(const key of Object.values(JSON.parse(files))) console.log(key);
}
'@ $sql)
  foreach ($key in $keys) {
    if ($key -cnotmatch '^[a-f0-9-]{36}/(proof|resource[0-9]+)\.(png|jpg|webp|pdf)$') {throw 'Unexpected attachment key'}
    $file = Join-Path $target $key
    New-Item -ItemType Directory -Force -Path (Split-Path $file) | Out-Null
    npx.cmd --yes wrangler@4.176.2 kv key get $key --binding FILES $mode > $file
    if (!(Get-Item $file).Length) {throw 'Empty attachment. Retry in a new directory.'}
  }
  @(Get-ChildItem $target -File -Recurse) | ForEach-Object {
    [PSCustomObject]@{Name=[IO.Path]::GetRelativePath($target,$_.FullName); SHA256=(Get-FileHash $_.FullName).Hash}
  } | Export-Csv (Join-Path $target 'manifest.csv')
  Write-Output "Snapshot restored in memory. Saved $($keys.Count) attachments and a checksum manifest."
} finally { Pop-Location }
