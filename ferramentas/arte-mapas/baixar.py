"""Baixa da Poly Haven (CC0) os modelos e texturas usados por gerar.py. Uso: baixar.py <pasta>"""
import json
import sys
import urllib.request
from pathlib import Path

MODELOS = 'wine_barrel_01 treasure_chest wooden_stool_01 ArmChair_01 potted_plant_02 carved_wooden_plate wooden_bowl_01 wine_bottles_01 ornate_medieval_dagger food_apple_01'.split()
TEXTURAS = 'old_wooden_floor_02 medieval_wood stone_wall leafy_grass cobblestone_floor_04'.split()


def ler(url):
    pedido = urllib.request.Request(url, headers={'User-Agent': 'asset-fetcher/1.0'})
    return urllib.request.urlopen(pedido, timeout=300).read()


def salvar(url, destino):
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(ler(url))


def main(raiz):
    for nome in MODELOS:
        gltf = json.loads(ler(f'https://api.polyhaven.com/files/{nome}'))['gltf']['1k']['gltf']
        pasta = raiz / 'm' / nome
        for caminho, arquivo in gltf.get('include', {}).items():
            if '..' in caminho or caminho.startswith('/'):
                raise ValueError(caminho)
            salvar(arquivo['url'], pasta / caminho)
        salvar(gltf['url'], pasta / 'm.gltf')
    for nome in TEXTURAS:
        arquivos = json.loads(ler(f'https://api.polyhaven.com/files/{nome}'))
        for chave, saida in (('Diffuse', 'diff'), ('nor_gl', 'nor')):
            salvar(arquivos[chave]['1k']['jpg']['url'], raiz / 't' / nome / f'{saida}.jpg')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
