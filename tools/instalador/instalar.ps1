# Ventana del instalador. Va detrás de cabecera.cmd en un solo archivo.
# Para las pruebas: FOLIO_VERSION (otra dirección de version.json), FOLIO_SOLO (pulsa Instalar sin preguntar) y FOLIO_FOTO (guarda una imagen de la ventana)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, System.Net.Http
[Windows.Forms.Application]::EnableVisualStyles()
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$origen = if ($env:FOLIO_VERSION) { $env:FOLIO_VERSION } else { 'https://github.com/gatoloko69/folio/releases/latest/download/version.json' }
$programas = Join-Path $env:LOCALAPPDATA 'Programs'
$destino = Join-Path $programas 'Folio'
$obra = Join-Path $programas 'Folio.instalando'
$viejo = Join-Path $programas 'Folio.anterior'
$script:parar = $false; $script:trabajando = $false; $script:hecho = $false

# ---------- la ventana ----------
$tinta = [Drawing.Color]::FromArgb(23, 33, 29); $suave = [Drawing.Color]::FromArgb(88, 104, 97); $verde = [Drawing.Color]::FromArgb(18, 107, 82)
$v = New-Object Windows.Forms.Form
$v.AutoScaleDimensions = New-Object Drawing.SizeF(96, 96); $v.AutoScaleMode = 'Dpi'
$v.Text = 'Instalar Folio'; $v.ClientSize = New-Object Drawing.Size(480, 330); $v.FormBorderStyle = 'FixedSingle'; $v.MaximizeBox = $false
$v.StartPosition = 'CenterScreen'; $v.BackColor = [Drawing.Color]::FromArgb(246, 249, 247); $v.ForeColor = $tinta; $v.Font = New-Object Drawing.Font('Segoe UI', 10)
function Texto($t, $x, $y, $an, $al, $tam, $color, $estilo = 'Regular') {
  $l = New-Object Windows.Forms.Label; $l.Text = $t; $l.SetBounds($x, $y, $an, $al); $l.ForeColor = $color; $l.UseMnemonic = $false
  $l.Font = New-Object Drawing.Font('Segoe UI', $tam, [Drawing.FontStyle]$estilo); $v.Controls.Add($l); $l
}
$titulo = Texto 'Folio' 30 22 420 42 20 $tinta 'Bold'
$frase = Texto 'Word, Excel, PDF y fotos en un mismo programa.' 32 66 420 24 10 $suave
$dice = Texto "Se instala solo para ti y no hace falta ser administrador. Descarga unos 200 MB, así que tardará unos minutos." 32 104 416 46 10 $tinta
$icono = New-Object Windows.Forms.CheckBox; $icono.Text = 'Poner un icono en el escritorio'; $icono.Checked = $true; $icono.SetBounds(34, 156, 410, 26); $v.Controls.Add($icono)
$barra = New-Object Windows.Forms.ProgressBar; $barra.SetBounds(34, 162, 412, 14); $barra.Maximum = 1000; $barra.Visible = $false; $v.Controls.Add($barra)
$legal = New-Object Windows.Forms.LinkLabel; $legal.SetBounds(32, 194, 416, 60); $legal.Font = New-Object Drawing.Font('Segoe UI', 8.5); $legal.ForeColor = $suave; $legal.LinkColor = $verde
$legal.Text = "Folio es software libre (AGPL) y se ofrece sin garantía. El motor de Word es de SuperDoc y tiene su propia licencia: al instalar, la aceptas. Leer la licencia"
$legal.LinkArea = New-Object Windows.Forms.LinkArea($legal.Text.IndexOf('Leer la licencia'), 16)
$legal.add_LinkClicked({ Start-Process 'https://docs.superdoc.dev/resources/docx-engine-license' }); $v.Controls.Add($legal)
$si = New-Object Windows.Forms.Button; $si.Text = 'Instalar'; $si.SetBounds(316, 274, 132, 36); $si.FlatStyle = 'Flat'; $si.FlatAppearance.BorderSize = 0; $si.BackColor = $verde; $si.ForeColor = [Drawing.Color]::White; $v.Controls.Add($si); $v.AcceptButton = $si
$no = New-Object Windows.Forms.Button; $no.Text = 'Cancelar'; $no.SetBounds(204, 274, 104, 36); $no.FlatStyle = 'Flat'; $no.FlatAppearance.BorderColor = [Drawing.Color]::FromArgb(200, 210, 205); $v.Controls.Add($no)

