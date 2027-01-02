/** Desenha o mapa de cidade: chão, rio, ruas e, de cima para baixo, muralha e construções. */
import { ehMao } from './visao'
import { destaque } from './cor'
import { assentar, camadaDe, corDoChao, enterrar, granular, mancha, patio } from './assentar'
import { ALCANCE_DA_ARVORE, alcanceDaPeca, desenharPeca, pincel, type Visao } from './casas'
import {
  alturaDa,
  baseDaPeca,
  anguloDa,
  chaoDaPeca,
  type Chao,
  CONSTRUCOES,
  larguraDa,
  larguraDoTraco,
  costaDoMar,
  escondida,
  numeradasDa,
  noMar,
  porteDaPeca,
  QUADRADO,
  raioDaPeca,
  trechosSobreAgua,
  portoesDa,
  type Cidade,
  type Medidas,
  type Peca,
} from './cidade'
import { anoitecer } from './noiteDaCidade'
import { carregarModelos, esperandoModelo, imagemDo, lampiaoDo, nivelPara, quadroDo, temModelo } from './predios3d'
import { aguaRealista } from './aguaRealista'
import { formaDaAgua, foraDoMapa, RES_DA_AGUA } from './formaDaAgua'
import { carregarTexturas, chaoEscuro, escurecer, ensolarar, noite, pedraDaRua, sombraLonga, telhaEscura, texturasProntas, tralha } from './escuro'
import { mataVisivel } from './floresta'
import { muralhaEmPe } from './muralhaEmPe'
import { cantoDoNome } from './nomes'
import { AREIA, corDaAgua, fbm, mistura, papel, porPixel, suave, texto } from './desenhoRegiao'
import { distanciaAoTraco, type Ponto } from './regiao'

/** Pixels do canvas por unidade do desenho. */
export const ESCALA_DA_CIDADE = 1.6

/** Um pedaço do mapa, em unidades dele, com os pixels por unidade que ele pede. */
export interface Janela {
  x: number
  y: number
  largura: number
  altura: number
  escala: number
}

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

/** Os pixels do canvas por unidade: a cidade maior gasta no máximo o dobro da de sempre, para o celular aguentar. */
export const escalaDa = (c: { largura?: number; altura?: number }) =>
  Math.min(ESCALA_DA_CIDADE, ESCALA_DA_CIDADE * Math.sqrt((2 * 1000 * 1300) / (larguraDa(c) * alturaDa(c))))

const chaos = new Map<string, HTMLCanvasElement>()
function chao(visao: Visao, largura: number, altura: number) {
  const chave = `${visao} ${largura}x${altura}`
  let tela = chaos.get(chave)
  if (tela) return tela
  const pintar = (X: number, Y: number) => {
    if (ehMao(visao)) return papel(X, Y, [224, 206, 164], largura, altura)
    let c = mistura([100, 120, 66], [142, 146, 84], (fbm(X / 110 + 3, Y / 110 + 7) - 0.3) * 2.4)
    c = mistura(c, [156, 138, 92], (fbm(X / 240 + 20, Y / 240) - 0.52) * 3)
    const grao = (fbm(X / 5, Y / 5, 2) - 0.37) * 34
    return [c[0]! + grao, c[1]! + grao, c[2]! + grao * 0.7]
  }
  tela = porPixel(0.6, pintar, largura, altura)
  chaos.set(chave, tela)
  return tela
}

const curva = (l: Ponto[]) => suave(l.map((p) => [p.x, p.y] as XY))
/** A ponta que chega à beira segue para fora do mapa: rio e estrada continuam, não acabam ali. */
export function ateFora(l: Ponto[], c: Medidas): Ponto[] {
  if (l.length < 2) return l
  const [L, A] = [larguraDa(c), alturaDa(c)]
  const alem = (p: Ponto, antes: Ponto): Ponto | null => {
    const bordas = [
      [p.x, -1, 0],
      [L - p.x, 1, 0],
      [p.y, 0, -1],
      [A - p.y, 0, 1],
    ] as const
    const [d, nx, ny] = [...bordas].sort((a, b) => a[0] - b[0])[0]!
    if (d > 45) return null
    const n = Math.hypot(p.x - antes.x, p.y - antes.y) || 1
    let [x, y] = [(p.x - antes.x) / n, (p.y - antes.y) / n]
    // Quase de lado para a beira: sai reto por ela.
    if (x * nx + y * ny < 0.35) [x, y] = [nx, ny]
    const passo = (Math.max(0, d) + 60) / (x * nx + y * ny)
    return { x: p.x + x * passo, y: p.y + y * passo }
  }
  const antes = alem(l[0]!, l[1]!)
  const depois = alem(l[l.length - 1]!, l[l.length - 2]!)
  return [...(antes ? [antes] : []), ...l, ...(depois ? [depois] : [])]
}
function caminho(g: Ctx, p: XY[]) {
  g.beginPath()
  p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
}
function riscar(g: Ctx, p: XY[], cor: string, largura: number) {
  caminho(g, p)
  g.strokeStyle = cor
  g.lineWidth = largura
  g.stroke()
}

