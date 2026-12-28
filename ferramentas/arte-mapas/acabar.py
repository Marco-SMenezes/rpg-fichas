"""Põe o traço e a textura de pintura, cria os líquidos e a neve e grava WebP. Uso: acabar.py <bruto> <saida>"""
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from chama import chama
from fogo import FOGOS, acender

ALTA = int(os.environ.get('ALTA') or 1)  # ALTA=3 gera as peças com o triplo de pixels por lado
PX, LADO = 96, 4 * 96
TINTA = np.array([.09, .055, .04], np.float32)
# Peças soltas que fazem sombra no chão (as mesmas de OBJETOS em gerar.py).
COM_SOMBRA = {'pilar', 'bau', 'escada', 'mesa', 'cama', 'barril', 'cadeira', 'cadeira-nobre', 'cadeira-rustica', 'banqueta',
              'poltrona', 'banco', 'mesa-redonda', 'mesa-comprida', 'estante', 'vaso', 'arvore', 'arbusto'}
# Os de miudos.py: fora do pintado, saem sem traço, que é o que dá cara de desenho.
MIUDOS = {'caneca', 'jarra', 'garrafa', 'prato', 'sopa', 'pao', 'vela', 'livro', 'pergaminho', 'moedas', 'adaga', 'pocao'}
COM_SOMBRA |= MIUDOS
# (limite das normais, espessura, força do traço)
TRACO = {'pintado': (.28, .8, .8), 'semi': (.4, .5, .4), 'realista': None}
# cor de base, das cristas e das partes fundas
LIQUIDOS = {
    'chao-a': ((52, 108, 128), (160, 214, 224), (30, 72, 96)),
    'chao-c': ((128, 168, 34), (224, 244, 138), (84, 120, 20)),
    'chao-v': ((80, 44, 102), (170, 126, 192), (50, 26, 68)),
    'chao-l': ((216, 84, 14), (253, 205, 60), (62, 26, 16)),
    'chao-s': ((112, 18, 18), (184, 74, 72), (68, 8, 10)),
    'chao-b': ((86, 68, 46), (128, 106, 76), (60, 46, 30)),
    'fundo-agua': ((34, 78, 104), (130, 182, 200), (20, 52, 74)),
    'fundo-neve': ((220, 228, 234), (250, 252, 253), (184, 198, 210)),
}


def abrir(caminho):
    return np.asarray(Image.open(caminho).convert('RGBA'), dtype=np.float32) / 255


def bordas(a, limite):
    saida = np.zeros(a.shape[:2], bool)
    for eixo in (0, 1):
        d = np.abs(a - np.roll(a, 1, eixo))
        saida |= (d.max(-1) if d.ndim == 3 else d) > limite
    return saida


def kuwahara(a, raio):
    """Filtro que junta as cores em pinceladas, sem borrar os contornos."""
    lum, lado, meio = a.mean(-1), raio + 1, (raio + 1) // 2
    media = ndimage.uniform_filter(lum, lado)
    variancia = ndimage.uniform_filter(lum * lum, lado) - media * media
    cores = np.stack([ndimage.uniform_filter(a[..., k], lado) for k in range(3)], -1)
    melhor = saida = None
    for dy in (-meio, meio):
        for dx in (-meio, meio):
            v, c = np.roll(variancia, (dy, dx), (0, 1)), np.roll(cores, (dy, dx), (0, 1))
            if melhor is None:
                melhor, saida = v.copy(), c.copy()
            else:
                troca = v < melhor
                melhor[troca], saida[troca] = v[troca], c[troca]
    return saida


def ruido(forma, sigma, semente):
    r = np.random.default_rng(semente).standard_normal(forma).astype(np.float32)
    r = ndimage.gaussian_filter(r, sigma, mode='wrap')
    return r / r.std()


def desvanecer(imagem, casa):
    """A sombra que chega à beirada da foto some aos poucos, em vez de terminar numa linha reta."""
    alto, largo = imagem.shape[:2]
    y, x = np.mgrid[0:alto, 0:largo]
    beira = np.minimum(np.minimum(x, largo - 1 - x), np.minimum(y, alto - 1 - y))
    rampa = np.clip(beira / (casa * .15), 0, 1)
    alfa = imagem[..., 3]
    imagem[..., 3] = np.where(alfa > .85, alfa, alfa * rampa)
    return imagem


