/* Los accesos de «Enviar a» de Windows, y el trabajo con los archivos. Nunca se escribe sobre un original */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ORDENES, orden, tipo, RARA } from './ordenes.js'
import { esHeic } from '../imagenes/heic.mjs'
export default s => {
  const { shell, app } = s.electron, hechos = new Set(), PRUEBA = process.env.FOLIO_ENVIAR, puede = s.windows || !!PRUEBA
  /* ---------- «Enviar a»: un acceso directo por orden, en la carpeta que Windows tiene para eso ---------- */
  const carpeta = () => PRUEBA || path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'SendTo'), lnk = o => path.join(carpeta(), `Folio - ${o.titulo}.lnk`)
  const quiere = o => ({ target: process.execPath, args: `"${s.programa}" --folio=derecho:${o.clave}`, cwd: s.programa, icon: path.join(s.programa, 'assets', 'folio2.ico'), iconIndex: 0, description: o.texto, appUserModelId: 'es.folio.pdf' })
  const lee = o => { try { return PRUEBA ? JSON.parse(fs.readFileSync(lnk(o), 'utf8')) : shell.readShortcutLink(lnk(o)) } catch { return null } }
  const nuestro = (o, l = lee(o)) => !!l?.args?.includes('--folio=derecho:' + o.clave)
  const escribe = o => { let ok; try { ok = PRUEBA ? (fs.writeFileSync(lnk(o), JSON.stringify(quiere(o))), true) : shell.writeShortcutLink(lnk(o), fs.existsSync(lnk(o)) ? 'replace' : 'create', quiere(o)) } catch {} if (!ok) throw s.error('Windows no ha dejado añadirlo al botón derecho.') }
  const estado = () => ({ puede, puestas: puede ? ORDENES.filter(o => nuestro(o)).map(o => o.clave) : [] })
  /** Si has movido la carpeta de Folio, los accesos apuntarían al sitio de antes. Y si cambia el icono, se pone el nuevo */
  const repara = () => { if (puede) for (const o of ORDENES) { const l = lee(o), q = quiere(o); if (nuestro(o, l) && (l.target.toLowerCase() !== q.target.toLowerCase() || l.args !== q.args || (l.icon || '').toLowerCase() !== q.icon.toLowerCase())) escribe(o) } }

  /* ---------- archivos ---------- */
  const falla = (e, f) => e.user || e.code === 'password' ? e : s.error(e.code === 'ENOSPC' ? 'No queda sitio en el disco.' : e.code === 'ENOENT' ? `«${path.basename(f)}» ya no está.` : ['EPERM', 'EACCES', 'EROFS', 'EBUSY'].includes(e.code) ? `No se puede leer o escribir junto a «${path.basename(f)}». Puede estar abierto en otro programa o ser una carpeta protegida.` : e.message)
  const con = (f, fn) => fn().catch(e => { throw falla(e, f) })
  const orden_ = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' })
  const sitio = (de, sub) => sub ? path.join(path.dirname(de), path.basename(sub)) : path.dirname(de)
  /** Guarda un documento del motor con un nombre libre y lo suelta */
  const saca = async (id, dir, nombre) => { try { await fs.promises.mkdir(dir, { recursive: true }); const f = await s.motor('freeName', { dir, base: nombre, ext: '.pdf' }), r = await s.motor('save', { id, path: f, backupDir: s.copias() }); hechos.add(f); return { ruta: f, bytes: r.size } } finally { s.motor('close', { id }).catch(() => {}) } }
  const temporal = async (bytes, fn) => { const d = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'folio-d-')); try { const f = path.join(d, 'foto.jpg'); await fs.promises.writeFile(f, bytes); return await fn(f) } finally { await fs.promises.rm(d, { recursive: true, force: true }).catch(() => {}) } }
  /** Lo que el motor de PDF puede abrir: fotos y PDF tal cual; Word, Excel y PowerPoint, convertidos */
  const abrible = async f => ['pdf', 'foto'].includes(tipo(f)) ? f : (await s.aPdf(f)).path
  /** Hay fotos de iPhone con el nombre cambiado a .jpg: se miran por dentro */
  const rara = async f => { if (RARA.test(f)) return true; let h; try { h = await fs.promises.open(f); const b = Buffer.alloc(96), { bytesRead } = await h.read(b, 0, 96, 0); return esHeic(b.subarray(0, bytesRead)) } catch { return false } finally { await h?.close() } }
  return {
    /** Lo llama Folio al abrirse: si se ha movido la carpeta, los accesos siguen valiendo sin entrar aquí */
    arrancar: () => repara(),
    estado: () => { try { repara() } catch {} return estado() },
    poner({ clave, si }) {
      if (!puede) throw s.error('Esto solo funciona en Windows.'); const o = orden(clave); if (!o) throw s.error('No existe esa orden.')
      if (si) { if (fs.existsSync(lnk(o)) && !nuestro(o)) throw s.error('Ya hay otro acceso con ese nombre en «Enviar a».'); escribe(o) } else if (nuestro(o)) fs.rmSync(lnk(o), { force: true }); return estado()
    },
    async usar({ clave }) { const o = orden(clave), l = await s.elegirArchivos(o.titulo, [{ name: 'Archivos', extensions: ['pdf', 'docx', 'doc', 'odt', 'rtf', 'txt', 'xlsx', 'xlsm', 'xls', 'ods', 'pptx', 'ppt', 'jpg', 'jpeg', 'jfif', 'png', 'webp', 'avif', 'heic', 'heif', 'bmp', 'gif', 'tif', 'tiff'].filter(e => o.acepta('x.' + e)) }]); if (l.length) s.ventana(clave, l); return l.length },
    /** Las carpetas valen por lo que tienen dentro, sin entrar en las de más adentro */
    async preparar({ clave, archivos }) {
      const o = orden(clave); if (!o) throw s.error('No existe esa orden.'); const si = [], no = []
      for (const r of archivos) try { if ((await fs.promises.stat(r)).isDirectory()) { for (const n of await fs.promises.readdir(r)) if (!/^(~\$|\.)/.test(n) && o.acepta(n)) si.push(path.join(r, n)) } else (o.acepta(r) ? si : no).push(r) } catch { no.push(r) }
      const l = []; for (const f of [...new Set(si)].sort((a, b) => orden_(path.basename(a), path.basename(b)))) try { const t = await fs.promises.stat(f); if (t.isFile()) l.push({ ruta: f, tipo: tipo(f), bytes: t.size, ...(tipo(f) === 'foto' && await rara(f) ? { rara: true } : {}) }) } catch { no.push(f) }
      return { lista: l, no }
    },
    /** Cuántas páginas tiene un PDF, o si pide contraseña */
    mirar: async ({ ruta, clave }) => { try { return { paginas: (await s.motor('peek', { path: ruta, password: clave })).pages } } catch (e) { if (e.code === 'password') return { cerrado: true }; throw falla(e, ruta) } },
    unir: ({ lista, nombre }) => con(lista[0].ruta, async () => {
      const d = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'folio-d-'))
      try {
        const files = []; for (const [i, x] of lista.entries()) { let p = x.ruta; if (x.jpg) { p = path.join(d, i + '.jpg'); await fs.promises.writeFile(p, x.jpg) } else p = await abrible(p); files.push({ path: p, name: path.basename(x.ruta).replace(/\.[^.]+$/, ''), password: x.clave }) }
        const r = await s.motor('merge', { files }), limpio = String(nombre).replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').replace(/\.pdf$/i, '').slice(0, 120) || 'Documento unido'
        return { ...await saca(r.id, sitio(lista[0].ruta, ''), limpio), paginas: r.pages.length }
      } finally { await fs.promises.rm(d, { recursive: true, force: true }).catch(() => {}) }
    }),
    pasar: ({ ruta, jpg, sub }) => con(ruta, async () => { const va = async f => { const r = await s.motor('open', { path: f }); return saca(r.id, sitio(ruta, sub), path.basename(ruta).replace(/\.[^.]+$/, '')) }; return jpg ? temporal(jpg, va) : va(await abrible(ruta)) }),
    /** Si no ahorra al menos un 3 %, no se guarda nada */
    reducirPdf: ({ ruta, clave, nivel, sub, cola }) => con(ruta, async () => { const r = await s.motor('compress', { src: { path: ruta, password: clave }, level: nivel }); if (r.same) return { igual: true }; if (r.after > r.before * 0.97) { s.motor('close', { id: r.id }).catch(() => {}); return { igual: true } } return saca(r.id, sitio(ruta, sub), path.basename(ruta).replace(/\.[^.]+$/, '') + cola) }),
    sitio: ({ ruta, sub }) => sitio(ruta, sub),
    apuntar: f => { if (fs.existsSync(f)) hechos.add(f) },
    ensenar: f => { if (hechos.has(f)) shell.showItemInFolder(f) },
    abrir: f => { if (hechos.has(f)) s.abrirEnFolio([f]) }
  }
}
