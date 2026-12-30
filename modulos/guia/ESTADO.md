# Ayuda: vídeos y novedades

Que cualquiera aprenda a usar Folio en un rato, y que se entere de lo nuevo sin buscarlo.

## Cómo funciona

- **Botón de ayuda**, arriba a la derecha (`#ayuda`, en `ui/app.js`). Desde el inicio enseña todos los vídeos. Con algo abierto, va al vídeo de eso (`sobre`, en cada guion).
- **Bienvenida:** a quien estrena Folio le sale una tira en el inicio con el primer vídeo. No tapa nada y se puede quitar.
- **Novedades:** tras actualizar, la tira cuenta lo nuevo. Sale de `NOVEDADES.md`, el mismo texto que usa el aviso de versión nueva: no hay que escribir nada dos veces. Si un vídeo tiene `desde` con esa versión, aparece junto a ella.
- **Vídeos:** WebM sin sonido, en `videos/`. El texto va aparte, en `videos/lista.json`, así que se lee bien a cualquier tamaño y sirve para saltar de paso en paso. Un vídeo solo está en memoria mientras se ve.

## Hacer o rehacer un vídeo

```
node tools/videos/grabar.mjs          # todos
node tools/videos/grabar.mjs pdf dia  # solo esos
```

Abre el Folio de verdad y sigue los pasos de `tools/videos/guiones/<id>.mjs`. Si una pantalla cambia, se vuelve a ejecutar. Si un botón ya no está, dice en qué paso se ha parado. Uno nuevo se añade también a `guiones/orden.json`. Míralos siempre antes de subirlos: que grabe sin fallos no quiere decir que se vea bien.

## Decisiones

- Uno por parte, de menos de un minuto y unos 0,5 a 1 MB. La prueba avisa si pesan de más.
- Datos inventados siempre.
- La cabecera de `ui/index.html` deja vídeos solo desde `blob:`: siguen sin poder venir de internet.

## Qué falta

- Muestra con tres vídeos. Faltan Word, Excel, Imágenes, Papeles, Capturas, Renacer y Pulso.
- Probarlo en Windows.
