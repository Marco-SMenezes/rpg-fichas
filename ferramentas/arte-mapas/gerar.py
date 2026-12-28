"""Renderiza pisos, fundos, muros, portas e objetos do mapa. Uso: gerar.py <assets> <saida> [estilo] [nome...]"""
import os
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

import miudos
from cores import linear

ESTILOS = ('pintado', 'semi', 'realista')
ALTA = int(os.environ.get('ALTA') or 1)  # ALTA=3 gera as peças com o triplo de pixels por lado
PX = 96 * ALTA   # pixels por casa
PERIODO = 4      # casas que um piso cobre antes de repetir
MARGEM = 0.25    # sobra em volta dos objetos, para a sombra
TAU = math.tau

# nome: (cor no estilo pintado em sRGB, textura, escala, tom, brilho da textura)
MATERIAIS = {
    'tabua':   ((150, 96, 54), 'old_wooden_floor_02', .5, (1.0, .98, .95), 1.6),
    'tabua2':  ((134, 84, 46), 'old_wooden_floor_02', .5, (.92, .9, .86), 1.35),
    'tabua3':  ((164, 108, 62), 'old_wooden_floor_02', .5, (1.05, 1.0, .95), 1.9),
    'movel':   ((198, 140, 82), 'medieval_wood', .8, (1.0, .72, .5), 1.0),
    'mogno':   ((106, 52, 40), 'medieval_wood', .8, (.6, .3, .24), .8),
    'viga':    ((122, 74, 40), 'medieval_wood', .9, (.75, .52, .36), .75),
    'pedra':   ((150, 143, 132), 'stone_wall', .7, (.95, .95, .98), .95),
    'pedra2':  ((132, 126, 116), 'stone_wall', .85, (.8, .8, .84), .85),
    'pedra3':  ((168, 160, 147), 'stone_wall', .6, (1.02, 1.0, .96), 1.05),
    'laje':    ((128, 124, 118), 'stone_wall', .25, (.84, .86, .92), .75),
    'marmore': ((220, 220, 214), 'stone_wall', .2, (1.0, 1.0, 1.02), 1.6),
    'marmore2': ((132, 140, 144), 'stone_wall', .2, (.8, .86, .9), .9),
    'calcada': ((140, 130, 112), 'cobblestone_floor_04', .25, (1.0, .97, .92), 1.0),
    'terra':   ((132, 100, 70), 'leafy_grass', .5, (1.7, .95, .66), 1.2),
    'areia':   ((208, 178, 122), 'leafy_grass', .5, (2.0, 1.75, 1.2), 1.15),
    'grama':   ((84, 112, 50), 'leafy_grass', .5, (.7, .88, .5), .85),
    'folha':   ((70, 118, 44), None, 1, None, 1),
    'folha2':  ((92, 140, 52), None, 1, None, 1),
    'folha3':  ((48, 88, 36), None, 1, None, 1),
    'tijolo':  ((164, 72, 50), 'stone_wall', .9, (1.0, .45, .32), 1.0),
    'junta':   ((48, 40, 34), None, 1, None, 1),
    'fuligem': ((26, 22, 20), None, 1, None, 1),
    'ferro':   ((88, 90, 100), None, 1, None, 1),
    'ouro':    ((190, 150, 70), None, 1, None, 1),
    'pano':    ((168, 52, 44), None, 1, None, 1),
    'pano2':   ((66, 40, 66), None, 1, None, 1),
    'linho':   ((214, 204, 184), None, 1, None, 1),
    'couro':   ((104, 58, 34), None, 1, None, 1),
    'barro':   ((158, 100, 70), None, 1, None, 1),
    'louca':   ((200, 204, 206), None, 1, None, 1),
    'vidro':   ((150, 196, 222), None, 1, None, 1),
    'pao':     ((196, 140, 70), None, 1, None, 1),
    'miolo':   ((226, 188, 120), None, 1, None, 1),
    'carne':   ((140, 66, 40), None, 1, None, 1),
    'vinho':   ((86, 16, 24), None, 1, None, 1),
    'garrafa': ((52, 96, 60), None, 1, None, 1),
    'pocao':   ((190, 30, 60), None, 1, None, 1),
    'cera':    ((232, 220, 186), None, 1, None, 1),
    'chama':   ((255, 190, 40), None, 1, None, 1),
    'papel':   ((226, 206, 160), None, 1, None, 1),
    'tintaesc': ((70, 48, 34), None, 1, None, 1),
    'caldo':   ((186, 120, 40), None, 1, None, 1),
    'aco':     ((168, 172, 182), None, 1, None, 1),
    'estanho': ((150, 150, 156), None, 1, None, 1),
}
METAIS = {'ferro', 'ouro', 'louca', 'aco', 'estanho'}


