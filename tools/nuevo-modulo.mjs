// Crea un módulo listo para empezar: node tools/nuevo-modulo.mjs pulso "Pulso" "Qué hace, en una frase"
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
const [id, nombre, descripcion = ''] = process.argv.slice(2), dir = path.join(process.env.FOLIO_MODULOS || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'modulos'), id || '')
if (!/^[a-z][a-z0-9-]{1,30}$/.test(id || '') || !nombre) { console.log('Uso: node tools/nuevo-modulo.mjs nombre-corto "Nombre" "Qué hace"'); process.exit(1) }
if (fs.existsSync(dir)) { console.log('Ya existe ' + dir); process.exit(1) }
fs.mkdirSync(dir, { recursive: true }); const pon = (f, t) => fs.writeFileSync(path.join(dir, f), t)
pon('modulo.json', JSON.stringify({ nombre, descripcion, icono: 'layers', orden: 50, palabras: '', avisa: false, acciones: [{ clave: 'saludar', titulo: `Saludar desde ${nombre}`, descripcion: 'Acción de ejemplo.', palabras: 'hola' }] }, null, 2) + '\n')
pon('pantalla.js', `/* Lo que se ve. Se carga al abrir el módulo. «f» trae todo lo que se puede usar de Folio: mira kit() en ui/modulos.js */
export async function abrir(f) {
  const { el, caja, sistema, toast } = f
  const nota = el('input', { type: 'text', value: await sistema('leerNota'), oninput: () => f.cambios() })
  const guardar = async () => { await sistema('guardarNota', nota.value); f.cambios(false); toast('Guardado') }
  caja.append(el('h1', { textContent: ${JSON.stringify(nombre)} }), el('label', {}, 'Nota de ejemplo ', nota))
  f.barra([{ icono: 'save', texto: 'Guardar', ayuda: 'Ctrl+S', principal: true, pulsar: guardar }])
  return {
    guardar, // Ctrl+S y al cerrar con cambios. Devuelve false si al final no se guarda
    accion: clave => { if (clave === 'saludar') toast('Hola') }, // las acciones de modulo.json
    cerrar: () => {} // para relojes, sonidos y lo que se quede en marcha
  }
}
`)
pon('sistema.mjs', `/* Lo que toca el ordenador: archivos, programas, Windows. «s» trae lo necesario: mira modTools() en main.js */
export default s => ({
  leerNota: () => s.leer('nota', ''),
  guardarNota: texto => s.guardar('nota', String(texto).slice(0, 5000)),
  aviso: () => '' // frase para la tarjeta del inicio, si pones "avisa": true en modulo.json
})
`)
pon('estilo.css', `/* Todo empieza por .mod-${id}: así no afecta al resto de Folio. Colores del tema, nunca fijos */
.mod-${id} h1{font-size:25px;margin:0 0 14px}
.mod-${id} input{height:34px;padding:0 10px}
`)
pon('prueba.mjs', `import { launch } from ${JSON.stringify(process.env.FOLIO_MODULOS ? path.join(process.cwd(), 'test/abrir.mjs') : '../../test/abrir.mjs')}
import fs from 'fs'
fs.rmSync('/tmp/fdata', { recursive: true, force: true })
const { app, w } = await launch(); w.setDefaultTimeout(8000)
const paso = async (n, fn) => { try { console.log('OK  ', n, JSON.stringify(await fn()) ?? '') } catch (e) { console.log('FALLA', n, e.message.split('\\n')[0]) } }, igual = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + ' no es ' + JSON.stringify(b)); return a }
await paso('abre desde el inicio', async () => { await w.locator('.mdk', { hasText: ${JSON.stringify(nombre)} }).click(); return igual(await w.locator('.mod-${id} h1').innerText(), ${JSON.stringify(nombre)}) })
await paso('guarda', async () => { await w.locator('.mod-${id} input').fill('prueba ñ'); igual(await w.locator('.tab.on i').count(), 1); await w.keyboard.press('Control+s'); await w.waitForTimeout(500); igual(await w.locator('.tab.on i').count(), 0); return igual(JSON.parse(fs.readFileSync('/tmp/fdata/modulos/${id}/nota.json')), 'prueba ñ') })
await paso('sigue ahí al reabrir', async () => { await w.keyboard.press('Control+w'); await w.locator('.mdk', { hasText: ${JSON.stringify(nombre)} }).click(); return igual(await w.locator('.mod-${id} input').inputValue(), 'prueba ñ') })
await app.evaluate(({ app }) => app.exit(0))
`)
pon('ESTADO.md', `# ${nombre}\n\n${descripcion}\n\n## Qué funciona\n\n- Nada todavía: está recién creado.\n\n## Qué falta\n\n- \n\n## Decisiones\n\n- \n`)
console.log('Creado en ' + dir)
