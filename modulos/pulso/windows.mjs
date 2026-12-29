/* Lo que solo se puede preguntar a Windows. Cada pregunta (PREGUNTAS) va separada de cómo se entiende la respuesta: así se prueba con ejemplos.
   Todas las preguntas son de solo lectura. Dentro no hay comillas dobles, porque se pierden al pasar por la orden */
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const RUN = 'Software\\Microsoft\\Windows\\CurrentVersion', DIAG = 'Microsoft-Windows-Diagnostics-Performance/Operational'
export const PREGUNTAS = {
  /* dos fotos de los programas con 3 segundos en medio: la diferencia dice quién trabaja ahora */
  procesos: `# pulso:procesos
$foto={ @(Get-CimInstance Win32_Process | Where-Object ProcessId -ne $PID | ForEach-Object { @{p=$_.ProcessId;n=$_.Name;r=$_.ExecutablePath;c=[double]$_.KernelModeTime+[double]$_.UserModeTime;d=[double]$_.ReadTransferCount+[double]$_.WriteTransferCount;m=[double]$_.WorkingSetSize} }) }
$disco={ @(Get-CimInstance Win32_PerfRawData_PerfDisk_PhysicalDisk | Where-Object Name -ne '_Total' | ForEach-Object { @{n=$_.Name;q=[double]$_.PercentIdleTime;b=[double]$_.PercentIdleTime_Base} }) }
$t=[Diagnostics.Stopwatch]::StartNew();$a=& $foto;$ta=$t.ElapsedMilliseconds;$da=& $disco
Start-Sleep -Seconds 3
$b=& $foto;$tb=$t.ElapsedMilliseconds;$db=& $disco
$priv=@{};Get-CimInstance Win32_PerfRawData_PerfProc_Process | ForEach-Object { $priv[[string]$_.IDProcess]=[double]$_.WorkingSetPrivate }
$nom=@{};foreach($r in ($b | ForEach-Object { $_.r } | Where-Object { $_ } | Sort-Object -Unique)){ $nom[$r]=[Diagnostics.FileVersionInfo]::GetVersionInfo($r).FileDescription }
@{ms=$tb-$ta;antes=@($a);despues=@($b);discoAntes=@($da);discoDespues=@($db);privada=$priv;nombres=$nom} | ConvertTo-Json -Depth 4 -Compress`,

  equipo: `# pulso:equipo
$z=@(Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation | ForEach-Object { @{n=$_.Name;t=[double]$_.HighPrecisionTemperature;k=[double]$_.Temperature;l=[double]$_.PercentPassiveLimit} })
$d=@(Get-CimInstance -Namespace root/Microsoft/Windows/Storage -ClassName MSFT_PhysicalDisk | ForEach-Object { @{n=$_.CimInstanceProperties['FriendlyName'].Value;s=[int]$_.CimInstanceProperties['HealthStatus'].Value;m=[int]$_.CimInstanceProperties['MediaType'].Value} })
$g='';$smi=Join-Path $env:SystemRoot 'System32\\nvidia-smi.exe';if(Test-Path -LiteralPath $smi){ $g=[string](& $smi --query-gpu=name,temperature.gpu --format=csv,noheader,nounits | Select-Object -First 1) }
@{zonas=$z;discos=$d;grafica=$g} | ConvertTo-Json -Depth 4 -Compress`,

  arranque: `# pulso:arranque
$o=New-Object Collections.ArrayList;$c34=[string][char]34
function Exe($c){ $c=[Environment]::ExpandEnvironmentVariables($c).Trim();if($c.StartsWith($c34)){ return $c.Substring(1).Split($c34)[0] };if($c -match '^(.+?\\.exe)'){ return $matches[1] };return $c }
function Pon($n,$c,$b){ $e=Exe $c;$d='';if($e -and (Test-Path -LiteralPath $e)){ $d=[Diagnostics.FileVersionInfo]::GetVersionInfo($e).FileDescription };[void]$o.Add(@{nombre=$n;exe=$e;orden=$c;que=$d;b=$b}) }
function Byte1($k,$n){ if($k){ $v=$k.GetValue($n);if($v){ return [int]$v[0] } };return 2 }
$ap='${RUN}\\Explorer\\StartupApproved\\'
foreach($p in @(@('HKCU:\\${RUN}\\Run','HKCU:\\','Run'),@('HKLM:\\${RUN}\\Run','HKLM:\\','Run'),@('HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run','HKLM:\\','Run32'))){
  $k=Get-Item -LiteralPath $p[0];if(-not $k){ continue };$a=Get-Item -LiteralPath ($p[1]+$ap+$p[2])
  foreach($n in $k.GetValueNames()){ if($n){ Pon $n ([string]$k.GetValue($n)) (Byte1 $a $n) } }
}
$ws=New-Object -ComObject WScript.Shell
foreach($p in @(@('Startup','HKCU:\\'),@('CommonStartup','HKLM:\\'))){
  $a=Get-Item -LiteralPath ($p[1]+$ap+'StartupFolder')
  foreach($f in @(Get-ChildItem -LiteralPath ([Environment]::GetFolderPath($p[0])) -File | Where-Object Name -ne 'desktop.ini')){ $c=$f.FullName;if($f.Extension -eq '.lnk'){ $c=$ws.CreateShortcut($f.FullName).TargetPath };Pon $f.BaseName ($c34+$c+$c34) (Byte1 $a $f.Name) }
}
$t=@(foreach($f in @(Get-ChildItem -LiteralPath 'HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\SystemAppData')){ foreach($k in @(Get-ChildItem -LiteralPath $f.PSPath)){ $s=$k.GetValue('State');if($s -is [int]){ @{paquete=$f.PSChildName;s=[int]$s} } } })
@{programas=@($o);tienda=$t} | ConvertTo-Json -Depth 4 -Compress`,

  /* el registro donde Windows apunta lo que va lento al encender. Con PULSO_RUTA se lee de una copia */
  lentos: `# pulso:lentos
$f=@{Id=100,101};if($env:PULSO_RUTA){ $f.Path=$env:PULSO_RUTA }else{ $f.LogName='${DIAG}' }
try{ if(-not $env:PULSO_RUTA){ $null=Get-WinEvent -LogName $f.LogName -MaxEvents 1 -ErrorAction Stop };$e=@(Get-WinEvent -FilterHashtable $f -MaxEvents 200 -ErrorAction Stop | ForEach-Object { @{id=$_.Id;f=$_.TimeCreated.ToString('s');x=$_.ToXml()} });@{estado='bien';eventos=$e} | ConvertTo-Json -Depth 4 -Compress }
catch{ $s='denegado';if($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound*'){ $s='nada' };@{estado=$s;eventos=@()} | ConvertTo-Json -Compress }`,

  /* pide permiso con la ventana de Windows y copia ese registro. No cambia nada más */
  permiso: `# pulso:permiso
try{ $q=[string][char]34;Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\\wevtutil.exe') -ArgumentList ('epl ${DIAG} '+$q+$env:PULSO_RUTA+$q+' /ow:true') -Verb RunAs -WindowStyle Hidden -Wait -ErrorAction Stop;'si' }catch{ 'no' }`,

  drivers: `# pulso:drivers
$d=@(Get-CimInstance Win32_PnPSignedDriver | Where-Object { $_.DeviceName -and $_.DriverVersion } | ForEach-Object { $f='';if($_.DriverDate){ $f=$_.DriverDate.ToString('s').Substring(0,10) };@{i=$_.DeviceID;n=$_.DeviceName;v=$_.DriverVersion;f=$f;p=$_.DriverProviderName;c=$_.DeviceClass} })
$m=@(Get-CimInstance Win32_PnPEntity | Where-Object { $_.ConfigManagerErrorCode -gt 0 } | ForEach-Object { @{n=$_.Name;c=[int]$_.ConfigManagerErrorCode} })
@{drivers=$d;mal=$m} | ConvertTo-Json -Depth 4 -Compress`,

  cambios: `# pulso:cambios
$lee={ param($p,$i,$n) @(Get-WinEvent -FilterHashtable @{LogName='System';ProviderName=$p;Id=$i} -MaxEvents $n | ForEach-Object { @{f=$_.TimeCreated.ToString('s');x=$_.ToXml()} }) }
@{windows=@(& $lee 'Microsoft-Windows-WindowsUpdateClient' 19 400);instalados=@(& $lee 'Microsoft-Windows-UserPnp' 20001 200);apagones=@(& $lee 'Microsoft-Windows-Kernel-Power' 41 40)} | ConvertTo-Json -Depth 4 -Compress`,

  /* memoria puesta, huecos y modo de energía */
  piezas: `# pulso:piezas
$m=@(Get-CimInstance Win32_PhysicalMemory | ForEach-Object { @{b=[double]$_.Capacity;t=[int]$_.SMBIOSMemoryType} })
$h=0;Get-CimInstance Win32_PhysicalMemoryArray | ForEach-Object { $h+=[int]$_.MemoryDevices }
$k=Get-ItemProperty -LiteralPath 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Power\\User\\PowerSchemes'
@{memoria=$m;huecos=$h;plan=[string]$k.ActivePowerScheme;modo=[string]$k.ActiveOverlayAcPowerScheme} | ConvertTo-Json -Depth 4 -Compress`,

  /* archivos de Windows en la raíz, que a Folio no le deja medir */
  raiz: `# pulso:raiz
@{archivos=@(Get-ChildItem -LiteralPath $env:PULSO_RUTA -Force -File | ForEach-Object { @{n=$_.Name;b=[double]$_.Length} })} | ConvertTo-Json -Depth 3 -Compress`
}

