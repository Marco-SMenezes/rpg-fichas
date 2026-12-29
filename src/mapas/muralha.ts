/**
 * A muralha com volume, na perspectiva das torres e das casas: parede com altura, o caminho por onde se anda em
 * cima e as ameias nas duas beiras. A luz vem da esquerda, e a sombra cai para a direita.
 */
import type { VisaoDaCidade } from './cidade'
import type { Ponto } from './regiao'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

export const ALTURA_DO_MURO = 38
/** Grossura no chão. */
const GROSSO = 26
/** O quanto o alto se inclina para a esquerda: é o que deixa ver o lado dos panos que descem o mapa. */
const INCLINA = 0.5

const CORES = {
  pintado: { pedra: '#a7a294', topo: '#cbc6b6', sombra: '#69665e', tinta: '#241810', fiada: 'rgba(40,30,20,.34)', chao: 'rgba(16,20,30,.27)' },
  mao: { pedra: '#cdbb92', topo: '#e2d3ab', sombra: '#8f7a52', tinta: '#3b2a1a', fiada: 'rgba(70,50,26,.4)', chao: 'rgba(90,64,32,.18)' },
  madeira: { pedra: '#7a5232', topo: '#96693f', sombra: '#4a3019', tinta: '#241810', fiada: 'rgba(30,18,8,.55)', chao: 'rgba(16,20,30,.27)' },
}
type Tons = (typeof CORES)['pintado']

function angulos(visao: VisaoDaCidade) {
  const elev = ((visao === 'mao' ? 33 : 37) * Math.PI) / 180
  return { sen: Math.sin(elev), cos: Math.cos(elev) }
}

function poligono(g: Ctx, p: XY[], fundo: string) {
  g.beginPath()
  p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
  g.closePath()
  g.fillStyle = fundo
  g.fill()
}
function linha(g: Ctx, a: XY, b: XY, cor: string, largura: number) {
  g.beginPath()
  g.moveTo(a[0], a[1])
  g.lineTo(b[0], b[1])
  g.strokeStyle = cor
  g.lineWidth = largura
  g.stroke()
}
const meio = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** O rumo do pano no chão (onde o mapa está achatado) e a normal dele. */
function rumo(a: Ponto, b: Ponto, sen: number) {
  const [dx, dy] = [b.x - a.x, (b.y - a.y) / sen]
  const n = Math.hypot(dx, dy) || 1
  return { ux: dx / n, uy: dy / n }
}

/** A sombra de um pano inteiro, antes de tudo o que fica em pé: pedaço a pedaço, as emendas escureciam. */
export function sombraDoMuro(g: Ctx, a: Ponto, b: Ponto, visao: VisaoDaCidade) {
  const tons = CORES[visao === 'mao' ? 'mao' : 'pintado']
  const [dx, dy] = visao === 'cima' ? [13, 7] : [ALTURA_DO_MURO * 0.8, 5]
  poligono(
    g,
    [
      [a.x, a.y],
      [b.x, b.y],
      [b.x + dx, b.y + dy],
      [a.x + dx, a.y + dy],
    ],
    tons.chao,
  )
}

interface Corpo {
  alto: number
  grosso: number
  tons: Tons
  ameias: boolean
  /** Quais pontas ficam à mostra (as emendas entre pedaços não). */
  pontas: [boolean, boolean]
  /** Onde este pedaço começa dentro do pano, para as ameias manterem o passo. */
  desde: number
  /** Uma porta fechada no lado que aparece. */
  porta?: boolean
}

