# Extracts embedded application icons to PNG.
#
# Takes a JSON manifest of [{ exe, out }] and writes each icon it can find.
# Batched deliberately: spawning PowerShell once per app costs more than the
# extraction itself when a library runs to hundreds of entries.
param([Parameter(Mandatory = $true)][string]$Manifest)

Add-Type -AssemblyName System.Drawing

# ExtractAssociatedIcon only ever returns 32x32. PrivateExtractIcons lets us
# ask for the 256px variant most modern executables actually embed.
$sig = @'
using System;
using System.Runtime.InteropServices;
public class ShelfIcon {
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int PrivateExtractIcons(string szFileName, int nIconIndex,
    int cxIcon, int cyIcon, IntPtr[] phicon, int[] piconid, int nIcons, int flags);
  [DllImport("user32.dll")]
  public static extern bool DestroyIcon(IntPtr hIcon);
}
'@
if (-not ('ShelfIcon' -as [type])) { Add-Type -TypeDefinition $sig }

$jobs = Get-Content -Path $Manifest -Raw | ConvertFrom-Json
$done = @()

foreach ($job in $jobs) {
  if (-not (Test-Path -LiteralPath $job.exe)) { continue }

  foreach ($size in @(256, 128, 64, 48, 32)) {
    $handles = New-Object IntPtr[] 1
    $ids = New-Object int[] 1
    $count = 0
    try {
      $count = [ShelfIcon]::PrivateExtractIcons($job.exe, 0, $size, $size, $handles, $ids, 1, 0)
    } catch { }

    if ($count -gt 0 -and $handles[0] -ne [IntPtr]::Zero) {
      try {
        $icon = [System.Drawing.Icon]::FromHandle($handles[0])
        $bmp = $icon.ToBitmap()
        $bmp.Save($job.out, [System.Drawing.Imaging.ImageFormat]::Png)
        $done += $job.id
        $bmp.Dispose()
        $icon.Dispose()
      } catch { }
      [void][ShelfIcon]::DestroyIcon($handles[0])
      break
    }
  }
}

$done | ConvertTo-Json -Compress