class Cena:
    """Uma cena vazia do Blender no estilo pedido, com os atalhos para montar uma peça e fotografar."""

    def __init__(self, assets, estilo):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.assets, self.estilo = assets, estilo
        self.cena = bpy.context.scene
        self.raiz = self.cena.collection
        self.materiais, self.modelos, self.novos = {}, {}, []
        self._montar_luz()

    # --- materiais ---
    def mat(self, nome):
        if nome not in self.materiais:
            self.materiais[nome] = self._criar_material(nome)
        return self.materiais[nome]

    def _criar_material(self, nome):
        cor, textura, escala, tom, brilho = MATERIAIS[nome]
        m = bpy.data.materials.new(nome)
        m.use_nodes = True
        nos, ligar = m.node_tree.nodes, m.node_tree.links.new
        bsdf = nos['Principled BSDF']
        metal = nome in METAIS
        bsdf.inputs['Roughness'].default_value = .45 if metal else .85
        bsdf.inputs['Specular IOR Level'].default_value = .4 if self.estilo == 'realista' else .12
        bsdf.inputs['Base Color'].default_value = (*(linear(c) for c in cor), 1)
        if self.estilo == 'pintado' or not textura:
            return m
        coord, mapa = nos.new('ShaderNodeTexCoord'), nos.new('ShaderNodeMapping')
        ligar(coord.outputs['Object'], mapa.inputs[0])
        mapa.inputs['Scale'].default_value = (escala,) * 3

        def imagem(qual, dado):
            no = nos.new('ShaderNodeTexImage')
            no.image = bpy.data.images.load(str(self.assets / 't' / textura / f'{qual}.jpg'), check_existing=True)
            no.projection, no.projection_blend = 'BOX', .2
            if dado:
                no.image.colorspace_settings.name = 'Non-Color'
            ligar(mapa.outputs[0], no.inputs[0])
            return no

        difusa = imagem('diff', False)
        ajuste = nos.new('ShaderNodeHueSaturation')
        ajuste.inputs['Value'].default_value = brilho
        ligar(difusa.outputs[0], ajuste.inputs['Color'])
        vezes = nos.new('ShaderNodeVectorMath')
        vezes.operation = 'MULTIPLY'
        vezes.inputs[1].default_value = tom
        ligar(ajuste.outputs[0], vezes.inputs[0])
        saida = vezes.outputs[0]
        if self.estilo == 'semi':
            # Semirrealista: metade da textura, metade da cor lisa.
            pontos = np.empty(len(difusa.image.pixels), dtype=np.float32)
            difusa.image.pixels.foreach_get(pontos)
            media = [linear(v * 255) for v in pontos.reshape(-1, 4)[:, :3].mean(0)]
            mistura = nos.new('ShaderNodeMix')
            mistura.data_type = 'RGBA'
            mistura.inputs[0].default_value = .6
            mistura.inputs[6].default_value = (*(min(1, media[i] * tom[i] * brilho) for i in range(3)), 1)
            ligar(saida, mistura.inputs[7])
            saida = mistura.outputs[2]
        ligar(saida, bsdf.inputs['Base Color'])
        relevo = nos.new('ShaderNodeNormalMap')
        relevo.inputs['Strength'].default_value = 1.0 if self.estilo == 'realista' else .35
        ligar(imagem('nor', True).outputs[0], relevo.inputs['Color'])
        ligar(relevo.outputs[0], bsdf.inputs['Normal'])
        return m

    # --- formas ---
    def juntar(self, objeto):
        self.raiz.objects.link(objeto)
        self.novos.append(objeto)
        return objeto

    def malha(self, verts, faces, material, chanfro=0.0, liso=False):
        dados = bpy.data.meshes.new('p')
        dados.from_pydata(verts, [], faces)
        dados.update()
        dados.materials.append(self.mat(material) if isinstance(material, str) else material)
        if liso:
            for face in dados.polygons:
                face.use_smooth = True
        objeto = self.juntar(bpy.data.objects.new('p', dados))
        if chanfro:
            m = objeto.modifiers.new('c', 'BEVEL')
            m.width, m.segments = chanfro, 2
        return objeto

    def caixa(self, x, y, z, lx, ly, lz, material, giro=0.0, chanfro=.02, torto=0.0):
        t = lambda: random.uniform(-torto, torto)
        verts = [(i * lx / 2 + t(), j * ly / 2 + t(), k * lz + (t() if k else 0)) for i in (-1, 1) for j in (-1, 1) for k in (0, 1)]
        faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        o = self.malha(verts, faces, material, chanfro)
        o.location, o.rotation_euler.z = (x, y, z), giro
        return o

    def cilindro(self, x, y, z, raio, alto, material, lados=32, chanfro=.01):
        verts = [(raio * math.cos(TAU * i / lados), raio * math.sin(TAU * i / lados), k * alto) for k in (0, 1) for i in range(lados)]
        faces = [tuple(range(lados - 1, -1, -1)), tuple(range(lados, 2 * lados))]
        faces += [(i, (i + 1) % lados, (i + 1) % lados + lados, i + lados) for i in range(lados)]
        o = self.malha(verts, faces, material, chanfro)
        o.location = (x, y, z)
        return o

    def folhas(self, x, y, z, raio, quantas, material, comprimento=.11):
        verts, faces = [], []
        while len(faces) < quantas * 2:
            p = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-.5, .8)))
            if p.length >= 1:
                continue
            p *= raio
            a, t = random.uniform(0, TAU), random.uniform(-.4, .4)
            u = Vector((math.cos(a), math.sin(a), t)).normalized()
            v = Vector((-math.sin(a), math.cos(a), random.uniform(-.4, .4))).normalized()
            L, k = comprimento * random.uniform(.8, 1.2), len(verts)
            verts += [p, p + u * L * .4 + v * L * .28, p + u * L, p + u * L * .4 - v * L * .28]
            faces += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        o = self.malha(verts, faces, material)
        o.location = (x, y, z)
        return o

    def sem_traco(self, objeto):
        """Fogo e capim miúdo ficam sem contorno: o traço os encobriria."""
        objeto['sem_traco'] = True
        return objeto

    def copa(self, x, y, raio, z=0.0):
        quantas = int(raio * raio * 22) + 5
        for i in range(quantas):
            a, d = i * 2.39996, raio * math.sqrt((i + .5) / quantas) * random.uniform(.85, 1.0)
            alto = math.sqrt(max(0, raio * raio - d * d))
            tom = ('folha3', 'folha', 'folha2')[min(2, int(alto / raio * 2.4 + random.random()))]
            grande = self.estilo == 'pintado'
            self.folhas(x + d * math.cos(a), y + d * math.sin(a), z + .1 + alto * .8, .26 * min(1, .45 + raio * .55),
                        45 if grande else 130, tom, .17 if grande else .1)

    def modelo(self, nome, x=0.0, y=0.0, z=0.0, giro=0.0, tamanho=1.0):
        """Põe um modelo da Poly Haven com o maior lado igual a `tamanho` casas; devolve a altura do tampo."""
        if nome not in self.modelos:
            antes = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=str(self.assets / 'm' / nome / 'm.gltf'))
            importados = [o for o in bpy.data.objects if o not in antes]
            bpy.context.view_layer.update()
            colecao = bpy.data.collections.new(nome)
            pontos = [o.matrix_world @ Vector(c) for o in importados if o.type == 'MESH' for c in o.bound_box]
            for o in importados:
                for dona in list(o.users_collection):
                    dona.objects.unlink(o)
                colecao.objects.link(o)
            menor = Vector([min(p[i] for p in pontos) for i in range(3)])
            maior = Vector([max(p[i] for p in pontos) for i in range(3)])
            colecao.instance_offset = ((menor.x + maior.x) / 2, (menor.y + maior.y) / 2, menor.z)
            self.modelos[nome] = (colecao, maior - menor)
        colecao, medidas = self.modelos[nome]
        k = tamanho / max(medidas.x, medidas.y)
        o = bpy.data.objects.new(nome, None)
        o.instance_type, o.instance_collection = 'COLLECTION', colecao
        o.location, o.rotation_euler.z, o.scale = (x, y, z), giro, (k, k, k)
        self.juntar(o)
        return z + medidas.z * k

    # --- luz e foto ---
    def _montar_luz(self):
        sol = bpy.data.lights.new('sol', 'SUN')
        sol.energy, sol.color = 2.8, (1, .9, .76)
        sol.angle = math.radians({'pintado': 4, 'semi': 30, 'realista': 20}[self.estilo])
        o = bpy.data.objects.new('sol', sol)
        o.rotation_euler = (math.radians(-16), math.radians(-19), 0)
        self.raiz.objects.link(o)
        mundo = self.cena.world = bpy.data.worlds.new('ceu')
        mundo.use_nodes = True
        fundo = mundo.node_tree.nodes['Background']
        fundo.inputs[0].default_value = (.45, .5, .65, 1)
        fundo.inputs[1].default_value = .7
        camera = bpy.data.cameras.new('cam')
        camera.type = 'ORTHO'
        self.camera = bpy.data.objects.new('cam', camera)
        self.camera.location = (0, 0, 30)
        self.raiz.objects.link(self.camera)
        self.cena.camera = self.camera
        r, c = self.cena.render, self.cena.cycles
        r.engine, c.device, r.dither_intensity = 'CYCLES', 'CPU', 0
        r.image_settings.color_mode = 'RGBA'

    def _render(self, destino, amostras, limpo):
        v, c = self.cena.view_settings, self.cena.cycles
        c.samples, c.use_denoising, c.use_adaptive_sampling = amostras, not limpo, not limpo
        if limpo:
            v.view_transform, v.look, v.exposure = 'Raw', 'None', 0
        elif self.estilo == 'realista':
            v.view_transform, v.look, v.exposure = 'AgX', 'AgX - Medium High Contrast', .45
        else:
            v.view_transform, v.look, v.exposure = 'Standard', 'None', {'pintado': .1, 'semi': -.05}[self.estilo]
        self.cena.render.filepath = str(destino)
        bpy.ops.render.render(write_still=True)

    def _passe(self, tipo):
        nome = f'passe-{tipo}'
        if nome not in bpy.data.materials:
            m = bpy.data.materials.new(nome)
            m.use_nodes = True
            nos, ligar = m.node_tree.nodes, m.node_tree.links.new
            nos.remove(nos['Principled BSDF'])
            emissao = nos.new('ShaderNodeEmission')
            ligar(emissao.outputs[0], nos['Material Output'].inputs[0])
            if tipo == 'normal':
                geo, conta = nos.new('ShaderNodeNewGeometry'), nos.new('ShaderNodeVectorMath')
                conta.operation = 'MULTIPLY_ADD'
                conta.inputs[1].default_value = conta.inputs[2].default_value = (.5, .5, .5)
                ligar(geo.outputs['Normal'], conta.inputs[0])
                ligar(conta.outputs[0], emissao.inputs[0])
            else:
                info = nos.new('ShaderNodeObjectInfo')
                ligar(info.outputs['Random'], emissao.inputs[0])
        return bpy.data.materials[nome]

    def fotografar(self, pasta, nome, largura, altura, sombra):
        """Três imagens: a cor, as normais e a identidade de cada pedaço (as duas últimas servem ao traço)."""
        r = self.cena.render
        r.resolution_x, r.resolution_y = round(largura * PX), round(altura * PX)
        self.camera.data.ortho_scale = max(largura, altura)
        r.film_transparent = True
        chao = None
        if sombra:
            chao = self.caixa(0, 0, -.02, 20, 20, .019, 'junta', chanfro=0)
            chao.is_shadow_catcher = True
        self._render(pasta / f'{nome}.png', 96 if nome in miudos.NOMES else 32, False)
        if chao:
            chao.hide_render = True
        camada = bpy.context.view_layer
        for o in self.novos:
            o.hide_render = bool(o.get('sem_traco'))
        for tipo, sufixo in (('normal', 'n'), ('pedaco', 'i')):
            camada.material_override = self._passe(tipo)
            self._render(pasta / f'{nome}_{sufixo}.png', 6, True)
        camada.material_override = None
        for o in self.novos:
            bpy.data.objects.remove(o)
        self.novos = []


