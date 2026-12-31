/* Baja el modelo de voz la primera vez, si el usuario quiere, y pasa a texto lo que graba la pantalla. La voz no se guarda ni sale del ordenador */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import { limpio } from './cifras.mjs'

/* Modelo de NVIDIA para español (licencia CC-BY 4.0), en una versión fija y con su huella */
const ORIGEN = process.env.FOLIO_VOZ || 'https://huggingface.co/csukuangfj/sherpa-onnx-nemo-fast-conformer-ctc-es-1424-int8/resolve/05a9908f7571fd39c774445806dfb8189bcdb43d/'
const PIEZAS = [['tokens.txt', 10871, '6191b4853e3654f053c42f6fd184ca53b402987aefdd6ff6baa68034d803ee85'], ['model.int8.onnx', 131652445, '9539b206ba7cb46231e24eb1f1d7269370bfd45209c549d70e2bfd0e9f3b021a']], TODO = PIEZAS.reduce((a, p) => a + p[1], 0)
export default s => {
  const D = () => path.join(s.carpeta(), 'modelo'), f = n => path.join(D(), n), hay = () => PIEZAS.every(([n, t]) => { try { return fs.statSync(f(n)).size === t } catch { return false } })
  let bajando = null, obrero = null, turno = 0, reloj = null; const espera = new Map()
  const estado = () => ({ hay: hay(), bajando: !!bajando, megas: Math.round(TODO / 1e6) })

  async function una([n, , huella], signal, va) {
    for (let i = 1; ; i++) {
      let h; try {
        const r = await s.electron.net.fetch(ORIGEN + n, { signal, credentials: 'omit', headers: { 'User-Agent': 'Folio' } }); if (!r.ok) throw new Error('respuesta ' + r.status)
        const suma = createHash('sha256'); h = await fs.promises.open(f(n) + '.tmp', 'w'); let t = 0; for await (const b of r.body) { suma.update(b); await h.writeFile(b); va(t += b.length) } await h.close(); h = null
        if (suma.digest('hex') !== huella) throw s.error('La descarga ha llegado mal. Prueba otra vez.'); fs.renameSync(f(n) + '.tmp', f(n)); return
      } catch (e) { await h?.close().catch(() => {}); fs.rmSync(f(n) + '.tmp', { force: true }); if (signal.aborted || i >= 3 || e.code === 'ENOSPC') throw e; await new Promise(ok => setTimeout(ok, 800)) }
    }
  }
  async function bajar() {
    if (hay() || bajando) return estado(); bajando = new AbortController(); const { signal } = bajando; let hecho = 0, ultimo = 0
    try { fs.mkdirSync(D(), { recursive: true }); for (const p of PIEZAS) { await una(p, signal, t => { const x = Date.now(); if (x - ultimo > 150) { ultimo = x; s.avisar('va', { parte: Math.min(1, (hecho + t) / TODO) }) } }); hecho += p[1] } }
    catch (e) { if (signal.aborted) return { ...estado(), bajando: false }; throw e.user ? e : e.code === 'ENOSPC' ? s.error('No queda sitio en el disco.') : s.error('No se ha podido bajar. Mira si tienes internet y prueba otra vez.') } finally { bajando = null } return estado()
  }

  const cierra = () => { clearTimeout(reloj); const o = obrero; obrero = null; for (const e of espera.values()) e.no(new Error('cerrado')); espera.clear(); return o?.w.terminate() }
  const descansa = () => { clearTimeout(reloj); reloj = setTimeout(() => { if (!espera.size) cierra() }, 90000); reloj.unref?.() } // ocupa unos 400 MB: no se queda abierto
  function abre() {
    if (!hay()) throw s.error('Falta bajar lo que Folio necesita para entender tu voz.'); if (obrero) return obrero.listo
    const w = new Worker(new URL('./obrero.mjs', import.meta.url), { workerData: { modelo: f('model.int8.onnx'), letras: f('tokens.txt') }, stdout: true, stderr: true }), o = obrero = { w }
    o.listo = new Promise((ok, no) => { const cae = e => { if (obrero === o) cierra(); no(e) }
      w.on('message', m => { if (m.listo) return ok(); const e = espera.get(m.n); espera.delete(m.n); m.error ? e?.no(new Error(m.error)) : e?.ok(m.texto) }); w.on('error', cae); w.on('exit', () => cae(new Error('cerrado'))) }); return o.listo
  }
  const falla = e => { if (e.user) throw e; console.error('Voz:', e.message); throw s.error('No se ha podido entender la voz. Prueba otra vez.') }
  return {
    estado, bajar, parar: () => { bajando?.abort() },
    borrar: async () => { bajando?.abort(); await cierra(); fs.rmSync(D(), { recursive: true, force: true }); return estado() },
    /** Se llama al empezar a hablar, para que ya esté abierto al terminar */
    preparar: () => abre().then(descansa, falla),
    /** Recibe la voz a 16.000 muestras por segundo y devuelve lo dicho */
    entender: async voz => {
      if (!(voz instanceof Float32Array) || voz.length > 16000 * 61) throw s.error('La grabación no vale.')
      try { await abre(); clearTimeout(reloj); const n = ++turno; const t = await new Promise((ok, no) => { espera.set(n, { ok, no }); obrero.w.postMessage({ n, voz }) }); return limpio(t) } catch (e) { falla(e) } finally { descansa() }
    }
  }
}
