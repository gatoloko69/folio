// Temporal: leer papeles escaneados en un Windows de verdad
import fs from 'fs'
import path from 'path'
import os from 'os'
import { createRequire } from 'module'
import crea from '../modulos/buscar/sistema.mjs'
const src = fs.readFileSync('main.js', 'utf8'), leerTexto = new Function('require', 'A', src.slice(src.indexOf('let lector = null'), src.indexOf('const ocr = (a, tell)')) + ';return leerTexto')(createRequire(import.meta.url), (...p) => path.join(process.cwd(), 'assets', ...p))
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'busca-')), C = path.join(T, 'Año docs'), D = path.join(T, 'datos'); fs.mkdirSync(C); fs.copyFileSync('test/datos/scan.pdf', path.join(C, 'papel ñ.pdf'))
const s = { leerTexto, windows: process.platform === 'win32', carpeta: () => { fs.mkdirSync(D, { recursive: true }); return D }, leer: (n, d) => d, guardar() {}, avisar() {}, error: m => new Error(m), electron: { app: { getPath: () => 'C:\\no-hay' } } }, b = crea(s), t = Date.now()
b.poner(C); let e; for (let i = 0; i < 300; i++) { await new Promise(ok => setTimeout(ok, 200)); e = b.estado(); if (!e.marcha && !e.papeles.marcha && e.papeles.leidos) break }
const r = b.buscar({ q: 'fianza' }).docs, l = b.sitios({ ruta: path.join(C, 'papel ñ.pdf'), q: 'fianza' }); console.log('ms', Date.now() - t, JSON.stringify(e.papeles), JSON.stringify(r), JSON.stringify(l))
await b.quitar(C); const q = fs.readdirSync(D); console.log(r.length === 1 && l.length === 1 && !q.length ? 'OK   papel en Windows' : 'FALLA', q); process.exit(r.length === 1 && l.length === 1 && !q.length ? 0 : 1)
