/* El buzón de Mi día en el móvil, en Cloudflare. De momento solo prueba si los avisos llegan a su hora.
   El aviso va vacío: por Google no pasa nada escrito por el usuario, solo un toque para despertar al móvil */
import { DurableObject } from 'cloudflare:workers'
const MIN = 6e4, DIA = 864e5, b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), txt = t => new TextEncoder().encode(t)
/** Solo se escribe a los servicios de avisos de los navegadores: si no, el buzón serviría para llamar a cualquier sitio */
const SERVICIOS = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*notify\.windows\.com$/, /^([\w-]+\.)*push\.apple\.com$/]
const vale = (u, env) => { try { const x = new URL(u); return u.length < 1000 && (x.protocol === 'https:' && !x.port && SERVICIOS.some(r => r.test(x.hostname)) || !!env.PRUEBA_AVISOS && x.origin === env.PRUEBA_AVISOS) } catch { return false } }
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' }

export class Buzon extends DurableObject {
  /** Las claves con las que el buzón firma los avisos. Se hacen solas la primera vez y no salen de aquí. Las guarda el buzón «claves» */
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

  async alta(aviso, origen) { await this.ctx.storage.put({ aviso, origen }); if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + 7 * DIA); return this.ver() }
  async ver() { return { alta: !!await this.ctx.storage.get('aviso'), ahora: Date.now(), avisos: await this.ctx.storage.get('avisos') || [] } }
  /** Empieza una prueba: un aviso a cada uno de esos minutos */
  async empieza(minutos) { if (!await this.ctx.storage.get('aviso')) return null; const n = Date.now(); await this.ctx.storage.put('avisos', minutos.map(m => ({ minutos: m, cuando: n + m * MIN, enviado: 0, estado: 0, llegado: 0 }))); await this.ctx.storage.setAlarm(n + minutos[0] * MIN); return this.ver() }
  /** El móvil dice que le ha llegado uno. Van en orden: es el primero enviado que faltaba */
  async llego() { const l = await this.ctx.storage.get('avisos') || [], a = l.find(x => x.enviado && !x.llegado); if (a) { a.llegado = Date.now(); await this.ctx.storage.put('avisos', l) } return !!a }

  async alarm() {
    const l = await this.ctx.storage.get('avisos') || [], toca = l.filter(a => !a.enviado && a.cuando <= Date.now() + 500)
    for (const a of toca) { a.enviado = Date.now(); await this.ctx.storage.put('avisos', l); const e = await this.manda(); const y = await this.ctx.storage.get('avisos') || [], b = y.find(x => x.cuando === a.cuando); a.estado = e; if (b) { b.estado = e; a.llegado = b.llegado; await this.ctx.storage.put('avisos', y) } }
    const falta = (await this.ctx.storage.get('avisos') || []).filter(a => !a.enviado).map(a => a.cuando); if (falta.length) return this.ctx.storage.setAlarm(Math.min(...falta))
    if (toca.length) return this.ctx.storage.setAlarm(Date.now() + 7 * DIA)
    await this.ctx.storage.deleteAll() // una semana sin usarse: no se guarda nada
  }
  async manda() {
    const { aviso, origen } = Object.fromEntries(await this.ctx.storage.get(['aviso', 'origen'])); if (!aviso) return 0
    try { const firma = await this.env.BUZON.get(this.env.BUZON.idFromName('claves')).firma(new URL(aviso).origin, origen), r = await fetch(aviso, { method: 'POST', redirect: 'manual', headers: { authorization: firma, ttl: '14400', urgency: 'high', 'content-length': '0' } }); if (r.status === 404 || r.status === 410) await this.ctx.storage.delete('aviso'); return r.status } catch { return -1 }
  }
}

const di = (x, status = 200) => Response.json(x, { status, headers: { 'cache-control': 'no-store' } })
export default {
  async fetch(q, env) {
    const u = new URL(q.url), buzon = n => env.BUZON.get(env.BUZON.idFromName(n)); if (!u.pathname.startsWith('/api/')) return env.PAGINA.fetch(q)
    if (u.pathname === '/api/clave') return di({ clave: await buzon('claves').publica() })
    const m = /^\/api\/b\/([0-9a-f]{32})\/(alta|empieza|llego|ver)$/.exec(u.pathname); if (!m) return di({ error: 'No existe.' }, 404)
    const b = buzon('b-' + m[1]); if (m[2] === 'ver') return di(await b.ver())
    if (q.method !== 'POST') return di({ error: 'No vale.' }, 405); if (q.headers.get('origin') !== u.origin) return di({ error: 'No vale.' }, 403)
    if (+(q.headers.get('content-length') || 0) > 4000) return di({ error: 'Demasiado grande.' }, 413); let x; try { x = JSON.parse((await q.text()).slice(0, 4000) || '{}') } catch { return di({ error: 'No vale.' }, 400) }
    if (m[2] === 'llego') return di({ bien: await b.llego() })
    if (m[2] === 'alta') return vale(x?.aviso, env) ? di(await b.alta(x.aviso, u.origin)) : di({ error: 'Ese navegador no vale para los avisos.' }, 400)
    const l = x?.minutos; if (!Array.isArray(l) || !l.length || l.length > 6 || l.some((n, i) => typeof n !== 'number' || !(n >= 0 && n <= 240) || i && n <= l[i - 1])) return di({ error: 'No vale.' }, 400)
    const r = await b.empieza(l); return r ? di(r) : di({ error: 'Primero permite los avisos.' }, 409)
  }
}
