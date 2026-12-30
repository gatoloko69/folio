// Solo en Windows (lo lanza GitHub, .github/workflows/probar-firma.yml): firma con certificados de verdad del almacén de Windows, en los tres sitios donde puede estar la clave
import { execFileSync } from 'child_process'
import fs from 'fs'
import { lista, firmar } from '../src/certificados.mjs'
import { prepara, termina } from '../src/firma.mjs'
const T = 'C:\\firma', FOTOS = 'C:\\fotos'; for (const d of [T, FOTOS]) fs.mkdirSync(d, { recursive: true })
let mal = 0; const paso = async (n, fn) => { const t = Date.now(); try { console.log('OK  ', n, JSON.stringify(await fn()) ?? '', `(${((Date.now() - t) / 1000).toFixed(1)} s)`) } catch (e) { mal++; console.log('FALLA', n, e.stack.slice(0, 900)) } }, cierto = (x, m) => { if (!x) throw new Error(m); return x }
const ps = (c, env = {}) => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop';" + c], { encoding: 'utf8', env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath')), ...env } }).trim()
ps(`$ca=New-SelfSignedCertificate -Subject 'CN=AC de prueba, O=Autoridad Inventada, C=ES' -KeyUsage CertSign -CertStoreLocation Cert:\\CurrentUser\\My -TextExtension @('2.5.29.19={text}CA=true')
$o=@{ Signer=$ca; CertStoreLocation='Cert:\\CurrentUser\\My'; KeyUsage=@('DigitalSignature','NonRepudiation') }
$a=New-SelfSignedCertificate @o -Subject 'CN=ANTIGUA GIL ANA - 12345678Z' -Provider 'Microsoft Enhanced Cryptographic Provider v1.0' -KeySpec Signature
$b=New-SelfSignedCertificate @o -Subject 'CN=MODERNO SOL LUIS - 87654321X' -Provider 'Microsoft Software Key Storage Provider'
$c=New-SelfSignedCertificate @o -Subject 'CN=CURVA RUIZ EVA - 11111111H' -KeyAlgorithm ECDSA_nistP256 -CurveExport CurveName
$x=New-SelfSignedCertificate @o -Subject 'CN=INTERCAMBIO PAZ LEO - 22222222J' -Provider 'Microsoft Strong Cryptographic Provider' -KeySpec KeyExchange`)
// comprobación que no es de Folio: la de .NET, sobre los bytes que la firma dice cubrir
const comprueba = f => { const b = fs.readFileSync(f), m = /\/ByteRange\s*\[\s*0 (\d+) (\d+) (\d+)/.exec(b.toString('latin1')), [n, c, d] = m.slice(1).map(Number), h = Buffer.from(b.toString('latin1', n + 1, c - 1), 'hex'); cierto(c + d === b.length, 'no cubre el archivo'); fs.writeFileSync(T + '\\datos', Buffer.concat([b.subarray(0, n), b.subarray(c)])); fs.writeFileSync(T + '\\cms', h.subarray(0, 4 + h.readUInt16BE(2)))
  return ps("Add-Type -AssemblyName System.Security;$i=New-Object Security.Cryptography.Pkcs.ContentInfo (,[IO.File]::ReadAllBytes('C:\\firma\\datos'));$s=New-Object Security.Cryptography.Pkcs.SignedCms $i,$true;$s.Decode([IO.File]::ReadAllBytes('C:\\firma\\cms'));$s.CheckSignature($true);[string]$s.Certificates.Count+' '+$s.SignerInfos[0].Certificate.Subject") }
let l = []
await paso('lee los certificados', async () => { l = await lista(); cierto(l.length === 4, 'hay ' + l.map(c => c.nombre)); return l.map(c => [c.nombre, c.nif, c.emisor, c.vale]) })
for (const c of l) await paso('firma con ' + c.nombre, async () => { const p = prepara({ bytes: fs.readFileSync('test/datos/contrato.pdf'), cert: c.der, nombre: c.nombre }), { firma, cadena } = await firmar(c.huella, p.firmar), f = T + '\\' + c.nif + '.pdf'; fs.writeFileSync(f, termina(p, firma, cadena)); return comprueba(f) })
await paso('certificado que ya no está', async () => { try { await firmar('0'.repeat(40), Buffer.from('x')) } catch (e) { return cierto(e.user && e.message, 'sin mensaje') } throw new Error('no ha fallado') })
await paso('desde Folio', async () => {
  process.env.FOLIO_DATA = T + '\\datos-folio'; const { launch } = await import('./abrir.mjs'), D = T + '\\Peña firmado.pdf'; fs.copyFileSync('test/datos/contrato.pdf', T + '\\Peña.pdf'); const { app, w } = await launch(T + '\\Peña.pdf'); w.setDefaultTimeout(30000)
  try { await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }) }, D); await w.locator('.tab.on', { hasText: 'Peña' }).waitFor(); await w.keyboard.press('Control+k'); await w.keyboard.type('fnmt'); await w.waitForTimeout(800); await w.keyboard.press('Enter'); await w.locator('.certs button', { hasText: 'ANTIGUA' }).click(); await w.screenshot({ path: FOTOS + '\\elegir.png' }); await w.locator('.dlg footer .pri').click(); await w.locator('.grab button', { hasText: 'Firmar aquí' }).click(); await w.locator('.tab.on', { hasText: 'firmado' }).waitFor(); await w.waitForTimeout(1500); return comprueba(D) } finally { await w.screenshot({ path: FOTOS + '\\firmado.png' }).catch(() => {}); await app.evaluate(({ app }) => app.exit(0)).catch(() => {}) }
})
console.log(mal ? `\n${mal} con fallos` : '\nTodo bien'); process.exit(mal ? 1 : 0)