# ---------------------------------------------------------------- pisos e fundos (repetem a cada PERIODO)

def repetir(c, fazer):
    """Monta a peça e a copia nas oito vizinhas, para a imagem emendar consigo mesma."""
    antes = len(c.novos)
    fazer()
    for o in c.novos[antes:]:
        for dx in (-PERIODO, 0, PERIODO):
            for dy in (-PERIODO, 0, PERIODO):
                if dx or dy:
                    copia = o.copy()
                    copia.location = (o.location.x + dx, o.location.y + dy, o.location.z)
                    c.juntar(copia)


def base(c, material, z=-.04):
    c.caixa(0, 0, z - .1, 14, 14, .1, material, chanfro=0)


def espalhar(c, quantos, fazer):
    for _ in range(quantos):
        x, y = random.uniform(-2, 2), random.uniform(-2, 2)
        repetir(c, lambda: fazer(x, y))


def tabuas(c, largura, comprimento):
    base(c, 'junta')
    y = -2.0
    while y < 1.99:
        inicio = random.uniform(-2, 2)
        x = inicio
        while x < inicio + PERIODO - .05:
            w = min(random.uniform(comprimento * .6, comprimento * 1.3), inicio + PERIODO - x)
            tom, meio = random.choice(['tabua', 'tabua2', 'tabua3']), (x + w / 2 + 2) % PERIODO - 2
            repetir(c, lambda: c.caixa(meio, y + largura / 2, -.04, w - .02, largura - .022, .05, tom, chanfro=.008))
            x += w
        y += largura