function Foto($n) {
  if (-not $env:FOLIO_FOTO) { return }
  $v.Refresh(); [Windows.Forms.Application]::DoEvents(); $b = New-Object Drawing.Bitmap($v.Width, $v.Height); $v.DrawToBitmap($b, (New-Object Drawing.Rectangle(0, 0, $v.Width, $v.Height))); $b.Save((Join-Path $env:FOLIO_FOTO "$n.png")); $b.Dispose()
}
function Respira { [Windows.Forms.Application]::DoEvents(); if ($script:parar) { throw 'PARADO' } }

# ---------- bajar y comprobar ----------
$web = New-Object Net.Http.HttpClient; $web.Timeout = [TimeSpan]::FromSeconds(60); $web.DefaultRequestHeaders.UserAgent.ParseAdd('Folio')
function Espera($tarea) { while (-not $tarea.IsCompleted) { Respira; Start-Sleep -Milliseconds 15 }; $tarea.GetAwaiter().GetResult() }
function Huella($f, $tipo) { # sin Get-FileHash: falta si esto se lanza desde el PowerShell 7
  $a = [Security.Cryptography.HashAlgorithm]::Create($tipo); $s = [IO.File]::OpenRead($f)
  try { [BitConverter]::ToString($a.ComputeHash($s)).Replace('-', '').ToLower() } finally { $s.Close(); $a.Dispose() }
}
function Bajar($url, $archivo, $huella, $tipo, $desde, $peso) {
  for ($i = 1; ; $i++) {
    $sale = $null; $r = $null
    try {
      $r = Espera $web.GetAsync($url, [Net.Http.HttpCompletionOption]::ResponseHeadersRead); [void]$r.EnsureSuccessStatusCode()
      $total = $r.Content.Headers.ContentLength; $entra = Espera $r.Content.ReadAsStreamAsync(); $sale = [IO.File]::Create($archivo)
      $copia = $entra.CopyToAsync($sale, 1MB); $van = 0; $reloj = [Diagnostics.Stopwatch]::StartNew()
      while (-not $copia.IsCompleted) {
        Respira; Start-Sleep -Milliseconds 30; $n = $sale.Position
        if ($n -ne $van) { $van = $n; $reloj.Restart(); if ($total) { $barra.Value = [int][Math]::Min(1000, $desde + $peso * $van / $total) } } elseif ($reloj.Elapsed.TotalSeconds -gt 60) { throw 'La conexión se ha parado. Vuelve a intentarlo.' }
      }
      [void]$copia.GetAwaiter().GetResult()
      $sale.Close(); $sale = $null
      if ((Huella $archivo $tipo) -ne $huella) { throw 'La descarga ha llegado mal.' }
      return
    } catch { if ($script:parar -or $i -ge 3) { throw }; Start-Sleep -Milliseconds 800 }
    finally { if ($sale) { $sale.Close() }; if ($r) { $r.Dispose() } }
  }
}
# Con rutas relativas a la carpeta: así da igual que el nombre de usuario lleve tildes
function Abre($f, $en, $quita) {
  $t = Start-Process "$env:SystemRoot\System32\tar.exe" -ArgumentList '-xf', $f, '-C', $en, "--strip-components=$quita" -WorkingDirectory $obra -WindowStyle Hidden -PassThru; [void]$t.Handle
  while (-not $t.HasExited) { Respira; Start-Sleep -Milliseconds 10 }; if ($t.ExitCode) { throw 'No se ha podido abrir lo descargado.' }
}
function Quitar($d) { if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force } }
function Abierto { @(Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($destino + '\', 'OrdinalIgnoreCase') }).Count -gt 0 }
function Acceso($f) {
  $l = (New-Object -ComObject WScript.Shell).CreateShortcut($f); $l.TargetPath = "$destino\node_modules\electron\dist\electron.exe"; $l.Arguments = "`"$destino`""
  $l.WorkingDirectory = $destino; $l.IconLocation = "$destino\assets\folio2.ico,0"; $l.Description = 'Folio'; $l.Save()
}
function Instalar {
  if (-not [Environment]::Is64BitOperatingSystem -or [Environment]::OSVersion.Version.Build -lt 17763) { throw 'Folio necesita Windows 10 u 11 de 64 bits, y actualizado.' }
  if ((New-Object IO.DriveInfo($env:LOCALAPPDATA.Substring(0, 1))).AvailableFreeSpace -lt 1.5GB) { throw 'Hace falta tener 1,5 GB libres en el disco.' }
  if (Abierto) { throw 'Folio está abierto. Guarda lo que tengas, ciérralo y vuelve a pulsar Instalar.' }
  $dice.Text = 'Buscando la última versión…'
  $m = (Espera $web.GetStringAsync($origen)) | ConvertFrom-Json
  Quitar $obra; [void](New-Item -ItemType Directory -Path $obra -Force); $baja = Join-Path $obra '_bajado'; [void](New-Item -ItemType Directory -Path $baja)
  $dice.Text = "Descargando Folio $($m.version)…"
  $f = Join-Path $baja 'folio.zip'; Bajar $m.programa.url $f $m.programa.sha256 SHA256 0 80
  Abre '_bajado/folio.zip' '.' 0
  # el programa base pesa más que todo lo demás junto
  $k = 0; $resto = @($m.piezas).Count - 1
  foreach ($p in $m.piezas) {
    if ($p.ruta -notmatch '^node_modules/[a-zA-Z0-9@._/-]+$' -or $p.ruta.Contains('..')) { throw 'La lista de componentes no es válida.' }
    $en = Join-Path $obra $p.ruta.Replace('/', '\'); [void](New-Item -ItemType Directory -Path $en -Force)
    if ($p.sha256) {
      $dice.Text = 'Descargando el programa base…'; $f = Join-Path $baja 'p.zip'; Bajar $p.url $f $p.sha256 SHA256 80 520
      $dice.Text = 'Colocando el programa base…'; Respira; Abre '_bajado/p.zip' $p.ruta 0
    } else {
      $k++; $dice.Text = "Descargando componentes ($k de $resto)…"; Bajar $p.url (Join-Path $baja 'p.tgz') $p.sha512 SHA512 (600 + 390 * ($k - 1) / $resto) (390 / $resto)
      Abre '_bajado/p.tgz' $p.ruta 1
    }
  }
  $dice.Text = 'Terminando…'; $no.Enabled = $false; $v.Refresh(); Quitar $baja
  [IO.File]::WriteAllText((Join-Path $obra 'instalado.json'), '{"escritorio":' + $icono.Checked.ToString().ToLower() + '}')
  if (Abierto) { throw 'Folio está abierto. Guarda lo que tengas, ciérralo y vuelve a pulsar Instalar.' }
  Quitar $viejo; $habia = Test-Path -LiteralPath $destino
  if ($habia) { Move-Item -LiteralPath $destino -Destination $viejo }
  try { for ($i = 1; ; $i++) { try { Move-Item -LiteralPath $obra -Destination $destino; break } catch { if ($i -ge 20) { throw }; Start-Sleep -Milliseconds 500 } } } # el antivirus puede estar mirándola
  catch { if ($habia) { Move-Item -LiteralPath $viejo -Destination $destino }; throw }
  try { Quitar $viejo } catch {}
  Acceso (Join-Path ([Environment]::GetFolderPath('Programs')) 'Folio.lnk'); if ($icono.Checked) { Acceso (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Folio.lnk') }
  $r = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Folio'; [void](New-Item -Path $r -Force)
  $datos = @{ DisplayName = 'Folio'; DisplayVersion = $m.version; Publisher = 'Folio (uso personal)'; DisplayIcon = "$destino\assets\folio2.ico"; InstallLocation = $destino; UninstallString = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$destino\modulos\actualizar\desinstalar.ps1`"" }
  foreach ($d in $datos.Keys) { [void](New-ItemProperty -Path $r -Name $d -Value $datos[$d] -Force) }
  foreach ($d in 'NoModify', 'NoRepair') { [void](New-ItemProperty -Path $r -Name $d -Value 1 -PropertyType DWord -Force) }
  $barra.Value = 1000
}
function Abrir { Start-Process "$destino\node_modules\electron\dist\electron.exe" -ArgumentList "`"$destino`"" -WorkingDirectory $destino }

# ---------- los botones ----------
$si.add_Click({
  if ($script:hecho) { Abrir; $v.Close(); return }
  $script:trabajando = $true; $script:parar = $false; $si.Enabled = $false; $icono.Visible = $false; $barra.Value = 0; $barra.Visible = $true; $dice.ForeColor = $tinta
  try {
    Instalar; $script:hecho = $true; $titulo.Text = 'Listo'; $frase.Text = 'Folio ya está instalado.'; $dice.Text = 'Lo tienes en el menú Inicio' + $(if ($icono.Checked) { ' y en el escritorio' }) + '. Cuando haya una versión nueva, te avisará él mismo.'
    $barra.Visible = $false; $legal.Visible = $false; $si.Text = 'Abrir Folio'; $no.Visible = $false
  } catch {
    $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
    try { Quitar $obra } catch {}
    if (-not $script:parar) {
      $red = $e -is [Net.Http.HttpRequestException] -or $e -is [Net.WebException] -or $e -is [Net.Sockets.SocketException] -or $e -is [Threading.Tasks.TaskCanceledException]
      $dice.Text = if ($red) { 'No se ha podido descargar. Mira si tienes internet y vuelve a intentarlo. No se ha cambiado nada.' } elseif ($_.CategoryInfo.Category -eq 'OperationStopped' -and $_.TargetObject -is [string]) { $_.TargetObject } else { 'Algo ha fallado y no se ha cambiado nada. Vuelve a intentarlo. El detalle está en instalar-folio.log, en la carpeta %TEMP%.' }
      $dice.ForeColor = [Drawing.Color]::FromArgb(170, 45, 35); $si.Text = 'Reintentar'
      [IO.File]::WriteAllText((Join-Path $env:TEMP 'instalar-folio.log'), "$($_ | Out-String)`r`n$($_.ScriptStackTrace)")
    } else { $dice.Text = 'Cancelado. No se ha instalado nada.'; $si.Text = 'Instalar' }
    $barra.Visible = $false; $icono.Visible = $true
  } finally { $script:trabajando = $false; $si.Enabled = $true; $no.Enabled = $true }
})
$no.add_Click({ if ($script:trabajando) { $script:parar = $true } else { $v.Close() } })
$v.add_FormClosing({ if ($script:trabajando) { $_.Cancel = $true; if ($no.Enabled) { $script:parar = $true } } })
$v.add_Shown({
  $v.Activate(); if (-not $env:FOLIO_SOLO) { return }
  Foto 'instalador-1'; $si.PerformClick(); Foto 'instalador-3'
  if ($script:hecho -and $env:FOLIO_SOLO -eq 'abrir') { Abrir }
  $v.Close()
})
[void]$v.ShowDialog()
