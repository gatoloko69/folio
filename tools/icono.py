"""Monta los iconos de Folio a partir de los dibujos de tools/icono/, uno por tamaño:
las tres motos en los grandes y la F (pequeno.svg) hasta 40.
Uso: python3 tools/icono.py   (necesita Pillow)"""
import io, pathlib, struct
from PIL import Image

R = pathlib.Path(__file__).resolve().parent
A = R.parent / 'assets'
dib = {n: Image.open(R / 'icono' / f'{n}.png').convert('RGBA') for n in (16, 20, 24, 32, 40, 48, 128)}
dib[64] = dib[128].resize((64, 64), Image.BOX)       # justo la mitad
dib[256] = dib[128].resize((256, 256), Image.NEAREST)  # justo el doble, sin emborronar

def trozo(im):
    b = io.BytesIO()
    if im.width >= 64:
        im.save(b, 'PNG', optimize=True)
        return b.getvalue()
    n = im.width  # los pequeños van en BMP, que Windows lee en todas partes
    fila = (n + 31) // 32 * 4
    px, masc = im.load(), b''
    for y in reversed(range(n)):
        bits = ''.join('0' if px[x, y][3] > 127 else '1' for x in range(n)).ljust(fila * 8, '0')
        masc += int(bits, 2).to_bytes(fila, 'big')
    color = im.transpose(Image.FLIP_TOP_BOTTOM).tobytes('raw', 'BGRA')
    return struct.pack('<IiiHHIIiiII', 40, n, n * 2, 1, 32, 0, len(color) + len(masc), 0, 0, 0, 0) + color + masc

tam = sorted(dib)
datos = [trozo(dib[n]) for n in tam]
ico, pos = struct.pack('<HHH', 0, 1, len(tam)), 6 + 16 * len(tam)
for n, d in zip(tam, datos):
    ico += struct.pack('<BBBBHHII', n % 256, n % 256, 0, 0, 1, 32, len(d), pos)
    pos += len(d)
ico += b''.join(datos)
# folio.ico es el bueno. icon.ico es una copia: hay accesos directos antiguos que apuntan a ese nombre
for f in ('folio.ico', 'icon.ico'):
    (A / f).write_bytes(ico)
dib[256].save(A / 'icon.png', optimize=True)
Image.open(R / 'icono' / 'logo.png').save(A / 'logo.png', optimize=True)  # el de dentro de Folio
