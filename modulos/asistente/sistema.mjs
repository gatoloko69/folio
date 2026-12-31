/* La IA que haya conectado cada uno. Apagada hasta que la conecta. Es lo único del asistente que sale a internet, y solo al preguntar.
   La clave se guarda cerrada por Windows, no vuelve nunca a la pantalla y no viaja con Folio */
import http from 'node:http'
import { randomBytes, createHash } from 'node:crypto'
import * as IA from './ia.mjs'
const PAGINAS = { openrouter: 'https://openrouter.ai/settings/keys', claude: 'https://platform.claude.com/settings/keys', saldo: 'https://platform.claude.com/settings/billing', ollama: 'https://ollama.com/download' }
const MODELO = 'qwen3.5:2b', HORAS = 6 * 36e5, TOPES = [20, 50, 0], hoy = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-') }
export default s => {
  const { net, safeStorage, shell } = s.electron, red = (u, o) => net.fetch(u, o), puede = () => { try { return safeStorage.isEncryptionAvailable() && safeStorage.getSelectedStorageBackend?.() !== 'basic_text' } catch { return false } }
  let c = s.leer('ia'), suelta = null, cuenta = s.leer('cuenta', { dia: '', n: 0 }), lista = null, va = null, permiso = null, bajando = null
  if (!IA.NOMBRE[c?.cual]) c = null
  /** Lo que dice ia.mjs ya está escrito para el usuario; lo demás son fallos de verdad */
  const con = async fn => { try { return await fn() } catch (e) { throw Object.hasOwn(e, 'tipo') ? Object.assign(s.error(e.message), { code: e.tipo }) : e } }
  /** La clave guardada en otro ordenador no se puede abrir en este: hay que conectar otra vez */
  const llave = () => { if (c.sin) return ''; if (suelta) return suelta; try { return safeStorage.decryptString(Buffer.from(c.llave, 'base64')) } catch { return null } }
  const lleva = () => cuenta.dia === hoy() ? cuenta.n : 0, suma = n => { cuenta = { dia: hoy(), n: Math.max(0, lleva() + n) }; s.guardar('cuenta', cuenta) }
  const estado = () => c ? { cual: c.cual, nombre: c.cual === 'local' ? 'la IA de este ordenador' : c.cual === 'otra' ? new URL(c.url).hostname : IA.NOMBRE[c.cual], modelo: c.modelo || '', tope: c.tope, hoy: lleva(), fuera: !esDeAqui(c), max: c.cual === 'local' ? 12000 : 150000, dura: c.sin || !!c.llave, falta: llave() === null } : { cual: null, hoy: lleva(), dura: puede() }
  const esDeAqui = x => x.cual === 'local' || x.cual === 'otra' && /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(x.url).hostname)
  function pon({ cual, clave = '', modelo = '', url }) {
    const cif = clave && puede(); suelta = clave && !cif ? clave : null; lista = null
    c = { cual, modelo, ...(url ? { url } : {}), tope: c?.tope ?? 20, ...(clave ? cif ? { llave: safeStorage.encryptString(clave).toString('base64') } : {} : { sin: true }) }
    s.guardar('ia', clave && !cif ? null : c); return estado()
  }
  const libres = async signal => { if (lista && Date.now() - lista.vez < HORAS) return lista.l; const l = await IA.gratis(red, signal); if (!l.length) throw IA.fallo('Hoy no hay ninguna IA gratis en OpenRouter que no guarde lo que escribes. Prueba otro día.', 'nada'); lista = { l, vez: Date.now() }; return l }
  return {
    estado,
    abrir: ({ cual }) => { if (!Object.hasOwn(PAGINAS, cual)) throw s.error('No conozco esa página.'); return shell.openExternal(PAGINAS[cual]) },
    /** Con OpenRouter no se copia ninguna clave: se abre su página, el usuario pulsa «Permitir» y vuelve aquí. Solo escucha este ordenador, y solo mientras se espera */
    permiso: () => con(async () => {
      permiso?.no(IA.fallo('Parado.', 'parado')); const secreto = randomBytes(32).toString('base64url'), reto = createHash('sha256').update(secreto).digest('base64url'); let fin
      const vuelve = new Promise((ok, no) => { fin = { ok, no } }); permiso = fin
      const srv = http.createServer((q, r) => {
        const u = new URL(q.url, 'http://localhost'); if (q.method !== 'GET' || u.pathname !== '/callback') { r.writeHead(404).end(); return }
        const code = u.searchParams.get('code'); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" }).end(`<!doctype html><html lang="es"><meta charset="utf-8"><title>Folio</title><body style="font:18px system-ui;display:grid;place-content:center;height:90vh;text-align:center"><h1 style="font-size:26px">${code ? 'Listo' : 'No se ha conectado'}</h1><p>Ya puedes cerrar esta página y volver a Folio.</p>`)
        code ? fin.ok(code) : fin.no(IA.fallo('OpenRouter no ha dado permiso. Puedes probar otra vez.', 'parado'))
      })
      const reloj = setTimeout(() => fin.no(IA.fallo('Se ha pasado el tiempo. Pulsa Conectar otra vez.', 'lenta')), 9 * 6e4)
      try {
        await new Promise((ok, no) => srv.once('error', no).listen(0, '127.0.0.1', ok)); const vuelta = `http://localhost:${srv.address().port}/callback`
        await shell.openExternal(`${IA.OR}/auth?callback_url=${encodeURIComponent(vuelta)}&code_challenge=${reto}&code_challenge_method=S256`)
        const code = await vuelve; let r; try { r = await red(IA.OR + '/api/v1/auth/keys', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, code_verifier: secreto, code_challenge_method: 'S256' }), credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(20000) }) } catch { throw IA.fallo('No se puede llegar a OpenRouter. Comprueba que hay internet.', 'red') }
        const x = await r.json().catch(() => null); if (!r.ok || !x?.key) throw IA.fallo('OpenRouter no ha terminado de conectar. Prueba otra vez.', 'otro')
        try { s.abrirEnFolio([]) } catch {} return pon({ cual: 'openrouter', clave: String(x.key) })
      } finally { clearTimeout(reloj); if (permiso === fin) permiso = null; srv.close(); srv.closeAllConnections?.() }
    }),
    dejaPermiso: () => { permiso?.no(IA.fallo('Parado.', 'parado')) },
    conectar: ({ cual, clave = '', url = '', modelo = '' }) => con(async () => {
      clave = String(clave).trim(); modelo = String(modelo).trim(); const signal = AbortSignal.timeout(60000)
      if (cual === 'claude' || cual === 'openrouter') { if (!clave || /\s/.test(clave)) throw IA.fallo('Pega la clave entera.', 'clave'); try { return pon({ cual, clave, modelo: await IA.prueba(red, { cual, llave: clave }, signal) || '' }) } catch (e) { throw e.tipo === 'clave' ? IA.fallo('Esa clave no vale. Cópiala entera otra vez.', 'clave') : e } }
      if (cual === 'local') { if (!modelo) throw IA.fallo('Elige un modelo.', 'modelo'); return pon({ cual, modelo }) }
      if (cual === 'otra') { url = IA.direccion(url); if (!modelo) throw IA.fallo('Escribe el nombre del modelo.', 'modelo'); await IA.prueba(red, { cual, llave: clave, url, modelo }, signal); return pon({ cual, clave, url, modelo }) }
      throw IA.fallo('No conozco esa IA.')
    }),
    quitar: () => { va?.abort(); permiso?.no(IA.fallo('Parado.', 'parado')); c = null; suelta = null; lista = null; s.guardar('ia', null); return estado() },
    tope: ({ n }) => { if (c && TOPES.includes(n)) { c.tope = n; if (!suelta) s.guardar('ia', c) } return estado() },
    locales: () => con(() => IA.modelosLocales(red, AbortSignal.timeout(4000))),
    bajar: () => con(async () => { if (bajando) throw IA.fallo('Ya se está bajando.', 'otro'); bajando = new AbortController(); try { await IA.baja(red, MODELO, p => s.avisar('baja', p), bajando.signal); return pon({ cual: 'local', modelo: MODELO }) } finally { bajando = null } }),
    parar: () => { va?.abort(); bajando?.abort() },
    preguntar: ({ sistema, mensajes }) => con(async () => {
      if (!c) throw IA.fallo('No hay ninguna IA conectada.', 'nada'); if (va) throw IA.fallo('Espera a que termine la anterior.', 'otro'); if (c.tope && lleva() >= c.tope) throw IA.fallo(`Has llegado a tu tope de ${c.tope} preguntas de hoy.`, 'mio')
      const k = llave(); if (k === null) throw IA.fallo('Tu clave no se puede abrir en este ordenador. Conecta la IA otra vez.', 'clave')
      const yo = va = new AbortController(), signal = AbortSignal.any([yo.signal, AbortSignal.timeout(180000)])
      try { const modelos = c.cual === 'openrouter' ? await libres(signal) : null; suma(1); try { const r = await IA.pregunta(red, { ...c, llave: k, modelos }, { sistema: String(sistema), mensajes, signal }); return { ...r, ...estado() } } catch (e) { if (['red', 'clave', 'saldo', 'tope', 'caida', 'largo', 'modelo', 'otro'].includes(e.tipo)) suma(-1); throw e } } finally { va = null }
    })
  }
}
