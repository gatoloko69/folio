/* El buzón de Mi día, en la cuenta de Cloudflare de cada uno. Guarda un paquete cerrado que no puede abrir: la llave solo la tienen Folio y el móvil.
   Lo único que sabe es a qué minutos tiene que despertar al móvil. El aviso va vacío: por Google no pasa nada escrito por el usuario */
import { DurableObject } from 'cloudflare:workers'
const MIN = 6e4, DIA = 864e5, CADUCA = 180 * DIA, MAX = 1.5e6, BUZONES = 5, MOVILES = 4
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), txt = t => new TextEncoder().encode(t), sello = async t => b64(await crypto.subtle.digest('SHA-256', txt(t)))
/** Solo se escribe a los servicios de avisos de los navegadores: si no, el buzón serviría para llamar a cualquier sitio */
const SERVICIOS = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*notify\.windows\.com$/, /^([\w-]+\.)*push\.apple\.com$/]
const vale = (u, env) => { try { const x = new URL(u); return u.length < 1000 && (x.protocol === 'https:' && !x.port && SERVICIOS.some(r => r.test(x.hostname)) || !!env.PRUEBA_AVISOS && x.origin === env.PRUEBA_AVISOS) } catch { return false } }
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' }, FUERA = { estado: 404, fuera: true }, mal = (error, estado = 400) => ({ estado, error })

