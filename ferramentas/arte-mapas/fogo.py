"""O fogo da tocha e da lareira: pintado por cima da peça já acabada, sem traço nem sombra."""
import random

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

PX = 288  # pixels por casa em que o fogo é desenhado; depois é reduzido ao tamanho da imagem
SUAVE = 3

# peça: (casas de largura e altura da foto, núcleos (x, y, raio x, raio y) em pixels, semente, faíscas)
FOGOS = {
    'tocha': ((1.5, 1.5), [(216, 190, 42, 48), (221, 154, 22, 38), (198, 172, 16, 30)], 7, 9),
    'lareira': ((2.5, 1.5), [(360, 246, 88, 66), (296, 258, 58, 46), (428, 256, 62, 50)], 11, 22),
}


def _ruido(forma, sigma, semente):
    r = np.random.default_rng(semente).standard_normal(forma).astype(np.float32)
    r = ndimage.gaussian_filter(r, sigma, mode='wrap')
    return r / r.std()


def _rampa(t):
    pontos = [0, .15, .35, .55, .75, .9, 1.0]
    cores = np.array([(70, 8, 4), (150, 24, 6), (218, 62, 8), (248, 128, 16), (255, 188, 48), (255, 232, 130),
                      (255, 250, 224)], np.float32) / 255
    return np.dstack([np.interp(t, pontos, cores[:, i]) for i in range(3)]).astype(np.float32)


def _por_cima(baixo, cima):
    a, b = cima[..., 3:], baixo[..., 3:]
    soma = a + b * (1 - a)
    cor = (cima[..., :3] * a + baixo[..., :3] * b * (1 - a)) / np.maximum(soma, 1e-6)
    return np.dstack([cor, soma]).astype(np.float32)


def _desenhar(nome):
    (largura, altura), nucleos, semente, faiscas = FOGOS[nome]
    w, h = round(largura * PX), round(altura * PX)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    dx = _ruido((h, w), 16, semente) * 12 + _ruido((h, w), 6, semente + 1) * 6
    dy = _ruido((h, w), 16, semente + 2) * 12 + _ruido((h, w), 6, semente + 3) * 6
    calor = np.zeros((h, w), np.float32)
    for cx, cy, rx, ry in nucleos:
        px, py = x + dx - cx, y + dy - cy
        sobe = np.where(py < 0, 1.55, .85)  # o fogo se estica para cima
        calor = np.maximum(calor, np.clip(1.15 - np.hypot(px / rx, py / (ry * sobe)), 0, 1))
    calor = np.clip(calor * (1 + .22 * _ruido((h, w), 5, semente + 4)), 0, 1)
    chama = np.dstack([_rampa(np.clip(calor * .92, 0, 1)), np.clip(calor * 3.2, 0, 1)])
    sorte = random.Random(semente)
    mascara = Image.new('L', (w * SUAVE, h * SUAVE), 0)
    pincel = ImageDraw.Draw(mascara)
    for _ in range(faiscas):
        cx, cy, rx, ry = sorte.choice(nucleos)
        px, py, r = cx + sorte.gauss(0, rx * .8), cy - sorte.uniform(ry * .7, ry * 1.9), sorte.uniform(1.6, 3.4)
        pincel.ellipse([(px - r) * SUAVE, (py - r) * SUAVE, (px + r) * SUAVE, (py + r) * SUAVE], fill=255)
    alfa = np.asarray(mascara.resize((w, h), Image.LANCZOS), np.float32) / 255
    faisca = np.dstack([np.ones((h, w)), np.full((h, w), .78), np.full((h, w), .28), alfa]).astype(np.float32)
    return _por_cima(chama.astype(np.float32), faisca)


def acender(nome, imagem):
    """Põe o fogo sobre `imagem` (RGBA de 0 a 1), em qualquer definição."""
    camada = Image.fromarray((np.clip(_desenhar(nome), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    camada = camada.resize((imagem.shape[1], imagem.shape[0]), Image.LANCZOS)
    return _por_cima(imagem, np.asarray(camada, np.float32) / 255)
