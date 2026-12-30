# Instalar y actualizar Folio

Que una persona que no programa instale Folio desde GitHub con doble clic, y que Folio avise cuando hay una versión nueva.

## Cómo funciona

- **Publicar:** al llegar a `main` un número de versión nuevo, `.github/workflows/publicar.yml` ejecuta `tools/publicar.mjs` y cuelga la versión en GitHub. Lo que se cuenta en el aviso sale de `NOVEDADES.md`: si falta, no se publica.
- **Instalar:** `Instalar-Folio.zip` lleva un solo `.cmd` (`tools/instalador/`). Abre una ventana, baja Folio y cada componente de su sitio oficial, comprueba sus huellas y lo deja en `%LOCALAPPDATA%\Programs\Folio`, sin administrador. Se quita desde Configuración, Aplicaciones (`desinstalar.ps1`).
- **Avisar:** una vez al día lee `version.json` de la última versión publicada. No manda nada del usuario. Se apaga en la pantalla del módulo.
- **Actualizar:** baja a `.nueva/` el programa y solo los componentes que cambian. Con «Cerrar y actualizar», Folio se cierra y `aplicar.ps1` cambia las carpetas y lo abre. Si la nueva no llega a enseñar su ventana, vuelve a la de antes y lo cuenta.
- Vale igual para la carpeta que ya tenía el dueño en Documentos: los datos viven en la carpeta de datos del programa, así que no se tocan.

## Decisiones

- El motor de Word (`@superdoc/docx-engine`) no se puede repartir: por eso cada equipo lo baja de npm y nunca va en lo que publicamos. El instalador enlaza su licencia.
- Sin `.exe`: Windows Defender lo marcó una vez. El `.cmd` tampoco va firmado, así que Windows puede avisar de editor desconocido.
- El aviso va en la parte de sistema. La interfaz sigue sin poder conectarse a internet.
- La carpeta donde se programa (con `.git`) nunca se actualiza sola.
- Los `.ps1` de esta carpeta llevan BOM: sin él, el PowerShell de Windows lee mal las tildes.

## Pruebas

- `prueba.mjs`: el aviso, la descarga y los fallos, con un GitHub de mentira.
- `.github/workflows/probar-windows.yml`: instala, actualiza, estropea una versión a propósito y desinstala, en un Windows de GitHub.
- `test/windows-salto.mjs`, en ese mismo aviso de GitHub: una versión vieja ya publicada (la 2.27) salta a la última con su propio botón, en una carpeta de Documentos.

## Qué falta

- Verlo en un portátil de verdad, con los avisos de Windows al descargar. En el Windows de GitHub todo sale bien, pero ahí esos avisos no aparecen.
