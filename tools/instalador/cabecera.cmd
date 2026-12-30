@echo off
rem Instalador de Folio. Se puede leer entero: descarga Folio y sus componentes y los deja en tu carpeta de programas.
set "FOLIO_CMD=%~f0"
start "Folio" /min powershell.exe -NoProfile -STA -WindowStyle Hidden -Command "$t=[IO.File]::ReadAllText($env:FOLIO_CMD,[Text.Encoding]::UTF8); & ([scriptblock]::Create($t.Substring($t.IndexOf('#'+'FOLIO'))))"
exit /b
#FOLIO
