# Cambia Folio por la versión que espera en .nueva. Lo lanza Folio al cerrarse, desde una copia temporal.
# Si algo falla, o la nueva no llega a abrirse, deja la de antes como estaba.
$Carpeta = $env:FOLIO_CARPETA; $Proceso = [int]$env:FOLIO_PROCESO
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$nueva = Join-Path $Carpeta '.nueva'; $antes = Join-Path $Carpeta '.anterior'; $marca = Join-Path $Carpeta '.probando'; $diario = Join-Path $env:TEMP 'folio-actualizar.log'
function Apunta($t) { Add-Content -LiteralPath $diario -Value "$(Get-Date -Format s) $t" -Encoding UTF8 }
[Windows.Forms.Application]::EnableVisualStyles()
$v = New-Object Windows.Forms.Form; $v.Text = 'Folio'; $v.ClientSize = New-Object Drawing.Size(360, 110); $v.FormBorderStyle = 'FixedDialog'; $v.ControlBox = $false; $v.StartPosition = 'CenterScreen'; $v.BackColor = [Drawing.Color]::FromArgb(246, 249, 247)
$t = New-Object Windows.Forms.Label; $t.Text = 'Actualizando Folio. Se abrirá enseguida, no hace falta que hagas nada.'; $t.Font = New-Object Drawing.Font('Segoe UI', 10); $t.SetBounds(24, 18, 312, 44); $v.Controls.Add($t)
$b = New-Object Windows.Forms.ProgressBar; $b.Style = 'Marquee'; $b.SetBounds(26, 74, 308, 12); $v.Controls.Add($b); $v.Show()
function Espera($ms) { $r = [Diagnostics.Stopwatch]::StartNew(); while ($r.ElapsedMilliseconds -lt $ms) { [Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 20 } }
function Mueve($de, $a) {
  [void](New-Item -ItemType Directory -Path (Split-Path $a) -Force)
  for ($i = 1; ; $i++) { try { if (Test-Path -LiteralPath $de -PathType Container) { [IO.Directory]::Move($de, $a) } else { [IO.File]::Move($de, $a) }; return } catch { if ($i -ge 40) { throw }; Espera 500 } } # los últimos procesos de Folio y el antivirus tardan en soltar
}
function Abre { Start-Process "$Carpeta\node_modules\electron\dist\electron.exe" -ArgumentList "`"$Carpeta`"" -WorkingDirectory $Carpeta -PassThru }
function Quita($d) { if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force } }
$guardadas = New-Object Collections.ArrayList; $puestas = New-Object Collections.ArrayList
function Vuelve {
  Apunta 'Vuelvo a la anterior'
  foreach ($r in $puestas) { $en = Join-Path $Carpeta $r; if (Test-Path -LiteralPath $en) { Mueve $en (Join-Path $nueva $r) } }
  foreach ($r in $guardadas) { Mueve (Join-Path $antes $r) (Join-Path $Carpeta $r) }
  [IO.File]::WriteAllText((Join-Path $Carpeta '.fallo'), "{`"version`":`"$($l.version)`"}")
  Remove-Item -LiteralPath $marca -Force -ErrorAction SilentlyContinue; Quita $nueva
}
try {
  $l = [IO.File]::ReadAllText((Join-Path $nueva 'lista.json')) | ConvertFrom-Json; Apunta "Paso a la $($l.version)"
  for ($i = 0; $i -lt 240 -and (Get-Process -Id $Proceso -ErrorAction SilentlyContinue); $i++) { Espera 250 }
  Quita $antes
  $bien = $false
  try {
    foreach ($r in $l.cambios) {
      $r = $r.Replace('/', '\'); $en = Join-Path $Carpeta $r
      if (Test-Path -LiteralPath $en) { Mueve $en (Join-Path $antes $r); [void]$guardadas.Add($r) }
      Mueve (Join-Path $nueva $r) $en; [void]$puestas.Add($r)
    }
    [IO.File]::WriteAllText($marca, $l.version); $bien = $true
  } catch { Apunta $_; Vuelve }
  $p = Abre
  if ($bien) {
    # la nueva quita la marca en cuanto enseña su ventana
    for ($i = 0; $i -lt 360 -and (Test-Path -LiteralPath $marca) -and -not $p.HasExited; $i++) { Espera 250 }
    if ((Test-Path -LiteralPath $marca) -and $p.HasExited) { Apunta 'La nueva no abre'; Vuelve; [void](Abre) }
    elseif (Test-Path -LiteralPath $marca) { Apunta 'La nueva tarda en contestar: la dejo puesta' }
    else { Apunta 'Hecho'; $v.Hide(); Quita $nueva; Quita $antes }
  }
} catch { Apunta $_; $v.Hide(); [void][Windows.Forms.MessageBox]::Show("No se ha podido actualizar Folio. Tus documentos están bien.`n`nSi no abre, vuelve a pasar el instalador.", 'Folio', 'OK', 'Warning') }
finally { $v.Close(); Set-Location $env:TEMP; Remove-Item -LiteralPath $PSScriptRoot -Recurse -Force -ErrorAction SilentlyContinue }
