/**
 * A vista "Escuro": os mesmos desenhos das outras vistas, sobre chão de terra, com textura, cor apagada e sombra
 * comprida. As texturas são da Poly Haven (CC0). Tudo é feito com as misturas do próprio canvas, sem varrer
 * ponto por ponto, para redesenhar rápido no celular.
 */
import { ehDeCima } from './visao'
import calcada from './texturas/calcada.jpg'
import praca from './texturas/praca.jpg'
import telhado from './texturas/telhado.jpg'
import terra from './texturas/terra.jpg'
import {
  alturaDa,
  anguloDa,
  CONSTRUCOES,
  escondida,
  larguraDa,
  larguraDoTraco,
  noMar,
  porteDaPeca,
  raioDaPeca,
  TAMANHOS,
  type Cidade,
  type Peca,
} from './cidade'
import { PLANTAS } from './noiteDaCidade'
import { carregarImagem, type Imagem } from './imagem'
import { temModelo } from './predios3d'
import { distanciaAoTraco, type Ponto } from './regiao'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

const ARQUIVOS = { calcada, praca, telhado, terra }
type Textura = keyof typeof ARQUIVOS

const imagens = new Map<Textura, Imagem>()
let carregando: Promise<void> | null = null

export const texturasProntas = () => imagens.size === Object.keys(ARQUIVOS).length

/** Se uma falhar (sem rede), a próxima vez tenta de novo. */
export function carregarTexturas(): Promise<void> {
  carregando ??= Promise.all(
    Object.entries(ARQUIVOS).map(async ([nome, arquivo]) => {
      imagens.set(nome as Textura, await carregarImagem(arquivo))
    }),
  ).then(
    () => undefined,
    (erro) => {
      carregando = null
      throw erro
    },
  )
  return carregando
}

function tela(l: number, a: number) {
  const c = document.createElement('canvas')
  c.width = l
  c.height = a
  return c
}

const tingidas = new Map<string, HTMLCanvasElement>()
/** As medidas da cidade que está sendo desenhada. */
let L = 1000
let A = 1300
function medir(c: Cidade) {
  L = larguraDa(c)
  A = alturaDa(c)
}

/** A textura passada para uma cor: fica o relevo dela. `forca` é quanto o relevo aparece. */
function tingir(nome: Textura, cor: string, forca = 1) {
  const chave = `${nome} ${cor} ${forca}`
  let c = tingidas.get(chave)
  if (c) return c
  c = tela(256, 256)
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(imagens.get(nome)!, 0, 0, 256, 256)
  const d = g.getImageData(0, 0, 256, 256)
  const px = d.data
  const claro = (i: number) => px[i]! * 0.3 + px[i + 1]! * 0.59 + px[i + 2]! * 0.11
  let media = 0
  for (let i = 0; i < px.length; i += 4) media += claro(i)
  media /= px.length / 4
  const alvo = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16))
  for (let i = 0; i < px.length; i += 4) {
    const k = 1 + (claro(i) / media - 1) * forca
    for (let j = 0; j < 3; j++) px[i + j] = alvo[j]! * k
  }
  g.putImageData(d, 0, 0)
  tingidas.set(chave, c)
  return c
}

/** `lado` é quanto o azulejo mede no mapa. */
function azulejo(g: Ctx, t: HTMLCanvasElement, lado: number, giro = 0, dx = 0, dy = 0) {
  const p = g.createPattern(t, 'repeat')!
  p.setTransform(
    new DOMMatrix()
      .translate(dx, dy)
      .rotate(giro)
      .scale(lado / t.width),
  )
  return p
}

