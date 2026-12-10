# Genera dist/cosmobot.html: una sola página autocontenida (CSS y JS incrustados).
# El código fuente sigue repartido en css/ y js/ (más cómodo de mantener y de migrar a Android);
# este script sólo produce una copia de distribución que se abre con doble clic o se comparte.
#
# Uso (desde la raíz del proyecto):
#   powershell -ExecutionPolicy Bypass -File tools\build-single-file.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)   # UTF-8 sin BOM

function Read-Utf8([string]$rel) {
  $path = Join-Path $root $rel
  if (-not (Test-Path $path)) { throw "No existe: $rel" }
  return [System.IO.File]::ReadAllText($path, $utf8)
}

$html = Read-Utf8 "index.html"

# 1. Hojas de estilo enlazadas -> <style>
$html = [regex]::Replace($html, '<link\s+rel="stylesheet"\s+href="([^"]+)"\s*/?>', {
  param($m)
  $css = Read-Utf8 $m.Groups[1].Value
  return "<style>`n/* $($m.Groups[1].Value) */`n$css`n</style>"
})

# 2. Scripts externos -> <script> en línea, respetando el orden original
$count = 0
$html = [regex]::Replace($html, '<script\s+src="([^"]+)"\s*>\s*</script>', {
  param($m)
  $src = $m.Groups[1].Value
  $js = Read-Utf8 $src
  if ($js -match '</script') { throw "El fichero $src contiene '</script' y rompería el HTML" }
  $script:count++
  return "<script>`n/* ---- $src ---- */`n$js`n</script>"
})

$dist = Join-Path $root "dist"
if (-not (Test-Path $dist)) { New-Item -ItemType Directory -Path $dist | Out-Null }
$out = Join-Path $dist "cosmobot.html"
[System.IO.File]::WriteAllText($out, $html, $utf8)
$kb = [math]::Round((Get-Item $out).Length / 1KB)
Write-Host "OK: $out ($count scripts incrustados, $kb KB)"
