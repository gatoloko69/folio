# Normas para trabajar en Folio

Folio es un programa de escritorio (Electron) de uso personal que junta Word, Excel y PDF. En este repositorio trabajan varios chats a la vez. Habla en español y con palabras sencillas.

## Las cinco reglas

1. **Antes de empezar, descarga lo último de `main`.** Después lee `ESTADO.md`.
2. **Cada chat trabaja en su propia rama.** Nunca directamente en `main`.
3. **No toques módulos de otro chat.**
4. **Prueba antes de juntar.**
5. **Al acabar, actualiza `ESTADO.md`.**

## Cómo se cumplen

**Al empezar**

```
git checkout main && git pull
git branch -r --no-merged origin/main   # lo que salga está ocupado
git checkout -b modulo/nombre
git commit --allow-empty -m "Empiezo nombre"
git push -u origin modulo/nombre   # así los demás chats ven que está cogido
```

- La rama se llama como el módulo: `modulo/musica`, `modulo/excel`, `arreglo/algo-concreto`.
- Una rama ya juntada en `main` no cuenta como ocupada, aunque siga en GitHub: desde los chats no se pueden borrar. Si su nombre ya está usado, añade un número: `modulo/renacer-2`.
- Si ya hay una rama sin juntar del módulo que necesitas, no lo toques: díselo al usuario.
- Cada módulo nuevo vive en `modulos/<nombre>/` y no necesita tocar nada fuera. Para empezar uno, usa la skill `modulo-folio`.
- Los archivos de Word, Excel, PDF y lo demás que ya existía están en la tabla de `ESTADO.md`. Los marcados como compartidos se pueden tocar, con cambios pequeños y solo para enganchar tu módulo.

**Al acabar**

```
git fetch origin && git merge origin/main   # trae a tu rama lo que hayan hecho otros
npm test                                    # todo tiene que salir BIEN
```

- Actualiza el `ESTADO.md` de tu módulo con el detalle, y el general solo si cambia su línea en el mapa. Después, junta la rama en `main`, y sube `main`. Borrar la rama en GitHub es opcional y lo hace el usuario.
- Si `main` ha cambiado mientras probabas, repite los dos pasos. Nunca subas a la fuerza (`--force`) a `main`.
- Si al juntar hay un conflicto en un módulo que no es tuyo, conserva lo del otro chat y pregunta al usuario.

## Qué no se sube nunca

`node_modules`, claves, contraseñas, archivos personales del usuario, ni `.exe`. En las pruebas y plantillas, solo nombres y datos inventados.

## Skills del repositorio

Están en `.claude/skills/`. Si no se cargan solas, lee su `SKILL.md`.

- **`modulo-folio`**: crear o ampliar un módulo.
- **`causa-primero`**: ante cualquier fallo, antes de arreglarlo.
- **`comprobar-antes`**: antes de decir que algo está hecho, y antes de juntar.

## Al programar

- Sin compilar: lo que hay en `ui/` se carga tal cual. Solo `ui/vendor/` y `src/vendor/` se generan, y no se editan a mano.
- La interfaz tiene bloqueados `eval` y cualquier conexión a internet. No abras ese bloqueo.
- Antes de añadir una clase en `ui/style.css`, busca si ese nombre ya existe: es una hoja única y dos nombres iguales rompen otra pantalla.
- Mira el resultado con capturas, en claro, en oscuro y con la ventana pequeña. No digas que algo funciona si no lo has probado.
- Nada que haga perder datos: al guardar encima se hace copia, y lo que Folio no sepa conservar se avisa antes.
- Los textos de la interfaz van en español, cortos y sin tecnicismos.

## Entregar una versión

Sube el número en `package.json`, `package-lock.json` y la primera línea de `LEEME.txt`, y cuenta qué trae en `NOVEDADES.md`, con frases que entienda cualquiera. Compruébalo con `node tools/publicar.mjs`.

**Juntar en `main` un número nuevo lo publica:** GitHub lo cuelga solo y Folio avisa a todos los que lo tengan, no solo al usuario. Por eso hace falta su sí antes. Sin número nuevo no se publica nada. El detalle, en `modulos/actualizar/ESTADO.md`.

No hagas un `.exe`: Windows Defender lo marcó como virus por no estar firmado.