def acabar(estilo, cor, normais, pedacos, emenda, traco=True):
    """`emenda` diz que a imagem repete: o filtro olha o outro lado em vez da borda."""
    if emenda:
        n = cor.shape[0]
        cor, normais, pedacos = (np.tile(a, (3, 3, 1)) for a in (cor, normais, pedacos))
    rgb, alfa = cor[..., :3], cor[..., 3]
    # Tira o véu quase invisível que o chão de sombra deixa em volta da peça.
    alfa = np.where(normais[..., 3] > .5, alfa, np.clip((alfa - .09) / .91, 0, 1))
    if estilo == 'pintado':
        rgb = kuwahara(rgb, 4 if ALTA == 1 else 2 * ALTA)
        grao = np.tile(ruido((n, n), 2.5 * ALTA, 1), (3, 3)) if emenda else ruido(alfa.shape, 2.5 * ALTA, 1)
        rgb = rgb * (1 + .05 * grao[..., None])
        rgb = rgb + (rgb - ndimage.gaussian_filter(rgb, (5 * ALTA, 5 * ALTA, 0))) * .35
    if traco and TRACO[estilo]:
        limite, espessura, forca = TRACO[estilo]
        # O contorno de fora sai da silhueta da peça (a passagem das normais não tem a sombra).
        linhas = bordas(normais[..., :3], limite) | bordas(pedacos[..., 0], .012) | bordas(normais[..., 3], .5)
        a = np.clip(ndimage.gaussian_filter(linhas.astype(np.float32), espessura * ALTA) * 1.8, 0, 1) * forca
        rgb = np.clip(rgb, 0, 1) * (1 - a[..., None]) + TINTA * a[..., None]
        alfa = np.maximum(alfa, a)
    saida = np.dstack([np.clip(rgb, 0, 1), alfa])
    return saida[n:2 * n, n:2 * n] if emenda else saida


def liquido(estilo, nome, cores):
    base, clara, escura = (np.array(c, np.float32) / 255 for c in cores)
    semente = sorted(LIQUIDOS).index(nome)
    grande = ruido((LADO, LADO), 22, semente)
    fino = ruido((LADO, LADO), 7, semente + 20)
    onda = ruido((LADO, LADO), (5, 14), semente + 40)
    liso = nome == 'fundo-neve'

    def misturar(a, b, peso):
        return a + (b - a) * np.clip(peso, 0, 1)[..., None]

    rgb = misturar(np.broadcast_to(base, (LADO, LADO, 3)), escura, -grande * .45)
    rgb = misturar(rgb, clara, grande * .2)
    cristas = np.clip(1 - np.abs(onda - .7) * (6 if estilo == 'pintado' else 3.5), 0, 1)
    rgb = misturar(rgb, clara, cristas * (.15 if liso else .6 if estilo == 'pintado' else .4))
    if nome == 'chao-l':
        rgb = misturar(rgb, escura, (grande + .4 * fino - .5) * 3)
    if estilo == 'realista':
        rgb = rgb * (1 + .07 * fino[..., None])
    return np.dstack([np.clip(rgb, 0, 1), np.ones((LADO, LADO), np.float32)])


def gravar(imagem, caminho, opaca):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    pil = Image.fromarray((imagem * 255 + .5).astype(np.uint8), 'RGBA')
    pil = pil.convert('RGB') if opaca else pil
    pil.save(caminho, 'WEBP', quality=84, method=6)
    if ALTA == 1:
        # A definição baixa do site: um terço de cada lado, para a diferença aparecer na tela do celular.
        (caminho.parent / 'baixa').mkdir(exist_ok=True)
        menor = (round(pil.width / 3), round(pil.height / 3))
        pil.resize(menor, Image.LANCZOS).save(caminho.parent / 'baixa' / caminho.name, 'WEBP', quality=75, method=6)


def main(bruto, saida):
    for estilo in TRACO:
        for arquivo in sorted((bruto / estilo).glob('*.png')):
            if arquivo.stem.endswith(('_n', '_i')):
                continue
            nome = arquivo.stem
            emenda = nome.startswith(('chao-', 'fundo-'))
            cor = abrir(arquivo)
            normais, pedacos = (abrir(arquivo.with_name(f'{nome}_{s}.png')) for s in 'ni')
            pronta = acabar(estilo, cor, normais, pedacos, emenda, estilo == 'pintado' or nome not in MIUDOS)
            if nome in FOGOS:
                pronta = acender(nome, pronta)
            elif nome in COM_SOMBRA:
                pronta = desvanecer(pronta, PX * ALTA)
            if nome == 'vela' and estilo != 'pintado':
                pronta = chama(pronta)
            gravar(pronta, saida / estilo / f'{nome}.webp', emenda)
        for nome, cores in LIQUIDOS.items():
            # Líquidos e neve são lisos: em alta, é a mesma imagem ampliada.
            imagem = liquido(estilo, nome, cores)
            if ALTA > 1:
                imagem = np.clip(ndimage.zoom(imagem, (ALTA, ALTA, 1), order=3, mode='grid-wrap', grid_mode=True), 0, 1)
            gravar(imagem, saida / estilo / f'{nome}.webp', True)


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
