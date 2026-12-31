# Ayuda: vídeos y novedades

Que cualquiera aprenda a usar Folio en un rato, y que se entere de lo nuevo sin buscarlo.

## Cómo funciona

- **Es una ventana, no una pestaña:** se abre encima de lo que haya, con la lista a la izquierda y el vídeo a la derecha. Lo pidió Miguel. Sale de `"ventana": 1040` en `modulo.json`.
- **Botón de ayuda**, arriba a la derecha (`#ayuda`, en `ui/app.js`). Con algo abierto, empieza por los vídeos de eso (`parte`, en cada guion).
- **Bienvenida:** a quien estrena Folio le sale una tira en el inicio con el primer vídeo. No tapa nada y se puede quitar.
- **Novedades:** tras actualizar, la tira cuenta lo nuevo. Sale de `NOVEDADES.md`, el mismo texto que usa el aviso de versión nueva: no hay que escribir nada dos veces. Quien se salta versiones las ve todas; la primera vez, la versión que tenía se lee de `.anterior`, que sigue ahí mientras se termina de actualizar. Si un vídeo tiene `desde` con esa versión, aparece junto a ella.
- **Vídeos:** WebM sin sonido, en `videos/`. El texto va aparte, en `videos/lista.json`, así que se lee bien a cualquier tamaño. Un vídeo solo está en memoria mientras se ve.

## Hacer o rehacer un vídeo

```
node tools/videos/grabar.mjs          # todos
node tools/videos/grabar.mjs pdf-unir dia-apuntar  # solo esos
```

Abre el Folio de verdad y sigue los pasos de `tools/videos/guiones/<id>.mjs`. Si una pantalla cambia, se vuelve a ejecutar. Si un botón ya no está, dice en qué paso se ha parado. Uno nuevo se añade también a `guiones/orden.json`. Míralos siempre antes de subirlos: que grabe sin fallos no quiere decir que se vea bien.

## Decisiones

- Uno por herramienta, de 10 a 30 segundos, agrupados por módulo: lo pidió Miguel al ver la primera muestra, que tenía uno por módulo.
- Los 20 pesan unos 8 MB. La prueba avisa si pesan de más.
- En los vídeos, las carpetas de Linux se enseñan escritas como las de Windows (`grabar.mjs`). `casa.mjs` inventa las carpetas y el portátil de Renacer y Pulso, y `fotos.py`, las fotos.
- Datos inventados siempre.
- La cabecera de `ui/index.html` deja vídeos solo desde `blob:`: siguen sin poder venir de internet.

## Qué falta

- Sin vídeo propio todavía: firmar con certificado, carpetas que trabajan solas, copiar texto de una captura, cuenta atrás, y el menú del botón derecho.
- Probarlo en Windows.
