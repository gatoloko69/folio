/* Cómo se habla con cada IA. Aquí no hay claves ni se guarda nada: quien llama pone la suya (sistema.mjs) */
export const OR = 'https://openrouter.ai', CLAUDE = 'https://api.anthropic.com', LOCAL = 'http://127.0.0.1:11434'
export const NOMBRE = { openrouter: 'OpenRouter', claude: 'Claude', local: 'la IA de este ordenador', otra: 'tu IA' }
export const fallo = (m, tipo) => Object.assign(new Error(m), { tipo })
const limpia = u => String(u).trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '')
/** Solo https, o http si es este mismo ordenador: una clave no puede viajar a la vista */
export function direccion(u) { let x; try { x = new URL(limpia(u)) } catch { throw fallo('Esa dirección no vale. Tiene que empezar por https://') } if (x.protocol !== 'https:' && !(x.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(x.hostname)) || x.username) throw fallo('Esa dirección no vale. Tiene que empezar por https://'); return limpia(x.href) }
async function pide(red, url, o = {}, cual = 'otra') {
  let r; const { json, ...resto } = o
  try { r = await red(url, { ...resto, ...(json ? { method: 'POST', body: JSON.stringify(json) } : {}), headers: { ...(json ? { 'content-type': 'application/json' } : {}), ...o.headers }, credentials: 'omit', redirect: 'error' }) } catch (e) {
    if (o.signal?.aborted) throw fallo(o.signal.reason?.name === 'TimeoutError' ? 'Ha tardado demasiado en contestar. Prueba otra vez.' : 'Parado.', o.signal.reason?.name === 'TimeoutError' ? 'lenta' : 'parado')
    throw fallo(cual === 'local' ? 'No encuentro la IA de este ordenador. Abre Ollama y prueba otra vez.' : 'No se puede llegar a ' + NOMBRE[cual] + '. Comprueba que hay internet.', 'red')
  }
  let x = null; try { x = await r.json() } catch (e) { if (o.signal?.aborted) throw fallo('Parado.', 'parado') }
  if (r.ok && !x?.error) return x
  const c = r.ok ? +x.error.code || 500 : r.status, dice = String(x?.error?.message || x?.error || ''), n = NOMBRE[cual]
  if (c === 401 || c === 403) throw fallo(c === 401 ? `La clave ya no vale. Conecta ${n} otra vez.` : `${n[0].toUpperCase() + n.slice(1)} no ha dejado hacer esa pregunta con tu cuenta.`, 'clave')
  if (c === 402 || /credit balance|insufficient (?:credits|quota)/i.test(dice)) throw fallo(cual === 'claude' ? 'No queda saldo en tu cuenta de Claude. Se carga en su página.' : 'Tu cuenta no tiene saldo para eso. Folio no ha gastado nada.', 'saldo')
  if (c === 429) throw fallo(cual === 'openrouter' ? 'Hoy ya no quedan preguntas gratis, o hay mucha gente. Prueba en un rato.' : 'Demasiadas preguntas seguidas. Espera un poco.', 'tope')
  if (c === 413 || /context|too long|too many tokens/i.test(dice)) throw fallo('Es demasiado largo para esta IA. Prueba con un documento más corto.', 'largo')
  if (c === 404 && cual === 'local') throw fallo('Ese modelo ya no está en Ollama. Elige otro en Conectar una IA.', 'modelo')
  if (c >= 500) throw fallo(`${n[0].toUpperCase() + n.slice(1)} no contesta ahora. Prueba en un rato.`, 'caida')
  throw fallo('La IA no ha aceptado la pregunta' + (dice ? ': ' + dice.slice(0, 160) : '.'), 'otro')
}
/** Las gratis de OpenRouter que ni guardan lo escrito ni aprenden de ello, según su propia lista. La que se sabe que va bien, primero */
const PRIMERO = ['z-ai/glm-5.3:free'], cero = p => p && +p.prompt === 0 && +p.completion === 0 && !(+p.request > 0)
export async function gratis(red, signal) {
  const [m, z] = await Promise.all([pide(red, OR + '/api/v1/models', { signal }, 'openrouter'), pide(red, OR + '/api/v1/endpoints/zdr', { signal }, 'openrouter')])
  const vale = new Map(); for (const e of z?.data || []) if (/:free$/.test(e.model_id) && cero(e.pricing) && e.safety_retention === false && e.tag) vale.set(e.model_id, [...(vale.get(e.model_id) || []), String(e.tag)])
  return (m?.data || []).filter(x => vale.has(x.id) && cero(x.pricing) && x.context_length >= 32000 && x.architecture?.output_modalities?.join() === 'text' && !/toolcall|decider|guard|embed|rerank/i.test(x.id)).sort((a, b) => PRIMERO.includes(b.id) - PRIMERO.includes(a.id) || b.context_length - a.context_length).map(x => ({ id: x.id, sitios: vale.get(x.id) }))
}
/** Una pregunta. Devuelve el texto de la respuesta. «max» es lo larga que puede ser */
export async function pregunta(red, c, { sistema, mensajes, max = 2000, signal }) {
  const abierta = [{ role: 'system', content: sistema }, ...mensajes], llave = { authorization: 'Bearer ' + c.llave }; let x, t
  if (c.cual === 'claude') {
    x = await pide(red, CLAUDE + '/v1/messages', { signal, headers: { 'x-api-key': c.llave, 'anthropic-version': '2026-10-21' }, json: { model: c.modelo, max_tokens: max + 4000, system: sistema, messages: mensajes, output_config: { effort: 'low' } } }, 'claude')
    if (x.stop_reason === 'refusal') throw fallo('Claude ha preferido no contestar a eso.', 'no'); t = (x.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n')
    return acaba(t, x.stop_reason === 'max_tokens')
  }
  if (c.cual === 'local') { x = await pide(red, LOCAL + '/api/chat', { signal, json: { model: c.modelo, messages: abierta, stream: false, think: false, keep_alive: '5m', options: { num_ctx: 8192, num_predict: max } } }, 'local'); return acaba(x.message?.content, x.done_reason === 'length') }
  if (c.cual === 'openrouter') {
    const l = c.modelos.slice(0, 3) // el precio máximo es cero: si algo no es gratis, OpenRouter lo rechaza en vez de cobrarlo
    x = await pide(red, OR + '/api/v1/chat/completions', { signal, headers: llave, json: { models: l.map(m => m.id), messages: abierta, max_tokens: max + 4000, reasoning: { effort: 'low', exclude: true }, provider: { only: [...new Set(l.flatMap(m => m.sitios))], zdr: true, data_collection: 'deny', max_price: { prompt: 0, completion: 0, request: 0 } } } }, 'openrouter')
  } else x = await pide(red, c.url + '/chat/completions', { signal, headers: c.llave ? llave : {}, json: { model: c.modelo, messages: abierta } }, 'otra')
  const r = x.choices?.[0]; if (r?.error) throw fallo('La IA se ha cortado a medias. Prueba otra vez.', 'caida'); t = r?.message?.content
  return acaba(Array.isArray(t) ? t.map(p => p.text || '').join('') : t, r?.finish_reason === 'length')
}
function acaba(t, cortada) { t = String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim(); if (!t) throw fallo('La IA no ha contestado nada. Prueba a preguntarlo de otra manera.', 'vacia'); return { texto: t, cortada: !!cortada } }
/** ¿Vale esta clave? Sin hacer ninguna pregunta, para no gastar */
export async function prueba(red, c, signal) {
  if (c.cual === 'claude') { const x = await pide(red, CLAUDE + '/v1/models?limit=100', { signal, headers: { 'x-api-key': c.llave, 'anthropic-version': '2026-10-21' } }, 'claude'); const l = (x.data || []).map(m => m.id); return l.includes('claude-haiku-5-5') || !l.length ? 'claude-haiku-5-5' : l.find(i => /haiku/.test(i)) || l[0] }
  if (c.cual === 'openrouter') { await pide(red, OR + '/api/v1/key', { signal, headers: { authorization: 'Bearer ' + c.llave } }, 'openrouter'); return null }
  if (c.cual === 'otra') { await pregunta(red, c, { sistema: 'Contesta solo: sí', mensajes: [{ role: 'user', content: '¿Funcionas?' }], signal }); return c.modelo }
}
export const modelosLocales = async (red, signal) => ((await pide(red, LOCAL + '/api/tags', { signal }, 'local')).models || []).map(m => ({ id: m.name, peso: m.size })).filter(m => !/embed/i.test(m.id))
/** Baja un modelo a Ollama y va diciendo por dónde va, de 0 a 1 */
export async function baja(red, modelo, va, signal) {
  let r; try { r = await red(LOCAL + '/api/pull', { method: 'POST', body: JSON.stringify({ model: modelo, stream: true }), signal }) } catch { throw fallo(signal?.aborted ? 'Parado.' : 'No encuentro la IA de este ordenador. Abre Ollama y prueba otra vez.', signal?.aborted ? 'parado' : 'red') }
  if (!r.ok) throw fallo('Ollama no ha podido bajarlo.'); const d = new TextDecoder(); let resto = '', bien = false
  const linea = s => { if (!s.trim()) return; const x = JSON.parse(s); if (x.error) throw fallo('Ollama no ha podido bajarlo: ' + String(x.error).slice(0, 120)); if (x.total > 1e6) va((x.completed || 0) / x.total); if (x.status === 'success') bien = true }
  try { for await (const b of r.body) { resto += d.decode(b, { stream: true }); const l = resto.split('\n'); resto = l.pop(); l.forEach(linea) } linea(resto) } catch (e) { throw Object.hasOwn(e, 'tipo') ? e : fallo(signal?.aborted ? 'Parado.' : 'La descarga se ha cortado. Al seguir, continúa por donde iba.', signal?.aborted ? 'parado' : 'red') }
  if (!bien) throw fallo('La descarga se ha cortado. Al seguir, continúa por donde iba.', 'red')
}
