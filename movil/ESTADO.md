# Mi día en el móvil

Primer paso: una prueba de si los avisos llegan a su hora con el móvil en reposo. Todavía no guarda ni enseña nada de Mi día, y Folio no se conecta a esto. No va en lo que se publica de Folio.

- `buzon.js`: el buzón, en la cuenta de Cloudflare de cada uno. Manda avisos vacíos a su hora y apunta cuándo llegan. Hace él sus claves de firma y no salen de allí. A la semana sin usarse, borra la prueba.
- `public/`: la página que se instala en el móvil. `avisos.js` es lo que se despierta con cada aviso.
- `wrangler.jsonc`: cómo se monta. El nombre `folio-movil` tiene que ser el mismo en Cloudflare.
- Probar: `npm install` en `movil/` (y en la raíz) y `node prueba.mjs`. Levanta el buzón en local con un servicio de avisos de mentira, que comprueba la firma.

## Montarlo en Cloudflare
Workers & Pages, crear una aplicación e importar el repositorio. Carpeta (`Root directory`): `movil`. Lo demás, como viene.

## Falta
- Saber si llegan puntuales en un Android de verdad. Aquí no se puede probar: el servicio de Google es de mentira.
- Si llegan: Hoy, ¿Qué me falta?, compra, hábitos y mes, todo cifrado con una llave que solo tienen el portátil y el móvil, y «Conectar mi móvil» en Ajustes.
