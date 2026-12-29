/**
 * A muralha com volume, na perspectiva das torres e das casas: parede com altura, o caminho por onde se anda em
 * cima e as ameias nas duas beiras. A câmera é a das casas e das torres: olha do sul, de cima. O pano deitado
 * mostra a frente; o que desce o mapa mostra só o alto, e a altura dele aparece na sombra, à direita.
 */
import type { VisaoDaCidade } from './cidade'
import type { Ponto } from './regiao'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

export const ALTURA_DO_MURO = 38
/** O quanto a torre fica à frente do eixo: o pé dela precisa descer até o pé do muro, senão ele sobra por baixo. */
export const PE_DA_TORRE = 9
/** Grossura no chão. */
const GROSSO = 26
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
  /** A porta da torre onde o pano chega: ali não vai ameia. */
  porta?: Ponto
  /** No pano que chega num canto sem torre as ameias já vêm prontas, de `ameiasDoLado`. */
  prontas?: Ameia[]
}

/** Um bloco pequeno virado como o muro: comprido no sentido dele, com o alto e as faces que se veem. */
function ameia(g: Ctx, [x, y]: XY, { ux, uy }: { ux: number; uy: number }, visao: VisaoDaCidade, tons: Tons) {
  const { sen, cos } = angulos(visao)
  const [nx, ny] = [-uy, ux]
  const [meioC, meiaG, h] = [3.2, 2.7, 6 * cos]
  const na = (l: number, t: number, z: number): XY => [x + ux * l * meioC + nx * t * meiaG, y + (uy * l * meioC + ny * t * meiaG) * sen - z]
  const forma = (p: XY[], cor: string) => {
    poligono(g, p, cor)
    p.forEach((q, i) => linha(g, q, p[(i + 1) % p.length]!, tons.tinta, 0.9))
  }
  for (const [fx, fy, de, ate] of [
    [ux, uy, [1, -1], [1, 1]],
    [-ux, -uy, [-1, 1], [-1, -1]],
    [nx, ny, [1, 1], [-1, 1]],
    [-nx, -ny, [-1, -1], [1, -1]],
  ] as const) {
    if (fy > 0.02)
      forma([na(de[0], de[1], 0), na(ate[0], ate[1], 0), na(ate[0], ate[1], h), na(de[0], de[1], h)], fx > 0.55 ? tons.sombra : tons.pedra)
  }
  forma([na(-1, -1, h), na(1, -1, h), na(1, 1, h), na(-1, 1, h)], tons.topo)
}

