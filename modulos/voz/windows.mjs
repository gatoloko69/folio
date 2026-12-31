// Entender la voz en un Windows de verdad. La lanza GitHub (.github/workflows/probar-voz.yml): baja el modelo de su sitio, fabrica dos frases con una voz de ordenador y pasa la prueba
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createRequire } from 'node:module'
import { execSync, spawnSync } from 'node:child_process'
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'voz-')), V = path.join(T, 'v'); fs.mkdirSync(V); const baja = async (u, f) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())) }
const O = /'(https:[^']+)'/.exec(fs.readFileSync(new URL('./sistema.mjs', import.meta.url), 'utf8'))[1]; await Promise.all(['tokens.txt', 'model.int8.onnx'].map(n => baja(O + n, path.join(V, n))))
await baja('https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-es_ES-davefx-medium.tar.bz2', path.join(T, 't.tar.bz2')); execSync('tar -xf t.tar.bz2', { cwd: T })
fs.writeFileSync(path.join(T, 'package.json'), '{}'); execSync('npm i sherpa-onnx@1.12.33 --ignore-scripts --no-audit --no-fund', { cwd: T, stdio: 'inherit' })
process.chdir(path.join(T, 'vits-piper-es_ES-davefx-medium')); const s = createRequire(path.join(T, 'x.js'))('sherpa-onnx'), t = s.createOfflineTts({ offlineTtsModelConfig: { offlineTtsVitsModelConfig: { model: 'es_ES-davefx-medium.onnx', tokens: 'tokens.txt', dataDir: 'espeak-ng-data' }, numThreads: 1 }, maxNumSentences: 1 })
for (const [n, x] of [['a', 'dentista el martes a las diez y media'], ['b', 'qué me falta']]) {
  const g = t.generate({ text: x, sid: 0, speed: 1 }), hz = g.sampleRate, m = new Int16Array(g.samples.length + hz * 13); g.samples.forEach((v, i) => { m[hz + i] = Math.max(-1, Math.min(1, v)) * 32767 })
  const h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + m.byteLength, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(hz, 24); h.writeUInt32LE(hz * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(m.byteLength, 40); fs.writeFileSync(path.join(V, n + '.wav'), Buffer.concat([h, Buffer.from(m.buffer)]))
}
process.chdir(path.join(import.meta.dirname, '..', '..')); const r = spawnSync(process.execPath, ['modulos/voz/prueba.mjs'], { encoding: 'utf8', env: { ...process.env, VOZ_REAL: V }, timeout: 300000 }); console.log(r.stdout + r.stderr)
process.exit(/^FALLA|^\[err\]/m.test(r.stdout) || r.status ? 1 : 0)
