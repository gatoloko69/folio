/* Prueba Pulso en un Windows de verdad, sin ventana: node modulos/pulso/diagnostico.mjs [--disco]
   Solo lee. No enseña rutas, ni nombres de programas o archivos: solo si contesta, cuánto tarda y cuántas cosas trae.
   Con --ver sale también la respuesta entendida, para mirarla en el propio equipo */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import * as w from './windows.mjs'
import { medir, culpables, medirSitios, instaladores } from './barrido.mjs'
import { entenderPiezas } from './mejoras.mjs'
const ver = process.argv.includes('--ver'), raiz = (process.env.SystemDrive || 'C:') + '\\', gb = b => +(b / 2 ** 30).toFixed(1)
const prueba = async (n, fn) => { const t = Date.now(); try { const [r, todo] = await fn(); console.log(n, JSON.stringify(r), `${((Date.now() - t) / 1000).toFixed(1)} s`); if (ver) console.log(JSON.stringify(todo, null, 1)) } catch (e) { console.log(n, 'FALLA', e.message) } }
const pide = async (n, o) => { const t = await w.preguntar(n, { espera: 180000, ...o }); if (!t.trim()) console.log(n, 'SIN RESPUESTA'); return t }
let uso, dr
await prueba('procesos', async () => { uso = w.entenderProcesos(await pide('procesos'), { nucleos: os.cpus().length }); const p = uso.programas; return [{ cpu: Math.round(uso.cpu), disco: uso.disco && Math.round(uso.disco), programas: p.length, conRuta: p.filter(x => x.rutas.length).length, memoriaGB: gb(p.reduce((a, x) => a + x.mem, 0)), usadaGB: gb(os.totalmem() - os.freemem()), totalGB: gb(os.totalmem()) }, p.slice(0, 15)] })
await prueba('equipo', async () => { const t = await pide('equipo'), e = w.entenderEquipo(t); return [{ grados: e.grados, frenado: e.frenado, grafica: e.grafica?.grados ?? null, discos: e.discos.length, mal: e.discos.filter(d => d.mal).length, zonas: JSON.parse(t.replace(/^\uFEFF/, '')).zonas }, e] })
await prueba('bateria', async () => { const b = await w.bateria(os.tmpdir()); return [b, b] })
await prueba('arranque', async () => { const l = w.entenderArranque(await pide('arranque')); return [{ total: l.length, activos: l.filter(p => p.activo).length, tienda: l.filter(p => p.paquete).length, abiertos: l.filter(p => w.gasto(p, uso?.programas)).length }, l] })
await prueba('lentos', async () => { const v = w.entenderLentos(await pide('lentos')); return [{ estado: v.estado, arranques: v.arranques.length, programas: v.programas.length }, v] })
await prueba('drivers', async () => { dr = w.entenderDrivers(await pide('drivers')); return [{ total: dr.drivers.length, conFecha: dr.drivers.filter(d => d.fecha).length, otros: dr.drivers.filter(d => d.clase === 'Otros').length, averias: dr.mal.length }, dr] })
await prueba('cambios', async () => { const c = w.entenderCambios(await pide('cambios'), dr?.drivers); return [c.reduce((a, x) => ({ ...a, [x.tipo]: (a[x.tipo] || 0) + 1 }), {}), c.slice(0, 40)] })
await prueba('piezas', async () => { const p = entenderPiezas(await pide('piezas')); return [p, p] })
await prueba('raiz', async () => { const l = w.entenderRaiz(await pide('raiz', { ruta: raiz })); return [l.filter(a => /\.sys$/i.test(a.n)).map(a => [a.n, gb(a.b)]), l] })
await prueba('sitios', async () => { const s = medirSitios({ papelera: raiz + '$Recycle.Bin', temp: os.tmpdir(), anterior: raiz + 'Windows.old' }), i = instaladores(path.join(os.homedir(), 'Downloads')); return [{ ...Object.fromEntries(Object.entries(s).map(([k, b]) => [k, gb(b)])), instaladores: i.n }, i] })
/* el módulo entero, con sus frases y consejos, sobre una carpeta temporal que se borra */
await prueba('modulo', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulso-')), f = n => path.join(dir, n + '.json'), s = { windows: true, carpeta: () => dir, leer: (n, d = null) => { try { return JSON.parse(fs.readFileSync(f(n), 'utf8')) } catch { return d } }, guardar: (n, v) => fs.writeFileSync(f(n), JSON.stringify(v)), avisar: () => {}, error: m => new Error(m), electron: { app: { getPath: () => path.join(os.homedir(), 'Downloads') } } }
  const m = (await import('./sistema.mjs')).default(s)
  try {
    await m.hoy(); const a = await m.arranque(), g = await m.drivers(), k = await m.mejoras(), h = await m.contar(), corto = l => l.map(x => x.id.split(':')[0])
    return [{ frases: corto(h.frases), mejoras: k.lista.map(x => [x.id.split(':')[0], x.dice]), permiso: a.permiso, diario: g.diario.length, aviso: m.aviso() }, { h, k }]
  } finally { m.soltar(); fs.rmSync(dir, { recursive: true, force: true }) }
})
if (process.argv.includes('--disco')) await prueba('disco', async () => { const r = medir(raiz), x = fs.statfsSync(raiz); return [{ archivos: r.archivos, medidoGB: gb(r.bytes), usadoGB: gb((x.blocks - x.bfree) * x.bsize), cerradas: r.cerradas, nubeGB: gb(r.nube) }, culpables(r.arbol, { casa: os.homedir() })] })
