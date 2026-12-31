/* Aparte, para que Folio no se pare mientras entiende. Se cierra entero cuando no hace falta, y devuelve la memoria */
import { parentPort, workerData } from 'node:worker_threads'
import { createRequire } from 'node:module'
const s = createRequire(import.meta.url)('sherpa-onnx'), HZ = 16000
const r = s.createOfflineRecognizer({ modelConfig: { nemoCtc: { model: workerData.modelo }, tokens: workerData.letras, numThreads: 1 } })
parentPort.on('message', ({ n, voz }) => {
  try { const a = new Float32Array(voz.length + HZ * .8); a.set(voz, HZ * .4); const c = r.createStream(); try { c.acceptWaveform(HZ, a); r.decode(c); parentPort.postMessage({ n, texto: r.getResult(c).text || '' }) } finally { c.free() } } // con un poco de silencio antes y después, o se come la primera y la última palabra
  catch (e) { parentPort.postMessage({ n, error: e.message }) }
}); parentPort.postMessage({ listo: true })