/** Um bloco de parede de `a` até `b` (no chão do mapa). */
function bloco(g: Ctx, a: Ponto, b: Ponto, visao: VisaoDaCidade, o: Corpo) {
  const { sen, cos } = angulos(visao)
  const { ux, uy } = rumo(a, b, sen)
  const [nx, ny] = [-uy, ux]
  /** Um canto: a ponta `p`, do lado `s` da parede, na altura `z` (0 a 1). */
  const canto = (p: Ponto, s: number, z: number): XY => [p.x + (nx * s * o.grosso) / 2, p.y + ((ny * s * o.grosso) / 2) * sen - o.alto * cos * z]
  /** Se a face com essa normal no chão aparece para quem olha. */
  const aparece = (x: number, y: number) => y > 0.02 && x > -2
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
  for (const s of [-1, 1]) if (aparece(nx * s, ny * s)) face(canto(a, s, 0), canto(b, s, 0), canto(a, s, 1), canto(b, s, 1), tom(nx * s))
  // O caminho em cima.
  poligono(g, [canto(a, -1, 1), canto(b, -1, 1), canto(b, 1, 1), canto(a, 1, 1)], o.tons.topo)
  for (const s of [-1, 1]) linha(g, canto(a, s, 1), canto(b, s, 1), o.tons.tinta, 1.3)
  // A beira onde o caminho chega numa torre.
  if (o.pontas[0]) linha(g, canto(a, -1, 1), canto(a, 1, 1), o.tons.tinta, 1.6)

  if (o.ameias && o.prontas) {
    const z = o.alto * cos
    for (const m of [...o.prontas].sort((p, q) => p.y - q.y)) ameia(g, [m.x, m.y - z], m, visao, o.tons)
  } else if (o.ameias) {
    const total = Math.hypot(b.x - a.x, b.y - a.y)
    // O passo conta da porta, para a última ameia ficar rente a ela dos dois lados.
    const doFim = o.porta && Math.hypot(o.porta.x - b.x, o.porta.y - b.y) < 1
    const marcas: number[] = []
    if (o.porta && Math.hypot(o.porta.x - a.x, o.porta.y - a.y) < 1) for (let d = 6; d < total; d += 14) marcas.push(d)
    else if (doFim) for (let d = total - 6; d > 0; d -= 14) marcas.push(d)
    else for (let d = 14 - (o.desde % 14); d < total; d += 14) marcas.push(d)
    marcas.sort((p, q) => (uy < 0 ? q - p : p - q))
    // Primeiro a beira de trás.
    for (const s of [-1, 1].sort((p, q) => canto(a, p, 1)[1] - canto(a, q, 1)[1])) {
      for (const d of marcas) ameia(g, meio(canto(a, s * 0.8, 1), canto(b, s * 0.8, 1), d / total), { ux, uy }, visao, o.tons)
    }
  }
  g.restore()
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
export function pedacoDoMuro(
  g: Ctx,
  a: Ponto,
  b: Ponto,
  visao: VisaoDaCidade,
  pontas: [boolean, boolean] = [true, true],
  desde = 0,
  porta?: Ponto,
  prontas?: Ameia[],
) {
  bloco(g, a, b, visao, { alto: ALTURA_DO_MURO, grosso: GROSSO, tons: tonsDa(visao), ameias: true, pontas, desde, porta, prontas })
}

/** Até onde, a partir da dobra, o canto refaz o alto dos panos. */
export const NO_CANTO = 20

/** Uma ameia no chão do mapa: onde fica e o rumo do pano ali. */
export interface Ameia {
  x: number
  y: number
  ux: number
  uy: number
}

const PASSO = 14
/** A que distância do eixo vai a fila de ameias. */
const filaDeAmeias = (visao: VisaoDaCidade) => (visao === 'cima' ? 8 : (GROSSO / 2) * 0.8)

/** Uma linha do alto de um pano que sai de `p` no rumo `r`, a `dist` do eixo, do lado `s`: um ponto, o rumo no mapa e no chão. */
function beira(p: Ponto, r: number, s: number, visao: VisaoDaCidade, dist: number) {
  const sen = visao === 'cima' ? 1 : angulos(visao).sen
  const [dx, dy] = [Math.cos(r), Math.sin(r)]
  const { ux, uy } = rumo(p, { x: p.x + dx, y: p.y + dy }, sen)
  const fora = dist * s
  return { x: p.x - uy * fora, y: p.y + ux * fora * sen, dx, dy, ux, uy }
}

/**
 * Onde começa a linha do lado `s` do pano que sai do canto `p`: no encontro com a beira do vizinho daquele
 * lado. Por fora da dobra isso passa do canto (negativo); por dentro, fica antes dele.
 */
export function inicioDaBeira(p: Ponto, r: number, s: number, rumos: number[], visao: VisaoDaCidade, dist = filaDeAmeias(visao)): number {
  const volta = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  const vizinhos = rumos.filter((q) => volta(q - r) > 0.01 && volta(r - q) > 0.01)
  if (!vizinhos.length) return 0
  const q = vizinhos.sort((a, b) => volta((a - r) * s) - volta((b - r) * s))[0]!
  const [meu, dele] = [beira(p, r, s, visao, dist), beira(p, q, -s, visao, dist)]
  const den = meu.dx * dele.dy - meu.dy * dele.dx
  return Math.abs(den) < 0.1 ? 0 : ((dele.x - meu.x) * dele.dy - (dele.y - meu.y) * dele.dx) / den
}

/**
 * As ameias de um lado do pano, de `p` para o rumo `r`, a passos iguais entre `de` e `ate` (medidos no eixo),
 * com uma em cada ponta: assim cada quina ganha a sua.
 */
export function ameiasDoLado(p: Ponto, r: number, s: number, de: number, ate: number, visao: VisaoDaCidade): (Ameia & { d: number })[] {
  const b = beira(p, r, s, visao, filaDeAmeias(visao))
  const n = Math.max(1, Math.round((ate - de) / PASSO))
  return Array.from({ length: n + 1 }, (_, i) => {
    const d = de + ((ate - de) * i) / n
    return { x: b.x + b.dx * d, y: b.y + b.dy * d, ux: b.ux, uy: b.uy, d }
  })
}

/** A parede do canto sem torre, que fecha o dente entre os dois panos. O alto é de `altoDoCanto`. */
export function cantoDoMuro(g: Ctx, p: Ponto, rumos: number[], visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const { sen, cos } = angulos(visao)
  const m = GROSSO / 2
  const alto = ALTURA_DO_MURO * cos
  bloco(g, { x: p.x - m, y: p.y }, { x: p.x + m, y: p.y }, visao, {
    alto: ALTURA_DO_MURO,
    grosso: GROSSO,
    tons,
    ameias: false,
    pontas: [false, false],
    desde: 0,
  })
  g.save()
  for (const lado of [-1, 1])
    if (!rumos.some((r) => Math.cos(r) * lado > 0.7))
      linha(g, [p.x + lado * m, p.y + m * sen - alto], [p.x + lado * m, p.y + m * sen], tons.tinta, 1.2)
  g.restore()
}

/**
 * O caminho do canto, numa peça só: passa por cima das pontas dos panos, para as beiras seguirem de um no outro
 * e as ameias contornarem a dobra. Vai depois dos panos que se encontram ali.
 */
export function altoDoCanto(g: Ctx, p: Ponto, rumos: number[], prontas: Ameia[], visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const { sen, cos } = angulos(visao)
  const m = GROSSO / 2
  const alto = ALTURA_DO_MURO * cos
  const na = (x: number, y: number): XY => [p.x + x, p.y + y - alto]
  /** Cada pano que sai do canto: o rumo no mapa e a meia largura dele, de um lado. */
  const bracos = rumos.map((r) => {
    const [dx, dy] = [Math.cos(r), Math.sin(r)]
    const { ux, uy } = rumo(p, { x: p.x + dx, y: p.y + dy }, sen)
    return { dx, dy, ux, uy, lx: -uy * m, ly: ux * m * sen }
  })
  const ponta = (b: (typeof bracos)[number], d: number, s: number) => na(b.dx * d + b.lx * s, b.dy * d + b.ly * s)

  g.save()
  g.lineCap = 'butt'
  poligono(g, [na(-m, -m * sen), na(m, -m * sen), na(m, m * sen), na(-m, m * sen)], tons.topo)
  for (const b of bracos) poligono(g, [ponta(b, 0, -1), ponta(b, NO_CANTO, -1), ponta(b, NO_CANTO, 1), ponta(b, 0, 1)], tons.topo)
  // A beira por cima, na mesma linha e grossura da dos panos: cada lado vai do encontro com o vizinho em diante.
  for (const r of rumos)
    for (const s of [-1, 1]) {
      const de = inicioDaBeira(p, r, s, rumos, visao, m)
      const b = beira(p, r, s, visao, m)
      // Um fio a mais na ponta de dentro da curva fecha a quina.
      const inicio = de < 0 ? de - 0.6 : de
      linha(g, [b.x + b.dx * inicio, b.y + b.dy * inicio - alto], [b.x + b.dx * NO_CANTO, b.y + b.dy * NO_CANTO - alto], tons.tinta, 1.3)
    }
  // A quina é de dois lados: fica uma ameia só. As de trás primeiro.
  const postas: Ameia[] = []
  for (const a of [...prontas].sort((a, b) => a.y - b.y))
    if (!postas.some((q) => Math.hypot(q.x - a.x, q.y - a.y) < 6)) {
      postas.push(a)
      ameia(g, [a.x, a.y - alto], a, visao, tons)
    }
  g.restore()
}

/** A porta de madeira em arco do portão coberto, numa face qualquer: `na(t, v)` dá o ponto a `t` do meio e `v` do chão. */
function portaDeMadeira(g: Ctx, na: (t: number, v: number) => XY, meia: number, alto: number, tons: Tons) {
  const forma = (p: XY[], cor: string) => {
    poligono(g, p, cor)
    p.forEach((q, i) => linha(g, q, p[(i + 1) % p.length]!, tons.tinta, 1.3))
  }
  const arco = (m: number, ombro: number, topo: number): XY[] => [
    na(-m, 0),
    ...Array.from({ length: 11 }, (_, i): XY => {
      const r = Math.PI * (1 - i / 10)
      return na(Math.cos(r) * m, ombro + Math.sin(r) * (topo - ombro))
    }),
    na(m, 0),
  ]
  forma(arco(meia + 4, alto * 0.5, alto + 3), tons.topo)
  forma(arco(meia, alto * 0.5, alto - 2), CORES.madeira.pedra)
  for (let d = -meia + 7; d < meia - 3; d += 7) linha(g, na(d, 1), na(d, alto * 0.62), CORES.madeira.fiada, 1)
  linha(g, na(0, 0), na(0, alto - 3), tons.tinta, 1.8)
  for (const z of [0.22, 0.52]) linha(g, na(-meia + 1, alto * z), na(meia - 1, alto * z), '#3c3a36', 2.4)
}

/**
 * O giro que alinha o portão coberto ao pano: a casa vira junto com o muro, sempre sem dar as costas. No pano que
 * desce o mapa a porta fica de perfil.
 */
export function giroNoMuro({ dx, dy }: { dx: number; dy: number }, visao: VisaoDaCidade) {
  const giro = Math.atan2(dy / angulos(visao).sen, dx)
  if (giro > Math.PI / 2 + 0.01) return giro - Math.PI
  return giro < -Math.PI / 2 + 0.01 ? giro + Math.PI : giro
}

/**
 * O portão coberto: uma construção só, montada em três dimensões e girada no chão com o muro. `em` é o meio dela.
 */
export function casaDoPortao(g: Ctx, em: Ponto, meiaL: number, giro: number, telha: string, visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const { sen, cos } = angulos(visao)
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  const [alto, cume, meioFundo, beiral] = [46, 46 + meiaL * 0.5, 18, 4]
  /** Um ponto da casa: `u` ao longo da porta, `w` para a frente dela, `z` para cima. */
  const na = (u: number, w: number, z: number): XY => [em.x + u * c - w * s, em.y + (u * s + w * c) * sen - z * cos]
  g.save()
  g.lineJoin = 'round'
  const forma = (p: XY[], cor: string) => {
    poligono(g, p, cor)
    p.forEach((q, i) => linha(g, q, p[(i + 1) % p.length]!, tons.tinta, 1.4))
  }
  // As quatro paredes: só as viradas para quem olha, a mais de trás primeiro.
  const paredes = (
    [
      { n: [-s, c], em: (t: number, z: number) => na(t, meioFundo, z), meia: meiaL, empena: true },
      { n: [s, -c], em: (t: number, z: number) => na(-t, -meioFundo, z), meia: meiaL, empena: true },
      { n: [c, s], em: (t: number, z: number) => na(meiaL, -t, z), meia: meioFundo, empena: false },
      { n: [-c, -s], em: (t: number, z: number) => na(-meiaL, t, z), meia: meioFundo, empena: false },
    ] as const
  )
    .filter((f) => f.n[1] > 0.02)
    .sort((p, q) => p.em(0, 0)[1] - q.em(0, 0)[1])
  for (const f of paredes) {
    const sombra = f.n[0] > 0.45
    const topo: XY[] = f.empena ? [f.em(f.meia, alto), f.em(0, cume), f.em(-f.meia, alto)] : [f.em(f.meia, alto), f.em(-f.meia, alto)]
    forma([f.em(-f.meia, 0), f.em(f.meia, 0), ...topo], sombra ? tons.sombra : tons.pedra)
    for (let k = 1; k < 4; k++) linha(g, f.em(-f.meia, (alto * k) / 4), f.em(f.meia, (alto * k) / 4), tons.fiada, 1)
    // A porta nas duas faces da passagem.
    if (f.empena) portaDeMadeira(g, f.em, meiaL - 9, alto, tons)
  }
  // As duas águas, a de trás primeiro. Virada de perfil, a cumeeira fica no meio: erguida, a água de trás sumia e o
  // telhado parecia escorregado para cima do muro.
  const cumeeira = alto + (cume - alto) * Math.abs(c)
  const aguas = [-1, 1].sort((p, q) => na(p * meiaL, 0, 0)[1] - na(q * meiaL, 0, 0)[1])
  for (const lado of aguas) {
    const u = lado * (meiaL + beiral)
    const agua: XY[] = [
      na(u, -meioFundo - beiral, alto - 2),
      na(0, -meioFundo - beiral, cumeeira),
      na(0, meioFundo + 1, cumeeira),
      na(u, meioFundo + 1, alto - 2),
    ]
    forma(agua, telha)
    poligono(g, agua, lado * c > 0.45 || lado * s < -0.45 ? 'rgba(20,14,8,.28)' : 'rgba(255,248,224,.14)')
    for (let k = 1; k < 4; k++) linha(g, meio(agua[0]!, agua[3]!, k / 4), meio(agua[1]!, agua[2]!, k / 4), 'rgba(30,20,12,.4)', 1)
  }
  g.restore()
}

/** O portão coberto na vista de cima: o telhado sobre o vão, com a cumeeira no sentido da passagem. */
export function cobertoDeCima(g: Ctx, a: Ponto, b: Ponto, telha: string, visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const [nx, ny] = [(-(b.y - a.y) / d) * 20, ((b.x - a.x) / d) * 20]
  const m: XY = [(a.x + b.x) / 2, (a.y + b.y) / 2]
  g.save()
  g.lineJoin = 'round'
  for (const [p, sombra] of [
    [a, 'rgba(255,248,224,.14)'],
    [b, 'rgba(20,14,8,.28)'],
  ] as const) {
    const agua: XY[] = [
      [p.x - nx, p.y - ny],
      [m[0] - nx, m[1] - ny],
      [m[0] + nx, m[1] + ny],
      [p.x + nx, p.y + ny],
    ]
    poligono(g, agua, telha)
    poligono(g, agua, sombra)
    agua.forEach((q, i) => linha(g, q, agua[(i + 1) % 4]!, tons.tinta, 1.4))
    for (let k = 1; k < 4; k++) linha(g, meio(agua[0]!, agua[3]!, k / 4), meio(agua[1]!, agua[2]!, k / 4), 'rgba(30,20,12,.4)', 1)
  }
  g.restore()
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

/**
 * Onde um pano que desce o mapa encosta na torre, e a porta dele ali. Cada caminho tem a sua porta, na face da torre
 * virada para ele: a soleira é a própria beira do caminho, então não sobra degrau.
 */
export function chegadaNaTorre(torre: Ponto, outro: Ponto, raio: number, visao: VisaoDaCidade) {
  const { sen } = angulos(visao)
  const { ux, uy } = rumo(torre, outro, sen)
  // Um pouco para dentro da beira: a porta fica inteira dentro do corpo da torre.
  const anda = raio * 0.72
  const pe = { x: torre.x + ux * anda, y: torre.y + PE_DA_TORRE + uy * anda * sen }
  // Ao longo da face, sempre da esquerda para a direita.
  const lado = -uy > 0 ? 1 : -1
  return { pe, aoLongo: [-uy * lado, ux * sen * lado] as XY, escala: Math.max(0.75, raio / 28) }
}

export function portaDaTorre(g: Ctx, { pe, aoLongo, escala }: ReturnType<typeof chegadaNaTorre>, visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const chao = pe.y - ALTURA_DO_MURO * angulos(visao).cos
  /** Um ponto da face: `t` ao longo dela, `v` para cima. */
  const na = (t: number, v: number): XY => [pe.x + aoLongo[0] * t * escala, chao + aoLongo[1] * t * escala - v * escala]
  const arco = (meia: number, alto: number): XY[] => [
    na(-meia, 0),
    ...Array.from({ length: 9 }, (_, i): XY => {
      const a = Math.PI * (1 - i / 8)
      return na(Math.cos(a) * meia, alto - meia + Math.sin(a) * meia)
    }),
    na(meia, 0),
  ]
  g.save()
  g.lineJoin = 'round'
  // Um vão aberto na pedra, sem moldura: a sombra da espessura em volta, o escuro dentro e o caminho entrando.
  poligono(g, arco(7.5, 16), tons.sombra)
  poligono(g, arco(5.8, 14.2), '#140d07')
  poligono(g, [na(-5.8, 0), na(5.8, 0), na(3.8, 3.5), na(-3.8, 3.5)], tons.sombra)
  const borda = arco(7.5, 16)
  for (let i = 0; i < borda.length - 1; i++) linha(g, borda[i]!, borda[i + 1]!, tons.tinta, 1)
  g.restore()
}

/** Se o pano de `a` para `b` vem para a frente de quem olha. */
export const desceDe = (a: Ponto, b: Ponto) => b.y - a.y > Math.abs(b.x - a.x) * 0.35

/** Outra cara para o portão lateral: as folhas de madeira fechadas na linha do muro, vistas do alto. */
export function folhasNoPano(g: Ctx, a: Ponto, b: Ponto, visao: VisaoDaCidade) {
  bloco(g, a, b, visao, { alto: 34, grosso: 16, tons: CORES.madeira, ameias: false, pontas: [false, true], desde: 0 })
  const sobe = 34 * angulos(visao).cos
  const x = a.x
  for (const t of [0.14, 0.32, 0.68, 0.86]) {
    const y = a.y + (b.y - a.y) * t - sobe
    linha(g, [x - 8, y], [x + 8, y], '#3c3a36', 4)
  }
  const meioY = (a.y + b.y) / 2 - sobe
  linha(g, [x - 9, meioY], [x + 9, meioY], '#17100b', 3)
}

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
