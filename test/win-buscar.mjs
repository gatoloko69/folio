// Temporal: la parte que lee, en un Windows de verdad
import fs from 'fs'
import path from 'path'
import os from 'os'
import JSZip from 'jszip'
import crea from '../modulos/buscar/sistema.mjs'
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'busca-')), C = path.join(T, 'Año docs'), D = path.join(T, 'datos'); fs.mkdirSync(path.join(C, 'Piso'), { recursive: true })
const z = new JSZip(); z.file('word/document.xml', '<w:document><w:p><w:t>Entrega una fianza de 850 €</w:t></w:p>' + Array.from({ length: 900 }, () => `<w:p><w:t>${Math.random()} ${Math.random()}</w:t></w:p>`).join('') + '</w:document>')
fs.writeFileSync(path.join(C, 'Piso', 'Contrato ñ.docx'), await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })); fs.copyFileSync('test/datos/contrato.pdf', path.join(C, 'gestoría.pdf')); fs.writeFileSync(path.join(C, 'nota.txt'), 'fianza corta')
for (const f of ['Piso/Contrato ñ.docx', 'gestoría.pdf', 'nota.txt']) { const e = fs.statSync(path.join(C, f)); console.log(f, e.size, 'bloques', e.blocks) }
let fin; const s = { windows: process.platform === 'win32', carpeta: () => { fs.mkdirSync(D, { recursive: true }); return D }, leer: (n, d) => d, guardar() {}, avisar: (e, x) => { if (!x.marcha) fin?.() }, error: m => new Error(m), electron: { app: { getPath: () => 'C:\\no-hay' } } }, b = crea(s), lee = async fn => { const p = new Promise(ok => { fin = ok }); await fn(); await p; fin = null }
const bien = (n, a, x) => { const ok = JSON.stringify(a) === JSON.stringify(x); console.log(ok ? 'OK  ' : 'FALLA', n, JSON.stringify(a)); if (!ok) process.exitCode = 1 }, nombres = () => b.buscar({ q: 'fianza' }).docs.map(d => d.nombre).sort()
await lee(() => b.poner(C)); bien('encuentra', nombres(), ['Contrato ñ.docx', 'gestoría.pdf', 'nota.txt']); bien('estado', b.estado().sin, {}); bien('carpeta', b.buscar({ q: '850' }).docs.map(d => d.carpeta).sort(), ['Año docs › Piso']); console.log(JSON.stringify(b.buscar({ q: 'fianza' }).docs))
await lee(() => b.leerYa()); fs.rmSync(path.join(C, 'nota.txt')); await lee(() => b.leerYa()); bien('borrado', nombres(), ['Contrato ñ.docx', 'gestoría.pdf'])
await b.quitar(C); bien('olvida', fs.readdirSync(D), []); process.exit()