def placas(c, passo, material, material2=None, torto=.006, chanfro=.015):
    base(c, 'junta')
    n = round(PERIODO / passo)
    for i in range(n):
        for j in range(n):
            tom = material2 if material2 and (i + j) % 2 else material
            c.caixa(-2 + passo * (i + .5), -2 + passo * (j + .5), -.04, passo - .035, passo - .035, .05, tom, chanfro=chanfro, torto=torto)


def calcada(c, larga=.5, funda=.4, material='pedra'):
    base(c, 'junta')
    linhas = round(PERIODO / funda)
    for j in range(linhas):
        x = fim = -2 + (j % 2) * .22
        while x < fim + PERIODO - .05:
            w = min(random.uniform(larga * .7, larga * 1.3), fim + PERIODO - x)
            tom = random.choice([material, material + '2', material + '3']) if material == 'pedra' else material
            meio = (x + w / 2 + 2) % PERIODO - 2
            repetir(c, lambda: c.caixa(meio, -2 + (j + .5) * PERIODO / linhas, -.06, w - .06, PERIODO / linhas - .06, .07, tom,
                                       random.uniform(-.06, .06), .03, .025))
            x += w


def pedrinhas(c, quantas, material, tamanho):
    def uma(x, y):
        s = random.uniform(*tamanho)
        c.caixa(x, y, -.04, s, s * random.uniform(.6, 1), s * .4, material, random.random() * 3, s * .25, s * .15)
    espalhar(c, quantas, uma)


def chao_de_terra(c, material, pedras, quantas):
    base(c, material, 0)
    pedrinhas(c, quantas, pedras, (.03, .11))


def gramado(c):
    base(c, 'grama', 0)
    espalhar(c, 300, lambda x, y: c.sem_traco(c.folhas(x, y, .02, .09, 8, random.choice(['folha', 'folha2']), .1)))


def rochedo(c):
    base(c, 'junta', 0)

    def uma(x, y):
        s = random.uniform(.18, .55)
        c.caixa(x, y, -.1, s, s * random.uniform(.6, 1), random.uniform(.08, .14), random.choice(['fuligem', 'junta', 'junta']),
                random.random() * 3, .08, .07)
    espalhar(c, 70, uma)


PISOS = {
    'chao-p': lambda c: calcada(c, .75, .5),
    'chao-m': lambda c: tabuas(c, 1 / 3, 1.4),
    'chao-t': lambda c: chao_de_terra(c, 'terra', 'pedra2', 90),
    'chao-r': lambda c: placas(c, .5, 'marmore', 'marmore2', 0, .006),
    'chao-e': lambda c: chao_de_terra(c, 'areia', 'areia', 70),
    'chao-g': gramado,
    'chao-w': lambda c: tabuas(c, .4, 3.0),
    'chao-d': lambda c: placas(c, 1 / 3, 'laje'),
    'fundo-rocha': rochedo,
    'fundo-grama': gramado,
    'fundo-terra': lambda c: chao_de_terra(c, 'terra', 'terra', 160),
}


# ---------------------------------------------------------------- muros, portas e janela

def muro_de_pedra(c, grossura=.36, alto=.55, menor=.2, maior=.42, tons=('pedra', 'pedra2', 'pedra3')):
    c.caixa(0, 0, 0, 1.0, grossura * .75, alto * .7, 'junta', chanfro=0)
    for z, h in ((0, alto * .55), (alto * .55, alto * .45)):
        for lado in (-1, 1):
            x = -.5 if lado < 0 else -.38
            while x < .47:
                w = min(random.uniform(menor, maior), .5 - x)
                c.caixa(x + w / 2, lado * grossura * .25, z, w - .026, grossura * .5 - .018, h * random.uniform(.88, 1.1),
                        random.choice(tons), 0, .035, .013)
                x += w


def muro_de_madeira(c):
    for i in range(4):
        x = -.375 + .25 * i
        c.cilindro(x, 0, 0, .135, .55 + random.uniform(-.05, .05), 'viga', 14, .03)
        c.cilindro(x, 0, .6, .08, .012, 'movel', 14, .003)


