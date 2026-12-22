# Reproducción opcional de las mallas

La aplicación no necesita estas herramientas para funcionar. Trabaja en una carpeta nueva. Copia make.ts a prep/make.ts y copia pack.py y ao.py al directorio de trabajo. Copia los contenidos de assets/human de la revisión HumanForge indicada en LEEME.md dentro de assets/. El archivo assets/manifest.json debe quedar directamente en esa carpeta. Extrae el directorio src del paquete npm humanforge@0.9.0 en prep/src. La etapa de preparación usa una versión distinta de Three.js para leer las formas. Los GLB exportados son glTF 2.0 y el visor usa r128.

Desde el directorio de trabajo, con Node 24 y Python 3.12 se puede ejecutar en Bash

```bash
mkdir -p build lab/modelos
npm install --prefix prep three@0.180.0 fflate esbuild
prep/node_modules/.bin/esbuild prep/make.ts --bundle --platform=node --format=esm --outfile=prep/make.mjs
node prep/make.mjs
python -m pip install numpy Pillow embreex
OPENBLAS_NUM_THREADS=1 python pack.py
```

El resultado queda en lab/modelos. Los archivos de construcción son intermedios. Para crear el HTML autónomo desde el proyecto completo, coloca la carpeta del visor con el nombre lab junto a embed.py. Cambia el destino /mnt/data por el directorio de salida deseado y ejecuta el script. El código incrusta los recursos y las licencias en el HTML.