let aguaGuardada: { chave: string; tela: HTMLCanvasElement } | null = null

/** No visual normal, rio e mar são os do mapa de região: fundo escuro, beira clara com espuma e areia. */
function aguaPintada(c: Cidade, rios: XY[][], larguras: number[]) {
  const chave = JSON.stringify([c.rios, c.mar, larguraDa(c), alturaDa(c), larguras])
  if (aguaGuardada?.chave === chave) return aguaGuardada.tela
  const { w, h, agua, aberto, ateTerra, ateAgua, ateMar } = formaDaAgua(c, rios, larguras)

  const tela = document.createElement('canvas')
  tela.width = w
  tela.height = h
  const g = tela.getContext('2d')!
  const im = g.createImageData(w, h)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const areia = 1 - ateAgua[i]! / 24
      if (!agua[i] && areia <= 0) continue
      // Na foz o rio tem os tons do mar; rio acima, escurece.
      const funda = ateTerra[i]! * (aberto[i] ? 1 : 1 + 0.7 * Math.min(1, ateMar ? ateMar[i]! / 60 : 1))
      const cor = agua[i] ? corDaAgua(funda, x / RES_DA_AGUA / 2, y / RES_DA_AGUA / 2) : AREIA
      im.data.set([cor[0]!, cor[1]!, cor[2]!, agua[i] ? 255 : Math.round(areia * 255)], i * 4)
    }
  g.putImageData(im, 0, 0)
  aguaGuardada = { chave, tela }
  return tela
}

/**
 * Rios e mar são uma água só: primeiro todas as margens, depois toda a água, e as ondas saem de uma única malha.
 * Assim dois rios que se encontram viram um, repassar por cima não muda nada e a foz não tem emenda.
 */
function agua(g: Ctx, c: Cidade, rios: XY[][], larguras: number[], mao: boolean) {
  if (!mao) {
    if (c.rios.length || c.mar) g.drawImage(aguaPintada(c, rios, larguras), 0, 0, larguraDa(c), alturaDa(c))
    return
  }
  const margem = '#3b2a1a'
  const cor = '#a9bcae'
  const sobra = 10
  const costa = c.mar ? costaDoMar(c.mar, 0, c).map((p): XY => [p.x, p.y]) : null
  rios.forEach((l, n) => riscar(g, l, margem, larguras[n]! + 14))
  if (costa) riscar(g, costa, margem, 14 - sobra)

  // O mar: da costa para fora do mapa.
  const paraFora = () => foraDoMapa(c, costa!)
  if (costa) {
    caminho(g, [...costa, ...paraFora()])
    g.fillStyle = cor
    g.fill()
  }

  g.save()
  if (costa) {
    // O rio só é pintado em terra: ele abre a margem da costa e o mar continua igual.
    g.beginPath()
    g.rect(-40, -40, larguraDa(c) + 80, alturaDa(c) + 80)
    ;[...costaDoMar(c.mar!, 1, c).map((p): XY => [p.x, p.y]), ...paraFora()].forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
    g.closePath()
    g.clip('evenodd')
  }
  rios.forEach((l, n) => riscar(g, l, cor, larguras[n]! + sobra))
  g.restore()

  // Longe da costa a água escurece (no desenho à mão, ganha linhas acompanhando a praia).
  if (c.mar && costa) {
    for (const [adentro, forca] of [
      [22, 0.5],
      [46, 0.32],
      [74, 0.18],
    ] as const)
      riscar(
        g,
        costaDoMar(c.mar, adentro, c).map((p): XY => [p.x, p.y]),
        `rgba(59,42,26,${forca * 0.7})`,
        1.6,
      )
  }

  const perto = rios.map((r) => r.map(([x, y]) => ({ x, y })))
  const naAgua = (p: Ponto) => noMar(c, p, -16) || perto.some((r, n) => distanciaAoTraco(p, r) < larguras[n]! / 2 - 11)
  g.strokeStyle = 'rgba(59,42,26,.5)'
  g.lineWidth = 1.4
  for (let j = 0; j * 26 < alturaDa(c); j++)
    for (let i = 0; i * 62 < larguraDa(c); i++) {
      const s = (((i * 73856093) ^ (j * 19349663)) >>> 0) % 997
      const p = { x: i * 62 + (j % 2) * 31 + (s % 23) - 11, y: j * 26 + 10 + (s % 11) - 5 }
      if (s % 4 === 0 || !naAgua(p)) continue
      g.beginPath()
      g.moveTo(p.x - 9, p.y)
      g.quadraticCurveTo(p.x, p.y - 5, p.x + 9, p.y)
      g.stroke()
    }
}

