"""Camadas de tinta: de cada imagem que se pode pintar, só o material principal, em cinza.

O site desenha a imagem original e, por cima, esta camada multiplicada pela cor escolhida. O cinza é a
claridade de cada ponto dividida pela média do material (para a cor sair fiel, clara ou escura), e a
transparência diz onde pintar. Rode depois do acabar.py:  python tintas.py ../../public/mapas
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

# O site multiplica o cinza por isto, para os pontos mais claros que a média passarem da cor.
GANHO = 1.4

# De madeira: pinta a madeira e deixa o ferro, o pano e a pedra.
MADEIRA = ['bau', 'mesa', 'mesa-redonda', 'mesa-comprida', 'barril', 'banco', 'balcao', 'balcao-canto',
           'estante', 'porta-madeira', 'porta-ferro', 'janela', 'folha-de-janela']
# De pano: pinta o estofado e deixa a armação.
ESTOFADO = ['poltrona', 'cama', 'tapete', 'banqueta', 'cadeira']
# O resto (pedra, metal, planta) é um material só.
INTEIRO = ['pilar', 'lareira', 'armadilha', 'tocha', 'vaso', 'arvore', 'arbusto', 'porta-grade', 'porta-secreta', 'escada', 'janela-grade']
MUROS = [f'muro-{m}-{v}' for m in ('pedra', 'cantaria', 'tijolo', 'madeira', 'caverna', 'sebe') for v in (1, 2)]
POSTES = [f'poste-{m}' for m in ('pedra', 'cantaria', 'tijolo', 'madeira', 'caverna', 'sebe')]


def regioes(a):
    r, g, b, alfa = (a[..., i] for i in range(4))
    maior, menor = a[..., :3].max(-1), a[..., :3].min(-1)
    saturacao = (maior - menor) / np.maximum(maior, 1e-3)
    luz = r * .2126 + g * .7152 + b * .0722
    # A sombra no chão é quase transparente: fica de fora.
    corpo = alfa > .85
    return r, g, b, saturacao, luz, corpo


def mascara(nome, a):
    r, g, b, saturacao, luz, corpo = regioes(a)
    if nome in MADEIRA:
        parte, forca = corpo & (saturacao > .22) & (r >= b), .92
    elif nome in ESTOFADO:
        vermelho = (r >= g) & (r >= b) & (saturacao > .6) & (g < r * .55) & (luz > .08)
        claro = (luz > .27) & (saturacao < .3)
        parte, forca = corpo & (vermelho if (vermelho & corpo).sum() > corpo.sum() * .12 else claro), 1.0
    else:
        parte, forca = corpo, .6 if nome.startswith(('muro', 'poste')) else .75
    # O fogo continua da cor do fogo.
    if nome in ('tocha', 'lareira'):
        parte = parte & ~((r > .45) & (saturacao > .45))
    # Se o material quase não aparece nesta imagem, pinta a peça toda, mais de leve.
    # A cadeira escura dos modelos não tem estofado que dê para separar.
    if parte.sum() < corpo.sum() * (.3 if nome == 'cadeira' else .12):
        parte, forca = corpo, .65
    im = Image.fromarray((parte * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(.5))
    return np.asarray(im, np.float32) / 255 * a[..., 3] * forca, luz


def camada(nome, caminho):
    a = np.asarray(Image.open(caminho).convert('RGBA'), np.float32) / 255
    m, luz = mascara(nome, a)
    media = (luz * m).sum() / max(m.sum(), 1e-6)
    cinza = np.clip(luz / max(media, 1e-3), 0, GANHO) / GANHO
    cinza = np.where(m > 0, cinza, 0)
    saida = np.dstack([cinza, cinza, cinza, m])
    return Image.fromarray((np.clip(saida, 0, 1) * 255).round().astype(np.uint8), 'RGBA')


def main(raiz):
    for estilo in ('pintado', 'semi', 'realista'):
        for definicao in ('', 'baixa', 'alta'):
            pasta = raiz / estilo / definicao
            if not pasta.is_dir():
                continue
            (pasta / 'tinta').mkdir(exist_ok=True)
            for nome in MADEIRA + ESTOFADO + INTEIRO + MUROS + POSTES:
                camada(nome, pasta / f'{nome}.webp').save(pasta / 'tinta' / f'{nome}.webp', quality=82, method=6)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
