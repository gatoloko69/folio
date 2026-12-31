# Mi día en el móvil

La página que se instala en el móvil y el buzón por el que se habla con Folio. No va en lo que se publica de Folio: se monta desde aquí en la cuenta de Cloudflare de cada uno.

## Qué funciona

- **Hoy, Mes, Notas y Hábitos**, con el tema de Folio o uno propio, que se elige en Ajustes, Aspecto. Sin cobertura también: se pone al día al volver.
- **Cantidades, lo importante, lo que llevas del día y «Mi año»** (desde Hábitos). «He bebido 2 vasos de agua» lo suma.
- **Hablarle o escribirle:** apuntar, marcar, la compra, «¿Qué me falta?» y que lo recuerde. Son reglas, sin IA.
- **Avisos** de las citas, resumen de la mañana y repaso de la tarde, con botones. Salen del buzón, con el ordenador apagado.

## Archivos

- `buzon.js`: el buzón. Guarda una copia cerrada, la versión y las horas de los avisos. No puede leer nada.
- `pagina/`: la página. `sw.js` es lo que se despierta con cada aviso, `caja.js` guarda en el móvil.
- `prepara.mjs`: junta en `dist/` la página, la letra de Folio y `logica.js`, `junta.js`, `charla.js` y `notas.js` de `modulos/dia/`, y los temas (`ui/temas.js`). Lo lanza solo el montaje.
- `wrangler.jsonc`: cómo se monta. El nombre `folio-movil` tiene que ser el mismo en Cloudflare.
- `prueba.mjs`: `npm install` en `movil/` y en la raíz, y `node prueba.mjs`. Con una palabra detrás, solo esos pasos.

## Cuidado con

- **La llave** va en el enlace del código, detrás de `#`, y no llega al buzón. De ella salen el nombre del buzón, el permiso y el cifrado.
- **Si dos cambian a la vez**, el buzón rechaza al segundo, que baja lo nuevo, lo junta y repite.
- **Los avisos van vacíos:** el móvil los rellena con lo suyo. Google y Cloudflare solo saben a qué hora hay uno.
- Con 180 días sin uso, el buzón se vacía. Como mucho 5 buzones, con 4 móviles cada uno.
- Lo que se junta en `main` cambia la página de quien la tenga montada desde este repositorio.
- **iPhone:** lo que se pone en la pantalla de inicio no ve lo guardado en Safari, así que `paraIphone` da el enlace para pegarlo dentro. Los avisos piden iOS 16.4 y estar en la pantalla de inicio. Ahí no hay micrófono propio: se dicta con el del teclado.
- **Los amigos** pueden usar el mismo buzón: cada Folio crea su hueco, con su llave. Gastan del límite gratis de quien lo montó.
- La dirección de cada uno lleva su nombre: no ponerla aquí.

## Montarlo en Cloudflare

Workers & Pages, crear una aplicación e importar el repositorio. Carpeta (`Root directory`): `movil`. Lo demás, como viene. La dirección que da se pone en Folio: Mi día, Ajustes, «Conectar mi móvil».

## Falta

- Probarlo en un iPhone de verdad: aquí solo se imita su forma.
- Saber si los avisos llegan puntuales en un Android en reposo, y probar la voz. Aquí no se puede.
