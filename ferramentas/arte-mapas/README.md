# Arte do criador de mapas

Gera as imagens de `public/mapas/<estilo>/` (estilos `pintado`, `semi` e `realista`) com o Blender.
Modelos e texturas são da Poly Haven (CC0); muros, pisos e a maioria das peças são modelados pelo script.
Os miúdos que vão em cima das mesas estão em `miudos.py`; a chama da vela, em `chama.py`.

```sh
python3 -m venv venv && venv/bin/pip install bpy numpy pillow scipy
venv/bin/python baixar.py /tmp/assets
venv/bin/python gerar.py /tmp/assets /tmp/bruto            # os três estilos
venv/bin/python acabar.py /tmp/bruto ../../public/mapas    # traço, textura de pintura e WebP
                                                       # o acabar.py também acende o fogo da tocha e da lareira (fogo.py)
venv/bin/python tintas.py ../../public/mapas               # camadas de cor (rode depois de copiar baixa/ e alta/)
```

A definição "Baixa" do site é cada imagem com um terço do lado, em `<estilo>/baixa/` (o `acabar.py` já grava; copie a subpasta junto). A "Alta" usa as mesmas peças com o triplo de pixels por lado, em `public/mapas/<estilo>/alta/`: repita o `gerar.py` e o `acabar.py` com `ALTA=3`, para outra pasta de saída bruta, e copie de cada estilo os WebP para essa subpasta.

1 unidade do Blender é 1 casa do mapa (96 px). O alto da imagem é o norte, a posição sem giro.