const sorteio = (semente: number) => {
  let s = (semente % 2147483646) + 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

function poligono(g: Ctx, p: XY[]) {
  g.beginPath()
  p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
  g.closePath()
}

/** O pedaço do chão que está sendo pintado, em unidades do mapa: o que cai fora dele nem é desenhado. */
interface Pedaco {
  x: number
  y: number
  l: number
  a: number
}
let pedaco: Pedaco = { x: 0, y: 0, l: 1000, a: 1300 }
const alcanca = (x: number, y: number, r: number) =>
  x + r > pedaco.x && x - r < pedaco.x + pedaco.l && y + r > pedaco.y && y - r < pedaco.y + pedaco.a
/** Uma tela do tamanho do pedaço, já nas coordenadas do mapa. */
function forma() {
  const t = tela(pedaco.l, pedaco.a)
  const g = t.getContext('2d')!
  g.translate(-pedaco.x, -pedaco.y)
  return { t, g }
}

/** Manchas grandes, para o azulejo não aparecer repetido. */
function manchas(g: Ctx, quantas: number, [r, v, b, a]: number[], min: number, max: number, semente: number) {
  const R = sorteio(semente)
  for (let i = 0; i < quantas; i++) {
    const [x, y, raio] = [R() * L, R() * A, min + R() * (max - min)]
    if (!alcanca(x, y, raio)) continue
    const m = g.createRadialGradient(x, y, 0, x, y, raio)
    m.addColorStop(0, `rgba(${r},${v},${b},${a})`)
    m.addColorStop(1, `rgba(${r},${v},${b},0)`)
    g.fillStyle = m
    g.fillRect(x - raio, y - raio, raio * 2, raio * 2)
  }
}

/** O quanto o chão se achata na vista com fachada: o mesmo das plantas das construções. */
const ACHATADO = Math.sin((37 * Math.PI) / 180)

/** As construções que gastam o chão: as que aparecem no mapa. */
const moradas = (c: Cidade) => c.pecas.filter((p) => CONSTRUCOES.includes(p.tipo) && !escondida(c, p))

/**
 * A forma do chão gasto em volta de uma construção: bolas macias ao redor do alicerce e mais uma trilha na frente
 * da porta, girando com a casa. `folga` alarga a volta. O sorteio é o da casa: a mancha não muda de lugar.
 */
function gasto(f: Ctx, p: Peca, deCima: boolean, folga: number, forca: number, porta: boolean) {
  const [l, d] = PLANTAS[p.tipo]!
  const k = porteDaPeca(p.tipo) * TAMANHOS.find((t) => t.tipo === p.tamanho)!.vezes
  const R = sorteio(p.semente + 777)
  const bola = (u: number, w: number, raio: number, alfa: number) => {
    const m = f.createRadialGradient(u, w, 0, u, w, raio)
    m.addColorStop(0, `rgba(0,0,0,${alfa})`)
    m.addColorStop(0.45, `rgba(0,0,0,${alfa * 0.7})`)
    m.addColorStop(1, 'rgba(0,0,0,0)')
    f.fillStyle = m
    f.fillRect(u - raio, w - raio, raio * 2, raio * 2)
  }
  f.save()
  f.translate(p.x, p.y)
  f.scale(k, k * (deCima ? 1 : ACHATADO))
  f.rotate((p.giro * Math.PI) / 180)
  // Duas voltas: uma rente à parede e outra solta, para a beira sair torta.
  for (const [quantas, sobra, raio] of [
    [24, 10, 30],
    [15, 30, 21],
  ] as const)
    for (let i = 0; i < quantas; i++) {
      // Um ponto do contorno da planta, andando por ele.
      let s = ((i + R() * 0.8) / quantas) * 4 * (l + d)
      let u: number, w: number
      if (s < 2 * l) [u, w] = [s - l, -d]
      else if ((s -= 2 * l) < 2 * d) [u, w] = [l, s - d]
      else if ((s -= 2 * d) < 2 * l) [u, w] = [l - s, d]
      else [u, w] = [-l, d - (s - 2 * l)]
      const fora = sobra * folga * (0.4 + R())
      bola(u + Math.sign(u) * fora, w + Math.sign(w) * fora, raio * folga * (0.65 + R() * 0.7), forca)
    }
  // Na frente da porta se pisa mais: junto da parede e saindo dali.
  if (porta) {
    for (let i = 0; i < 11; i++) bola((R() - 0.5) * l * 1.5, d + 10 + R() * 34, 26 + R() * 14, forca)
    for (let i = 0; i < 7; i++) bola((R() - 0.5) * 18, d + 40 + i * 11, 24 - i * 1.5, forca)
  }
  f.restore()
}

/** Pinta só onde a forma pede, numa tela à parte, e põe sobre o chão. */
function recortado(g: Ctx, molde: HTMLCanvasElement, pintar: (t: Ctx) => void) {
  // A tela à parte cobre só o pedaço, com os mesmos pixels que ele tem no chão.
  const escala = g.getTransform().a
  const camada = tela(Math.round(pedaco.l * escala), Math.round(pedaco.a * escala))
  const t = camada.getContext('2d')!
  t.setTransform(escala, 0, 0, escala, -pedaco.x * escala, -pedaco.y * escala)
  pintar(t)
  t.globalCompositeOperation = 'destination-in'
  t.drawImage(molde, pedaco.x, pedaco.y, pedaco.l, pedaco.a)
  g.drawImage(camada, pedaco.x, pedaco.y, pedaco.l, pedaco.a)
}

function salpicos(g: Ctx, quantos: number, cores: string[], semente: number) {
  const R = sorteio(semente)
  for (let i = 0; i < quantos; i++) {
    const [x, y, rx, ry, giro] = [R() * L, R() * A, 0.6 + R() * 1.5, 0.5 + R(), R() * 3]
    if (!alcanca(x, y, 3)) continue
    g.fillStyle = cores[i % cores.length]!
    g.beginPath()
    g.ellipse(x, y, rx, ry, giro, 0, 7)
    g.fill()
  }
}

/**
 * Sob as construções não há calçamento (isso é com a ferramenta Rua): só a grama gasta em volta e a terra batida
 * junto do alicerce, mais forte na porta, esfumadas no terreno. Ruas e praças são desenhadas por cima.
 * Quem vem em 3D fica sem isso: a terra clara sobrava para os lados e atrás do telhado, e de noite era um borrão.
 */
function desgastar(g: Ctx, c: Cidade) {
  const casas = moradas(c).filter((p) => !temModelo(p) && alcanca(p.x, p.y, alcanceDoGasto(p)))
  if (!casas.length) return
  const muitos = Math.round((L * A) / 250)
  const grama = forma()
  for (const p of casas) gasto(grama.g, p, !!c.deCima, 1.45, 0.3, false)
  recortado(g, grama.t, (t) => {
    t.fillStyle = azulejo(t, tingir('terra', '#565032', 1.1), 150)
    t.fillRect(0, 0, L, A)
    salpicos(t, muitos * 2, ['rgba(34,40,16,.6)', 'rgba(140,132,76,.5)', 'rgba(70,84,40,.6)'], 41)
  })
  const terra = forma()
  for (const p of casas) gasto(terra.g, p, !!c.deCima, 1, 0.45, true)
  recortado(g, terra.t, (t) => {
    t.fillStyle = azulejo(t, tingir('terra', '#765a3e', 1.15), 120)
    t.fillRect(0, 0, L, A)
    manchas(t, 130, [44, 30, 16, 0.35], 8, 34, 21)
    manchas(t, 90, [176, 148, 104, 0.22], 6, 26, 33)
    salpicos(t, muitos * 3, ['rgba(22,15,8,.55)', 'rgba(158,140,110,.4)', 'rgba(104,80,50,.6)', 'rgba(62,70,32,.55)'], 97)
  })
}

/** O clarão de calçamento em volta de cada praça, que a praça cobre no meio. */
function beirarPracas(g: Ctx, c: Cidade) {
  const pracas = c.pecas.filter((p) => p.tipo === 'praca' && alcanca(p.x, p.y, raioDaPeca(p) * 1.3))
  if (!pracas.length) return
  const molde = forma()
  const f = molde.g
  for (const p of pracas) {
    const raio = raioDaPeca(p) * 1.3
    const m = f.createRadialGradient(p.x, p.y, raio * 0.5, p.x, p.y, raio)
    m.addColorStop(0, 'rgba(0,0,0,1)')
    m.addColorStop(1, 'rgba(0,0,0,0)')
    f.fillStyle = m
    f.fillRect(p.x - raio, p.y - raio, raio * 2, raio * 2)
  }
  recortado(g, molde.t, (t) => {
    t.fillStyle = azulejo(t, tingir('calcada', '#77716a', 0.8), 62)
    t.fillRect(0, 0, L, A)
    manchas(t, 260, [40, 34, 24, 0.4], 14, 70, 21)
    manchas(t, 90, [176, 164, 140, 0.2], 14, 50, 33)
    manchas(t, 120, [70, 78, 40, 0.3], 8, 30, 41)
  })
}

/** Até onde a terra batida e a grama gasta de uma construção chegam, contando a trilha da porta. */
function alcanceDoGasto(p: Peca) {
  const [l, d] = PLANTAS[p.tipo]!
  return (Math.hypot(l, d) + 140) * porteDaPeca(p.tipo) * TAMANHOS.find((t) => t.tipo === p.tamanho)!.vezes
}

/** Pinta o chão dentro do pedaço numa tela que já está nas coordenadas do mapa. */
function pintarChao(g: Ctx, c: Cidade) {
  g.fillStyle = azulejo(g, tingir('terra', '#454230', 0.9), 230)
  g.fillRect(pedaco.x, pedaco.y, pedaco.l, pedaco.a)
  manchas(g, 160, [26, 30, 14, 0.45], 30, 110, 5)
  manchas(g, 90, [120, 104, 72, 0.3], 20, 80, 8)
  desgastar(g, c)
  beirarPracas(g, c)
}

/** O que marca o chão, uma linha por construção ou praça: é o que diz onde ele mudou. */
const marcasDoChao = (c: Cidade) =>
  new Map(
    [...moradas(c), ...c.pecas.filter((p) => p.tipo === 'praca')].map((p) => [
      JSON.stringify([p.x, p.y, p.tipo, p.tamanho, p.giro, p.semente, p.formato]),
      { p, raio: p.tipo === 'praca' ? raioDaPeca(p) * 1.3 : alcanceDoGasto(p) },
    ]),
  )

/** Mais mudanças que isto de uma vez (outra cidade, "Gerar de novo"): sai mais em conta pintar tudo. */
const MUDANCAS_NO_CHAO = 4

let guardado: { medidas: string; chao: HTMLCanvasElement; marcas: ReturnType<typeof marcasDoChao> } | null = null

/** Terra e chão gasto. Guardado: quando uma construção muda, só o chão em volta dela é pintado de novo. */
export function chaoEscuro(c: Cidade, escala: number): HTMLCanvasElement {
  medir(c)
  const medidas = `${L} ${A} ${!!c.deCima} ${escala}`
  const marcas = marcasDoChao(c)
  const antes = guardado?.medidas === medidas ? guardado : null
  const mudou = antes
    ? [...[...antes.marcas].filter(([k]) => !marcas.has(k)), ...[...marcas].filter(([k]) => !antes.marcas.has(k))].map(([, v]) => v)
    : []
  if (antes && !mudou.length) return antes.chao
  // Só vale emendar quando 5 unidades dão pixels inteiros; nos mapas muito grandes, pinta tudo.
  if (antes && mudou.length <= MUDANCAS_NO_CHAO && Number.isInteger(5 * escala)) {
    const g = antes.chao.getContext('2d')!
    for (const { p, raio } of mudou) {
      // Em múltiplos de 5 unidades, que caem em pixels inteiros na escala de sempre: não fica emenda.
      const x = Math.max(0, Math.floor((p.x - raio) / 5) * 5)
      const y = Math.max(0, Math.floor((p.y - raio) / 5) * 5)
      pedaco = { x, y, l: Math.min(L, Math.ceil((p.x + raio) / 5) * 5) - x, a: Math.min(A, Math.ceil((p.y + raio) / 5) * 5) - y }
      g.save()
      g.setTransform(escala, 0, 0, escala, 0, 0)
      g.beginPath()
      g.rect(pedaco.x, pedaco.y, pedaco.l, pedaco.a)
      g.clip()
      pintarChao(g, c)
      g.restore()
    }
    guardado = { medidas, chao: antes.chao, marcas }
    return antes.chao
  }
  const chao = tela(L * escala, A * escala)
  const g = chao.getContext('2d')!
  g.scale(escala, escala)
  pedaco = { x: 0, y: 0, l: L, a: A }
  pintarChao(g, c)
  guardado = { medidas, chao, marcas }
  return chao
}

/** O calçamento das ruas e o das praças. De dia a pedra é mais escura e marcada: o sol ainda clareia em cima. */
export const pedraDaRua = (g: Ctx, aoSol = false) => azulejo(g, tingir('calcada', aoSol ? '#706859' : '#8d857a', aoSol ? 1.3 : 0.9), 62)
export const pedraDaPraca = (g: Ctx, aoSol = false) => azulejo(g, tingir('praca', aoSol ? '#726a5c' : '#8f877a', aoSol ? 1.3 : 0.9), 66)

/** A textura e a luz de uma água de telhado, já recortada nela: é o que dá volume visto de cima. */
export function telhaEscura(g: Ctx, pontos: XY[], a: XY, b: XY) {
  const giro = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
  g.save()
  g.globalCompositeOperation = 'multiply'
  poligono(g, pontos)
  // Quase branca: multiplicada, marca as telhas sem trocar a cor.
  g.fillStyle = azulejo(g, tingir('telhado', '#e2e2e2', 1.5), 80, giro, a[0], a[1])
  g.fill()
  g.globalCompositeOperation = 'source-over'
  const meio: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const centro = pontos.reduce<XY>((s, q) => [s[0] + q[0] / pontos.length, s[1] + q[1] / pontos.length], [0, 0])
  const d = Math.hypot(meio[0] - centro[0], meio[1] - centro[1]) || 1
  const luz = (-0.6 * (meio[0] - centro[0]) - 0.8 * (meio[1] - centro[1])) / d
  g.fillStyle = luz > 0 ? `rgba(255,236,196,${luz * 0.2})` : `rgba(3,6,14,${-luz * 0.45})`
  g.fill()
  const cume: XY = [2 * centro[0] - meio[0], 2 * centro[1] - meio[1]]
  const beiral = g.createLinearGradient(meio[0], meio[1], cume[0], cume[1])
  beiral.addColorStop(0, 'rgba(0,0,0,.32)')
  beiral.addColorStop(1, 'rgba(255,240,210,.14)')
  g.fillStyle = beiral
  g.fill()
  g.restore()
}

/** Sombra comprida e macia, tirada da silhueta do que está em pé. */
export function sombraLonga(g: Ctx, camada: HTMLCanvasElement, pixels: number) {
  const forma = tela(camada.width, camada.height)
  const f = forma.getContext('2d')!
  f.drawImage(camada, 0, 0)
  // Multiplicar a silhueta por ela mesma apaga o que é meio transparente (fumaça e sombras curtas).
  f.globalCompositeOperation = 'destination-in'
  for (let i = 0; i < 3; i++) f.drawImage(forma, 0, 0)
  f.globalCompositeOperation = 'source-in'
  f.fillStyle = '#040404'
  f.fillRect(0, 0, forma.width, forma.height)
  // Somada em tamanho menor e esticada, sai macia sem precisar de filtro.
  const soma = tela(Math.ceil(camada.width / 4), Math.ceil(camada.height / 4))
  const s = soma.getContext('2d')!
  const escala = pixels / 4
  for (let k = 2; k <= 22; k += 2) s.drawImage(forma, 0.62 * k * escala, 0.8 * k * escala, camada.width / 4, camada.height / 4)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = 0.55
  g.drawImage(soma, 0, 0, camada.width, camada.height)
  g.restore()
}

/** Cores apagadas e escuras, com manchas de tempo. `aoSol` deixa quase como veio: de dia a pátina é leve. */
export function escurecer(camada: Ctx, textura: DOMMatrix, aoSol = false) {
  const c = camada.canvas
  const original = tela(c.width, c.height)
  original.getContext('2d')!.drawImage(c, 0, 0)
  camada.save()
  camada.setTransform(1, 0, 0, 1, 0, 0)
  const cobrir = (modo: GlobalCompositeOperation, tinta: string | CanvasPattern, alfa = 1) => {
    camada.globalCompositeOperation = modo
    camada.globalAlpha = alfa
    camada.fillStyle = tinta
    camada.fillRect(0, 0, c.width, c.height)
  }
  // Onde a peça é meio transparente (as sombras), a tinta de cima entraria no lugar da cor dela e a sombra
  // sairia clara: somar a camada nela mesma a deixa quase opaca, e o recorte no fim devolve a transparência.
  for (let i = 0; i < 8; i++) camada.drawImage(original, 0, 0)
  cobrir('saturation', '#808080', aoSol ? 0.06 : 0.3)
  cobrir('multiply', aoSol ? '#f6f3ee' : '#cbc7c8')
  const sujeira = azulejo(camada, tingir('terra', '#e4e4e4', 0.35), 144)
  sujeira.setTransform(textura.multiply(new DOMMatrix().scale(144 / 256)))
  cobrir('multiply', sujeira, aoSol ? 0.5 : 1)
  camada.globalAlpha = 1
  camada.globalCompositeOperation = 'destination-in'
  camada.drawImage(original, 0, 0)
  camada.restore()
}

/**
 * O sol do meio do dia, sobre o mapa já montado: o desenho somado nele mesmo abre as sombras e os meios-tons sem
 * lavar o preto, e um banho quente e fraco tira o cinza de tempo nublado.
 */
export function ensolarar(g: Ctx) {
  const { width, height } = g.canvas
  const copia = tela(width, height)
  copia.getContext('2d')!.drawImage(g.canvas, 0, 0)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'screen'
  g.globalAlpha = 0.55
  g.drawImage(copia, 0, 0)
  g.globalCompositeOperation = 'soft-light'
  g.globalAlpha = 0.45
  g.fillStyle = '#ffdf9a'
  g.fillRect(0, 0, width, height)
  g.restore()
}

/** A base sobre a qual a noite é pintada: um pouco mais fria, com as bordas escuras. */
export function noite(g: Ctx) {
  g.save()
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = '#e6e2da'
  g.fillRect(0, 0, L, A)
  g.globalCompositeOperation = 'source-over'
  const v = g.createRadialGradient(L / 2, A / 2, 260, L / 2, A / 2, 900)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(0,0,0,.45)')
  g.fillStyle = v
  g.fillRect(0, 0, L, A)
  g.restore()
}

const COM_TRALHA = ['casa', 'loja', 'taverna', 'ferraria', 'mansao']

const MADEIRA = '#7a5332'
const CONTORNO = '#2c1c10'

function chapa(g: Ctx, p: XY[], tinta: string) {
  poligono(g, p)
  g.fillStyle = tinta
  g.fill()
  g.strokeStyle = CONTORNO
  g.lineWidth = 1
  g.stroke()
}
function bola(g: Ctx, x: number, y: number, rx: number, ry: number, tinta: string) {
  g.beginPath()
  g.ellipse(x, y, rx, ry, 0, 0, 7)
  g.fillStyle = tinta
  g.fill()
  g.strokeStyle = CONTORNO
  g.lineWidth = 1
  g.stroke()
}

/**
 * Caixote, lenha e saco, na mesma perspectiva das construções: de frente mostram a face e o topo; de cima, só o topo.
 * (x, y) é onde encostam no chão. O barril é o do site, que já faz as duas.
 */
function caixote(g: Ctx, x: number, y: number, l: number, deCima: boolean) {
  const [m, alto, fundo] = [l / 2, deCima ? 0 : l * 0.8, deCima ? l : l * 0.6]
  const topo = y - alto - fundo
  chapa(
    g,
    [
      [x - m, topo],
      [x + m, topo],
      [x + m, y - alto],
      [x - m, y - alto],
    ],
    '#9a7048',
  )
  g.beginPath()
  g.moveTo(x - m, topo)
  g.lineTo(x + m, y - alto)
  g.stroke()
  if (deCima) return
  chapa(
    g,
    [
      [x - m, y - alto],
      [x + m, y - alto],
      [x + m, y],
      [x - m, y],
    ],
    MADEIRA,
  )
  g.beginPath()
  g.moveTo(x - m, y)
  g.lineTo(x + m, y - alto)
  g.stroke()
}

/** Toras deitadas com o corte para a frente, em pirâmide; de cima, lado a lado. */
function lenha(g: Ctx, x: number, y: number, deCima: boolean) {
  if (deCima) {
    for (let i = 0; i < 4; i++) {
      const u = x - 9 + i * 5
      chapa(
        g,
        [
          [u, y - 15],
          [u + 5, y - 15],
          [u + 5, y],
          [u, y],
        ],
        i % 2 ? '#5d4028' : MADEIRA,
      )
    }
    return
  }
  for (const [fila, quantas] of [3, 2, 1].entries())
    for (let i = 0; i < quantas; i++) {
      const [u, v] = [x - (quantas - 1) * 3.5 + i * 7, y - 3.5 - fila * 5.6]
      chapa(
        g,
        [
          [u - 3.5, v - 9],
          [u + 3.5, v - 9],
          [u + 3.5, v],
          [u - 3.5, v],
        ],
        '#5d4028',
      )
      bola(g, u, v - 9, 3.5, 2, '#5d4028')
      bola(g, u, v, 3.5, 3.5, '#b08a5c')
      bola(g, u, v, 1.4, 1.4, '#8a6840')
    }
}

/** Saco em pé, com a boca amarrada. */
function saco(g: Ctx, x: number, y: number, deCima: boolean) {
  if (deCima) {
    bola(g, x, y - 5, 5.5, 5, '#a08c62')
    bola(g, x, y - 5, 1.8, 1.6, '#7a6844')
    return
  }
  g.beginPath()
  g.moveTo(x - 4, y)
  g.bezierCurveTo(x - 8, y - 3, x - 5, y - 9, x - 2, y - 10)
  g.lineTo(x - 3, y - 14)
  g.lineTo(x + 3, y - 14)
  g.lineTo(x + 2, y - 10)
  g.bezierCurveTo(x + 5, y - 9, x + 8, y - 3, x + 4, y)
  g.closePath()
  g.fillStyle = '#a08c62'
  g.fill()
  g.strokeStyle = CONTORNO
  g.lineWidth = 1
  g.stroke()
  g.beginPath()
  g.moveTo(x - 2.5, y - 10)
  g.lineTo(x + 2.5, y - 10)
  g.stroke()
}

/**
 * Barris, caixotes, lenha e sacos ao pé das casas, onde não há rua, água, muro nem outra peça. Cada casa sorteia
 * pela própria semente: mexer numa não muda a tralha das outras.
 */
export function tralha(
  c: Cidade,
  barril: (x: number, y: number) => void,
  /** As que já trazem os próprios barris (as de imagem em 3D). */
  semTralha?: (p: Peca) => boolean,
): { x: number; y: number; desenhar: (g: Ctx) => void }[] {
  medir(c)
  const lista: { x: number; y: number; desenhar: (g: Ctx) => void }[] = []
  const postas: Ponto[] = []
  const deCima = ehDeCima(anguloDa(c))
  const semLugar = (p: Ponto) =>
    p.x < 12 ||
    p.y < 12 ||
    p.x > L - 12 ||
    p.y > A - 12 ||
    noMar(c, p, 14) ||
    c.ruas.some((l) => distanciaAoTraco(p, l) < larguraDoTraco('ruas', l) / 2 + 7) ||
    c.rios.some((l) => distanciaAoTraco(p, l) < larguraDoTraco('rios', l) / 2 + 14) ||
    c.muralhas.some((l) => distanciaAoTraco(p, l) < 24) ||
    postas.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 20)
  for (const p of c.pecas) {
    if (!COM_TRALHA.includes(p.tipo) || semTralha?.(p)) continue
    const R = sorteio(p.semente + 4321)
    const raio = raioDaPeca(p)
    for (let t = 0, feitas = 0; t < 14 && feitas < 3; t++) {
      const a = R() * Math.PI * 2
      const [x, y] = [p.x + Math.cos(a) * raio * 1.8, p.y + Math.sin(a) * raio * 1.6]
      const tipo = Math.floor(R() * 4)
      const emCima = c.pecas.some((q) => Math.hypot(x - q.x, y - q.y) < raioDaPeca(q) * (q === p ? 1.5 : q.tipo === 'praca' ? 1 : 1.75))
      if (emCima || semLugar({ x, y })) continue
      postas.push({ x, y })
      feitas++
      lista.push({
        x,
        y,
        desenhar: (g) => {
          if (tipo === 0) {
            // Do fundo para a frente, para um cobrir o outro.
            barril(x - 1, y - 3)
            barril(x - 6, y + 4)
            barril(x + 5, y + 5)
          } else if (tipo === 1) {
            caixote(g, x + 6, y - 2, 9, deCima)
            caixote(g, x - 4, y + 4, 11, deCima)
          } else if (tipo === 2) lenha(g, x, y + 6, deCima)
          else {
            barril(x - 6, y + 1)
            saco(g, x + 4, y + 2, deCima)
            saco(g, x + 11, y + 7, deCima)
          }
        },
      })
    }
  }
  return lista
}
