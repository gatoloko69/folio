---
name: comprobar-antes
description: Comprobación obligatoria antes de decir que algo está hecho, arreglado o funciona, y antes de juntar una rama en main o entregar una versión de Folio.
---

# Comprobar antes de decir que está

No digas que algo funciona sin haberlo visto funcionar después del último cambio.

1. **Qué lo demuestra.** Elige la prueba o la acción que lo confirma de verdad.
2. **Hazla ahora**, entera. No vale la de antes del último cambio.
3. **Lee el resultado** completo y cuenta los fallos.
4. **Di lo que ha salido**, con el dato. Si falla, se dice que falla.

| Para decir… | Hace falta | No basta |
|---|---|---|
| Las pruebas pasan | `npm test` con «Todo bien» | «Debería pasar», o solo una parte |
| El fallo está arreglado | Repetir lo que fallaba | Haber cambiado el código |
| Se ve bien | Captura mirada, en claro y oscuro | Que no dé errores |
| Funciona en Windows | Que el usuario lo haya probado allí | Que funcione en Linux |
| La versión está lista | Probar el zip descomprimido | Probar la carpeta de trabajo |
| Está subido | `git ls-remote origin main` con tu commit | Que `git push` no se queje |

Lo que no hayas podido probar, dilo claramente en la entrega.

Adaptada y resumida de `verification-before-completion`, de [Superpowers](https://github.com/obra/superpowers). Ver `../LICENCIA-superpowers.txt`.