/** Pregunta a Windows. Si algo falla o tarda demasiado, la respuesta es '' y la pantalla lo cuenta como «no lo sé» */
export const preguntar = (cual, { signal, ruta, espera = 60000 } = {}) => new Promise(ok => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `$ErrorActionPreference='SilentlyContinue';$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8\n` + PREGUNTAS[cual]],
  { timeout: espera, windowsHide: true, maxBuffer: 6e7, signal, env: { ...process.env, PULSO_RUTA: ruta || '' } }, (e, out) => ok(e && !out ? '' : out)))
const leer = t => { try { return JSON.parse(String(t).replace(/^\uFEFF/, '').trim()) || {} } catch { return {} } }
const lista = v => (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean)
const suelta = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const dato = (x, n) => { const m = new RegExp(`<Data Name=['"]${n}['"]>([^<]*)</Data>|<${n}>([^<]*)</${n}>`).exec(x || ''); return m ? suelta(m[1] ?? m[2]) : '' }
const archivo = r => String(r || '').split(/[\\/]/).pop()

/* ---------- programas en marcha ---------- */
const CONOCIDOS = { 'svchost.exe': 'Servicios de Windows', 'msmpeng.exe': 'Antivirus de Windows', system: 'Windows', registry: 'Windows', 'memory compression': 'Windows', 'secure system': 'Windows', 'csrss.exe': 'Windows', 'lsass.exe': 'Windows', 'services.exe': 'Windows', 'wininit.exe': 'Windows', 'winlogon.exe': 'Windows', 'smss.exe': 'Windows', 'fontdrvhost.exe': 'Windows', 'dwm.exe': 'Escritorio de Windows', 'explorer.exe': 'Explorador de Windows', 'searchindexer.exe': 'Buscador de Windows', 'searchhost.exe': 'Buscador de Windows', 'tiworker.exe': 'Actualizaciones de Windows', 'trustedinstaller.exe': 'Actualizaciones de Windows', 'msedgewebview2.exe': 'Páginas web dentro de otros programas', 'wmiprvse.exe': 'Consultas de Windows' }
const INTERNOS = new Set(Object.values(CONOCIDOS))
export const nombrar = (exe, ruta, que, propio) => propio && ruta && ruta.toLowerCase() === propio.toLowerCase() ? 'Folio' : CONOCIDOS[String(exe).toLowerCase()] || (que && que.trim().length > 1 && que.trim().length < 60 ? que.trim() : String(exe).replace(/\.exe$/i, ''))
/** Junta los procesos por programa. cpu y disco son lo gastado entre las dos fotos */
export function entenderProcesos(texto, { nucleos = 1, propio = '' } = {}) {
  const v = leer(texto), antes = new Map(lista(v.antes).map(p => [p.p, p])), des = lista(v.despues); if (!des.length || !(v.ms > 0)) return null
  const total = v.ms * 1e4 * nucleos, m = new Map(); let ocioso = null, suma = 0
  for (const p of des) {
    const a = antes.get(p.p), igual = a && a.n === p.n, dc = igual ? Math.max(0, p.c - a.c) : 0
    if (p.p === 0) { ocioso = dc; continue }
    suma += dc; const nombre = nombrar(p.n, p.r, v.nombres?.[p.r], propio), x = m.get(nombre) || { nombre, de: INTERNOS.has(nombre), rutas: [], n: 0, mem: 0, cpu: 0, disco: 0 }
    x.n++; x.mem += v.privada?.[p.p] ?? p.m; x.cpu += dc / total * 100; x.disco += igual ? Math.max(0, p.d - a.d) / v.ms * 1000 : 0; if (p.r && !x.rutas.includes(p.r)) x.rutas.push(p.r); m.set(nombre, x)
  }
  const d0 = new Map(lista(v.discoAntes).map(d => [d.n, d])), disco = lista(v.discoDespues).map(d => { const a = d0.get(d.n), b = a && d.b - a.b; return b > 0 ? 100 - (d.q - a.q) / b * 100 : 0 })
  const pc = x => Math.min(100, Math.max(0, x))
  return { cpu: pc(ocioso === null ? suma / total * 100 : 100 - ocioso / total * 100), disco: disco.length ? pc(Math.max(...disco)) : null, programas: [...m.values()].sort((a, b) => b.mem - a.mem) }
}

