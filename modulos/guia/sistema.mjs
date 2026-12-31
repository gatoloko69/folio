/* Qué vídeos hay, qué novedades ha visto ya esta persona y la tira del inicio */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const AQUI = path.dirname(fileURLToPath(import.meta.url)), corta = v => v.replace(/\.0$/, '')
export const mayor = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
/** NOVEDADES.md, en trozos: una sección por versión */
export const secciones = t => t.split(/^## /m).slice(1).map(s => { const [v, ...l] = s.split(/\r?\n/); return { version: v.trim(), puntos: l.filter(x => x.startsWith('- ')).map(x => x.slice(2).trim()) } }).filter(s => /^\d+\.\d+\.\d+$/.test(s.version) && s.puntos.length)

export default s => {
  const lee = f => fs.readFileSync(f, 'utf8'), version = JSON.parse(lee(path.join(s.programa, 'package.json'))).version
  const videos = () => { try { return JSON.parse(lee(path.join(AQUI, 'videos', 'lista.json'))).filter(v => fs.existsSync(path.join(AQUI, 'videos', v.id + '.webm'))) } catch { return [] } }
  const novedades = () => { try { return secciones(lee(path.join(s.programa, 'NOVEDADES.md'))).filter(n => !mayor(n.version, version)) } catch { return [] } }
  let datos = s.leer('estado', null)
  const apunta = x => { datos = { ...datos, ...x }; s.guardar('estado', datos) }
  /** Mientras se termina de actualizar, la versión de antes sigue al lado (modulos/actualizar/aplicar.ps1): así se cuenta todo lo nuevo desde ella, no solo lo último */
  const previa = () => { try { const v = JSON.parse(lee(path.join(s.programa, '.anterior', 'package.json'))).version; return mayor(version, v) ? v : null } catch { return null } }
  /* La primera vez que hay guía: a quien estrena Folio se le da la bienvenida; a quien ya lo usaba, solo lo nuevo de esta versión */
  const empieza = () => { if (datos) return; const antes = previa(), estrena = !['recents.json', 'theme.json', 'usos.json'].some(f => fs.existsSync(path.join(s.datos, f))), l = novedades(); apunta({ bienvenida: estrena, vista: estrena ? version : antes || l.find(n => n.version !== version)?.version || version, vistos: [] }) }
  const nuevas = () => novedades().filter(n => mayor(n.version, datos.vista))
  return {
    arrancar: empieza,
    estado: () => { empieza(); return { version, videos: videos(), novedades: novedades(), nuevas: nuevas().map(n => n.version), bienvenida: datos.bienvenida, vistos: datos.vistos } },
    visto: id => { if (!datos.vistos.includes(id)) apunta({ vistos: [...datos.vistos, String(id)] }) },
    bienvenido: () => { if (datos.bienvenida) { apunta({ bienvenida: false }); s.avisar('cartel') } },
    enterado: () => { if (datos.vista !== version) { apunta({ vista: version }); s.avisar('cartel') } },
    /** La X de la tira: no vuelve a salir hasta la próxima versión. Los vídeos siguen en el botón de ayuda */
    luego: () => apunta(datos.bienvenida ? { bienvenida: false } : { vista: version }),
    cartel: () => {
      empieza(); const l = videos()
      if (datos.bienvenida) return l.length ? { titulo: 'Te damos la bienvenida a Folio', texto: 'Míralo en un minuto. Los vídeos se quedan siempre en el botón de ayuda, arriba.', boton: 'Ver cómo funciona' } : null
      const n = nuevas(); return n.length ? { titulo: `Folio se ha actualizado: esto trae la ${corta(n[0].version)}`, texto: n[0].puntos[0] + (n.length > 1 ? ` También, lo nuevo de ${n.length === 2 ? 'otra versión' : `otras ${n.length - 1} versiones`} que te has saltado.` : ''), boton: 'Ver novedades' } : null
    }
  }
}
