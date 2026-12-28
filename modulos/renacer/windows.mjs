/* Lo que solo se puede preguntar a Windows. Cada pregunta va separada de cómo se entiende la respuesta: así se prueba con ejemplos */
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const ps = orden => new Promise(ok => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;' + orden], { timeout: 20000, windowsHide: true, maxBuffer: 4e6 }, (e, out) => ok(e ? '' : out)))
const json = t => { try { const v = JSON.parse(t.replace(/^\uFEFF/, '')); return Array.isArray(v) ? v : v ? [v] : [] } catch { return [] } }

/** Discos y USB. DriveType: 2 es extraíble y 3 es fijo, aunque muchos discos externos se presentan como fijos */
export const entenderDiscos = (texto, sistema = 'C:') => json(texto).filter(d => d.Size > 0 && [2, 3].includes(d.DriveType) && d.DeviceID !== sistema)
  .map(d => ({ ruta: d.DeviceID + '\\', nombre: d.VolumeName || (d.DriveType === 2 ? 'USB' : 'Disco'), usb: d.DriveType === 2, libre: Number(d.FreeSpace), total: Number(d.Size), fat32: d.FileSystem === 'FAT32' })).sort((a, b) => b.usb - a.usb)
export const discos = async () => entenderDiscos(await ps('Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,VolumeName,DriveType,FreeSpace,Size,FileSystem | ConvertTo-Json'), process.env.SystemDrive || 'C:')

/** Certificados personales con clave. Los que se firman a sí mismos los crean los programas y no importan. El DNI no se enseña */
export const entenderCertificados = texto => json(texto).filter(c => c.Subject && c.Subject !== c.Issuer).map(c => ({
  nombre: (/CN=("[^"]+"|[^,]+)/.exec(c.Subject)?.[1] || 'Sin nombre').replace(/"/g, '').replace(/\s*[-–]?\s*(NIF|DNI|NIE)?\s*:?\s*[XYZ]?\d{7,8}[A-Z]?\b/gi, '').trim() || 'Sin nombre', caduca: c.Caduca }))
const certificados = async () => entenderCertificados(await ps("Get-ChildItem Cert:\\CurrentUser\\My | Where-Object HasPrivateKey | Select-Object Subject,Issuer,@{n='Caduca';e={$_.NotAfter.ToString('yyyy-MM-dd')}} | ConvertTo-Json"))
/** Solo los nombres de las redes, nunca sus claves */
export const entenderWifi = texto => [...new Set(texto.split(/\r?\n/).map(l => /^\s{2,}\S.*?\s+:\s(.+)$/.exec(l)?.[1].trim()).filter(Boolean))]
const wifi = async () => entenderWifi(await ps('netsh wlan show profiles'))

const NAVEGADORES = [['Chrome', 'LOCALAPPDATA', 'Google/Chrome/User Data'], ['Edge', 'LOCALAPPDATA', 'Microsoft/Edge/User Data'], ['Brave', 'LOCALAPPDATA', 'BraveSoftware/Brave-Browser/User Data'], ['Firefox', 'APPDATA', 'Mozilla/Firefox/Profiles'], ['Opera', 'APPDATA', 'Opera Software/Opera Stable']]
const hay = p => { try { return fs.readdirSync(p).length > 0 } catch { return false } }
const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0]
/** Frases para la lista: { idDelRecordatorio: 'Tienes…' }. Con carpetas de prueba también funciona fuera de Windows */
export async function mirar({ casa, documentos, env = process.env, windows = process.platform === 'win32' }) {
  const v = {}, local = env.LOCALAPPDATA || '', roam = env.APPDATA || '', nav = NAVEGADORES.filter(([, e, d]) => env[e] && hay(path.join(env[e], d))).map(n => n[0])
  if (nav.length) v.contrasenas = v.favoritos = `Usas ${lista(nav)}.`
  let paquetes = []; try { paquetes = fs.readdirSync(path.join(local, 'Packages')) } catch {}
  if (local && paquetes.some(p => /WhatsAppDesktop/i.test(p))) v.whatsapp = 'Tienes WhatsApp instalado.'
  if (local && fs.existsSync(path.join(local, 'Packages', paquetes.find(p => /MicrosoftStickyNotes/i.test(p)) || '-', 'LocalState', 'plum.sqlite'))) v.notas = 'Tienes notas guardadas.'
  if (roam && hay(path.join(roam, 'Thunderbird', 'Profiles'))) v.correo = 'Usas Thunderbird: el correo puede estar solo en este portátil.'
  for (const d of [path.join(documentos, 'Outlook Files'), path.join(documentos, 'Archivos de Outlook')]) { let l = []; try { l = fs.readdirSync(d) } catch {} if (l.some(f => /\.pst$/i.test(f))) v.correo = 'Hay correo de Outlook guardado solo en este portátil, en Documentos.' }
  if (hay(path.join(casa, 'Saved Games')) || hay(path.join(documentos, 'My Games'))) v.juegos = 'Hay partidas guardadas en este portátil.'
  if (windows) {
    const [c, w] = await Promise.all([certificados(), wifi()])
    if (c.length) v.certificados = c.slice(0, 3).map(x => `${x.nombre}, caduca el ${x.caduca.split('-').reverse().join('/')}`).join(' · ') + (c.length > 3 ? ` y ${c.length - 3} más` : '')
    else v.certificados = 'No he encontrado certificados personales en Windows. Si usas Firefox, mira también allí.'
    if (w.length) v.wifi = `Redes guardadas: ${w.slice(0, 3).join(', ')}${w.length > 3 ? ` y ${w.length - 3} más` : ''}.`
  }
  return v
}