def muro_de_caverna(c):
    for i in range(9):
        s = random.uniform(.22, .36)
        c.caixa(-.5 + i * .125, random.uniform(-.09, .09), 0, s, s * random.uniform(.7, 1), random.uniform(.25, .55),
                random.choice(['pedra2', 'junta', 'terra']), random.random() * 3, .09, .07)


def sebe(c):
    for i in range(5):
        c.folhas(-.5 + i * .25, 0, .25, .22, 110, ('folha', 'folha2', 'folha3')[i % 3], .1)


MUROS = {
    'muro-pedra': muro_de_pedra,
    'muro-cantaria': lambda c: muro_de_pedra(c, .48, .65, .3, .55, ('pedra', 'pedra3')),
    'muro-tijolo': lambda c: muro_de_pedra(c, .34, .5, .2, .24, ('tijolo',)),
    'muro-madeira': muro_de_madeira,
    'muro-caverna': muro_de_caverna,
    'muro-sebe': sebe,
}


def poste(c, material, lado=.5, alto=.72):
    c.caixa(0, 0, 0, lado, lado, alto * .7, material, 0, .04, .008)
    c.caixa(0, 0, alto * .7, lado + .04, lado + .04, alto * .3, 'pedra3', 0, .06, .005)


POSTES = {
    'poste-pedra': lambda c: c.caixa(0, 0, 0, .4, .4, .6, 'pedra3', 0, .08, .03),
    'poste-cantaria': lambda c: poste(c, 'pedra', .56),
    'poste-tijolo': lambda c: poste(c, 'tijolo', .42, .62),
    'poste-madeira': lambda c: (c.cilindro(0, 0, 0, .2, .68, 'viga', 16, .04), c.cilindro(0, 0, .69, .12, .02, 'movel', 16)),
    'poste-caverna': lambda c: c.caixa(0, 0, 0, .44, .4, .55, 'pedra2', .5, .14, .06),
    'poste-sebe': lambda c: c.folhas(0, 0, .3, .28, 150, 'folha', .1),
}


def folha_de_porta(c, tipo):
    """A folha da porta ocupa a casa de ponta a ponta, deitada; o editor é que a gira."""
    if tipo == 'grade':
        c.caixa(0, 0, .2, 1, .06, .06, 'ferro', chanfro=.008)
        for i in range(7):
            c.cilindro(-.44 + i * .147, 0, 0, .05, .42, 'ferro', 12)
    elif tipo == 'secreta':
        for x, w in ((-.32, .35), (.02, .3), (.34, .31)):
            c.caixa(x, 0, 0, w, .28, .5, random.choice(['pedra', 'pedra2']), 0, .04, .014)
    else:
        material = 'ferro' if tipo == 'ferro' else 'movel'
        c.caixa(0, 0, 0, 1, .2, .45, material, chanfro=.02)
        for x in (-.3, .3):
            c.caixa(x, 0, .45, .09, .23, .03, 'ferro', chanfro=.006)
        if tipo == 'ferro':
            for i in range(6):
                c.cilindro(-.42 + i * .168, 0, .45, .025, .03, 'louca', 10)


def janela(c):
    """O caixilho, com 1,5 casa de vão a vão; o vidro é desenhado pelo editor, por baixo."""
    for y in (-.085, .085):
        c.caixa(0, y, 0, 1.3, .05, .16, 'movel', chanfro=.008)
    c.caixa(.0, 0, 0, .07, .22, .18, 'movel', chanfro=.008)
    for x in (-.7, .7):
        c.caixa(x, 0, 0, .1, .22, .24, 'pedra3', chanfro=.02)


def janela_grade(c):
    """Vão escuro em moldura de pedra, atravessado pelas barras de ferro."""
    c.caixa(0, 0, 0, 1.3, .12, .05, 'fuligem', chanfro=0)
    for y in (-.085, .085):
        for i in range(4):
            c.caixa(-.4875 + .325 * i, y, 0, .305, .05, .2, 'pedra' if i % 2 else 'pedra3', chanfro=.01)
    c.caixa(0, 0, .1, 1.3, .022, .022, 'ferro', chanfro=.004)
    for i in range(8):
        c.cilindro(-.47 + .134 * i, 0, 0, .03, .18, 'ferro', 12, .008)
    for x in (-.7, .7):
        c.caixa(x, 0, 0, .1, .22, .24, 'pedra3', chanfro=.02)


def folha_de_janela(c):
    """Deitada, de ponta a ponta da imagem; o editor é que a abre."""
    c.caixa(0, 0, 0, .6, .14, .14, 'movel', chanfro=.012)
    for x in (-.14, .17):
        c.caixa(x, 0, .14, .045, .16, .02, 'ferro', chanfro=.004)


# ---------------------------------------------------------------- objetos

def baixa(f):
    """Achata a peça: vista de cima, o encosto alto só alongava a sombra por cima do assento."""
    def achatada(c, *args):
        antes = len(c.novos)
        f(c, *args)
        for o in c.novos[antes:]:
            o.location.z *= .6
            o.scale.z *= .6
    return achatada


def em_volta(x, y, giro, k):
    co, se = math.cos(giro), math.sin(giro)
    return lambda dx, dy: (x + (dx * co - dy * se) * k, y + (dx * se + dy * co) * k)