export class Buzon extends DurableObject {
  /* ---------- el buzón «claves»: firma los avisos y cuenta cuántos buzones hay ---------- */
  async claves() {
    let c = await this.ctx.storage.get('claves')
    if (!c) { const k = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']); c = { privada: await crypto.subtle.exportKey('jwk', k.privateKey), publica: b64(await crypto.subtle.exportKey('raw', k.publicKey)) }; await this.ctx.storage.put('claves', c) }
    return c
  }
  async publica() { return (await this.claves()).publica }
  async firma(destino, origen) {
    const c = await this.claves(), k = await crypto.subtle.importKey('jwk', c.privada, ECDSA, false, ['sign']), t = b64(txt('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(txt(JSON.stringify({ aud: destino, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: origen })))
    return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, txt(t)))}, k=${c.publica}`
  }
  /** Caben pocos: la dirección es pública, y nadie más debe poder llenar esta cuenta */
  async hueco(id) { const l = await this.ctx.storage.get('buzones') || []; if (l.includes(id)) return true; if (l.length >= BUZONES) return false; await this.ctx.storage.put('buzones', [...l, id]); return true }
  async libera(id) { await this.ctx.storage.put('buzones', (await this.ctx.storage.get('buzones') || []).filter(x => x !== id)) }
  jefe() { return this.env.BUZON.get(this.env.BUZON.idFromName('claves')) }

  /* ---------- un buzón ---------- */
  async pide({ id, paso, que, v, cuerpo: x, origen }) {
    const s = this.ctx.storage, g = await s.get(['paso', 'v', 'avisos', 'moviles', 'uso']), mio = await sello(paso), hay = g.get('paso')
    if (hay ? hay !== mio : !(que === 'sube' && x?.crear === true && x.v === 0)) return FUERA
    if (hay && Date.now() - (g.get('uso') || 0) > DIA) { await s.put('uso', Date.now()); if (!g.get('avisos')?.length) await this.pon([]) }
    if (que === 'baja') return g.get('v') === v ? { estado: 204 } : { v: g.get('v'), datos: await s.get('datos') }
    if (que === 'sube') {
      if (typeof x?.datos !== 'string' || !/^[\w-]{20,}$/.test(x.datos) || !Number.isInteger(x.v)) return mal('No vale.'); if (x.datos.length > MAX) return mal('Hay demasiadas cosas guardadas para el buzón.', 413)
      const a = Array.isArray(x.avisos) ? x.avisos.filter(n => Number.isInteger(n) && n > 0 && n < 1e8).sort((p, q) => p - q).slice(0, 200) : []; if (hay && x.v !== g.get('v')) return { estado: 409, v: g.get('v') }
      if (!hay && !await this.jefe().hueco(id)) return mal('Este buzón ya tiene demasiadas conexiones. Desconecta alguna.', 403)
      const n = (g.get('v') || 0) + 1; await s.put({ id, origen: origen || g.get('origen') || '', paso: mio, v: n, datos: x.datos, uso: Date.now() }); await this.pon(a); return { v: n }
    }
    if (que === 'movil') { if (!vale(x?.aviso, this.env) || !/^[\w-]{8,40}$/.test(x.aparato || '')) return mal('Ese navegador no vale para los avisos.'); const m = (g.get('moviles') || []).filter(y => y.aparato !== x.aparato && y.aviso !== x.aviso); await s.put({ origen, moviles: [...m, { aparato: x.aparato, aviso: x.aviso }].slice(-MOVILES) }); return { bien: true } }
    if (que === 'suelta') { await s.put('moviles', (g.get('moviles') || []).filter(y => y.aparato !== x?.aparato)); return { bien: true } }
    if (que === 'prueba') { const m = (g.get('moviles') || []).find(y => y.aparato === x?.aparato); if (!m) return mal('Primero permite los avisos.', 409); const e = await this.manda(m); return e >= 200 && e < 300 ? { bien: true } : mal(`El servicio de avisos no lo ha aceptado (${e}).`, 502) }
    if (que === 'borra') { await s.deleteAlarm(); await s.deleteAll(); await this.jefe().libera(id); return { bien: true } }
    return mal('No vale.')
  }
  /** Solo hay un despertador por buzón: se pone para el aviso más cercano. Sin avisos, sirve para vaciarlo si nadie lo usa en medio año */
  async pon(a) { await this.ctx.storage.put('avisos', a); await this.ctx.storage.setAlarm(a.length ? Math.max(Date.now(), a[0] * MIN) : Date.now() + CADUCA) }
  async alarm() {
    const s = this.ctx.storage, g = await s.get(['avisos', 'moviles', 'uso', 'id', 'intento']), a = g.get('avisos') || [], n = Date.now() + 500, quedan = a.filter(m => m * MIN > n)
    if (quedan.length === a.length) { if (a.length) return this.pon(a); if (Date.now() - (g.get('uso') || 0) < CADUCA - DIA) return s.setAlarm((g.get('uso') || 0) + CADUCA); await s.deleteAll(); if (g.get('id')) await this.jefe().libera(g.get('id')); return }
    const e = await Promise.all((g.get('moviles') || []).map(m => this.manda(m))), falla = e.some(x => x < 0 || x === 429 || x >= 500), i = g.get('intento') || 0; const ya = await s.get('avisos') || [] // puede haber cambiado mientras se mandaba
    if (falla && i < 4) { await s.put('intento', i + 1); return s.setAlarm(Date.now() + MIN * (i + 1) / 2) }
    await s.delete('intento'); await this.pon(ya.filter(m => m * MIN > n))
  }
  async manda(m) {
    try { const firma = await this.jefe().firma(new URL(m.aviso).origin, await this.ctx.storage.get('origen')), r = await fetch(m.aviso, { method: 'POST', redirect: 'manual', headers: { authorization: firma, ttl: '14400', urgency: 'high', topic: 'mi-dia', 'content-length': '0' } }); if (r.status === 404 || r.status === 410) await this.ctx.storage.put('moviles', (await this.ctx.storage.get('moviles') || []).filter(y => y.aviso !== m.aviso)); return r.status } catch { return -1 }
  }
}

const di = (x, status = 200) => status === 204 ? new Response(null, { status }) : Response.json(x, { status, headers: { 'cache-control': 'no-store' } })
const RUTAS = { 'GET ': 'baja', 'PUT ': 'sube', 'DELETE ': 'borra', 'POST /movil': 'movil', 'POST /suelta': 'suelta', 'POST /prueba': 'prueba' }
export default {
  async fetch(q, env) {
    const u = new URL(q.url), buzon = n => env.BUZON.get(env.BUZON.idFromName(n)); if (!u.pathname.startsWith('/api/')) return env.PAGINA.fetch(q)
    const o = q.headers.get('origin'); if (o && o !== u.origin) return di({ error: 'No vale.' }, 403); if (u.pathname === '/api/clave') return di({ clave: await buzon('claves').publica(), folio: 1 })
    const m = /^\/api\/b\/([0-9a-f]{32})(\/[a-z]+)?$/.exec(u.pathname), que = m && RUTAS[`${q.method} ${m[2] || ''}`], paso = /^Bearer ([\w-]{43})$/.exec(q.headers.get('authorization') || '')?.[1]; if (!que) return di({ error: 'No existe.' }, 404); if (!paso) return di({ fuera: true }, 404)
    let x; if (['PUT', 'POST'].includes(q.method)) { if (+(q.headers.get('content-length') || 0) > MAX + 5000) return di({ error: 'Hay demasiadas cosas guardadas para el buzón.' }, 413); try { x = await q.json() } catch { return di({ error: 'No vale.' }, 400) } }
    const { estado = 200, ...r } = await buzon('b-' + m[1]).pide({ id: m[1], paso, que, v: +(u.searchParams.get('v') || -1), cuerpo: x, origen: u.origin }); return di(r, estado)
  }
}