/**
 * A sombra das pontes, desenhada bem pequena: ampliada, as bordas se esfumam sozinhas. Serve em qualquer
 * aparelho, que nem todo celular aceita o desfoque do canvas.
 */
function sombraMacia(levas: { largura: number; trechos: XY[][] }[], largura: number, altura: number) {
  const POUCO = 0.14
  const tela = document.createElement('canvas')
  tela.width = Math.round(largura * POUCO)
  tela.height = Math.round(altura * POUCO)
  const s = tela.getContext('2d')!
  s.scale(POUCO, POUCO)
  s.translate(13, 19)
  s.lineCap = 'butt'
  s.lineJoin = 'round'
  s.strokeStyle = 'rgba(3,12,18,.42)'
  for (const sobra of [22, 10, -2])
    for (const { largura: w, trechos } of levas) {
      s.lineWidth = w + sobra
      for (const t of trechos) {
        caminho(s, t)
        s.stroke()
      }
    }
  return tela
}

/** O último desenho pedido a cada tela, para refazer quando as texturas da vista escura chegarem. */
const pedidos = new WeakMap<HTMLCanvasElement, () => void>()
/** Para quem atualiza a tela por partes dizer como é o desenho inteiro dela agora. */
export const lembrarDesenho = (tela: HTMLCanvasElement, desenho: () => void) => void pedidos.set(tela, desenho)

/**
 * O chão das ruas e da praça. O mapa de região usa o mesmo, encolhido, nas estradas dele.
 * Uma só camada de pedras em todo o calçamento: cada lugar do chão tem a sua pedrinha ou não tem, passe por
 * ali uma rua, três ou a praça. Assim as ruas que se tocam viram uma, e repassar por cima não muda nada.
 */
export function calcamento(g: Ctx, ruas: XY[][], larguras: number[], pracas: Peca[] = [], mao = false) {
  const borda = mao ? 'rgba(59,42,26,.55)' : 'rgba(70,52,30,.45)'
  const calcada = mao ? '#d4bd8c' : '#bfa67a'
  const largo = (p: Peca, sobra: number) => {
    const r = raioDaPeca(p)
    g.beginPath()
    g.ellipse(p.x, p.y, r + sobra, r * 0.8 + sobra, 0, 0, 7)
    g.fill()
  }
  g.lineCap = g.lineJoin = 'round'
  ruas.forEach((l, n) => riscar(g, l, borda, larguras[n]! + 5))
  g.fillStyle = borda
  for (const p of pracas) largo(p, 2.5)
  g.fillStyle = calcada
  for (const p of pracas) largo(p, 0)
  ruas.forEach((l, n) => riscar(g, l, calcada, larguras[n]!))
  const PASSO = 9
  const calcado = new Set<string>()
  const calcar = (x0: number, y0: number, x1: number, y1: number, dentro: (x: number, y: number) => boolean) => {
    for (let i = Math.floor(x0 / PASSO); i <= x1 / PASSO; i++)
      for (let j = Math.floor(y0 / PASSO); j <= y1 / PASSO; j++) if (dentro(i * PASSO, j * PASSO)) calcado.add(`${i} ${j}`)
  }
  ruas.forEach((l, n) => {
    const r = larguras[n]! / 2 - 3
    for (let k = 1; k < l.length; k++) {
      const [[ax, ay], [bx, by]] = [l[k - 1]!, l[k]!]
      const d2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1
      calcar(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, (x, y) => {
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / d2))
        return Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t) <= r
      })
    }
  })
  for (const p of pracas) {
    const r = raioDaPeca(p) - 4
    calcar(p.x - r, p.y - r, p.x + r, p.y + r, (x, y) => Math.hypot(x - p.x, (y - p.y) / 0.8) <= r)
  }
  for (const chave of calcado) {
    const [i, j] = chave.split(' ').map(Number) as [number, number]
    const s = (((i * 73856093) ^ (j * 19349663)) >>> 0) % 101
    // Uma parte fica sem pedra, para não virar malha.
    if (!(s % 5)) continue
    g.fillStyle = s % 2 ? 'rgba(240,224,184,.6)' : 'rgba(96,76,48,.3)'
    g.beginPath()
    g.ellipse(i * PASSO + (s % 7) - 3, j * PASSO + ((s * 3) % 7) - 3, 3.2, 2.2, s, 0, 7)
    g.fill()
  }
}

/**
 * O calçamento do Realista: passadas cada vez mais estreitas e fortes, sem contorno. Vale para as ruas e para a
 * praça, que assim saem com a mesma pedra e a mesma beira.
 */
