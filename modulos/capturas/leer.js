/* Prepara una captura para leerla: más grande, en gris y con la letra oscura sobre claro */
export async function paraLeer(c, escala = 1) {
  const k = Math.min(Math.max(1, Math.min(2, 2 / escala)), Math.sqrt(24e6 / (c.width * c.height))), m = 24 // en una captura las letras son pequeñas, salvo si Windows ya lo tiene todo ampliado. El borde ayuda cuando el texto toca la orilla
  const o = document.createElement('canvas'); o.width = Math.round(c.width * k) + 2 * m; o.height = Math.round(c.height * k) + 2 * m; const x = o.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'
  x.drawImage(c, m, m, o.width - 2 * m, o.height - 2 * m); const w = o.width - 2 * m, h = o.height - 2 * m, i = x.getImageData(m, m, w, h), d = i.data, n = new Uint32Array(256)
  for (let p = 0; p < d.length; p += 4) { const v = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8; d[p] = d[p + 1] = d[p + 2] = v; n[v]++ }
  let a = 0, medio = 0; while ((a += n[medio]) < w * h / 2) medio++
  if (medio < 128) for (let p = 0; p < d.length; p += 4) d[p] = d[p + 1] = d[p + 2] = 255 - d[p]
  const f = medio < 128 ? 255 - medio : medio; x.fillStyle = `rgb(${f},${f},${f})`; x.fillRect(0, 0, o.width, o.height); x.putImageData(i, m, m)
  const b = await new Promise(ok => o.toBlob(ok, 'image/png')); if (!b) throw new Error('no hay memoria suficiente.'); return new Uint8Array(await b.arrayBuffer())
}