/* ---------- el equipo ---------- */
/** Las zonas térmicas vienen en décimas de Kelvin. Muchos portátiles no las rellenan bien: lo imposible se descarta */
export function entenderEquipo(texto) {
  const v = leer(texto), zonas = lista(v.zonas).map(z => ({ grados: (z.t > 0 ? z.t / 10 : z.k) - 273.15, limite: z.l })).filter(z => z.grados > 15 && z.grados < 115)
  const g = /^(.+),\s*(\d+)\s*$/.exec(String(v.grafica || '').trim())
  return { grados: zonas.length ? Math.round(Math.max(...zonas.map(z => z.grados))) : null, frenado: zonas.some(z => z.limite > 0 && z.limite < 100), grafica: g ? { nombre: g[1].trim(), grados: +g[2] } : null,
    discos: lista(v.discos).filter(d => d.n).map(d => ({ nombre: d.n, mal: d.s === 1 || d.s === 2, grave: d.s === 2, mecanico: d.m === 3 })) }
}
export function entenderBateria(xml) {
  const b = /<Battery>[\s\S]*?<\/Battery>|<Battery\s[\s\S]*?<\/Battery>/.exec(xml || '')?.[0]; if (!b) return null
  const n = k => Number(new RegExp(`<${k}>\\s*(\\d+)`).exec(b)?.[1] || 0), de = n('DesignCapacity'), ahora = n('FullChargeCapacity')
  const fabrica = new Set([...xml.matchAll(/<HistoryEntry\b[\s\S]*?(?:\/>|<\/HistoryEntry>)/g)].map(m => /DesignCapacity(?:=['"]|>)\s*(\d+)/.exec(m[0])?.[1]).filter(x => x > 0))
  if (fabrica.size > 2) return null // la capacidad de fábrica no cambia: si cambia, el portátil se la inventa y la salud saldría siempre perfecta
  return de > 0 && ahora > 0 ? { salud: Math.min(100, Math.round(ahora / de * 100)), ciclos: n('CycleCount') } : null
}
export const bateria = (carpeta, signal) => new Promise(ok => {
  const f = path.join(carpeta, `bateria-${process.pid}-${Date.now()}.xml`)
  execFile('powercfg.exe', ['/batteryreport', '/xml', '/output', f], { timeout: 30000, windowsHide: true, signal }, () => {
    let t = ''; try { const b = fs.readFileSync(f); t = b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le') : b.toString('utf8') } catch {}
    fs.rmSync(f, { force: true }); ok(entenderBateria(t))
  })
})

/* ---------- lo que se abre al encender ---------- */
const limpio = p => (/_[0-9a-f]{8,}|^electron\.app|^\{/i.test(p.nombre) || p.nombre.length > 40) && p.que ? p.que : p.nombre.replace(/^electron\.app\./i, '').replace(/_[0-9a-f]{8,}.*$/i, '')
export function entenderArranque(texto) {
  const v = leer(texto); if (!v.programas && !v.tienda) return null
  const l = lista(v.programas).map(p => ({ nombre: limpio({ nombre: String(p.nombre), que: p.que || '' }), exe: p.exe || '', activo: Number(p.b) % 2 === 0, lanza: /--processStart\s+"?([^\s"]+)/i.exec(p.orden || '')?.[1] || '' }))
  const t = new Map(); for (const p of lista(v.tienda)) { const base = String(p.paquete).replace(/_[^_]*$/, ''), x = t.get(base) || { nombre: base.split('.').pop().replace(/([a-z])([A-Z])/g, '$1 $2'), exe: '', paquete: base, activo: false, lanza: '' }; x.activo ||= p.s === 2 || p.s === 4; t.set(base, x) }
  return [...l, ...t.values()].filter((p, i, a) => a.findIndex(q => q.nombre === p.nombre && q.exe === p.exe) === i)
}
/** Lo que gasta ahora cada programa de los que se abren solos. null: no está abierto */
export function gasto(p, programas) {
  const dir = p.exe.replace(/[\\/][^\\/]*$/, '').toLowerCase()
  const es = r => { const x = r.toLowerCase(); return p.paquete ? x.includes(`\\windowsapps\\${p.paquete.toLowerCase()}_`) : x === p.exe.toLowerCase() || (!!p.lanza && x.startsWith(dir + '\\') && archivo(x) === p.lanza.toLowerCase()) }
  const g = (programas || []).find(x => x.rutas.some(es)); return g ? g.mem : null
}
export function entenderLentos(texto) {
  const v = leer(texto); if (!v.estado) return { estado: 'nada', arranques: [], programas: [] }
  const ev = lista(v.eventos), ar = ev.filter(e => e.id === 100).map(e => ({ fecha: e.f, seg: Number(dato(e.x, 'BootTime')) / 1000 })).filter(a => a.seg > 0).sort((a, b) => b.fecha.localeCompare(a.fecha)), m = new Map()
  for (const e of ev.filter(e => e.id === 101)) { const ruta = dato(e.x, 'Path'), exe = archivo(ruta) || dato(e.x, 'Name'), k = exe.toLowerCase(), x = m.get(k) || { exe, ruta, nombre: nombrar(exe, '', dato(e.x, 'FriendlyName')), windows: /[\\/]windows[\\/]/i.test(ruta) || /microsoft/i.test(dato(e.x, 'CompanyName')) && /windowsapps|system/i.test(ruta), veces: 0, suma: 0, ultima: '' }; x.veces++; x.suma += Number(dato(e.x, 'TotalTime')) / 1000 || 0; if (e.f > x.ultima) x.ultima = e.f; m.set(k, x) }
  return { estado: v.estado, arranques: ar.slice(0, 60), programas: [...m.values()].map(({ suma, ...x }) => ({ ...x, seg: suma / x.veces })).filter(x => x.seg > 0).sort((a, b) => b.seg * b.veces - a.seg * a.veces) }
}

/* ---------- drivers ---------- */
const CLASES = { DISPLAY: 'Gráfica', NET: 'Red', MEDIA: 'Sonido', BLUETOOTH: 'Bluetooth', FIRMWARE: 'BIOS', CAMERA: 'Cámara', IMAGE: 'Cámara', HIDCLASS: 'Teclado y ratón', MOUSE: 'Teclado y ratón', KEYBOARD: 'Teclado y ratón', PRINTER: 'Impresora', SCSIADAPTER: 'Disco', HDC: 'Disco', USB: 'USB', BIOMETRIC: 'Huella', MONITOR: 'Pantalla' }
const AVERIAS = { 1: 'Le falta la configuración.', 10: 'No ha podido arrancar.', 14: 'Necesita que reinicies.', 28: 'No tiene driver instalado.', 31: 'Windows no consigue cargar su driver.', 39: 'Su driver falta o está dañado.', 43: 'Se ha parado porque daba fallos.', 52: 'Windows no se fía de su driver.' }
export function entenderDrivers(texto) {
  const v = leer(texto), l = lista(v.drivers); if (!l.length) return null
  return { drivers: l.filter(d => !/^microsoft/i.test(d.p || '')).map(d => ({ id: d.i, nombre: d.n, version: d.v, fecha: d.f || '', marca: d.p || '', clase: CLASES[String(d.c).toUpperCase()] || 'Otros' })),
    mal: lista(v.mal).filter(m => ![22, 24, 45].includes(m.c)).map(m => ({ nombre: m.n || 'Aparato desconocido', motivo: AVERIAS[m.c] || `Windows dice que tiene un problema (código ${m.c}).` })) }
}
/** Lo que ha cambiado entre dos miradas. Lo que no estaba no cuenta: puede ser un USB recién enchufado */
export function compararDrivers(antes, ahora) {
  const a = new Map(antes.map(d => [d.id, d])), v = new Map()
  for (const d of ahora) { const x = a.get(d.id); if (x && x.version !== d.version) v.set(`${d.nombre}|${d.version}`, { nombre: d.nombre, clase: d.clase, de: x.version, a: d.version }) }
  return [...v.values()]
}
export function entenderCambios(texto, drivers = []) {
  const v = leer(texto), r = [], porId = new Map(drivers.map(d => [d.id.toLowerCase(), d]))
  for (const e of lista(v.windows)) {
    const t = dato(e.x, 'updateTitle').trim(); if (!t || /KB2267602|KB4052623|defender|inteligencia de seguridad|security intelligence/i.test(t)) continue
    const app = /^[0-9A-Z]{12}-/.test(t); if (app) continue // aplicaciones de la tienda
    r.push({ fecha: e.f, tipo: /driver|controlador|firmware/i.test(t) || / - [\d./]+( .*)?$/.test(t) && !/KB\d+/.test(t) ? 'driver' : 'windows', texto: t })
  }
  for (const e of lista(v.instalados)) {
    if (!/^(0x0+|0)$/.test(dato(e.x, 'InstallStatus') || '0x0') || /^microsoft/i.test(dato(e.x, 'DriverProvider'))) continue
    const d = porId.get(dato(e.x, 'DeviceInstanceID').toLowerCase()), n = d?.nombre || dato(e.x, 'DriverName') || dato(e.x, 'DriverDescription'), ver = dato(e.x, 'DriverVersion'); if (n) r.push({ fecha: e.f, tipo: 'driver', texto: n, detalle: ver && `Versión ${ver}` })
  }
  for (const e of lista(v.apagones)) r.push({ fecha: e.f, tipo: 'apagon', texto: Number(dato(e.x, 'BugcheckCode')) ? 'Pantallazo azul' : 'Se apagó de golpe' })
  const visto = new Set(); return r.sort((a, b) => b.fecha.localeCompare(a.fecha)).filter(x => { const k = x.fecha.slice(0, 10) + x.tipo + x.texto + (x.detalle || '') + (x.tipo === 'apagon' ? x.fecha : ''); return !visto.has(k) && visto.add(k) })
}
export const entenderRaiz = texto => lista(leer(texto).archivos).filter(a => a.b > 0).map(a => ({ n: a.n, b: a.b }))
