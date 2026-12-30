/* Los certificados de Windows. Folio no ve nunca la clave privada: le pide a Windows que firme, y si hace falta es Windows quien pregunta el PIN */
import { execFile } from 'node:child_process'
import { X509Certificate } from 'node:crypto'
const mal = (m, code) => Object.assign(new Error(m), { user: true, code })
/* PSModulePath fuera: si Folio se abre desde otro PowerShell, el heredado apunta a módulos que este no puede cargar */
const entorno = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'))
const ps = (orden, env = {}, timeout = 60000) => new Promise((ok, no) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop';[Console]::OutputEncoding=[Text.Encoding]::UTF8;" + orden],
  { env: { ...entorno, ...env }, timeout, windowsHide: true, maxBuffer: 2e7 }, (e, out) => {
    if (e?.code === 'ENOENT') return no(mal('Firmar con certificado solo funciona en Windows.')); if (e?.killed) return no(mal('Windows ha tardado demasiado en contestar. No se ha firmado nada.')); if (e && !out) return no(e)
    try { const s = out.replace(/^\uFEFF/, '').trim(); ok(s ? JSON.parse(s) : null) } catch (x) { no(x) }
  }))

const ALMACEN = `$s=New-Object Security.Cryptography.X509Certificates.X509Store 'My','CurrentUser'; $s.Open('ReadOnly')`
const LISTA = `# folio: lista
${ALMACEN}
ConvertTo-Json -Compress @($s.Certificates | Where-Object { $_.HasPrivateKey } | ForEach-Object { $u=-1; foreach($x in $_.Extensions){ if($x -is [Security.Cryptography.X509Certificates.X509KeyUsageExtension]){ $u=[int]$x.KeyUsages } }; @{ huella=$_.Thumbprint; usos=$u; der=[Convert]::ToBase64String($_.RawData) } })`
/* Los certificados importados hace años están en un almacén que no sabe hacer SHA-256 (error 80090008): se abre la misma clave con el moderno */
const FIRMA = `# folio: firma
try {
${ALMACEN}
$c=@($s.Certificates | Where-Object { $_.Thumbprint -eq $env:FOLIO_CERT })[0]; if(!$c){ throw 'Ese certificado ya no está en Windows' } 
$d=[Convert]::FromBase64String($env:FOLIO_DATOS); $h=[Security.Cryptography.HashAlgorithmName]::SHA256
$k=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($c)
if($k){ $p=[Security.Cryptography.RSASignaturePadding]::Pkcs1
try{ $f=$k.SignData($d,$h,$p) }catch{ $i=$k.CspKeyContainerInfo; if($_.Exception.GetBaseException().HResult -ne 0x80090008 -or !$i -or $i.HardwareDevice){ throw }
$q=New-Object Security.Cryptography.CspParameters 24,'Microsoft Enhanced RSA and AES Cryptographic Provider',$i.KeyContainerName; $q.KeyNumber=[int]$i.KeyNumber; $q.Flags=[Security.Cryptography.CspProviderFlags]::UseExistingKey
$k=New-Object Security.Cryptography.RSACryptoServiceProvider $q; $f=$k.SignData($d,$h,$p) } }
else{ $f=[Security.Cryptography.X509Certificates.ECDsaCertificateExtensions]::GetECDsaPrivateKey($c).SignData($d,$h) }
$n=New-Object Security.Cryptography.X509Certificates.X509Chain; $n.ChainPolicy.RevocationMode='NoCheck'; [void]$n.Build($c)
ConvertTo-Json -Compress @{ firma=[Convert]::ToBase64String($f); cadena=@($n.ChainElements | ForEach-Object { [Convert]::ToBase64String($_.Certificate.RawData) }) }
}catch{ $e=$_.Exception.GetBaseException(); ConvertTo-Json -Compress @{ error=('{0:X8}' -f $e.HResult); texto=$e.Message } }`

const NIF = /\b(?:[XYZ]\d{7}|\d{8})[A-Z]\b/i
const campo = (t, n) => new RegExp('^' + n + '=(.*)$', 'm').exec(t || '')?.[1].replace(/\\(.)/g, '$1').replace(/^"|"$/g, '').trim() || ''
/** Lo que hace falta enseñar de cada certificado. usos: 64 es firmar documentos y 128 firmar en general; -1, que no lo dice */
export function entender(l, hoy = new Date()) {
  const out = []
  for (const c of Array.isArray(l) ? l : l ? [l] : []) try {
    const der = Buffer.from(c.der, 'base64'), x = new X509Certificate(der), cn = campo(x.subject, 'CN'), caduca = new Date(x.validTo)
    if (!cn || x.subject === x.issuer || (c.usos !== -1 && !(c.usos & 192)) || /\(AUTENTICACI[OÓ]N\)/i.test(cn) || /MS-Organization|Microsoft Intune/i.test(x.issuer)) continue // los que crean los programas, y el del DNI que no es para firmar
    const de = /\(R:\s*[^)]*\)/i.test(cn) ? campo(x.subject, 'O') : '', nombre = cn.replace(/\((?:R:[^)]*|FIRMA)\)/gi, '').replace(NIF, '').replace(/\s*[-–]\s*(?:NIF|DNI|NIE)?\s*:?\s*$/i, '').replace(/^(?:NIF|DNI|NIE)?[\s:–-]+/i, '').replace(/\s+/g, ' ').trim() || cn
    out.push({ huella: c.huella, der, nombre, nif: (NIF.exec(cn) || NIF.exec(campo(x.subject, 'serialNumber').replace(/^IDC[A-Z]{2}-/, '')) || [''])[0].toUpperCase(), de, emisor: campo(x.issuer, 'O') || campo(x.issuer, 'CN'), caduca: caduca.getTime(), vale: new Date(x.validFrom) <= hoy && hoy < caduca, firma: !!(c.usos & 64) })
  } catch (e) { console.error(e) }
  return out.sort((a, b) => b.vale - a.vale || b.firma - a.firma || b.caduca - a.caduca)
}
export const lista = async () => entender(await ps(LISTA))
/** datos: lo que hay que firmar. Espera hasta cinco minutos, por si Windows pide el PIN */
export async function firmar(huella, datos) {
  const r = await ps(FIRMA, { FOLIO_CERT: huella, FOLIO_DATOS: Buffer.from(datos).toString('base64') }, 300000)
  if (!r?.firma) {
    const e = r?.error || ''
    if (/^(8010006E|800704C7|80090036)$/.test(e)) throw mal('No se ha firmado: lo has cancelado en la ventana de Windows.', 'cancelado')
    if (/^8010006B$/.test(e)) throw mal('El PIN no es correcto. Cuidado: tras varios fallos, la tarjeta se bloquea.')
    if (/^8010006C$/.test(e)) throw mal('La tarjeta está bloqueada por meter mal el PIN varias veces.')
    if (/^(8010000C|80100069|8010002E|80100017|80090030)$/.test(e)) throw mal('No encuentro la tarjeta. Métela en el lector y vuelve a probar.')
    if (/^(80090016|8009000D|80131501)$/.test(e)) throw mal('Windows no encuentra la clave de ese certificado. Vuelve a instalarlo con su archivo .p12 o .pfx.')
    throw mal('Windows no ha podido firmar: ' + (r?.texto || 'no ha dicho por qué') + (e ? ` (${e})` : ''))
  }
  return { firma: Buffer.from(r.firma, 'base64'), cadena: [r.cadena].flat().filter(Boolean).map(c => Buffer.from(c, 'base64')) }
}