/** Um bloco de parede de `a` até `b` (no chão do mapa). */
function bloco(g: Ctx, a: Ponto, b: Ponto, visao: VisaoDaCidade, o: Corpo) {
  const { sen, cos } = angulos(visao)
  const { ux, uy } = rumo(a, b, sen)
  const [nx, ny] = [-uy, ux]
  const inclina = o.alto * INCLINA
  /** Um canto: a ponta `p`, do lado `s` da parede, na altura `z` (0 a 1). */
  const canto = (p: Ponto, s: number, z: number): XY => [
    p.x + (nx * s * o.grosso) / 2 + inclina * (0.6 - z),
    p.y + ((ny * s * o.grosso) / 2) * sen - o.alto * cos * z,
  ]
  /** Se a face com essa normal no chão aparece para quem olha. */
  const aparece = (x: number, y: number) => x * INCLINA + (y * cos) / sen > 0.02
  const tom = (x: number) => (x > 0.55 ? o.tons.sombra : o.tons.pedra)

  g.save()
  g.lineCap = 'butt'
  g.lineJoin = 'round'
  const face = (de: XY, ate: XY, altoDe: XY, altoAte: XY, fundo: string) => {
    poligono(g, [de, ate, altoAte, altoDe], fundo)
    // Fiadas de pedra, com as juntas desencontradas.
    const comprimento = Math.hypot(ate[0] - de[0], ate[1] - de[1])
    for (let f = 1; f < 4; f++) linha(g, meio(de, altoDe, f / 4), meio(ate, altoAte, f / 4), o.tons.fiada, 1)
    for (let f = 0; f < 4; f++)
      for (let d = 6 + (f % 2) * 7; d < comprimento; d += 15) {
        const t = d / comprimento
        linha(
          g,
          meio(meio(de, ate, t), meio(altoDe, altoAte, t), f / 4),
          meio(meio(de, ate, t), meio(altoDe, altoAte, t), (f + 1) / 4),
          o.tons.fiada,
          1,
        )
      }
    linha(g, de, ate, o.tons.tinta, 1.4)
  }
  for (const [i, p] of [a, b].entries()) {
    const s = i ? 1 : -1
    if (!o.pontas[i] || !aparece(ux * s, uy * s)) continue
    face(canto(p, -1, 0), canto(p, 1, 0), canto(p, -1, 1), canto(p, 1, 1), tom(ux * s))
    linha(g, canto(p, -1, 0), canto(p, -1, 1), o.tons.tinta, 1.2)
    linha(g, canto(p, 1, 0), canto(p, 1, 1), o.tons.tinta, 1.2)
  }
  for (const s of [-1, 1]) {
    if (!aparece(nx * s, ny * s)) continue
    face(canto(a, s, 0), canto(b, s, 0), canto(a, s, 1), canto(b, s, 1), tom(nx * s))
    if (o.porta) porta(g, (t, z) => meio(meio(canto(a, s, 0), canto(b, s, 0), t), meio(canto(a, s, 1), canto(b, s, 1), t), z), o.tons)
  }
  // O caminho em cima.
  poligono(g, [canto(a, -1, 1), canto(b, -1, 1), canto(b, 1, 1), canto(a, 1, 1)], o.tons.topo)
  for (const s of [-1, 1]) linha(g, canto(a, s, 1), canto(b, s, 1), o.tons.tinta, 1.3)
  // A beira onde o caminho chega numa torre.
  if (o.pontas[0]) linha(g, canto(a, -1, 1), canto(a, 1, 1), o.tons.tinta, 1.6)

  if (o.ameias) {
    const total = Math.hypot(b.x - a.x, b.y - a.y)
    // Primeiro a beira de trás.
    for (const s of [-1, 1].sort((p, q) => canto(a, p, 1)[1] - canto(a, q, 1)[1])) {
      for (let d = 14 - (o.desde % 14); d < total; d += 14) {
        const [x, y] = meio(canto(a, s * 0.84, 1), canto(b, s * 0.84, 1), d / total)
        g.fillStyle = o.tons.pedra
        g.fillRect(x - 3, y - 5, 6, 6)
        g.fillStyle = o.tons.topo
        g.fillRect(x - 3, y - 7, 6, 3)
        g.strokeStyle = o.tons.tinta
        g.lineWidth = 0.9
        g.strokeRect(x - 3, y - 7, 6, 8)
      }
    }
  }
  g.restore()
}

/** A porta fechada no plano de uma face: `t` anda pelo comprimento do pano e `z` sobe. */
function porta(g: Ctx, em: (t: number, z: number) => XY, tons: Tons) {
  const quadro = (de: number, ate: number, alto: number): XY[] => [em(de, 0), em(ate, 0), em(ate, alto), em(de, alto)]
  const contornar = (p: XY[], largura: number) => p.forEach((q, i) => linha(g, q, p[(i + 1) % p.length]!, tons.tinta, largura))
  // O batente de pedra em volta, e as duas folhas lá dentro.
  const batente = quadro(0.25, 0.75, 0.9)
  poligono(g, batente, tons.topo)
  contornar(batente, 1.4)
  const folhas = quadro(0.29, 0.71, 0.76)
  poligono(g, folhas, CORES.madeira.pedra)
  for (let t = 0.325; t < 0.71; t += 0.035) linha(g, em(t, 0), em(t, 0.76), CORES.madeira.fiada, 1)
  for (const z of [0.2, 0.56]) linha(g, em(0.29, z), em(0.71, z), '#3c3a36', 2.6)
  linha(g, em(0.5, 0), em(0.5, 0.76), CORES.madeira.tinta, 2)
  contornar(folhas, 1.8)
}

const tonsDa = (visao: VisaoDaCidade) => CORES[visao === 'mao' ? 'mao' : 'pintado']

/**
 * No canto, o pano que desce o mapa nasce na face da frente do pano deitado, meia grossura abaixo do eixo.
 * Nascendo no eixo, o lado dele riscava essa face por cima.
 */
export function encaixeNoCanto(a: Ponto, b: Ponto, panos: Ponto[][], visao: VisaoDaCidade): [Ponto, Ponto] {
  const deitado = (p: Ponto, q: Ponto) => Math.abs(q.y - p.y) <= Math.abs(q.x - p.x) * 0.4
  if (deitado(a, b)) return [a, b]
  const emCanto = (p: Ponto) =>
    panos.some((l) => l.some((q, i) => i > 0 && deitado(l[i - 1]!, q) && [l[i - 1]!, q].some((r) => Math.hypot(r.x - p.x, r.y - p.y) < 1)))
  const desce = (p: Ponto, outro: Ponto) => {
    if (p.y > outro.y || !emCanto(p)) return p
    const t = Math.min(1, ((GROSSO / 2) * angulos(visao).sen) / (outro.y - p.y))
    return { x: p.x + (outro.x - p.x) * t, y: p.y + (outro.y - p.y) * t }
  }
  return [desce(a, b), desce(b, a)]
}

