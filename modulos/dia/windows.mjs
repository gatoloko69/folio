// Solo en Windows (lo lanza GitHub, .github/workflows/probar-dia.yml): los avisos con Folio cerrado, con la tarea programada de verdad
import { _electron } from 'playwright-core'
import exe from 'electron'
import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import * as L from './logica.js'
import { TAREA } from './tarea.mjs'
const FOTOS = 'C:\\fotos', DATOS = path.join(process.env.APPDATA, JSON.parse(fs.readFileSync('package.json', 'utf8')).productName || 'folio'); fs.mkdirSync(FOTOS, { recursive: true }); let mal = 0
const W = ms => new Promise(r => setTimeout(r, ms)), ps = (c, env = {}) => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;' + c], { encoding: 'utf8', env: { ...process.env, ...env } }).trim()
const foto = n => { try { ps('Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$s=[Windows.Forms.Screen]::PrimaryScreen.Bounds;$b=New-Object Drawing.Bitmap($s.Width,$s.Height);[Drawing.Graphics]::FromImage($b).CopyFromScreen(0,0,0,0,$b.Size);$b.Save($env:SALE)', { SALE: `${FOTOS}\\${n}.png` }) } catch (e) { console.log('sin foto', e.message.slice(0, 200)) } }
const paso = async (n, fn) => { try { console.log('OK  ', n, JSON.stringify(await fn()) ?? '') } catch (e) { mal++; console.log('FALLA', n, e.message.split('\n').slice(0, 6).join(' ')); foto('fallo-' + mal) } }, igual = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + ' no es ' + JSON.stringify(b)); return a }
const hasta = async (fn, s, que) => { let e = ''; for (let i = 0; i < s; i++) { try { e = ''; const r = await fn(); if (r) return r } catch (x) { e = x.message.slice(0, 300) } await W(1000) } throw new Error(que + (e && ': ' + e)) }
const tarea = () => { const t = ps(`$t=Get-ScheduledTask -TaskName '${TAREA}' -EA SilentlyContinue; if($t){ @{horas=@($t.Triggers|%{([datetime]$_.StartBoundary).ToString('yyyy-MM-ddTHH:mm')});que=$t.Actions[0].Arguments;pila=$t.Settings.DisallowStartIfOnBatteries;nivel=[string]$t.Principal.RunLevel}|ConvertTo-Json -Compress }; exit 0`); return t ? JSON.parse(t) : null }
const min = n => new Date(Date.now() + n * 6e4), hora = d => `${L.diaDe(d)}T${L.horaDe(d)}`, ventanas = () => +ps("@(Get-Process electron -EA 0 | ? { $_.MainWindowTitle -like '*Avisos de Folio*' }).Count"), procesos = () => +ps('@(Get-Process electron -EA 0).Count')
let app, w, D; const env = { ...process.env }; delete env.FOLIO_DATA
const abre = async () => { app = await _electron.launch({ executablePath: exe, args: ['.'], env, timeout: 60000 }); w = await app.firstWindow(); w.setDefaultTimeout(20000); await w.locator('.cds').waitFor(); await w.locator('.cd', { hasText: 'Mi día' }).locator('.cab').click(); await w.locator('.mod-dia .apu').waitFor() }
const cierra = async () => { await app.close(); await hasta(() => !procesos(), 20, 'Folio no se cierra') }, pulsa = async () => { await w.locator('#modes .rb', { hasText: 'Ajustes' }).click(); await w.locator('.dia-ficha .chk', { hasText: 'Folio cerrado' }).locator('input').click(); await w.locator('.dlg .btn', { hasText: 'Guardar' }).click() }

await abre(); const cita = min(3), CUANDO = hora(cita)
await paso('se activa desde Ajustes y crea la tarea', async () => {
  D = await app.evaluate(({ app }) => app.getPath('userData')) + '\\modulos\\dia'; await w.evaluate(async ([d, h]) => { const x = await folio.call('modulo', 'dia', 'datos'), y = x.r || x; y.datos.cosas.push({ id: 'uno', t: 'Reunión con Íñigo', g: 'trabajo', d, h, a: 0, hecho: [] }); await folio.call('modulo', 'dia', 'guardar', { rev: y.datos.rev, datos: y.datos }) }, CUANDO.split('T'))
  await w.locator('.tab, #tabs button', { hasText: 'Mi día' }).first().click().catch(() => {}); await pulsa(); const t = await hasta(tarea, 60, 'no hay tarea'); igual(t.horas, [CUANDO]); igual([t.pila, t.nivel], [false, 'Limited']); return t.que
})
await paso('un cambio hecho justo antes de cerrar también llega a Windows', async () => { const d = hora(min(60 * 24)); await w.evaluate(async ([d, h]) => { const x = await folio.call('modulo', 'dia', 'datos'), y = x.r || x; y.datos.cosas.push({ id: 'dos', t: 'Otra', g: 'personal', d, h, a: 0, hecho: [] }); await folio.call('modulo', 'dia', 'guardar', { rev: y.datos.rev, datos: y.datos }) }, d.split('T')); await cierra(); return hasta(() => { const t = tarea(); return t.horas.includes(d) && t.horas }, 40, 'la tarea no se ha puesto al día') })
await paso('con Folio cerrado, Windows abre el aviso a su hora', async () => { igual(procesos(), 0); await hasta(ventanas, Math.ceil((cita - Date.now()) / 1000) + 90, 'no sale el aviso'); const tarde = Math.round((Date.now() - new Date(CUANDO + ':00')) / 1000); await W(2500); foto('aviso'); return `${tarde} s después de la hora` })
await paso('ese aviso queda como visto y no se repite', () => { ps("Get-Process electron -EA 0 | Stop-Process -Force; exit 0"); return igual(Object.keys(JSON.parse(fs.readFileSync(D + '\\vistos.json', 'utf8'))).length, 1) }); await W(2000)
await paso('se quita desde Ajustes y la tarea desaparece', async () => { await abre(); await pulsa(); await hasta(() => tarea() === null, 60, 'la tarea sigue'); igual(ps("@(Get-ScheduledTask | ? TaskName -like 'Folio*').Count"), '0'); await app.close(); return 'quitada' })
process.exit(mal ? 1 : 0)
