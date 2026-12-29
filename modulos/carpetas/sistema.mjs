/* Mira las carpetas mientras Folio está abierto y reparte el trabajo. Las fotos las hace taller.js. Nunca escribe sobre un original */
import fs from 'node:fs'
import path from 'node:path'
import { esFoto, firma, finVacio, repasar, choque, destinoDe } from './reglas.mjs'
const { stat, readdir, open } = fs.promises, CADA = +process.env.FOLIO_CARPETAS || 4000, REPASO = CADA * 15
export default s => {
  const { shell, BrowserWindow } = s.electron
  let reglas = s.leer('reglas', []), diario = s.leer('diario', []), cuenta = s.leer('cuenta', {}), reloj = null, trabajando = false, haciendo = null, borrada = null
  const vivas = new Map() // lo que se sabe de cada carpeta mientras Folio está abierto
  const de = id => { let v = vivas.get(id); if (!v) vivas.set(id, v = { hecho: s.leer('hecho-' + id, {}), vistas: new Map(), cola: [], repaso: 0, mirando: false, falta: false, problema: '', luego: 0 }); return v }
  const apunta = id => s.guardar('hecho-' + id, de(id).hecho), regla = id => { const r = reglas.find(x => x.id === id); if (!r) throw s.error('Esa carpeta ya no está en la lista.'); return r }
  const guardaReglas = () => s.guardar('reglas', reglas), hoy = () => new Date().toLocaleDateString('sv')
  const plana = p => { let q = path.resolve(p); try { q = fs.realpathSync.native(q) } catch { try { q = path.join(fs.realpathSync.native(path.dirname(q)), path.basename(q)) } catch {} } return s.windows ? q.toLowerCase() : q }, igual = (a, b) => plana(a) === plana(b)
  const fotosDe = async dir => { const o = new Map(); for (const n of await readdir(dir)) if (esFoto(n)) try { const e = await stat(path.join(dir, n)); if (e.isFile() && e.size) o.set(n, firma(e)) } catch {} return o }

  const estado = () => ({
    haciendo, diario: diario.slice(0, 12), reglas: reglas.map(r => { const v = de(r.id); return { ...r, listasEn: destinoDe(r), falta: v.falta, problema: v.problema, quedan: r.activa ? v.cola.length + (haciendo?.id === r.id ? 1 : 0) : 0, fallos: Object.entries(v.hecho).filter(([, x]) => x[1]).map(([nombre, x]) => ({ nombre, motivo: x[1] })) } })
  })
  const cuentaCambio = () => s.avisar('cambio', estado())

  /* ---------- mirar: una lectura corta de la lista de nombres cada pocos segundos, y a fondo cada minuto ---------- */
  async function mira(r) {
    const v = de(r.id); if (v.mirando || !r.activa) return; v.mirando = true
    try {
      const fondo = Date.now() - v.repaso >= REPASO; let hay
      try {
        const nombres = (await readdir(r.carpeta)).filter(esFoto); hay = new Map()
        for (const n of nombres) { if (v.hecho[n] && !fondo) { hay.set(n, v.hecho[n][0]); continue } try { const e = await stat(path.join(r.carpeta, n)); if (e.isFile() && e.size) hay.set(n, firma(e)) } catch (e) { if (e.code !== 'ENOENT' && v.hecho[n]) hay.set(n, v.hecho[n][0]) } }
      } catch { if (vivas.get(r.id) === v && !v.falta) { v.falta = true; v.cola = []; v.vistas.clear(); cuentaCambio() } return }
      if (vivas.get(r.id) !== v || !reglas.includes(r)) return
      if (fondo) v.repaso = Date.now()
      let quitadas = false; for (const n of Object.keys(v.hecho)) if (!hay.has(n)) { delete v.hecho[n]; quitadas = true } // si vuelve a entrar, se hace otra vez
      if (quitadas) apunta(r.id)
      const antes = v.cola.length, volvia = v.falta; v.falta = false; v.cola = repasar(hay, v.hecho, v.vistas).filter(n => !(haciendo?.id === r.id && haciendo.nombre === n))
      if (volvia || quitadas || antes !== v.cola.length) cuentaCambio()
    } finally { v.mirando = false }
  }
  const pendiente = r => r.activa && de(r.id).cola.length && Date.now() >= de(r.id).luego
  function vuelta() {
    clearTimeout(reloj); reloj = null; if (!reglas.some(r => r.activa)) return
    const l = reglas.filter(r => r.activa).map(r => mira(r).then(() => { if (pendiente(r)) trabaja() }).catch(e => console.error('Carpetas:', e.message))), sigue = () => { clearTimeout(reloj); reloj = setTimeout(vuelta, reglas.some(r => r.activa && de(r.id).vistas.size) ? Math.min(CADA, 1500) : CADA) }
    // una carpeta de red que no contesta no puede parar a las demás
    Promise.race([Promise.all(l), new Promise(ok => setTimeout(ok, CADA))]).then(sigue)
  }

  /* ---------- trabajar: las cuentas van en la ventana de Folio, en un obrero que se cierra al terminar ---------- */
  async function trabaja() {
    if (trabajando) return; const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && x.webContents.getURL().startsWith('folio://app/ui/index.html')); if (!w || w.webContents.isLoading()) return
    trabajando = true; let suelta; const cae = new Promise(ok => { suelta = ok }); w.once('closed', suelta); w.webContents.once('render-process-gone', suelta); w.webContents.once('did-start-loading', suelta)
    try { await Promise.race([w.webContents.executeJavaScript("import('folio://app/modulos/carpetas/taller.js').then(m => m.trabajar())"), cae]) } catch (e) { console.error('Carpetas:', e?.message) } finally {
      trabajando = false; haciendo = null; if (!w.isDestroyed()) { w.off('closed', suelta); w.webContents.off('render-process-gone', suelta); w.webContents.off('did-start-loading', suelta); cuentaCambio() }
    }
  }
  /** ¿Ha terminado de llegar? Si otro programa la tiene cogida, o el final está vacío, se espera */
  async function entera(f, desde) {
    let h; try { h = await open(f, 'r+') } catch (e) { if (e.code === 'EBUSY') return false; if (e.code === 'ENOENT') return false; try { h = await open(f, 'r') } catch (x) { return x.code !== 'EBUSY' && x.code !== 'ENOENT' } }
    try { if (Date.now() - desde > 60000) return true; const { size } = await h.stat(), n = Math.min(4096, size), b = Buffer.alloc(n); await h.read(b, 0, n, size - n); return !finVacio(b) } catch { return true } finally { await h.close().catch(() => {}) }
  }
  async function siguiente() {
    for (const r of reglas) { const v = de(r.id); while (pendiente(r)) {
      const nombre = v.cola.shift(), x = v.vistas.get(nombre), ruta = path.join(r.carpeta, nombre); if (!x) continue
      if (!await entera(ruta, x.desde)) continue // sigue en «vistas»: se prueba en la próxima vuelta
      if (!reglas.includes(r) || !r.activa) break
      haciendo = { id: r.id, nombre }; cuentaCambio(); return { id: r.id, vez: r.vez, nombre, ruta, firma: x.firma, r: r.r, marca: r.r.marca.tipo === 'imagen' ? r.r.marca.ruta : '', n: (r.n || 0) + 1, carpeta: destinoDe(r) }
    } }
    haciendo = null; return null
  }
  const mismo = t => reglas.find(r => r.id === t.id && r.vez === t.vez && r.activa)
  return {
    /** Lo llama Folio al abrirse ("arranca" en modulo.json). Espera un poco para no retrasar el inicio */
    arrancar: () => { if (!reloj && reglas.some(r => r.activa)) reloj = setTimeout(vuelta, Math.min(CADA, 3000)) },
    estado, siguiente,
    /** Justo antes de escribir: la foto no ha cambiado mientras tanto y la carpeta sigue en marcha */
    vigente: async t => { try { return !!mismo(t) && firma(await stat(t.ruta)) === t.firma } catch { return false } },
    hecha(t) {
      const r = reglas.find(x => x.id === t.id); haciendo = null; if (!r) return; const v = de(r.id); v.problema = ''
      if (r.vez === t.vez) { v.hecho[t.nombre] = [t.firma]; v.vistas.delete(t.nombre); apunta(r.id) }
      r.n = Math.max(r.n || 0, t.n); r.listas = (r.listas || 0) + 1; guardaReglas()
      diario = [{ id: r.id, nombre: t.nombre, ruta: t.salida, antes: t.antes, luego: t.luego, fecha: Date.now() }, ...diario].slice(0, 30); s.guardar('diario', diario)
      cuenta = { dia: hoy(), n: cuenta.dia === hoy() ? cuenta.n + 1 : 1 }; s.guardar('cuenta', cuenta); cuentaCambio()
    },
    /** La foto no se puede hacer: se apunta y no se insiste hasta que cambie o se pida */
    fallida(t) { haciendo = null; if (!mismo(t)) return; const v = de(t.id); v.hecho[t.nombre] = [t.firma, t.motivo]; v.vistas.delete(t.nombre); apunta(t.id); cuentaCambio() },
    /** Ha cambiado mientras se hacía: se deja para la próxima vuelta */
    soltar(t) { haciendo = null; const v = vivas.get(t.id); v?.vistas.delete(t.nombre) },
    /** No es la foto, es el sitio donde guardar: se para esta carpeta y se prueba al rato */
    atascada(t) { haciendo = null; if (!mismo(t)) return; const v = de(t.id); v.problema = t.motivo; v.luego = Date.now() + REPASO; cuentaCambio() },
    reintentar(id) { const v = de(regla(id).id); for (const [n, x] of Object.entries(v.hecho)) if (x[1]) delete v.hecho[n]; v.luego = 0; v.problema = ''; apunta(id); vuelta(); return estado() },

    elegirCarpeta: titulo => s.elegirCarpeta(titulo),
    elegirLogo: async () => (await s.elegirArchivos('Elegir tu logo', [{ name: 'Imágenes', extensions: ['png', 'webp', 'jpg', 'jpeg'] }]))[0] || null,
    /** Qué hay dentro: cuántas fotos y una para la prueba */
    async contar(carpeta) { try { const l = [...(await fotosDe(carpeta)).keys()]; return { fotos: l.length, una: l.length ? path.join(carpeta, l[0]) : null } } catch { throw s.error('No se puede abrir esa carpeta.') } },
    async guardar({ regla: q, todas }) {
      const antes = reglas.find(r => r.id === q.id); if (q.id && !antes) throw s.error('Esa carpeta ya no está en la lista.')
      const id = antes?.id || Date.now().toString(36), otra = !antes || !igual(antes.carpeta, q.carpeta); let hay
      const nueva = { id, carpeta: q.carpeta, destino: q.destino || null, activa: antes ? antes.activa : true, n: antes?.n || 0, listas: antes?.listas || 0, vez: Date.now(), r: q.r }, mal = choque(nueva, reglas, igual); if (mal) throw s.error(mal)
      try { hay = await fotosDe(q.carpeta) } catch { throw s.error('No se puede abrir esa carpeta.') }
      const m = nueva.r.marca, logos = path.join(s.carpeta(), 'logos') // el logo se copia: si mueves el tuyo, esto sigue igual
      if (m.tipo === 'imagen' && path.dirname(m.ruta) !== logos) try { fs.mkdirSync(logos, { recursive: true }); const f = path.join(logos, `${id}-${Date.now()}${path.extname(m.ruta).toLowerCase()}`); fs.copyFileSync(m.ruta, f); nueva.r = { ...nueva.r, marca: { ...m, ruta: f } } } catch { throw s.error('No se puede leer ese logo. Elige otro.') }
      const hecho = todas ? {} : otra ? Object.fromEntries([...hay].map(([n, f]) => [n, [f]])) : de(id).hecho
      reglas = antes ? reglas.map(r => r.id === id ? nueva : r) : [...reglas, nueva]; vivas.delete(id); de(id).hecho = hecho; apunta(id); guardaReglas(); vuelta(); return estado()
    },
    activar({ id, si }) { const r = regla(id); r.activa = !!si; const v = de(id); v.cola = []; v.vistas.clear(); v.luego = v.repaso = 0; v.problema = ''; v.falta = false; guardaReglas(); vuelta(); return estado() },
    /** Solo se olvida la carpeta: las fotos, las tuyas y las listas, se quedan donde están */
    quitar(id) { const r = regla(id); borrada = { r, sitio: reglas.indexOf(r), hecho: de(id).hecho }; reglas = reglas.filter(x => x !== r); vivas.delete(id); fs.rmSync(path.join(s.carpeta(), `hecho-${id}.json`), { force: true }); guardaReglas(); return estado() },
    deshacer() { if (!borrada) return estado(); const { r, sitio, hecho } = borrada; borrada = null; if (choque(r, reglas, igual)) throw s.error('Esa carpeta ya está otra vez en la lista.'); reglas.splice(sitio, 0, r); de(r.id).hecho = hecho; apunta(r.id); guardaReglas(); vuelta(); return estado() },
    async abrir({ id, listas }) { const r = regla(id), d = listas ? destinoDe(r) : r.carpeta; if (!fs.existsSync(d)) throw s.error(listas ? 'Aún no hay ninguna foto lista.' : 'No encuentro esa carpeta.'); await shell.openPath(d) },
    ensenar(i) { const x = diario[i]; if (!x || !fs.existsSync(x.ruta)) throw s.error('Esa foto ya no está ahí.'); shell.showItemInFolder(x.ruta) },
    aviso() {
      const m = reglas.filter(r => r.activa).map(r => [r, de(r.id)]), f = m.find(([, v]) => v.falta); if (f) return `No encuentro «${path.basename(f[0].carpeta)}»`; if (m.some(([, v]) => v.problema)) return 'Una carpeta no puede guardar'
      if (cuenta.dia === hoy()) return cuenta.n === 1 ? '1 foto lista hoy' : `${cuenta.n} fotos listas hoy`; return m.length ? (m.length === 1 ? '1 carpeta en marcha' : `${m.length} carpetas en marcha`) : null
    }
  }
}
