# Quita Folio. Lo llama Windows desde Configuración, Aplicaciones. FOLIO_SOLO: no pregunta (pruebas)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$carpeta = Split-Path (Split-Path $PSScriptRoot); $solo = !!$env:FOLIO_SOLO
function Dice($t, $b = 'OK', $i = 'Information') { if ($solo) { 'Yes' } else { [Windows.Forms.MessageBox]::Show($t, 'Folio', $b, $i) } }
# solo la que puso el instalador: nunca una carpeta cualquiera
if (-not (Test-Path -LiteralPath "$carpeta\instalado.json") -or (Split-Path $carpeta -Leaf) -ne 'Folio') { [void](Dice 'Esta copia de Folio no la puso el instalador. Para quitarla, borra su carpeta.'); exit }
if ((Dice "¿Quitar Folio de este ordenador?`n`nTus documentos y tus ajustes no se borran." 'YesNo' 'Question') -ne 'Yes') { exit }
function Suyo { @(Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($carpeta + '\', 'OrdinalIgnoreCase') }).Count -gt 0 }
if (Suyo) { [void](Dice 'Folio está abierto. Guarda lo que tengas, ciérralo y vuelve a intentarlo.' 'OK' 'Warning'); exit 1 }
$menu = [Environment]::GetFolderPath('Programs'); $sh = New-Object -ComObject WScript.Shell
$l = @("$menu\Folio.lnk", "$menu\Folio - Capturar pantalla.lnk", "$([Environment]::GetFolderPath('Desktop'))\Folio.lnk") + @(Get-ChildItem -LiteralPath ([Environment]::GetFolderPath('SendTo')) -Filter 'Folio - *.lnk' | ForEach-Object FullName)
foreach ($f in $l) { if ((Test-Path -LiteralPath $f) -and $sh.CreateShortcut($f).TargetPath.StartsWith($carpeta + '\', 'OrdinalIgnoreCase')) { Remove-Item -LiteralPath $f -Force } }
Set-Location $env:TEMP
try { Remove-Item -LiteralPath $carpeta -Recurse -Force } catch { [void](Dice 'No se ha podido borrar todo. Reinicia el ordenador y vuelve a intentarlo.' 'OK' 'Warning'); exit 1 }
Remove-Item -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Folio' -Recurse -Force -ErrorAction SilentlyContinue
[void](Dice 'Folio se ha quitado.')
