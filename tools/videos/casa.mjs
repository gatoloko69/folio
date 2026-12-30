/* Un ordenador inventado para los vídeos de Renacer y Pulso: sus carpetas y lo que contestaría Windows */
import fs from 'fs'
import path from 'path'
const GB = 1073741824, MB = 1048576, J = JSON.stringify, pon = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t) }, lleno = (f, mb) => pon(f, Buffer.alloc(mb * MB, 1))
export function casa(C) {
  for (const d of [C, C + ' USB']) fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(C + ' USB', { recursive: true })
  pon(C + '/.config/user-dirs.dirs', 'XDG_DESKTOP_DIR="$HOME/Escritorio"\nXDG_DOCUMENTS_DIR="$HOME/Documentos"\nXDG_PICTURES_DIR="$HOME/Imágenes"\n')
  for (const n of ['Factura luz', 'Factura agua']) lleno(`${C}/Documentos/Facturas/${n}.pdf`, 1); lleno(C + '/Documentos/Contrato.pdf', 2); lleno(C + '/Escritorio/Ideas.docx', 1); for (let i = 1; i < 9; i++) lleno(`${C}/Imágenes/Vacaciones ${i}.jpg`, 5)
  return { HOME: C, XDG_CONFIG_HOME: C + '/.config' }
}
export function portatil(C, datos) {
  const env = casa(C), B = C + ' bin', R = C + ' resp', PF = 'C:\\Program Files\\', dia = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
  for (const d of [B, R]) fs.rmSync(d, { recursive: true, force: true })
  const pr = (p, n, r, m) => ({ p, n, r, m: m * MB, c: 0, d: 0 }), CH = PF + 'Google\\Chrome\\chrome.exe', JU = PF + 'Juegoteca\\Juegoteca.exe'
  const antes = [pr(0, 'System Idle Process', null, 0), pr(4, 'System', null, 1), pr(10, 'chrome.exe', CH, 900), pr(11, 'chrome.exe', CH, 1500), pr(20, 'Juegoteca.exe', JU, 420), pr(21, 'Charla.exe', 'C:\\Users\\ana\\Charla\\Charla.exe', 380), pr(30, 'MsMpEng.exe', null, 260), pr(31, 'svchost.exe', null, 520)]
  const suma = { 0: 8.4e7, 10: 2.4e7, 20: 2.4e6 }, resp = {
    procesos: { ms: 3000, antes, despues: antes.map(p => ({ ...p, c: suma[p.p] || 0 })), discoAntes: { n: '0 C:', q: 0, b: 0 }, discoDespues: { n: '0 C:', q: 3e6, b: 3e7 }, privada: { 10: 700 * MB, 11: 1400 * MB }, nombres: { [CH]: 'Google Chrome', [JU]: 'Juegoteca' } },
    equipo: { zonas: { n: 'z', t: 3242, k: 324, l: 100 }, discos: { n: 'Disco Ejemplo', s: 0, m: 4 }, grafica: 'Ejemplo 4000, 48' },
    arranque: { programas: [{ nombre: 'Juegoteca', exe: JU, orden: JU, que: 'Juegoteca', b: 2 }, { nombre: 'Charla', exe: 'C:\\Users\\ana\\Charla\\Charla.exe', orden: 'Charla.exe', que: 'Charla', b: 2 }], tienda: [] },
    lentos: { estado: 'denegado', eventos: [] }, drivers: { drivers: [{ i: 'PCI\\B', n: 'Wifi Ejemplo', v: '22.1', f: '2026-09-02', p: 'Red SA', c: 'NET' }], mal: [] }, cambios: { windows: [], instalados: [], apagones: [] }, raiz: { archivos: [] }, permiso: 'no',
    piezas: { memoria: { b: 8 * GB, t: 26 }, huecos: 2, plan: '381b4222-f694-41f0-9685-ff5bb260df2e', modo: '961cc777-2547-4f9d-8174-7d86181b8a7a' }
  }
  for (const [n, v] of Object.entries(resp)) pon(`${R}/${n}`, typeof v === 'string' ? v : '\uFEFF' + J(v))
  for (const [n, t] of [['powershell.exe', `#!/bin/sh\nq=$(printf %s "$4" | sed -n 's/^# pulso://p')\ncat "${R}/$q"\n`], ['powercfg.exe', `#!/bin/sh\nprintf '<Battery><DesignCapacity>70000</DesignCapacity><FullChargeCapacity>62000</FullChargeCapacity></Battery>' > "$4"\n`]]) { pon(`${B}/${n}`, t); fs.chmodSync(`${B}/${n}`, 0o755) }
  lleno(C + '/Descargas/Película.mkv', 260); lleno(C + '/Descargas/Instalador antiguo.exe', 60); lleno(C + '/Vídeos/Viaje.mp4', 90); lleno(C + '/$Recycle.Bin/x/borrado.bin', 310)
  pon(datos + '/modulos/pulso/historia.json', J([{ fecha: dia(30), libre: 140 * GB, memoria: 55, solos: 2, bateria: 90, grados: 48 }]))
  return { ...env, PATH: B + ':' + process.env.PATH, FOLIO_PULSO_WINDOWS: '1', FOLIO_PULSO_RAIZ: C, FOLIO_PULSO_EJEMPLO: J({ memoria: { total: 7.9 * GB, libre: GB }, disco: { total: 476 * GB, libre: 41 * GB }, dias: 2.4 }) }
}
