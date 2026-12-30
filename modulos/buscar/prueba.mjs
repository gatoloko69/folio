// La parte que lee y busca, con documentos inventados. Las pantallas aún no están
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import JSZip from 'jszip'
import crea from './sistema.mjs'
const D = '/tmp/buscar', C = D + '/docs', DATOS = D + '/datos'; fs.rmSync(D, { recursive: true, force: true }); for (const d of ['Piso', 'Cuentas', '.oculta', 'node_modules']) fs.mkdirSync(`${C}/${d}`, { recursive: true })
const paso = async (n, fn) => { try { console.log('OK  ', n, JSON.stringify(await fn()) ?? '') } catch (e) { console.log('FALLA', n, e.message.split('\n')[0]) } }, igual = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + ' no es ' + JSON.stringify(b)); return a }
const word = async (f, ps) => { const z = new JSZip(); z.file('word/document.xml', '<w:document><w:body>' + ps.map(p => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join('') + '</w:body></w:document>'); fs.writeFileSync(`${C}/${f}`, await z.generateAsync({ type: 'nodebuffer' })) }
await word('Piso/Contrato.docx', ['Contrato', 'El inquilino entrega una fian</w:t></w:r><w:r><w:t>za de 850 €', 'La devolucio\u0301n será en junio &lt;b&gt;']); await word('.oculta/a.docx', ['fianza']); await word('node_modules/a.docx', ['fianza'])
fs.writeFileSync(C + '/Piso/~$Contrato.docx', 'x'); fs.writeFileSync(C + '/Piso/roto.docx', 'no es un Word'); fs.writeFileSync(C + '/Piso/fianza vieja.doc', 'x'); fs.writeFileSync(C + '/Piso/notas.txt', Buffer.from('Fianza y un peque\xf1o detalle', 'latin1'))
fs.copyFileSync('test/datos/contrato.pdf', C + '/Piso/gestoría.pdf'); fs.copyFileSync('test/datos/scan.pdf', C + '/Piso/papel.pdf')
execFileSync('python3', ['-c', `import openpyxl,datetime
b=openpyxl.Workbook();s=b.active;s.title='Pagos & más';s['A1']='Concepto';s['B7']='Fianza del piso';s['C7']=850;s['C7'].number_format='#,##0.00 "€"';s['D7']=datetime.date(2026,3,5);b.save('${C}/Cuentas/Mudanza.xlsx')`])
let fin; const elegidas = {}, s = { windows: false, carpeta: () => { fs.mkdirSync(DATOS, { recursive: true }); return DATOS }, leer: (n, d) => elegidas[n] ?? d, guardar: (n, v) => { elegidas[n] = v }, avisar: (e, x) => { if (!x.marcha) fin?.() }, error: m => new Error(m), electron: { app: { getPath: () => '/no-hay' } } }
const b = crea(s), lee = async fn => { const p = new Promise(ok => { fin = ok }); await fn(); await p; fin = null }, nombres = q => b.buscar({ q }).docs.map(d => d.nombre).sort(), uno = (q, n) => { const d = b.buscar({ q }).docs.find(d => d.nombre === n); if (!d) throw new Error('no sale ' + n); return d }, marcado = d => d.trozo.filter(Array.isArray).map(x => x[0])
await paso('sin elegir carpeta no lee nada', () => { b.alDia(); igual(b.buscar({ q: 'fianza' }).sinCarpetas, true); return igual(fs.existsSync(DATOS), false) })
await lee(() => b.poner(C))
await paso('encuentra en Word, Excel, PDF, texto y por el nombre', () => igual(nombres('FIANZA'), ['Contrato.docx', 'Mudanza.xlsx', 'fianza vieja.doc', 'gestoría.pdf', 'notas.txt']))
await paso('dice la celda, con su hoja', () => { const d = uno('fianza', 'Mudanza.xlsx'); return igual([d.hoja, d.celda, marcado(d)], ['Pagos & más', 'B7', ['Fianza']]) })
await paso('importes y fechas como se ven', () => igual([uno('850,00', 'Mudanza.xlsx').celda, uno('05/03/2026', 'Mudanza.xlsx').celda], ['C7', 'D7']))
await paso('dice la página del PDF', () => igual(uno('fianza', 'gestoría.pdf').pagina, 1))
await paso('sin mirar tildes', () => igual([marcado(uno('devolucion', 'Contrato.docx')), marcado(uno('peque', 'notas.txt'))], [['devolución'], ['pequeño']]))
await paso('varias palabras en sitios distintos', () => igual(nombres('junio inquilino'), ['Contrato.docx']))
await paso('entre comillas, seguidas', () => igual([nombres('"entrega una"'), nombres('"una entrega"')], [['Contrato.docx'], []]))
await paso('nada raro con símbolos', () => igual(['"', '*', '" OR 1', 'a:b', "'); --"].map(q => typeof b.buscar({ q }).total), Array(5).fill('number')))
await paso('cuenta lo que no puede leer', () => igual(Object.entries(b.estado().sin).sort(), [['antiguo', 1], ['escaneado', 1], ['fallo', 1]]))
await paso('se entera de cambios y borrados', async () => { await word('Piso/Contrato.docx', ['Ahora habla de motos']); fs.rmSync(C + '/Piso/notas.txt'); await lee(() => b.leerYa()); return igual([nombres('motos'), nombres('inquilino'), nombres('detalle')], [['Contrato.docx'], [], []]) })
await paso('si el disco no está, no lo olvida', async () => { fs.renameSync(C, D + '/fuera'); await lee(() => b.leerYa()); igual([nombres('motos').length, b.estado().carpetas[0].falta], [1, true]); fs.renameSync(D + '/fuera', C); await lee(() => b.leerYa()); return igual(b.estado().carpetas[0].falta, false) })
await paso('al quitar una carpeta, lo suyo no queda en el disco', async () => { await lee(() => b.poner(C + '/Cuentas')); await lee(() => b.quitar(C)); igual(nombres('fianza'), ['Mudanza.xlsx']); const t = fs.readdirSync(DATOS).map(f => fs.readFileSync(path.join(DATOS, f), 'latin1')).join(''); return igual([t.includes('motos'), t.includes('Concepto')], [false, true]) })
await paso('al quitar la última, se borra todo', async () => { await b.quitar(C + '/Cuentas'); return igual(fs.readdirSync(DATOS), []) })
process.exit(0)