const PASSADAS = [
  [1.35, 0.22],
  [1.1, 0.45],
  [0.85, 0.8],
] as const
/** Quanto a beira da praça varia entre uma passada e outra: como a de uma rua média. */
const BEIRA_DA_PRACA = 44
const SOMBRA_DO_CALCAMENTO = 'rgba(70,52,32,.2)'

export function pracasRealistas(g: Ctx, pracas: Peca[], aoSol: boolean) {
  if (!pracas.length) return
  const elipse = (p: Peca, sobra: number) => {
    const r = raioDaPeca(p)
    g.beginPath()
    g.ellipse(p.x, p.y, r + sobra, r * 0.8 + sobra, 0, 0, 7)
    g.fill()
  }
  g.save()
  g.fillStyle = pedraDaRua(g, aoSol)
  for (const [vezes, forca] of PASSADAS) {
    g.globalAlpha = forca
    for (const p of pracas) elipse(p, ((vezes - 1) * BEIRA_DA_PRACA) / 2)
  }
  g.globalAlpha = 1
  g.fillStyle = SOMBRA_DO_CALCAMENTO
  for (const p of pracas) elipse(p, -BEIRA_DA_PRACA / 4)
  g.restore()
}

/** O clarão pequeno do lampião, o sinal de um poste ligado durante o dia. */
export function brilho(g: CanvasRenderingContext2D, p: Peca, deCima: boolean) {
  const { chama, escala } = lampiaoDo(p, deCima)
  const raio = 7 * escala
  const v = g.createRadialGradient(chama.x, chama.y, 0, chama.x, chama.y, raio)
  v.addColorStop(0, 'rgba(255,244,200,1)')
  v.addColorStop(0.35, 'rgba(255,184,80,.85)')
  v.addColorStop(1, 'rgba(255,140,40,0)')
  g.fillStyle = v
  g.fillRect(chama.x - raio, chama.y - raio, raio * 2, raio * 2)
}

/** Meia largura e meia altura do contorno da peça, e quanto o centro dele desce. */
function contorno(p: Peca, deCima: boolean): [number, number, number] {
  const r = raioDaPeca(p)
  if (p.tipo === 'praca') return [r + 5, r * 0.8 + 5, 0]
  const base = baseDaPeca(p)
  // Visto de cima, uma volta só para com e sem teto: passa por fora do telhado e dos cantos da planta do interior.
  if (deCima) {
    const volta = base ? r * 1.6 + 4 : p.tipo === 'poste' ? r + 4 : r * 1.15 + 3
    return [volta, volta, 0]
  }
  // Com fachada, o chão aparece achatado. A volta segue a base em qualquer giro.
  const volta = base ? Math.hypot(...base) + 7 : p.tipo === 'poste' ? r + 5 : p.tipo === 'arvore' ? r * 0.8 : p.tipo === 'horta' ? r * 1.25 : r * 1.35
  return [volta, volta * 0.62, volta * 0.08]
}

/** O contorno no chão em volta da peça escolhida: fino, com um brilho em volta. */
export function marcarPeca(g: CanvasRenderingContext2D, p: Peca, tela: HTMLCanvasElement, deCima = false, forca = 1) {
  const [rx, ry, desce] = contorno(p, deCima)
  g.save()
  g.beginPath()
  g.ellipse(p.x, p.y + desce, rx, ry, 0, 0, 7)
  g.strokeStyle = destaque(tela)
  for (const [largura, alfa] of [
    [13, 0.12],
    [8, 0.24],
    [3.5, 0.9],
  ] as const) {
    g.lineWidth = largura
    g.globalAlpha = alfa * forca
    g.stroke()
  }
  g.restore()
}

/**
 * Onde cada nome vai: cada um procura um canto em que não cubra outro nome nem uma construção. No modo
 * "Números" vai o número no pé da construção; no "Ao aproximar" (de longe), só o nome da marcada.
 */
export function nomesDa(g: Ctx, c: Cidade, semNomes: boolean, levada?: Peca, marcada?: Peca | null) {
  const nomes: { nome: string; numero?: true; x: number; y: number; caixa: Chao }[] = []
  if (semNomes || c.nomes === 'ocultos') return nomes
  if (c.nomes === 'numeros') {
    numeradasDa(c).forEach((p, i) => {
      if (p === levada) return
      const y = Math.min(alturaDa(c) - RAIO_DO_NUMERO - 2, p.y + 10)
      const r = RAIO_DO_NUMERO + 2
      nomes.push({ nome: String(i + 1), numero: true, x: p.x, y, caixa: { x0: p.x - r, x1: p.x + r, y0: y - r, y1: y + r } })
    })
    return nomes
  }
  const emPe = c.pecas.filter((p) => CONSTRUCOES.includes(p.tipo) && !escondida(c, p))
  const casas = emPe.map(chaoDaPeca)
  const escritos: Chao[] = []
  g.font = '700 22px Alegreya, serif'
  for (const p of [...emPe].sort((a, b) => a.y - b.y)) {
    if (!p.nome || p.semNome || p === levada || (c.nomes === 'zoom' && p !== marcada)) continue
    const meia = g.measureText(p.nome).width / 2 + 4
    const onde = cantoDoNome(p, meia, escritos, casas, larguraDa(c), alturaDa(c))
    escritos.push(onde.caixa)
    nomes.push({ nome: p.nome, ...onde })
  }
  return nomes
}

