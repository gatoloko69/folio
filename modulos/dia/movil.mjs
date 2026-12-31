/* Une Mi día con el móvil a través del buzón del usuario. Apagado hasta que lo conecta. Es lo único de Mi día que sale a internet, y sale cerrado con llave: ver junta.js */
import { vuelta, llaves, nuevaLlave, habla, fallo } from './junta.js'
import { receta, conReceta } from '../../ui/temas.js'
export default (s, { datos, escribe }) => {
  const { app, net, safeStorage } = s.electron, puedo = () => { try { return safeStorage.isEncryptionAvailable() } catch { return false } }
  let c = s.leer('movil'), k = null, yendo = null, espera = null, cada = null, pendiente = false, error = '', aplica = false
  const guarda = () => s.guardar('movil', c); if (!c?.url || !c.llave) c = null
  /** La llave se guarda cerrada por Windows: copiada a otro ordenador no sirve, y allí hay que conectar otra vez */
  const llave = () => { try { return c.cif ? safeStorage.decryptString(Buffer.from(c.llave, 'base64')) : c.llave } catch { return null } }
  const pide = (camino, o) => net.fetch(c.url + camino, { ...o, credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(20000) })
  const sitio = {
    lee: () => ({ S: { D: datos(), vista: c.vista || null, luego: c.luego || [] }, base: c.base || null, v: c.v ?? -1 }),
    con: fn => { const a = sitio.lee(), antes = a.S, r = fn(a); if (a.S !== antes) { const v = a.S.vista, otro = v && !son(v.f, c.vista?.f); c.vista = v; c.luego = a.S.luego; if (otro) s.ponTema(conReceta(s.tema().theme, v.f), v.f); if (JSON.stringify({ ...a.S.D, rev: 0 }) !== JSON.stringify({ ...antes.D, rev: 0 })) { aplica = true; try { escribe(a.S.D) } finally { aplica = false } } } c.base = a.base; c.v = a.v; guarda(); return r }
  }
  /* el aspecto: el de Folio viaja al móvil, y al revés. «m» es el del móvil, si se ha separado */
  const son = (a, b) => JSON.stringify(a && receta(a)) === JSON.stringify(b && receta(b))
  const vista = () => { const t = s.tema(); return { f: receta(t.theme), m: c?.vista?.m || null, mias: (t.mine || []).slice(0, 12).map(receta) } }
  const miraTema = () => { if (!c) return; const v = vista(); if (c.vista && JSON.stringify(v) === JSON.stringify(c.vista)) return; c.vista = v; guarda(); pronto() }
  s.alTema(miraTema)
  const estadoDe = () => c ? { si: true, url: c.url, vez: c.vez || 0, error, aspecto: c.vista?.m || null, mias: c.vista?.mias || [] } : { si: false }, avisa = () => s.avisar('movil', estadoDe())
  const da = crear => yendo ||= (async () => {
    clearTimeout(espera); espera = null; pendiente = false; const yo = c
    try { const l = llave(); if (!l) throw fallo('Esta conexión se hizo en otro ordenador. Desconéctala y conecta el móvil otra vez.', 'llave'); k ||= await llaves(l); await vuelta(pide, k, sitio, crear); if (c !== yo) return; c.vez = Date.now(); error = ''; guarda() } catch (e) { if (c !== yo) return; if (e.tipo === 'red') pendiente = true; error = e.tipo ? e.message : 'No se ha podido poner al día con el móvil.'; if (!e.tipo) console.error('Mi día, móvil:', e.message); throw e }
  })().finally(() => { yendo = null; avisa() })
  const pronto = (ms = 500) => { if (!c) return; clearTimeout(espera); espera = setTimeout(() => { espera = null; (yendo || Promise.resolve()).catch(() => {}).then(() => da(true)).catch(() => {}) }, ms); espera.unref?.() }
  const marcha = () => { clearInterval(cada); if (!c) return; cada = setInterval(() => pronto(0), 60000); cada.unref?.() }
  /** Si se cierra Folio nada más apuntar algo, se espera un momento a que llegue al buzón */
  app.on('will-quit', e => { if (!c || !espera && !yendo || pendiente) return; e.preventDefault(); clearTimeout(espera); espera = null; Promise.race([(yendo || Promise.resolve()).catch(() => {}).then(() => da(true)), new Promise(ok => setTimeout(ok, 4000))]).catch(() => {}).finally(() => { pendiente = true; app.quit() }) })
  const olvida = () => { clearTimeout(espera); clearInterval(cada); espera = null; c = k = null; error = ''; guarda() }
  return {
    estado: estadoDe, pronto, arranca: () => { marcha(); miraTema(); pronto(1500) },
    cambio: () => { if (!aplica) pronto() },
    /** Los datos de aquí se han recuperado de una copia: lo que falte no es que se haya borrado. Se baja todo otra vez y se queda lo de los dos */
    sinBase: () => { if (c) { c.base = null; c.v = -1; guarda() } },
    /** El tema del móvil. null: el mismo que Folio */
    aspecto: t => { if (c) { c.vista = { ...vista(), m: t ? receta(t) : null }; guarda(); pronto(0) } return estadoDe() },
    alDia: async () => { if (!c) return estadoDe(); try { await da(true) } catch {} return estadoDe() },
    conecta: async ({ url }) => {
      if (c) return estadoDe(); let u; try { const t = String(url).trim(); u = new URL(/^https?:/i.test(t) ? t : 'https://' + t) } catch { throw s.error('Esa dirección no vale. Cópiala entera de Cloudflare.') }
      if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw s.error('La dirección tiene que empezar por https://'); c = { url: u.origin }
      try { const r = await pide('/api/clave', {}).catch(() => { throw s.error('No se puede llegar a esa dirección. Comprueba que está bien escrita y que hay internet.') }), x = await r.json().catch(() => null); if (!r.ok || x?.folio !== 1) throw s.error('En esa dirección no hay un buzón de Mi día.') } catch (e) { c = null; throw e }
      const l = nuevaLlave(), cif = puedo(); c = { url: u.origin, llave: cif ? safeStorage.encryptString(l).toString('base64') : l, cif, vista: null, luego: [], base: null, v: -1 }; c.vista = vista(); k = null; try { await da(true) } catch (e) { olvida(); throw s.error(e.tipo ? e.message : 'No se ha podido conectar. Prueba otra vez.') }
      marcha(); return estadoDe()
    },
    codigo: () => { const l = c && llave(); if (!l) throw s.error('Esta conexión se hizo en otro ordenador. Desconéctala y conecta el móvil otra vez.'); return `${c.url}/#${l}` },
    /** Vacía el buzón. Sin eso, un móvil perdido seguiría recibiendo, así que sin internet no se da por hecho */
    desconecta: async () => {
      if (!c) return estadoDe(); try { await da(false) } catch {}
      if (k) try { await habla(pide, k, '', { method: 'DELETE' }) } catch (e) { if (e.tipo === 'red') throw s.error('Sin internet no se puede vaciar el buzón. Prueba otra vez cuando haya conexión.') } olvida(); avisa(); return estadoDe()
    }
  }
}