@baixa
def cadeira(c, x=0.0, y=0.0, giro=0.0, tamanho=.66):
    """De taverna: assento de tábuas e dois postes no encosto. Encosto ao norte quando `giro` é zero."""
    k = tamanho / .62
    p = em_volta(x, y, giro, k)
    for dx in (-.23, .23):
        c.caixa(*p(dx, -.23), 0, .09 * k, .09 * k, .44, 'viga', giro)
    for i in (-1, 0, 1):
        c.caixa(*p(i * .18, -.02), .42, .17 * k, .54 * k, .08, 'movel', giro, .02, .006)
    for dx in (-.25, .25):
        c.caixa(*p(dx, .27), 0, .11 * k, .11 * k, .98, 'viga', giro, .02)
        c.cilindro(*p(dx, .27), .98, .072 * k, .06, 'movel', 14, .02)
    c.caixa(*p(0, .28), .72, .42 * k, .07 * k, .2, 'movel', giro, .02)


@baixa
def cadeira_nobre(c):
    p = em_volta(0, 0, 0, .72 / .66)
    k = .72 / .66
    c.caixa(*p(0, -.03), 0, .62 * k, .56 * k, .4, 'viga', 0, .04)
    c.caixa(*p(0, -.05), .4, .48 * k, .46 * k, .05, 'couro', 0, .03)
    for dx in (-.3, .3):
        c.caixa(*p(dx, -.04), .4, .1 * k, .56 * k, .2, 'movel', 0, .035)
        c.cilindro(*p(dx, -.3), .6, .065 * k, .05, 'viga', 14, .02)
        c.cilindro(*p(dx, .28), 0, .075 * k, 1.2, 'viga', 14, .02)
        c.cilindro(*p(dx, .28), 1.2, .05 * k, .07, 'ouro', 12, .022)
    c.caixa(*p(0, .28), .4, .52 * k, .11 * k, .66, 'movel', 0, .03)
    for dx in (-.14, 0, .14):
        c.cilindro(*p(dx, .28), 1.06, .022 * k, .02, 'ferro', 10, .006)


@baixa
def cadeira_rustica(c):
    """Três pernas, assento redondo e encosto curvo de varetas."""
    k = .66 / .62
    p = em_volta(0, 0, 0, k)
    for dx, dy in ((0, -.3), (-.27, .14), (.27, .14)):
        c.cilindro(*p(dx, dy), 0, .055 * k, .42, 'viga', 10, .012)
    c.cilindro(*p(0, -.03), .4, .28 * k, .09, 'movel', 26, .03)
    for graus in (25, 57, 90, 123, 155):
        a = math.radians(graus)
        c.cilindro(*p(.3 * math.cos(a), -.02 + .3 * math.sin(a)), .45, .028 * k, .4, 'viga', 8, .006)
    for i in range(8):
        a = math.radians(18 + i * 20.6)
        c.caixa(*p(.31 * math.cos(a), -.02 + .31 * math.sin(a)), .84, .085 * k, .135 * k, .09, 'movel', a, .025)


def tampo_redondo(c, raio):
    c.cilindro(0, 0, 0, .16, .66, 'viga', 16, .04)
    c.cilindro(0, 0, .64, raio, .07, 'viga', 48, .025)
    r = raio - .07
    largura = r * 2 / 6
    for i in range(6):
        x0 = -r + i * largura
        xs = [x0 + (largura - .014) * j / 8 for j in range(9)]
        meias = [math.sqrt(max(0, r * r - x * x)) for x in xs]
        pontos = [(x, -v) for x, v in zip(xs, meias)] + list(reversed(list(zip(xs, meias))))
        n = len(pontos)
        verts = [(x, y, z) for z in (.71, .76) for x, y in pontos]
        faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        faces += [(j, (j + 1) % n, (j + 1) % n + n, j + n) for j in range(n)]
        c.malha(verts, faces, 'movel', .006)


def tampo_reto(c, larga, funda):
    for x in (-larga / 2 + .14, larga / 2 - .14):
        for y in (-funda / 2 + .12, funda / 2 - .12):
            c.caixa(x, y, 0, .15, .15, .66, 'viga', chanfro=.03)
    c.caixa(0, 0, .62, larga, funda, .08, 'viga', chanfro=.035)
    tabua = (funda - .1) / 4
    for k in range(4):
        c.caixa(0, -funda / 2 + .05 + tabua * (k + .5), .7, larga - .1, tabua - .015, .05, 'movel', chanfro=.015)


def mesa(c):
    tampo_reto(c, 1.6, .9)
    for x in (-.45, .45):
        cadeira(c, x, .66, 0, .58)
        cadeira(c, x, -.66, math.pi, .58)


def mesa_redonda(c):
    tampo_redondo(c, .64)
    for i in range(4):
        a = i * math.pi / 2
        cadeira(c, -.76 * math.sin(a), .76 * math.cos(a), a, .54)


def mesa_comprida(c):
    tampo_reto(c, 2.7, .9)
    for y in (-.7, .7):
        c.caixa(0, y, .34, 2.4, .3, .09, 'movel', chanfro=.025)
        for x in (-1.0, 1.0):
            c.caixa(x, y, 0, .14, .24, .34, 'viga', chanfro=.01)


def pilar(c):
    c.caixa(0, 0, 0, .94, .94, .16, 'pedra2', chanfro=.05, torto=.008)
    c.cilindro(0, 0, .16, .38, .9, 'pedra3', 36, .05)
    c.cilindro(0, 0, 1.06, .27, .08, 'pedra', 36, .03)


def bau(c):
    if c.estilo != 'pintado':
        c.modelo('treasure_chest', giro=0, tamanho=.92)
        return
    c.caixa(0, 0, 0, .9, .56, .42, 'movel', chanfro=.05)
    c.caixa(0, 0, .42, .92, .58, .14, 'viga', chanfro=.09)
    for x in (-.28, .28):
        c.caixa(x, 0, .02, .09, .6, .56, 'ferro')
    c.caixa(0, -.3, .3, .14, .06, .18, 'ouro', chanfro=.015)