const RAIO_DO_NUMERO = 17
function numeroNoMapa(g: Ctx, n: string, x: number, y: number) {
  g.beginPath()
  g.arc(x, y, RAIO_DO_NUMERO, 0, 7)
  g.fillStyle = '#f6f0de'
  g.fill()
  g.lineWidth = 3
  g.strokeStyle = '#2a1d10'
  g.stroke()
  g.fillStyle = '#2a1d10'
  g.font = '700 22px Alegreya, serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(n, x, y + 1)
  g.textBaseline = 'alphabetic'
}

/** O quadriculado é ferramenta de quem constrói: só o editor pede. */
export function desenharCidade(
  canvas: HTMLCanvasElement,
  c: Cidade,
  marcada?: Peca | null,
  comGrade = false,
  /** As construções sem teto: quem desenha o interior delas é a tela, por cima. */
  semDesenho?: (p: Peca) => boolean,
  /** A cópia que entra no mapa de região vai sem os nomes: lá quem escreve é a região. */
  semNomes = false,
  /** A cidade à noite, com os postes e as janelas acesos. */
  deNoite = false,
  /** Desenha só este pedaço, na nitidez dele; sem ela, o mapa inteiro. */
  janela?: Janela,
  /**
   * A peça que o dedo está levando: o que fica em pé dela não é desenhado. O chão continua o de antes, para
   * não ser refeito no meio do arrasto.
   */
  levada?: Peca,
) {
  // Enquanto as texturas não chegam (ou se não chegarem), a vista escura aparece sem elas.
  const escuro = c.visao === 'escuro' && texturasProntas()
  pedidos.set(canvas, () => desenharCidade(canvas, c, marcada, comGrade, semDesenho, semNomes, deNoite, janela, levada))
  const fora = (p: Peca) => p === levada || !!semDesenho?.(p)
  if (c.visao === 'escuro' && !escuro)
    carregarTexturas().then(
      () => pedidos.get(canvas)?.(),
      () => undefined,
    )
  // No Realista, algumas construções são imagens em 3D; enquanto não chegam, vale o desenho.
  const comModelos = c.visao === 'escuro'
  // Se não vierem, redesenha do mesmo jeito: aí entra o desenho.
  if (comModelos)
    carregarModelos(c)?.then(
      () => pedidos.get(canvas)?.(),
      () => pedidos.get(canvas)?.(),
    )
  const deCima = !!c.deCima
  const modelo = (p: Peca, passe: 'dia' | 'sombra') => (comModelos && temModelo(p) ? imagemDo(p, deCima, passe) : undefined)
  const visao = anguloDa(c)
  const [largura, altura, inteira] = [larguraDa(c), alturaDa(c), escalaDa(c)]
  const { x: x0, y: y0, escala, ...vista } = janela ?? { x: 0, y: 0, escala: inteira, largura, altura }
  canvas.width = Math.round(vista.largura * escala)
  canvas.height = Math.round(vista.altura * escala)
  /** O que, a até `r` do ponto, aparece no pedaço desenhado. Fora dele nada precisa ser feito. */
  const aparece = (x: number, y: number, r: number) =>
    !janela || (x + r > x0 && x - r < x0 + vista.largura && y + r > y0 && y - r < y0 + vista.altura)
  // As texturas de grão são contadas em pixels do mapa inteiro: no pedaço, crescem junto com ele.
  const vezes = escala / inteira
  const textura = new DOMMatrix([vezes, 0, 0, vezes, -x0 * escala, -y0 * escala])
  const g = canvas.getContext('2d')
  if (!g) return
  const mao = ehMao(visao)
  g.setTransform(escala, 0, 0, escala, -x0 * escala, -y0 * escala)
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.drawImage(escuro ? chaoEscuro(c, inteira) : chao(visao, largura, altura), 0, 0, largura, altura)
  g.lineCap = g.lineJoin = 'round'
  // Capim solto no chão.
  for (let i = 0; i < (escuro ? 0 : Math.round((900 * largura * altura) / (1000 * 1300))); i++) {
    const x = (i * 379.7) % largura
    const y = (i * 911.3) % altura
    riscar(
      g,
      [
        [x - 3, y - 4],
        [x, y],
        [x + 1, y - 6],
      ],
      mao ? 'rgba(90,70,36,.45)' : 'rgba(52,80,28,.55)',
      1,
    )
  }

  const ruas = c.ruas.map((l) => curva(ateFora(l, c)))
  const rios = c.rios.map((l) => curva(ateFora(l, c)))
  const largurasDosRios = c.rios.map((l) => larguraDoTraco('rios', l))
  const aguaReal = escuro ? aguaRealista(c, rios, largurasDosRios) : null
  if (aguaReal) aguaReal.fundo(g)
  else agua(g, c, rios, largurasDosRios, mao)
  // A praça é calçamento igual ao das ruas: a mesma borda em volta das duas e o mesmo chão por dentro.
  const pracas = c.pecas.filter((p) => p.tipo === 'praca' && p !== levada && !escondida(c, p))
  const largurasDasRuas = c.ruas.map((l) => larguraDoTraco('ruas', l))
  if (escuro) {
    // A rua se mistura com o chão.
    const pedra = pedraDaRua(g, !deNoite)
    for (const [vezes, forca] of PASSADAS) {
      g.globalAlpha = forca
      for (const [n, l] of ruas.entries()) {
        caminho(g, l)
        g.strokeStyle = pedra
        g.lineWidth = largurasDasRuas[n]! * vezes
        g.stroke()
      }
    }
    g.globalAlpha = 1
    ruas.forEach((l, n) => riscar(g, l, SOMBRA_DO_CALCAMENTO, largurasDasRuas[n]! * 0.45))
    // A água volta por cima da rua, e pedra da beira não fica no meio do caminho.
    const pontos = ruas.map((r) => r.map(([x, y]) => ({ x, y })))
    const naRua = (x: number, y: number) => pontos.some((r, n) => distanciaAoTraco({ x, y }, r) < largurasDasRuas[n]! * 0.6)
    aguaReal?.superficie(g, aparece, naRua, ruas.length > 0)
    // A praça é chão firme mesmo na beira: fica inteira.
    pracasRealistas(g, pracas, !deNoite)
  }
  if (!escuro) calcamento(g, ruas, largurasDasRuas, pracas, mao)

  const obra = pincel(g, visao, 99)
  // Onde a rua passa sobre a água, uma ponte que segue o caminho dela.
  // A grossura vai junto: a água de um rio largo começa mais longe do meio.
  const leitos = rios.map((r, n) => r.map(([x, y]) => ({ x, y, l: largurasDosRios[n]! })))
  // Pontos bem juntos, para a ponte começar e acabar na margem e ter tábuas por igual.
  const juntar = (l: XY[]) =>
    l.flatMap((p, i): XY[] => {
      const q = l[i + 1]
      if (!q) return [p]
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6))
      return Array.from({ length: n }, (_, k): XY => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])
    })
  // A margem de verdade é irregular: no Realista a ponte segue até sair da água, que ali não tem pedra.
  const ateSecar = (rua: Ponto[], trecho: Ponto[], meia: number): Ponto[] => {
    if (!aguaReal) return trecho
    const molhado = (i: number) => {
      const [a, p, b] = [rua[Math.max(0, i - 1)]!, rua[i]!, rua[Math.min(rua.length - 1, i + 1)]!]
      const n = Math.hypot(b.x - a.x, b.y - a.y) || 1
      const [dx, dy] = [(-(b.y - a.y) / n) * meia, ((b.x - a.x) / n) * meia]
      return [-1, 0, 1].some((k) => aguaReal.alagado(p.x + dx * k, p.y + dy * k))
    }
    let [de, ate] = [rua.indexOf(trecho[0]!), rua.indexOf(trecho[trecho.length - 1]!)]
    while (de > 0 && molhado(de)) de--
    while (ate < rua.length - 1 && molhado(ate)) ate++
    return rua.slice(de, ate + 1)
  }
  // Uma leva por grossura de rua: a ponte tem a largura dela, e as iguais que se cruzam se emendam.
  const levas = [...new Set(largurasDasRuas)].map((largura) => ({
    largura: largura + 1,
    trechos: ruas
      .filter((_, n) => largurasDasRuas[n] === largura)
      .map(juntar)
      .map((l) => l.map(([x, y]) => ({ x, y })))
      .flatMap((rua) => trechosSobreAgua(rua, leitos, pracas, c.mar, c).map((t) => ateSecar(rua, t, largura / 2)))
      .map((t) => t.map((p): XY => [p.x, p.y])),
  }))
  // A sombra da ponte e do trapiche: esfumada, caindo para baixo e para a direita, forte só sobre a água.
  if (aguaReal && levas.some((l) => l.trechos.length)) {
    const sombra = sombraMacia(levas, largura, altura)
    g.globalAlpha = 0.3
    g.drawImage(sombra, 0, 0, largura, altura)
    // De novo, mais forte, só sobre a água; tudo na tela pequena.
    const s = sombra.getContext('2d')!
    s.setTransform(sombra.width / largura, 0, 0, sombra.height / altura, 0, 0)
    aguaReal.soNaAgua(s)
    g.globalAlpha = 0.85
    g.drawImage(sombra, 0, 0, largura, altura)
    g.globalAlpha = 1
  }
  for (const { largura, trechos } of levas) obra.pontes(trechos, largura, !aguaReal)

  // No chão, por baixo do que fica em pé.
  if (comGrade) {
    const linhas = (cor: string, grossura: number, desvio: number) => {
      g.beginPath()
      for (let x = QUADRADO; x < largura; x += QUADRADO) {
        g.moveTo(x + desvio, 0)
        g.lineTo(x + desvio, altura)
      }
      for (let y = QUADRADO; y < altura; y += QUADRADO) {
        g.moveTo(0, y + desvio)
        g.lineTo(largura, y + desvio)
      }
      g.strokeStyle = cor
      g.lineWidth = grossura
      g.stroke()
    }
    // Um risco claro ao lado do escuro, para aparecer na grama, na água e no papel.
    linhas('rgba(255,248,224,.28)', 1.2, 1.4)
    linhas('rgba(30,24,12,.42)', 1.4, 0)
  }

  // Fora do desenho à mão, o que fica em pé se assenta no chão: pátio embaixo e a cor dele por cima.
  const base = chao(visao, largura, altura)
  const cor = mao || escuro ? null : corDoChao(base, largura)
  const camada = cor || escuro ? camadaDe(g) : g
  const emPe = pincel(camada, visao, 99)
  if (cor)
    for (const p of c.pecas) {
      if (p.tipo === 'praca' || p.tipo === 'horta' || p === levada || escondida(c, p) || !aparece(p.x, p.y, alcanceDaPeca(p))) continue
      const raio = raioDaPeca(p) * (p.tipo === 'arvore' ? 0.8 : 1.05)
      patio(g, cor, p.x, p.y + raio * 0.3, raio, raio * 0.62)
    }

  // A floresta: chão sombreado embaixo e árvores de poucos feitios, desenhados uma vez e repetidos.
  const emPontos = (l: XY[][]) => l.map((r) => r.map(([x, y]) => ({ x, y })))
  const mata = mataVisivel(c, emPontos(ruas), emPontos(rios))
  const feitio = (a: Ponto) => (a.x * 7 + a.y * 13) % 18
  if (cor) for (const a of mata) if (aparece(a.x, a.y, ALCANCE_DA_ARVORE)) mancha(g, cor, a.x, a.y + 3, 24, 0.3)

  // A sombra das construções em 3D cai no chão, antes de tudo o que fica em pé. De noite não há sol.
  const com3d = c.pecas.filter((p) => !escondida(c, p) && !fora(p) && modelo(p, 'dia'))
  if (!deNoite)
    for (const p of com3d) {
      const sombra = modelo(p, 'sombra')
      if (!sombra) continue
      const q = quadroDo(p)
      if (!aparece(p.x, p.y, q.lado)) continue
      g.globalAlpha = 0.9
      g.drawImage(sombra, q.x, q.y, q.lado, q.lado)
      g.globalAlpha = 1
    }

  // A marca da escolhida vai no chão, antes de tudo o que fica em pé: a casa passa por cima dela.
  const marcar = (g: CanvasRenderingContext2D) => {
    if (marcada) marcarPeca(g, marcada, canvas, deCima || semDesenho?.(marcada))
  }
  marcar(g)

  // O que fica em pé, de trás para a frente.
  const fila: [number, () => void][] = c.pecas
    .filter((p) => p.tipo !== 'praca' && !escondida(c, p) && !fora(p) && aparece(p.x, p.y, alcanceDaPeca(p)))
    .map((p) => [
      p.y,
      () => {
        const pronta = modelo(p, 'dia')
        if (pronta) {
          const q = quadroDo(p)
          camada.drawImage(nivelPara(pronta, q.lado * escala), q.x, q.y, q.lado, q.lado)
          // De dia o poste só brilha se foi ligado; entra no lugar dele na fila, para quem está na frente cobrir.
          if (p.tipo === 'poste' && !p.apagado && !deNoite) brilho(camada, p, deCima)
          return
        }
        // A imagem está a caminho e o mapa se redesenha quando ela chegar. A cópia da região sai de uma vez só.
        if (comModelos && !semNomes && esperandoModelo(p, deCima)) return
        const porte = porteDaPeca(p.tipo)
        camada.save()
        camada.translate(p.x, p.y)
        camada.scale(porte, porte)
        desenharPeca(camada, p, visao, 0, 0, escala, escuro ? telhaEscura : undefined)
        camada.restore()
        if (cor && (p.tipo === 'arvore' || p.tipo === 'poco' || p.tipo === 'banca'))
          enterrar(camada, cor, p.x, p.y + raioDaPeca(p) * 0.35, raioDaPeca(p) * 0.8, 9)
      },
    ])
  for (const a of mata.filter((a) => aparece(a.x, a.y, ALCANCE_DA_ARVORE)))
    fila.push([
      a.y,
      () => {
        const n = feitio(a)
        const porte = porteDaPeca('arvore') * (0.82 + ((a.x + a.y * 3) % 7) * 0.06)
        camada.save()
        camada.translate(a.x, a.y)
        camada.scale(porte, porte)
        desenharPeca(
          camada,
          { x: 0, y: 0, tipo: 'arvore', giro: 0, formato: a.m ?? 'simples', tamanho: 'm', nome: '', semente: n },
          visao,
          0,
          0,
          escala,
        )
        camada.restore()
        if (cor) enterrar(camada, cor, a.x, a.y + 7, 12, 4)
      },
    ])
  if (escuro)
    for (const t of tralha(c, emPe.barril, (p) => p === levada || !!modelo(p, 'dia')))
      if (aparece(t.x, t.y, 60)) fila.push([t.y, () => t.desenhar(camada)])
  muralhaEmPe(
    g,
    camada,
    emPe.torre,
    fila,
    { ...c, visao },
    portoesDa(c),
    c.pecas.filter((p) => CONSTRUCOES.includes(p.tipo)).map((p) => ({ x: p.x, y: p.y, raio: raioDaPeca(p) })),
  )
  fila.sort((a, b) => a[0] - b[0]).forEach(([, desenhar]) => desenhar())
  if (cor) {
    assentar(g, camada, base, 0.2, largura, altura)
    granular(g, 0.14, textura)
  }
  if (escuro) {
    if (!deNoite) {
      // Quem veio em 3D já tem a própria sombra no chão.
      let forma = camada.canvas
      if (com3d.length) {
        forma = document.createElement('canvas')
        forma.width = camada.canvas.width
        forma.height = camada.canvas.height
        const f = forma.getContext('2d')!
        f.drawImage(camada.canvas, 0, 0)
        f.setTransform(escala, 0, 0, escala, -x0 * escala, -y0 * escala)
        f.globalCompositeOperation = 'destination-out'
        for (const p of com3d) {
          const q = quadroDo(p)
          f.drawImage(modelo(p, 'dia')!, q.x, q.y, q.lado, q.lado)
        }
      }
      sombraLonga(g, forma, escala)
    }
    escurecer(camada, textura, !deNoite)
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.drawImage(camada.canvas, 0, 0)
    g.restore()
    // De noite a base continua a apagada de antes; de dia entra o sol.
    if (deNoite) noite(g)
    else ensolarar(g)
  }
  if (deNoite)
    anoitecer({
      modelos: comModelos,
      g,
      emPe: (camada === g ? canvas : camada.canvas) as HTMLCanvasElement,
      escala,
      visao,
      pecas: c.pecas.filter((p) => p.tipo !== 'praca' && !escondida(c, p) && !fora(p)),
      marca: marcada ? marcar : undefined,
      origem: [x0, y0],
      aparece,
    })
  // A lua e os lampiões refletem na água: só onde ela está à vista, sem ponte, rua ou construção por cima.
  if (deNoite && aguaReal)
    aguaReal.refletir(
      g,
      c.pecas.filter((p) => p.tipo === 'poste' && !p.apagado && !escondida(c, p) && !fora(p)).map((p) => lampiaoDo(p, deCima).chao),
      // A ponte, com o corrimão, e as construções ficam por cima da água.
      (x, y, folga) =>
        levas.some(({ largura, trechos }) =>
          trechos.some(
            (t) =>
              distanciaAoTraco(
                { x, y },
                t.map(([tx, ty]) => ({ x: tx, y: ty })),
              ) <
              largura / 2 + 3 + folga,
          ),
        ) || c.pecas.some((p) => !escondida(c, p) && !fora(p) && Math.hypot(p.x - x, p.y - y) < raioDaPeca(p) * 1.5),
      aparece,
    )

  for (const n of nomesDa(g, c, semNomes, levada, marcada))
    if (n.numero) numeroNoMapa(g, n.nome, n.x, n.y)
    else texto(g, n.nome, n.x, n.y, 22, { ate: largura, ...(!mao && { cor: '#f6f0de', halo: 'rgba(14,16,12,.85)', largura: 6 }) })
}
