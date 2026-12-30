# Capturas

Recortar la pantalla, señalar algo o tapar datos, y copiarlo o guardarlo. Con un atajo de teclado que funciona aunque Folio esté cerrado.

## Qué funciona

- **Elegir el trozo:** la pantalla se queda congelada y se arrastra. Intro la coge entera, Esc o el botón derecho salen. Una ventana por monitor.
- **Señalar:** flecha (con Mayús, recta), recuadro, texto y tapar. Todo se puede mover, estirar, cambiar de color o grosor, borrar, deshacer y rehacer.
- **Tapar:** bloque macizo, en píxeles enteros. La imagen que sale es plana: debajo no queda nada.
- **Sacar:** copiar (Ctrl+C), guardar en PNG (Ctrl+S), o Intro para copiar y cerrar. Si hay marcas sin copiar ni guardar, pregunta antes de cerrar.
- **Copiar texto:** lee lo que pone y lo copia como letras (Ctrl+Mayús+C), con un cuadro para corregirlo. Lo tapado no se lee. «Copiar un texto», en el módulo, va directo.
- **Desde Folio:** «Capturar ahora» y «En 3 segundos». Folio se aparta y vuelve solo.
- **El atajo:** cuatro combinaciones para elegir. Si se mueve la carpeta de Folio, se arregla solo al abrir el módulo.

## Archivos

| Archivo | Qué lleva |
|---|---|
| `sistema.mjs` | Hacer la foto, abrir las ventanas, guardar y el atajo |
| `zona.js` | Elegir el trozo |
| `senalar.js` | La ventana con las herramientas |
| `leer.js` | Preparar la imagen para leer lo que pone |
| `marcas.js` | Cómo se dibuja cada marca |
| `atajos.js` | Las combinaciones y el nombre de los archivos |
| `mini.js`, `pantalla.js` | Reparto de las ventanas, y el módulo dentro de Folio |

Fuera de la carpeta: `abreMini` en `main.js` admite `"mini": "sistema"` (la orden la recibe `orden()` de `sistema.mjs`) y opciones de ventana en `s.ventana()`. `ui/mini.js` pasa también `ask`.

## Qué falta

- Copiar texto, sin probar en Windows.
- **Probado en el Windows del dueño** el 30 de diciembre de 2026: dos monitores, al 125 % y al 100 %, copiar y guardar. Falta el atajo, y pegar en otros programas.
- Mover el borde del recorte después de soltar: hay que repetir la captura.
- Capturar una página entera con desplazamiento.

## Decisiones

- El atajo es un acceso directo con teclas en el menú Inicio, y lo atiende Windows. Así no queda nada en marcha gastando memoria. A cambio, con Folio cerrado tarda lo que tarde en arrancar.
- Tapar es un bloque negro y no un pixelado: el texto pixelado a veces se puede adivinar.
- No se copia nada solo: podría pegarse por error una captura con los datos aún sin tapar.
- No se usa el editor de Imágenes ni se pasa la captura a otra parte de Folio: la conexión entre módulos está aparcada.
