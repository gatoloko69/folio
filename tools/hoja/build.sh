#!/bin/sh
# Regenera ui/vendor/hoja.js. Necesita una carpeta con los paquetes de @univerjs 1.7.0 instalados: build.sh /ruta
cp "$(dirname "$0")/entrada.js" "$1/entrada.js" && cd "$1" && npx esbuild entrada.js --bundle --minify --format=iife --legal-comments=none --outfile="$OLDPWD/ui/vendor/hoja.js" --define:process.env.NODE_ENV='"production"'
