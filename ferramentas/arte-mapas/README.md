# Arte do criador de mapas

Gera as imagens de `public/mapas/<estilo>/` (estilos `pintado`, `semi` e `realista`) com o Blender.
Modelos e texturas são da Poly Haven (CC0); muros, pisos e a maioria das peças são modelados pelo script.

```sh
python3 -m venv venv && venv/bin/pip install bpy numpy pillow scipy
venv/bin/python baixar.py /tmp/assets
venv/bin/python gerar.py /tmp/assets /tmp/bruto            # os três estilos
venv/bin/python acabar.py /tmp/bruto ../../public/mapas    # traço, textura de pintura e WebP
```

1 unidade do Blender é 1 casa do mapa (96 px). O alto da imagem é o norte, a posição sem giro.