def escada(c):
    for i in range(8):
        c.caixa(0, -.875 + .25 * i, 0, .9, .235, .08 + .09 * i, ['pedra', 'pedra3'][i % 2], chanfro=.018)
    for x in (-.47, .47):
        c.caixa(x, 0, 0, .06, 1.98, .82, 'pedra2', chanfro=.01)


def armadilha(c):
    c.caixa(0, 0, 0, 1.8, 1.8, .03, 'fuligem', chanfro=.01)
    for x, y, lx, ly in ((0, .9, 1.9, .12), (0, -.9, 1.9, .12), (.9, 0, .12, 1.9), (-.9, 0, .12, 1.9)):
        c.caixa(x, y, 0, lx, ly, .1, 'ferro', chanfro=.015)
    for i in range(4):
        for j in range(4):
            x, y = -.6 + .4 * i, -.6 + .4 * j
            verts = [(x - .09, y - .09, .03), (x + .09, y - .09, .03), (x + .09, y + .09, .03), (x - .09, y + .09, .03), (x, y - .03, .4)]
            c.malha(verts, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'louca')


def cama(c):
    c.caixa(0, 0, 0, .92, 1.92, .28, 'viga', chanfro=.04)
    c.caixa(0, .93, .28, .96, .12, .4, 'movel', chanfro=.03)
    c.caixa(0, -.03, .28, .8, 1.74, .16, 'linho', chanfro=.07)
    c.caixa(0, .58, .44, .58, .32, .13, 'linho', chanfro=.06, torto=.015)
    c.caixa(0, -.33, .42, .86, 1.14, .08, 'pano', chanfro=.04, torto=.012)
    c.caixa(0, .2, .49, .87, .15, .04, 'ouro', chanfro=.015)


def barril(c):
    if c.estilo != 'pintado':
        c.modelo('wine_barrel_01', tamanho=.72)
        return
    c.cilindro(0, 0, 0, .34, .8, 'movel', 32, .09)
    c.cilindro(0, 0, .74, .32, .08, 'ferro', 32, .02)
    c.cilindro(0, 0, .77, .27, .065, 'movel', 32, .012)
    for k in (-1, 0, 1):
        c.caixa(k * .13, 0, .836, .014, .48, .004, 'viga', chanfro=0)


def tocha(c):
    """Só o cabo e o bocal; o fogo é pintado no acabar.py (fogo.py)."""
    c.caixa(0, -.1, .2, .09, .34, .09, 'viga')
    c.cilindro(0, .03, .24, .05, .08, 'viga', 16, .01)


def banqueta(c):
    if c.estilo != 'pintado':
        c.modelo('wooden_stool_01', tamanho=.6)
    else:
        for x in (-.14, .14):
            for y in (-.14, .14):
                c.caixa(x, y, 0, .08, .08, .4, 'viga')
        c.cilindro(0, 0, .38, .29, .09, 'movel', 28, .03)
    c.cilindro(0, 0, .47, .2, .06, 'pano', 24, .028)


def poltrona(c):
    if c.estilo != 'pintado':
        c.modelo('ArmChair_01', giro=0, tamanho=.92)
        return
    c.caixa(0, 0, 0, .82, .8, .34, 'viga', chanfro=.08)
    c.caixa(0, -.06, .32, .56, .58, .16, 'pano', chanfro=.09)
    for x in (-.34, .34):
        c.caixa(x, -.02, .3, .17, .74, .33, 'pano', chanfro=.08)
    c.caixa(0, .31, .3, .82, .2, .66, 'pano', chanfro=.09)


def banco(c):
    for x in (-.85, .85):
        c.caixa(x, 0, 0, .16, .5, .36, 'viga')
    for y in (-.12, .13):
        c.caixa(0, y, .36, 1.9, .23, .09, 'movel', chanfro=.025)
    c.caixa(0, .34, .5, 1.9, .09, .14, 'viga', chanfro=.03)


def balcao(c):
    """Mogno escuro com friso de latão, para não se confundir com o assoalho."""
    c.caixa(0, 0, 0, 1.0, .72, .62, 'fuligem', chanfro=0)
    c.caixa(0, 0, .62, 1.0, .76, .1, 'mogno', chanfro=.012)
    for y in (-.28, .28):
        c.caixa(0, y, .72, 1.0, .045, .012, 'ouro', chanfro=0)


def balcao_canto(c):
    """Liga o balcão que vem do oeste ao que desce para o sul."""
    c.caixa(-.06, 0, 0, .88, .72, .62, 'fuligem', chanfro=0)
    c.caixa(0, -.43, 0, .72, .14, .62, 'fuligem', chanfro=0)
    c.caixa(-.06, 0, .62, .88, .76, .1, 'mogno', chanfro=.012)
    c.caixa(0, -.44, .62, .76, .12, .1, 'mogno', chanfro=.012)
    # O friso dobra a esquina: o de fora e o de dentro.
    for d in (-.28, .28):
        c.caixa((-.5 + d + .022) / 2, d, .72, d + .022 + .5, .045, .012, 'ouro', chanfro=0)
        c.caixa(d, (-.5 + d - .022) / 2, .72, .045, d - .022 + .5, .012, 'ouro', chanfro=0)


def lareira(c):
    c.caixa(0, 0, 0, 1.96, .94, .12, 'pedra3', chanfro=.03)
    c.caixa(0, -.02, .12, 1.36, .7, .02, 'fuligem', chanfro=0)
    for x in (-.8, .8):
        c.caixa(x, -.02, .12, .34, .82, .46, 'pedra2', chanfro=.05, torto=.012)
    for k in range(6):
        c.caixa(-.8 + .32 * k, .33, .12, .31, .27, .56 + random.uniform(-.03, .03), random.choice(['pedra', 'pedra3']), chanfro=.045, torto=.014)
    for k, a in enumerate((.3, -.35)):
        c.caixa(0, -.08, .16 + k * .06, .85, .13, .11, 'viga', a, .045)


