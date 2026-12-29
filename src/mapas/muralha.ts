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
 * O portão num pano que desce o mapa. A porta dele está de lado, e nesta vista não se vê de frente: é uma casa de
 * portão mais larga que o muro, com telhado, por baixo da qual o caminho passa. De `norte` a `sul` no chão.
 */
export function casaDoPortao(g: Ctx, norte: Ponto, sul: Ponto, telha: string, visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const { cos } = angulos(visao)
  const [meiaL, alto, cume] = [22, 46 * cos, 70 * cos]
  const x = sul.x
  const [x0, x1] = [x - meiaL, x + meiaL]
  g.save()
  g.lineJoin = 'round'
  const forma = (p: XY[], fundo: string) => {
    poligono(g, p, fundo)
    p.forEach((q, i) => linha(g, q, p[(i + 1) % p.length]!, tons.tinta, 1.4))
  }
  // As paredes dos lados abrem para o pé, para se verem, e cada uma leva a mesma porta da frente, virada para a rua.
  const abre = 23
  const meioDoVao = (norte.y + sul.y) / 2
  for (const [beira, lado, cor] of [
    [x0, -1, tons.pedra],
    [x1, 1, tons.sombra],
  ] as const) {
    /** Um ponto da parede: `y` no chão, `v` para cima. */
    const na = (y: number, v: number): XY => [beira + lado * abre * (1 - v / alto), y - v]
    forma([na(norte.y, 0), na(sul.y, 0), na(sul.y, alto), na(norte.y, alto)], cor)
    for (let f = 1; f < 4; f++) linha(g, na(norte.y, (alto * f) / 4), na(sul.y, (alto * f) / 4), tons.fiada, 1)
    portaDeMadeira(g, (t, v) => na(meioDoVao + 8 + t, v), 19, alto - 7, tons)
  }
  // A frente de pedra, a empena e as duas águas do telhado.
  const frente: XY[] = [
    [x0 - abre, sul.y],
    [x1 + abre, sul.y],
    [x1, sul.y - alto],
    [x, sul.y - cume],
    [x0, sul.y - alto],
  ]
  forma(frente, tons.pedra)
  for (let f = 1; f < 4; f++) {
    const sobra = abre * (1 - f / 4)
    linha(g, [x0 - sobra, sul.y - (alto * f) / 4], [x1 + sobra, sul.y - (alto * f) / 4], tons.fiada, 1)
  }
  for (const [beira, cor, sombra] of [
    [x0 - 4, telha, 'rgba(255,248,224,.14)'],
    [x1 + 4, telha, 'rgba(20,14,8,.28)'],
  ] as const) {
    const agua: XY[] = [
      [beira, norte.y - alto],
      [x, norte.y - cume],
      [x, sul.y - cume + 2],
      [beira, sul.y - alto + 3],
    ]
    forma(agua, cor)
    poligono(g, agua, sombra)
    for (let k = 1; k < 5; k++) linha(g, meio(agua[0]!, agua[3]!, k / 5), meio(agua[1]!, agua[2]!, k / 5), 'rgba(30,20,12,.4)', 1)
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

/** O portão coberto num pano deitado: casa de pedra com a porta de madeira em arco e o telhado por cima. */
export function casaDeFrente(g: Ctx, a: Ponto, b: Ponto, telha: string, visao: VisaoDaCidade) {
  const tons = tonsDa(visao)
  const { cos } = angulos(visao)
  const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)]
  const x = (x0 + x1) / 2
  const chao = (a.y + b.y) / 2 + PE_DA_TORRE
  const meiaL = (x1 - x0) / 2
  const [alto, cume, fundo] = [46 * cos, 46 * cos + meiaL * 0.4, 22]
  g.save()
  g.lineJoin = 'round'
  const forma = (p: XY[], cor: string) => {
    poligono(g, p, cor)
    p.forEach((q, i) => linha(g, q, p[(i + 1) % p.length]!, tons.tinta, 1.4))
  }
  forma(
    [
      [x0, chao],
      [x1, chao],
      [x1, chao - alto],
      [x, chao - cume],
      [x0, chao - alto],
    ],
    tons.pedra,
  )
  for (let f = 1; f < 4; f++) linha(g, [x0, chao - (alto * f) / 4], [x1, chao - (alto * f) / 4], tons.fiada, 1)
  portaDeMadeira(g, (t, v) => [x + t, chao - v], meiaL - 9, alto, tons)
  for (const [beira, cor, sombra] of [
    [x0 - 4, telha, 'rgba(255,248,224,.14)'],
    [x1 + 4, telha, 'rgba(20,14,8,.28)'],
  ] as const) {
    const agua: XY[] = [
      [beira, chao - alto - fundo],
      [x, chao - cume - fundo],
      [x, chao - cume],
      [beira, chao - alto + 2],
    ]
    forma(agua, cor)
    poligono(g, agua, sombra)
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
  const anda = raio * 0.9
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
  for (const [p, cor] of [
    [arco(7.5, 16), tons.topo],
    [arco(5, 13.5), '#1c130b'],
  ] as const) {
    poligono(g, [...p], cor)
    p.forEach((q, i) => linha(g, q, p[(i + 1) % p.length]!, tons.tinta, 1.1))
  }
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