/** O pedaço de um pano, fora da vista de cima. `pontas` diz se o começo e o fim são pontas de verdade. */
export function pedacoDoMuro(g: Ctx, a: Ponto, b: Ponto, visao: VisaoDaCidade, pontas: [boolean, boolean] = [true, true], desde = 0) {
  bloco(g, a, b, visao, { alto: ALTURA_DO_MURO, grosso: GROSSO, tons: tonsDa(visao), ameias: true, pontas, desde })
}

/**
 * O portão num pano que desce o mapa: fecha na própria linha da muralha. É um trecho mais alto e mais grosso,
 * com o caminho de cima passando por ele e a porta no lado que aparece.
 */
export function portaoNoPano(g: Ctx, a: Ponto, b: Ponto, visao: VisaoDaCidade) {
  bloco(g, a, b, visao, { alto: 48, grosso: 30, tons: tonsDa(visao), ameias: true, pontas: [false, true], desde: 0, porta: true })
}

/**
 * O pano que sai de uma torre para baixo do mapa vem para a frente dela: começa na face da torre, e não no eixo,
 * e é desenhado por cima. Escondido atrás, a torre parecia pousada sobre a muralha.
 */
export function saiDaTorre(a: Ponto, b: Ponto, raio: number, visao: VisaoDaCidade): Ponto {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d]
  const anda = Math.min(d / 2, 0.8 / Math.hypot(ux / raio, uy / (raio * angulos(visao).sen)))
  return { x: a.x + ux * anda, y: a.y + uy * anda }
}

/** Se o pano de `a` para `b` vem para a frente de quem olha. */
export const desceDe = (a: Ponto, b: Ponto) => b.y - a.y > Math.abs(b.x - a.x) * 0.35

/** A sombra de uma torre, no chão e antes da muralha: desenhada junto com a torre, ela manchava os panos. */
export function sombraDaTorre(g: Ctx, em: Ponto, raio: number, alto: number, visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const comprido = (alto + raio) * 0.55
  const [dx, dy] = [comprido * 0.85, comprido * (visao === 'cima' ? 0.55 : 0.15)]
  const achatado = visao === 'cima' ? 1 : angulos(visao).sen
  const base = volta(8, (a) => [em.x + Math.cos(a) * raio, em.y + Math.sin(a) * raio * achatado])
  poligono(g, casco([...base, ...base.map(([x, y]): XY => [x + dx, y + dy])]), tons.chao)
}

/** Os cantos da torre de oito lados, os mesmos que o desenho dela usa. */
const volta = (n: number, em: (a: number) => XY) => Array.from({ length: n }, (_, i) => em((i / n) * Math.PI * 2 + 0.3))

/** O contorno de um punhado de pontos. */
function casco(pontos: XY[]): XY[] {
  const l = [...pontos].sort((p, q) => p[0] - q[0] || p[1] - q[1])
  const vira = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const metade = (lista: XY[]) => {
    const h: XY[] = []
    for (const p of lista) {
      while (h.length > 1 && vira(h[h.length - 2]!, h[h.length - 1]!, p) <= 0) h.pop()
      h.push(p)
    }
    return h.slice(0, -1)
  }
  return [...metade(l), ...metade([...l].reverse())]
}

/** O mesmo traço escuro da muralha em volta do corpo e do telhado da torre. */
export function contornoDaTorre(g: Ctx, em: Ponto, raio: number, alto: number, visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const cima = visao === 'cima'
  const { sen, cos } = cima ? { sen: 1, cos: 0 } : angulos(visao)
  const roda = (z: number, r: number) => volta(8, (a) => [em.x + Math.cos(a) * r, em.y + Math.sin(a) * r * sen - z * cos])
  const telhado = casco([...roda(alto - 2, raio + 4), [em.x, em.y - (alto + raio * 1.9) * cos]])
  g.save()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const contornar = (p: XY[]) => p.forEach((q, i) => linha(g, q, p[(i + 1) % p.length]!, tons.tinta, 1.5))
  if (!cima) {
    // O corpo aparece do telhado para baixo: os dois lados e o pé.
    const pe = roda(0, raio)
    // Os lados param embaixo da beira do telhado, que desce um pouco além deles.
    const topo = roda(alto - 14, raio)
    const xs = pe.map((p) => p[0])
    const [esq, dir] = [xs.indexOf(Math.min(...xs)), xs.indexOf(Math.max(...xs))]
    linha(g, pe[esq]!, topo[esq]!, tons.tinta, 1.5)
    linha(g, pe[dir]!, topo[dir]!, tons.tinta, 1.5)
    for (let i = dir; i !== esq; i = (i + 1) % 8) linha(g, pe[i]!, pe[(i + 1) % 8]!, tons.tinta, 1.5)
  }
  contornar(telhado)
  g.restore()
}
