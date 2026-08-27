# Enumerates installed applications.
#
# Two sources: Start Menu shortcuts (classic desktop apps) and Get-StartApps
# (which additionally covers Store/UWP packages that ship no shortcut).
#
# Almost all of the noise on a Windows machine is structural rather than
# nominal - control panels and admin consoles live in known folders and point
# at .msc/.cpl rather than .exe - so it is filtered by location and target
# type instead of by guessing at names.

$ErrorActionPreference = 'SilentlyContinue'

$SYSTEM_FOLDERS = 'Windows Tools|Administrative Tools|System Tools|Accessibility|Windows PowerShell|Windows Accessories|Maintenance|StartUp'
$SKIP_NAME = 'uninstall|readme|read me|help$|documentation|manual|release notes|changelog|license|website|home page|visit |support|report a (bug|problem)|repair|modify|^setup$|updater$|update$|error reporter|crash (handler|reporter)|^install |diagnostic'

$apps = @()
$seen = New-Object 'System.Collections.Generic.HashSet[string]'

# --- Start Menu shortcuts -----------------------------------------------
$roots = @(
  "$env:ProgramData\Microsoft\Windows\Start Menu\Programs",
  "$env:APPDATA\Microsoft\Windows\Start Menu\Programs"
)
$shell = New-Object -ComObject WScript.Shell

foreach ($root in $roots) {
  if (-not (Test-Path $root)) { continue }
  foreach ($lnk in Get-ChildItem $root -Recurse -Filter *.lnk) {
    $relative = $lnk.FullName.Substring($root.Length)
    if ($relative -match $SYSTEM_FOLDERS) { continue }
    if ($lnk.BaseName -match $SKIP_NAME) { continue }

    $sc = $shell.CreateShortcut($lnk.FullName)
    $target = $sc.TargetPath
    # Shortcuts to documents, consoles and URLs are not applications.
    if (-not $target -or $target -notmatch '\.exe$') { continue }
    if (-not (Test-Path -LiteralPath $target)) { continue }

    $key = $target.ToLower()
    if (-not $seen.Add($key)) { continue }

    $apps += [pscustomobject]@{
      name       = $lnk.BaseName
      exePath    = $target
      installDir = $sc.WorkingDirectory
      launch     = $lnk.FullName
      uwp        = $false
    }
  }
}

# --- Store / UWP packages ------------------------------------------------
# Get-AppxPackage has no -PackageFamilyName parameter, so the whole list is
# fetched once and indexed - which is also far cheaper than filtering per app.
$packages = @{}
foreach ($p in Get-AppxPackage) {
  if ($p.PackageFamilyName -and -not $packages.ContainsKey($p.PackageFamilyName)) {
    $packages[$p.PackageFamilyName] = $p.InstallLocation
  }
}

foreach ($sa in Get-StartApps) {
  if (-not $sa.AppID -or $sa.AppID -notmatch '!') { continue }
  if ($sa.Name -match $SKIP_NAME) { continue }

  $key = $sa.AppID.ToLower()
  if (-not $seen.Add($key)) { continue }

  $family = ($sa.AppID -split '!')[0]

  $apps += [pscustomobject]@{
    name       = $sa.Name
    exePath    = $null
    installDir = $packages[$family]
    launch     = "shell:AppsFolder\$($sa.AppID)"
    uwp        = $true
  }
}

$apps | ConvertTo-Json -Compress -Depth 3
