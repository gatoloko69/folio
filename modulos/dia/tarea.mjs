/* Los avisos con Folio cerrado: una sola tarea programada de Windows, «Folio - Avisos de Mi día», que abre Folio en pequeño a la hora justa.
   Al hacer el guion solo se usan fechas y la ruta de Folio: nunca lo que ha escrito el usuario */
import path from 'node:path'
import { spawn, execFile } from 'node:child_process'
export const TAREA = 'Folio - Avisos de Mi dia'
const comilla = t => "'" + String(t).replace(/['‘’‚‛]/g, "''") + "'", p2 = n => String(n).padStart(2, '0')
const cuando = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:00` }
export const guion = (momentos, exe, programa) => {
  const l = [...new Set(momentos.map(cuando))].slice(0, 40); if (!l.length) return quitar()
  return `$ErrorActionPreference='Stop'
$c=@(${l.map(comilla).join(',')}) | ForEach-Object { New-ScheduledTaskTrigger -Once -At ([datetime]::ParseExact($_,'yyyy-MM-ddTHH:mm:ss',[Globalization.CultureInfo]::InvariantCulture)) }
$q=[string][char]34
$a=New-ScheduledTaskAction -Execute ${comilla(exe)} -Argument ($q+${comilla(programa)}+$q+' --folio=dia:avisar')
$s=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances Parallel -ExecutionTimeLimit ([TimeSpan]::Zero)
$u=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$p=New-ScheduledTaskPrincipal -UserId $u -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName ${comilla(TAREA)} -Description 'Enseña los avisos de Mi dia, de Folio. Se quita desde Folio, en Mi dia, Ajustes.' -Trigger $c -Action $a -Settings $s -Principal $p -Force | Out-Null
'bien'`
}
export const quitar = () => `$ErrorActionPreference='Stop'
if(Get-ScheduledTask -TaskName ${comilla(TAREA)} -ErrorAction SilentlyContinue){ Unregister-ScheduledTask -TaskName ${comilla(TAREA)} -Confirm:$false }
'bien'`
const PS = () => process.env.FOLIO_TAREAS || path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') // FOLIO_TAREAS: uno de mentira, para las pruebas
const args = g => ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(g, 'utf16le').toString('base64')]
export const lanza = g => new Promise((ok, no) => execFile(PS(), args(g), { windowsHide: true, timeout: 60000 }, (e, o) => e || !/bien/.test(o) ? no(e || new Error('sin respuesta')) : ok()))
/** Al cerrar Folio no se puede esperar: se deja en marcha. En Windows va con «start», porque PowerShell no arranca suelto si no tiene consola */
export const suelta = g => { try {
  const o = { detached: true, stdio: 'ignore', windowsHide: true }
  const p = process.env.FOLIO_TAREAS ? spawn(PS(), args(g), o) : spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '"start "Folio" /min powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand %FOLIO_GUION%"'], { ...o, windowsVerbatimArguments: true, env: { ...process.env, FOLIO_GUION: args(g).at(-1) } })
  p.on('error', () => {}).unref()
} catch {} }