def estante(c):
    c.caixa(0, .2, 0, 1.94, .52, .66, 'viga')
    c.caixa(0, .2, .66, 1.98, .56, .05, 'movel', chanfro=.015)
    x = -.88
    while x < -.05:
        w = random.uniform(.07, .14)
        c.caixa(x + w / 2, .2, .71, w - .018, random.uniform(.3, .42), random.uniform(.06, .16),
                random.choice(['pano', 'pano2', 'folha3', 'ouro', 'barro']), chanfro=.01)
        x += w
    for x, m in ((.22, 'vidro'), (.42, 'folha3'), (.62, 'barro')):
        c.cilindro(x, .2, .71, .085, .2, m, 18, .03)
        c.cilindro(x, .2, .91, .03, .07, m, 12, .01)


def tapete(c):
    for w, h, m, z in ((1.8, 2.6, 'pano', 0), (1.6, 2.4, 'ouro', .012), (1.5, 2.3, 'pano', .02), (1.12, 1.9, 'pano2', .028),
                       (1.0, 1.78, 'pano', .036)):
        c.caixa(0, 0, z, w, h, .014, m, chanfro=.003)
    c.caixa(0, 0, .05, .5, .5, .012, 'ouro', math.pi / 4, .003)
    c.caixa(0, 0, .062, .3, .3, .012, 'pano2', math.pi / 4, .003)
    for i in range(30):
        for y in (-1.37, 1.37):
            c.caixa(-.87 + i * .06, y, 0, .022, .13, .006, 'linho', chanfro=0)


def vaso(c):
    if c.estilo != 'pintado':
        c.modelo('potted_plant_02', tamanho=.88)
        return
    c.cilindro(0, 0, 0, .34, .4, 'barro', 32, .04)
    c.cilindro(0, 0, .4, .27, .01, 'fuligem', 32, 0)
    c.folhas(0, 0, .55, .34, 90, 'folha', .2)


def arvore(c):
    c.cilindro(0, 0, 0, .18, .6, 'viga', 12, .02)
    c.copa(0, 0, 1.25, .5)


def arbusto(c):
    c.copa(0, 0, .5)


# nome: (quem monta, casas de largura, casas de altura, tem sombra no chão)
OBJETOS = {
    'pilar': (pilar, 1, 1, True), 'bau': (bau, 1, 1, True), 'escada': (escada, 1, 2, True), 'mesa': (mesa, 2, 2, True),
    'armadilha': (armadilha, 2, 2, False), 'cama': (cama, 1, 2, True), 'barril': (barril, 1, 1, True), 'tocha': (tocha, 1, 1, True),
    'cadeira': (cadeira, 1, 1, True), 'cadeira-nobre': (cadeira_nobre, 1, 1, True),
    'cadeira-rustica': (cadeira_rustica, 1, 1, True), 'banqueta': (banqueta, 1, 1, True), 'poltrona': (poltrona, 1, 1, True),
    'banco': (banco, 2, 1, True), 'mesa-redonda': (mesa_redonda, 2, 2, True), 'mesa-comprida': (mesa_comprida, 3, 2, True),
    'balcao': (balcao, 1, 1, False), 'balcao-canto': (balcao_canto, 1, 1, False), 'lareira': (lareira, 2, 1, True),
    'estante': (estante, 2, 1, True), 'tapete': (tapete, 2, 3, False), 'vaso': (vaso, 1, 1, True),
    'arvore': (arvore, 3, 3, True), 'arbusto': (arbusto, 1, 1, True),
    # A foto do miúdo tem 0,75 casa: um quarto de casa mais as duas margens.
    **{nome: (miudos.montar(nome), .25, .25, True) for nome in miudos.NOMES},
}


def pecas():
    """(nome, quem monta, largura e altura da foto em casas, sombra)."""
    for nome, fazer in PISOS.items():
        yield nome, fazer, PERIODO, PERIODO, False
    for nome, fazer in MUROS.items():
        for v in (1, 2):
            yield f'{nome}-{v}', fazer, 1.5, 1.5, True
    for nome, fazer in POSTES.items():
        yield nome, fazer, 1.5, 1.5, True
    for tipo in ('madeira', 'ferro', 'grade', 'secreta'):
        yield f'porta-{tipo}', lambda c, t=tipo: folha_de_porta(c, t), 1, 1 / 3, False
    yield 'janela', janela, 1.5, .22, False
    yield 'janela-grade', janela_grade, 1.5, .22, False
    yield 'folha-de-janela', folha_de_janela, .6, .16, False
    for nome, (fazer, largura, altura, sombra) in OBJETOS.items():
        yield nome, fazer, largura + 2 * MARGEM, altura + 2 * MARGEM, sombra


def main(assets, saida, estilos, so):
    for estilo in estilos:
        cena = Cena(assets, estilo)
        pasta = saida / estilo
        for nome, fazer, largura, altura, sombra in pecas():
            if so and nome not in so:
                continue
            random.seed(nome)
            fazer(cena)
            cena.fotografar(pasta, nome, largura, altura, sombra)
            print('PECA', estilo, nome, flush=True)


if __name__ == '__main__':
    resto = sys.argv[3:]
    main(Path(sys.argv[1]), Path(sys.argv[2]), [resto[0]] if resto else ESTILOS, set(resto[1:]))
