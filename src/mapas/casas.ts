/**
 * Os lugares do mapa de região, desenhados casa a casa: à mão (pergaminho), pintados com fachada ou vistos de
 * cima. O sorteio parte da posição do lugar, então cada povoado é único e sai sempre igual.
 */
import { coresDe, ehMao, ehDeCima, type Visao } from './visao'
import { CONSTRUCOES, TELHADOS, PAREDES, PAREDE_DE_PEDRA, VAO_DO_PORTAO, hexDaPeca, porteDaPeca, raioDaPeca, type Peca, vezesDa } from './cidade'
import { muralhaEmPe } from './muralhaEmPe'
import { plantar, type Planta } from './natureza'
import type { TipoDeLugar } from './regiao'

/** `mao` é o traço do pergaminho; as outras duas o mestre escolhe nos demais estilos. */
export type { Visao }
export type TipoDesenhado = Exclude<TipoDeLugar, 'nome'>

/** O lado que cada lugar ocupa no mapa, em unidades do desenho. */
export const LADOS: Record<TipoDesenhado, number> = { cidade: 270, vila: 170, aldeia: 180, palafitas: 150, forte: 180, ruina: 160, navio: 90 }

type Ctx = CanvasRenderingContext2D
type XY = [number, number]
type XYZ = [number, number, number]

const TINTA = '#3b2a1a'

const PALETAS = {
  mao: {
    telha: ['#b97a58', '#a8694c', '#8d8a7c', '#c2a466', '#9d7b58'],
    ardosia: '#8d8a7c',
    palha: '#c2a466',
    parede: ['#efe1bd', '#e6d2a8', '#f2e8cc', '#d9c6a0'],
    pedra: '#cbbb96',
    madeira: '#8b6842',
    viga: TINTA,
    janela: '#5a4630',
    agua: '#a9bcae',
  },
  pintado: {
    telha: ['#b4503a', '#9c3f37', '#56708a', '#c59a48', '#7a5a86', '#6f7f4a', '#a8643a'],
    ardosia: '#66707c',
    palha: '#c59a48',
    parede: ['#efdcb4', '#e8c995', '#f3ead2', '#d9b99a', '#cdd0b8', '#e2a98a'],
    pedra: '#a39c8e',
    madeira: '#7a5332',
    viga: '#4a2f1e',
    janela: '#ffd27a',
    agua: '#4f8a97',
  },
  cima: {
    telha: ['#b5553b', '#9d4534', '#c27a45', '#5f6f82', '#c9a35a', '#86604a', '#74804c'],
    ardosia: '#6c7480',
    palha: '#c9a35a',
    parede: ['#efdcb4', '#e8c995'],
    pedra: '#a9a294',
    madeira: '#85603c',
    viga: '#4a2f1e',
    janela: '#333333',
    agua: '#46798a',
  },
}

function mistura(a: string, b: string, t: number) {
  const n = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16)
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(n(a, i) + (n(b, i) - n(a, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

interface Casa {
  x: number
  /** Posição na tela, a partir do meio do povoado. */
  y: number
  l?: number
  d?: number
  h?: number
  rot?: number
  telha?: string
  parede?: string
  pedra?: boolean
  /** Parede toda de tábuas em pé, sem alicerce de pedra nem mato no pé: a casa das palafitas. */
  tabuas?: boolean
  /** Telhado de palha, em feixes que descem da cumeeira, no lugar das fiadas de telha. */
  colmo?: boolean
  chamine?: boolean
  /** É o anexo de outra casa. */
  anexo?: boolean
  /** Altura do chão, para as palafitas. */
  z?: number
  /** Sem anexo nem água-furtada. */
  lisa?: boolean
  /** Com ou sem anexo; sem isso, o sorteio decide. */
  puxado?: boolean
  /** A sombra já foi desenhada antes, por quem chamou. */
  semSombra?: boolean
  /** A parede da porta (0 fundo, 1 empena direita, 2 frente, 3 empena esquerda); -1, nenhuma. */
  portaNa?: number
  /** Nome deste corpo, quando a construção tem mais de um: vai junto das janelas anotadas. */
  parte?: string
}

/** Quanto o giro clareia ou escurece uma face: pouco, para a peça não parecer de outra cor. */
const LUZ_DO_GIRO = 0.16

/** Desenha um povoado ou uma peça com o meio em (0, 0). No mapa de região, em unidades próprias (o dobro das do mapa). */
/** Quatro janelas em volta, na altura `f`: para paredes baixas, em que o beiral cobriria as altas. */
const emVolta = (f: number): [number, number][] => [0.62, -0.62, Math.PI + 0.62, Math.PI - 0.62].map((a) => [Math.PI / 2 + a, f])

/** Recebe cada parte sorteada (chaminé, anexo, janela…): o teste compara entre os modos e os giros. */
export type Anota = (parte: string, ...valores: (number | string)[]) => void

/** A vista escura passa uma textura por cima de cada água do telhado, já recortada nela. */
export type Veu = (g: Ctx, pts: XY[], a: XY, b: XY) => void
const veu: { telhado?: Veu } = {}

export function pincel(g: Ctx, visao: Visao, semente: number, cores: keyof typeof PALETAS = coresDe(visao), anota: Anota = () => {}) {
  let estado = semente % 2147483646 || 1
  const rnd = () => (estado = (estado * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 4; i++) rnd()
  const R = (a: number, b: number) => a + rnd() * (b - a)
  const um = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)]!
  const cor = PALETAS[cores]
  const mao = ehMao(visao)
  const cima = ehDeCima(visao)
  const elev = ((cima ? 90 : mao ? 33 : 37) * Math.PI) / 180
  const sen = Math.sin(elev)
  const cos = cima ? 0 : Math.cos(elev)
  const P = ([x, y, z]: XYZ): XY => [x, y * sen - z * cos]
  const tom = (c: string, luz: number) =>
    luz > 0 ? mistura(c, '#fff4d8', Math.min(1, luz)) : mistura(c, mao ? '#6b4c2c' : '#1c1a30', Math.min(1, -luz))

  const caminho = (p: XY[]) => {
    g.beginPath()
    p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
    g.closePath()
  }
  const poli = (p: XY[], fundo: string | null, risco?: string, largura = 1.2) => {
    caminho(p)
    if (fundo) {
      g.fillStyle = fundo
      g.fill()
    }
    if (risco) {
      g.strokeStyle = risco
      g.lineWidth = largura
      g.stroke()
    }
  }
  const linha = (a: XY, b: XY, c: string, largura: number) => {
    g.strokeStyle = c
    g.lineWidth = largura
    g.beginPath()
    g.moveTo(a[0], a[1])
    g.lineTo(b[0], b[1])
    g.stroke()
  }
  const entre = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const elipse = (x: number, y: number, rx: number, ry: number, fundo: string, risco?: string) => {
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, 7)
    g.fillStyle = fundo
    g.fill()
    if (risco) {
      g.strokeStyle = risco
      g.lineWidth = 1.2
      g.stroke()
    }
  }
  // O tremido da pena tem sorteio próprio: só o "À mão" o usa, e não pode mudar janela nem enfeite.
  let pena = estado
  const treme = (d: number) => ((pena = (pena * 16807) % 2147483647) / 2147483647) * 2 * d - d
  /** Traço de pena, levemente tremido. */
  const traco = (a: XY, b: XY, largura = 1.2, c = TINTA) => {
    const m = entre(a, b, 0.5)
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.025
    g.strokeStyle = c
    g.lineWidth = largura
    g.beginPath()
    g.moveTo(a[0], a[1])
    g.quadraticCurveTo(m[0] + treme(d), m[1] + treme(d), b[0], b[1])
    g.stroke()
  }
  const contorno = (p: XY[], largura = 1.5) => p.forEach((a, i) => traco(a, p[(i + 1) % p.length]!, largura))
  const hachura = (p: XY[], passo = 4, alfa = 0.55) => {
    const xs = p.map((q) => q[0])
    const ys = p.map((q) => q[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    g.save()
    caminho(p)
    g.clip()
    for (let x = x0 - (y1 - y0); x < x1; x += passo) linha([x, y1], [x + (y1 - y0), y0], `rgba(70,46,24,${alfa})`, 0.8)
    g.restore()
  }

  /** Moitas e torrões ao longo de um pé de parede. Sorteio próprio, para não mudar o resto do desenho. */
  const moitas = (a: XY, b: XY, porta = 0) => {
    const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6))
    for (let k = 0; k <= n; k++) {
      const v = Math.abs(Math.sin((a[0] + k) * 12.9898 + a[1] * 4.13) * 43758.5453) % 1
      const [x, y] = entre(a, b, k / n)
      // Nada na frente da porta: `porta` é a meia largura livre, no meio da parede.
      if (porta && Math.hypot(x - (a[0] + b[0]) / 2, y - (a[1] + b[1]) / 2) < porta) continue
      elipse(x, y + 0.5 + v * 2, 1.8 + v * 3, 1 + v * 1.4, ['#77803f', '#8d7b4c', '#5f6e30', '#9a8658'][Math.floor(v * 4)]!)
      if (v > 0.55) linha([x - 1.5, y - 3 - v * 2], [x, y + 1], '#64732f', 1)
    }
  }

  /** Fecho convexo, para a sombra. */
  const fecho = (p: XY[]) => {
    p.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const gira = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    const metade = (lista: XY[]) => {
      const h: XY[] = []
      for (const q of lista) {
        while (h.length > 1 && gira(h[h.length - 2]!, h[h.length - 1]!, q) <= 0) h.pop()
        h.push(q)
      }
      return h.slice(0, -1)
    }
    return [...metade(p), ...metade([...p].reverse())]
  }
  const sombra = (base: XYZ[], alto: number, z = 0) => {
    const pts = [...base, ...base.map(([x, y]): XYZ => [x + alto * 0.85, y + alto * (cima ? 0.55 : 0.15), 0])].map(([x, y]): XY => [
      x,
      y * sen - z * cos,
    ])
    const casco = fecho(pts)
    poli(casco, mao ? 'rgba(90,64,32,.16)' : 'rgba(16,20,30,.32)')
    if (mao) hachura(casco, 5, 0.3)
  }

  function predio(o: Casa) {
    const l = o.l ?? R(62, 84)
    const d = o.d ?? R(46, 58)
    const h = o.h ?? R(30, 42)
    const rot = o.rot ?? R(-0.55, 0.55)
    // Girando, a luz muda só um tanto: mais que isso e a casa parece ter trocado de cor.
    const [c, s] = [Math.cos(rot), Math.sin(rot)]
    const z0 = o.z ?? 0
    const [x, y] = [o.x, o.y / sen]
    const T = (u: number, v: number, z: number): XYZ => [x + u * c - v * s, y + u * s + v * c, z + z0]
    const pj = (q: XYZ) => P(q)
    const telha = o.telha ?? um(cor.telha)
    const parede = o.parede ?? um(cor.parede)
    const r = d * R(0.36, 0.56)
    const beiral = 3.5
    const caida = R(0.04, 0.16) * r * (cima ? 0 : 1)
    // Cada parte sorteia da sua própria semente: girar muda o que aparece, mas não as cores nem os enfeites.
    const base = estado
    const semear = (parte: number) => {
      estado = (base + parte * 104729) % 2147483646 || 1
      rnd()
      rnd()
    }
    semear(1)
    if (!o.semSombra) sombra([T(-l / 2, -d / 2, 0), T(l / 2, -d / 2, 0), T(l / 2, d / 2, 0), T(-l / 2, d / 2, 0)], (h + r * 0.6) * 0.7, z0)
    // O anexo encosta na parede da frente e fica abaixo do beiral: assim não atravessa o telhado.
    const anexo = (o.puxado ?? (!o.lisa && rnd() < 0.45)) ? planoDoAnexo() : null
    function planoDoAnexo() {
      const u = (rnd() < 0.5 ? -1 : 1) * l * 0.26
      const compr = d * 0.44
      const largura = l * 0.36
      const v = d / 2 + compr / 2 - 1
      const alto = h * 0.52
      anota('anexo', u, v)
      const [ax, ay] = [x + u * c - v * s, y + u * s + v * c]
      const canto = (a: number, b: number): XYZ => [ax - a * s + b * c, ay + a * c + b * s, z0]
      sombra(
        [canto(-compr / 2, -largura / 2), canto(compr / 2, -largura / 2), canto(compr / 2, largura / 2), canto(-compr / 2, largura / 2)],
        alto * 0.8,
        z0,
      )
      return { x: ax, y: ay * sen, l: compr, d: largura, h: alto }
    }

    const faces: { ordem: number; p: number; desenhar: () => void }[] = []
    const lados: { n: XY; a: XY; b: XY; empena: boolean }[] = [
      { n: [0, -1], a: [-l / 2, -d / 2], b: [l / 2, -d / 2], empena: false },
      { n: [1, 0], a: [l / 2, -d / 2], b: [l / 2, d / 2], empena: true },
      { n: [0, 1], a: [l / 2, d / 2], b: [-l / 2, d / 2], empena: false },
      { n: [-1, 0], a: [-l / 2, d / 2], b: [-l / 2, -d / 2], empena: true },
    ]
    if (!cima)
      for (const [i, f] of lados.entries()) {
        const ny = f.n[0] * s + f.n[1] * c
        const nx = f.n[0] * c - f.n[1] * s
        if (ny < 0.05) continue // de costas
        const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1])
        const W = (t: number, z: number) => pj(T(f.a[0] + (f.b[0] - f.a[0]) * t, f.a[1] + (f.b[1] - f.a[1]) * t, z))
        const desenhar = () => {
          semear(2 + i)
          const luz = -nx * LUZ_DO_GIRO - 0.06
          const q = [W(0, 0), W(1, 0), W(1, h), ...(f.empena ? [W(0.5, h + r - 1)] : []), W(0, h)]
          poli(q, tom(parede, luz))
          if (!mao) {
            const gd = g.createLinearGradient(0, W(0.5, h)[1], 0, W(0.5, 0)[1])
            gd.addColorStop(0, 'rgba(30,20,40,.32)')
            gd.addColorStop(0.35, 'rgba(30,20,40,0)')
            gd.addColorStop(1, 'rgba(40,30,20,.18)')
            caminho(q)
            g.fillStyle = gd
            g.fill()
          }
          poli([W(0, 0), W(1, 0), W(1, h * 0.2), W(0, h * 0.2)], o.tabuas ? tom(parede, luz - 0.3) : tom(cor.pedra, luz))
          if (o.tabuas) {
            const fresta = (a: XY, b: XY) => (mao ? traco(a, b, 0.6) : linha(a, b, 'rgba(36,20,8,.5)', 1))
            const n = Math.max(2, Math.round(L / 6))
            for (let k = 1; k < n; k++) fresta(W(k / n, h * 0.2), W(k / n, f.empena ? h + r * (1 - Math.abs((2 * k) / n - 1)) - 1 : h))
            // Os esteios dos cantos e a travessa de cima.
            const viga = (a: XY, b: XY) => (mao ? traco(a, b, 2) : linha(a, b, tom(cor.viga, luz * 0.5), 2.4))
            viga(W(0, 0), W(0, h))
            viga(W(1, 0), W(1, h))
            viga(W(0, h - 1), W(1, h - 1))
          } else if (o.pedra) {
            for (let k = 0; k < (L * h) / 80; k++) {
              const t = R(0, 0.9)
              const z = R(h * 0.2, h * 0.85)
              const larg = R(0.04, 0.1)
              const bloco = [W(t, z), W(t + larg, z), W(t + larg, z + 3.5), W(t, z + 3.5)]
              const claro = R(-0.3, 0.25)
              if (mao) traco(bloco[0]!, bloco[1]!, 0.7)
              else poli(bloco, tom(cor.pedra, claro))
            }
          } else {
            const viga = (a: XY, b: XY, largura = 2.2) => (mao ? traco(a, b, largura * 0.8) : linha(a, b, tom(cor.viga, luz * 0.5), largura))
            const n = Math.max(1, Math.round(L / 20))
            for (let k = 0; k <= n; k++) viga(W(k / n, h * 0.2), W(k / n, h))
            viga(W(0, h * 0.62), W(1, h * 0.62), 1.8)
            viga(W(0, h - 1), W(1, h - 1), 2.6)
            for (let k = 0; k < n; k++) if (rnd() < 0.45) viga(W(k / n, rnd() < 0.5 ? h * 0.2 : h * 0.62), W((k + 1) / n, h * 0.62), 1.5)
            if (f.empena) viga(W(0.5, h), W(0.5, h + r * 0.9), 1.8)
          }
          const janela = (t: number, z: number, w: number, alt: number) => {
            anota(`janela${o.parte ?? ''} ${i}${o.anexo ? ' do anexo' : ''}`, t, z)
            const j = [W(t - w / 2, z), W(t + w / 2, z), W(t + w / 2, z + alt), W(t - w / 2, z + alt)]
            // Casa de tábuas não tem vidro nem caixilho: um vão escuro e duas folhas de madeira abertas.
            if (o.tabuas) {
              poli(j, mao ? '#5a4128' : '#241a14')
              for (const lado of [-1, 1]) {
                const de = t + lado * (w / 2)
                const ate = t + lado * w
                const folha = [W(de, z), W(ate, z), W(ate, z + alt), W(de, z + alt)]
                poli(folha, tom(parede, luz - 0.22), TINTA, 0.9)
                linha(W(de, z + alt / 2), W(ate, z + alt / 2), 'rgba(36,20,8,.6)', 0.9)
              }
              return
            }
            const acesa = rnd() < 0.6
            poli(j, mao ? cor.janela : acesa ? cor.janela : '#2b2a3a')
            const caixilho = mao ? '#efe1bd' : cor.viga
            linha(W(t, z), W(t, z + alt), caixilho, 1)
            linha(W(t - w / 2, z + alt / 2), W(t + w / 2, z + alt / 2), caixilho, 1)
            if (mao) contorno(j, 1.3)
            else poli(j, null, cor.viga, 1.5)
            if (rnd() < 0.35) {
              const folha = um(['#8a3d32', '#44684a', '#3f5a7a', '#7a5a2e'])
              for (const lado of [-1, 1]) {
                const t0 = t + lado * (w / 2 + w * 0.28)
                const v = [W(t0 - w * 0.24, z), W(t0 + w * 0.24, z), W(t0 + w * 0.24, z + alt), W(t0 - w * 0.24, z + alt)]
                poli(v, mao ? mistura(folha, '#e3d0a6', 0.45) : folha)
                if (mao) contorno(v, 0.9)
              }
            }
            if (rnd() < 0.4) {
              poli([W(t - w * 0.6, z - 2.5), W(t + w * 0.6, z - 2.5), W(t + w * 0.6, z), W(t - w * 0.6, z)], cor.madeira)
              for (let k = 0; k < 7; k++) {
                const q2 = W(t + R(-w / 2, w / 2), z + R(0, 2.5))
                elipse(q2[0], q2[1], 1.5, 1.5, um(mao ? ['#a0503c', '#6f7a3f'] : ['#e4574c', '#f2b640', '#5f8f3a', '#d86aa0']))
              }
            }
          }
          // Uma porta só, na frente: a parede do fundo fica com janelas.
          const porta = i === (o.portaNa ?? 2) && !o.anexo
          const wj = Math.min(0.34, 9 / L)
          const aj = h * 0.24
          for (const [andar, z] of (h > 40 ? [h * 0.3, h * 0.68] : [h * 0.36]).entries()) {
            const n = Math.max(1, Math.floor(L / 22))
            // A empena com porta é estreita: fica sem janela embaixo.
            for (let k = 0; k < (porta && o.tabuas && n < 2 ? 0 : n); k++) {
              const t = (k + 0.5) / n + R(-0.04, 0.04)
              if (porta && andar === 0 && Math.abs(t - 0.5) < 0.22 && !o.tabuas) continue
              // Na casa de tábuas as duas janelas vão para os cantos, longe da porta.
              janela(porta && o.tabuas ? 0.17 + (0.66 * k) / Math.max(1, n - 1) : t, z, wj, andar ? aj * 0.8 : aj)
            }
          }
          if (f.empena && r > 18 && rnd() < 0.75) janela(0.5, h + r * 0.2, wj * 0.75, r * 0.24)
          if (porta && o.tabuas) {
            // Porta quadrada e mal acabada: tábuas de alturas diferentes, meio tortas, e uma travessa atravessada.
            const alt = Math.min(h * 0.72, 19)
            const meia = Math.min(6.5 / L, 0.16)
            const larg = (meia * 2) / 4
            poli([W(0.5 - meia, 0), W(0.5 + meia, 0), W(0.5 + meia, alt * 0.92), W(0.5 - meia, alt * 0.92)], '#1f150e')
            for (let k = 0; k < 4; k++) {
              const t = 0.5 - meia + k * larg
              const topo = alt * R(0.88, 1.08)
              const torto = larg * R(-0.12, 0.12)
              const tabua = [
                W(t + larg * 0.08, R(0, 1.2)),
                W(t + larg * 0.92, R(0, 1.2)),
                W(t + larg * 0.94 + torto, topo + R(-1, 1)),
                W(t + larg * 0.06 + torto, topo + R(-1, 1)),
              ]
              poli(tabua, tom(parede, luz - R(0.3, 0.55)), TINTA, 0.8)
            }
            const travessa = tom(parede, luz - 0.05)
            linha(W(0.5 - meia * 0.9, alt * 0.22), W(0.5 + meia * 0.92, alt * 0.27), travessa, 1.6)
            linha(W(0.5 - meia * 0.92, alt * 0.66), W(0.5 + meia * 0.9, alt * 0.75), travessa, 1.6)
          } else if (porta && (!f.empena || o.portaNa !== undefined)) {
            const alt = Math.min(h * 0.6, 19)
            const meia = Math.min(0.15 * L, 5)
            const pintura = um(['#6e452a', '#8a3d32', '#3f5a5a', '#5a4a2e'])
            const [tu, tv] = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L]
            const [mu, mv] = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2]
            vao((a, n, z) => pj(T(mu + tu * a + f.n[0] * n, mv + tv * a + f.n[1] * n, z)), tu * s + tv * c, meia, alt, {
              moldura: 2.2,
              avanco: 2.5,
              folha: mao ? '#8b6842' : pintura,
            })
          }
          if (mao) {
            contorno(q, 1.7)
            if (nx > 0.2) hachura(q, 3.6, 0.42)
          } else poli(q, null, 'rgba(40,24,14,.55)', 1)
        }
        faces.push({ ordem: 1, p: ny, desenhar })
      }

    // Telhado de duas águas, com a cumeeira um pouco caída.
    const N = 8
    for (const lado of [-1, 1]) {
      const beira: XYZ[] = []
      const cume: XYZ[] = []
      for (let i = 0; i <= N; i++) {
        const t = i / N
        const u = -l / 2 - 3 + t * (l + 6)
        const afunda = Math.sin(t * Math.PI) * caida
        beira.push(T(u, lado * (d / 2 + beiral), h - ((beiral * r) / (d / 2)) * 0.55 - afunda * 0.35))
        cume.push(T(u, 0, h + r - afunda))
      }
      const len = Math.hypot(r, d / 2)
      const nx = -lado * (r / len) * s
      const ny = lado * (r / len) * c
      const luz = 0.04 + ny * 0.08 - nx * LUZ_DO_GIRO
      const pts = [...beira.map(pj), ...cume.map(pj).reverse()]
      const desenhar = () => {
        semear(7 + lado)
        poli(pts, tom(telha, luz))
        const fiadas = Math.max(4, Math.round(Math.hypot(d / 2 + beiral, r) / 5.2))
        g.save()
        caminho(pts)
        g.clip()
        if (o.colmo) palha(beira.map(pj), cume.map(pj))
        for (let j = 0; j < (o.colmo ? 0 : fiadas); j++) {
          const nivel = (t: number) => beira.map((q, i) => pj([0, 1, 2].map((k) => q[k]! + (cume[i]![k]! - q[k]!) * t) as XYZ))
          const fiada = nivel(j / fiadas)
          const acima = nivel((j + 1) / fiadas)
          // Pelo comprimento da casa, e não pelo que se vê: as telhas são as mesmas em qualquer giro.
          const n = Math.max(3, Math.round((l + 6) / (cima ? 5 : 6.5)))
          const em = (lista: XY[], u: number) => {
            const i = Math.min(N - 1, Math.floor(u * N))
            return entre(lista[i]!, lista[i + 1]!, u * N - i)
          }
          for (let k = 0; k <= n; k++) {
            const meio = (j % 2) * 0.5
            const u0 = Math.max(0, Math.min(1, (k - meio) / n))
            const u1 = Math.max(0, Math.min(1, (k + 1 - meio) / n))
            if (u1 <= u0) continue
            const a = em(fiada, u0)
            const b = em(fiada, u1)
            if (mao) {
              const m = em(fiada, (u0 + u1) / 2)
              g.strokeStyle = 'rgba(59,42,26,.7)'
              g.lineWidth = 0.8
              g.beginPath()
              g.moveTo(a[0], a[1])
              g.quadraticCurveTo(2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2 + 2.6, b[0], b[1])
              g.stroke()
              if (rnd() < 0.1) traco(m, entre(m, em(acima, (u0 + u1) / 2), 0.8), 0.7)
            } else {
              poli([a, b, em(acima, u1), em(acima, u0)], `rgba(${rnd() < 0.5 ? '255,226,180' : '30,12,24'},${R(0.02, 0.17)})`)
              linha(a, b, 'rgba(40,18,14,.4)', 1)
              linha(a, em(acima, u0), 'rgba(40,18,14,.22)', 0.8)
            }
          }
        }
        veu.telhado?.(g, pts, pj(beira[0]!), pj(beira[N]!))
        g.restore()
        if (mao) {
          contorno([pts[0]!, ...pts.slice(1, N + 1), ...pts.slice(N + 1)], 1.8)
          if (luz < -0.02) hachura(pts, 4, 0.4)
        } else poli(pts, null, 'rgba(30,14,10,.8)', 1.3)
        const cm = cume.map(pj)
        for (let i = 0; i < N; i++) {
          if (mao) traco(cm[i]!, cm[i + 1]!, 2.6)
          else linha(cm[i]!, cm[i + 1]!, tom(telha, -0.4), 3.4)
        }
      }
      faces.push({ ordem: lado * c > 0 ? 2 : 0, p: ny, desenhar })
    }
    /** Os feixes de palha de uma água: fios compridos da cumeeira à beira, em três camadas. */
    function palha(beira: XY[], cume: XY[]) {
      const em = (lista: XY[], u: number) => {
        const i = Math.min(N - 1, Math.floor(u * N))
        return entre(lista[i]!, lista[i + 1]!, u * N - i)
      }
      // Pelo comprimento da casa, e não pelo que se vê: os fios são os mesmos em qualquer giro.
      const n = Math.round((l + 6) / 1.6)
      for (const [de, ate] of [
        [0.6, 1],
        [0.28, 0.72],
        [-0.08, 0.4],
      ] as const)
        for (let k = 0; k <= n; k++) {
          const u = Math.max(0, Math.min(1, (k + R(-0.5, 0.5)) / n))
          const v = Math.max(0, Math.min(1, u + R(-0.012, 0.012)))
          const [baixo, alto] = [de + R(-0.07, 0.07), ate + R(-0.07, 0.07)]
          const a = entre(em(beira, u), em(cume, u), baixo)
          const b = entre(em(beira, v), em(cume, v), alto)
          const claro = rnd() < 0.5
          if (mao) linha(a, b, 'rgba(59,42,26,.45)', 0.6)
          else linha(a, b, claro ? `rgba(255,232,170,${R(0.2, 0.55)})` : `rgba(80,50,14,${R(0.2, 0.55)})`, R(0.7, 1.2))
        }
      // As amarras de vara que prendem a palha.
      for (const t of [0.36, 0.7])
        for (let i = 0; i < N; i++) linha(entre(beira[i]!, cume[i]!, t), entre(beira[i + 1]!, cume[i + 1]!, t), 'rgba(84,52,22,.6)', 1.2)
    }

    // O anexo, a chaminé e a água-furtada moram num lado da casa: virados para trás, o que está na frente cobre.
    function porAnexo() {
      semear(12)
      if (anexo)
        predio({
          ...anexo,
          rot: rot + Math.PI / 2,
          telha,
          parede,
          pedra: o.pedra,
          z: z0,
          chamine: false,
          lisa: true,
          puxado: false,
          semSombra: true,
          anexo: true,
        })
    }
    // Na vista de cima o beiral da casa cobre a emenda; de frente, o anexo fica por cima da parede.
    const anexoNaFrente = !cima && c > 0.15
    if (!anexoNaFrente) porAnexo()
    semear(10)
    const lugar = { u: l * um([-0.28, 0.3]), v: d * 0.16 * um([-1, 1]), fuma: rnd() < 0.55 }
    let fumo: XY | null = null
    if (o.chamine !== false && !cima) faces.push({ ordem: lugar.v * c < -0.01 ? 1.5 : 3, p: 0, desenhar: chamine })
    if (!o.lisa && !cima) faces.push({ ordem: c > 0.15 ? 3 : 1.5, p: 0, desenhar: agua })
    faces.sort((a, b) => a.ordem - b.ordem || a.p - b.p).forEach((f) => f.desenhar())
    if (cima) {
      if (o.chamine !== false) chamine()
      if (!o.lisa) agua()
    }

    // Capim e terra no pé das paredes que dão para quem olha: a casa nasce do chão.
    semear(14)
    if (!mao && !cima && !o.tabuas)
      for (const [i, f] of lados.entries()) {
        if (f.n[0] * s + f.n[1] * c < 0.05) continue
        const a = pj(T(f.a[0], f.a[1], 0))
        const b = pj(T(f.b[0], f.b[1], 0))
        const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1])
        const temPorta = i === (o.portaNa ?? 2) && !o.anexo && (!f.empena || o.portaNa !== undefined)
        // A folga segue o encurtamento da parede na tela.
        const folga = temPorta ? (Math.min(0.15 * L, 5) + 9) * (Math.hypot(b[0] - a[0], b[1] - a[1]) / L) : 0
        moitas(a, b, folga)
      }
    if (anexoNaFrente) porAnexo()
    semear(15)
    // Nem toda lareira está acesa: solta fumaça uma casa em cada quatro.
    if (fumo && semente % 4 === 0) fumaca(fumo)
    semear(13)

    function chamine() {
      const { u, v } = lugar
      anota('chaminé', u, v)
      const afunda = Math.sin(((u + l / 2 + 3) / (l + 6)) * Math.PI) * caida
      const beira = h - ((beiral * r) / (d / 2)) * 0.55 - afunda * 0.35
      const telhado = (dv: number) => beira + (h + r - afunda - beira) * (1 - Math.abs(v + dv) / (d / 2 + beiral))
      const topo = telhado(0) + r * 0.35 + 13
      const q = (du: number, dv: number, z: number) => pj(T(u + du, v + dv, z))
      const [a, b] = [4.5, 4]
      if (!cima) {
        const paredes: { n: XY; de: XY; ate: XY }[] = [
          { n: [0, -1], de: [-a, -b], ate: [a, -b] },
          { n: [1, 0], de: [a, -b], ate: [a, b] },
          { n: [0, 1], de: [a, b], ate: [-a, b] },
          { n: [-1, 0], de: [-a, b], ate: [-a, -b] },
        ]
        for (const { n, de, ate } of paredes) {
          if (n[0] * s + n[1] * c <= 0.01) continue
          const face = [q(de[0], de[1], telhado(de[1])), q(ate[0], ate[1], telhado(ate[1])), q(ate[0], ate[1], topo), q(de[0], de[1], topo)]
          poli(face, tom(cor.pedra, -(n[0] * c - n[1] * s) * LUZ_DO_GIRO), TINTA, 1)
        }
      }
      // O capelo, um pouco mais largo, e a boca escura.
      poli(
        [q(-a - 1.5, -b - 1.5, topo), q(a + 1.5, -b - 1.5, topo), q(a + 1.5, b + 1.5, topo), q(-a - 1.5, b + 1.5, topo)],
        tom(cor.pedra, 0.14),
        TINTA,
        1.2,
      )
      poli([q(-2.5, -2, topo), q(2.5, -2, topo), q(2.5, 2, topo), q(-2.5, 2, topo)], '#231a14')
      if (lugar.fuma) fumo = q(0, 0, topo + 3)
    }

    // Água-furtada: a janelinha que sai do telhado.
    function agua() {
      semear(11)
      if (rnd() >= 0.6) return
      let u = R(-0.22, 0.22) * l
      // Longe da chaminé, para uma não entrar na outra.
      if (Math.abs(u - lugar.u) < 18) u = -Math.sign(lugar.u) * R(0.08, 0.22) * l
      const v = d * 0.27
      anota('água-furtada', u, v)
      /** A altura da água do telhado a `b` da janela. */
      const telhado = (b: number) => h + r * (1 - (v + b) / (d / 2))
      const z = telhado(0) - 2
      const q = (a: number, b: number, zz: number) => pj(T(u + a, v + b, zz))
      if (!cima) {
        // As ilhargas assentam na inclinação do telhado.
        for (const lado of [-1, 1])
          if (lado * s > 0.05)
            poli([q(lado * 7, -6, telhado(-6)), q(lado * 7, 6, telhado(6)), q(lado * 7, 6, z + 6)], tom(parede, -lado * c * LUZ_DO_GIRO), TINTA, 1.1)
        if (c > 0.05) {
          const frente = [q(-7, 6, telhado(6)), q(7, 6, telhado(6)), q(7, 6, z + 6), q(0, 6, z + 11), q(-7, 6, z + 6)]
          poli(frente, mao ? '#efe1bd' : parede, TINTA, 1.2)
          poli([q(-3, 6, z - 1), q(3, 6, z - 1), q(3, 6, z + 5), q(-3, 6, z + 5)], cor.janela, TINTA, 1)
        }
      }
      for (const lado of s >= 0 ? [-1, 1] : [1, -1]) {
        const agua = [q(lado * 9.5, 8, z + 5), q(0, 8, z + 12), q(0, -8, z + 12), q(lado * 9.5, -8, z + 5)]
        poli(agua, tom(telha, lado < 0 ? 0.14 : -0.14), TINTA, 1.2)
        for (const k of [1 / 3, 2 / 3]) linha(entre(agua[0]!, agua[1]!, k), entre(agua[3]!, agua[2]!, k), 'rgba(40,18,14,.4)', 0.9)
      }
    }
  }

  function fumaca([x, y]: XY) {
    let [px, py] = [x, y]
    for (let i = 0; i < 5; i++) {
      px += R(2, 8)
      py -= R(5, 10)
      const q = 4 + i * 2
      if (mao) {
        g.strokeStyle = `rgba(59,42,26,${0.6 - i * 0.09})`
        g.lineWidth = 1.1
        g.beginPath()
        g.arc(px, py, q, R(2, 3), R(5.6, 7))
        g.stroke()
      } else {
        const gd = g.createRadialGradient(px, py, 0, px, py, q * 1.5)
        gd.addColorStop(0, `rgba(240,236,228,${0.5 - i * 0.08})`)
        gd.addColorStop(1, 'rgba(240,236,228,0)')
        elipse(px, py, q * 1.5, q * 1.5, gd as unknown as string)
      }
    }
  }

  /** Janela em arco, funda na parede: moldura de pedra, vão escuro, caixilho e peitoril. `em` põe na face. */
  function janelaDePedra(em: (lado: number, dz: number) => XY, alto: number) {
    const arco = (l: number, baixo: number, topo: number): XY[] => [
      em(-l, baixo),
      em(l, baixo),
      em(l, topo * 0.66),
      em(l * 0.7, topo * 0.9),
      em(0, topo),
      em(-l * 0.7, topo * 0.9),
      em(-l, topo * 0.66),
    ]
    poli(arco(1.45, -2, alto + 3), tom(cor.pedra, 0.28), TINTA, 1)
    poli(arco(1, 0, alto), mao ? cor.janela : '#2c2030', TINTA, 0.9)
    if (!mao) poli(arco(0.6, 1, alto * 0.62), 'rgba(255,196,96,.75)')
    linha(em(0, 0), em(0, alto * 0.95), tom(cor.madeira, -0.35), 1)
    linha(em(-1, alto * 0.45), em(1, alto * 0.45), tom(cor.madeira, -0.35), 1)
    linha(em(-1.7, -2.5), em(1.7, -2.5), tom(cor.pedra, -0.35), 2.4)
  }

  /**
   * Um vão na parede, com profundidade: moldura de pedra que avança, o fundo recuado e o degrau.
   * `em(s, n, z)` é o ponto a `s` ao longo da parede, `n` para fora dela e `z` de altura; `ty` é quanto o
   * sentido de `s` aponta para quem olha.
   */
  function vao(
    em: (s: number, n: number, z: number) => XY,
    ty: number,
    meia: number,
    alto: number,
    op: { moldura: number; avanco: number; folha: string },
  ) {
    const { moldura: m, avanco, folha } = op
    const arco = (w: number, a: number): XY[] => [
      [-w, 0],
      [-w, a * 0.68],
      [-w * 0.62, a * 0.9],
      [0, a],
      [w * 0.62, a * 0.9],
      [w, a * 0.68],
      [w, 0],
    ]
    const fora = arco(meia + m, alto + m)
    const dentro = arco(meia, alto)
    const pedra = tom(cor.pedra, 0.04)
    // Os lados da moldura que se veem.
    for (let i = 0; i < fora.length - 1; i++) {
      const [a, za] = fora[i]!
      const [b, zb] = fora[i + 1]!
      const largo = Math.hypot(b - a, zb - za)
      const [ns, nz] = [-(zb - za) / largo, (b - a) / largo]
      if (ns * ty * cos + nz * sen <= 0.02) continue
      poli([em(a, 0, za), em(b, 0, zb), em(b, avanco, zb), em(a, avanco, za)], tom(pedra, nz * 0.2 - 0.14), TINTA, 1)
    }
    const frente = fora.map(([a, z]) => em(a, avanco, z))
    poli(frente, tom(pedra, 0.12), TINTA, 1.2)
    // As aduelas.
    for (let i = 1; i < fora.length - 1; i++)
      linha(em(fora[i]![0], avanco, fora[i]![1]), em(dentro[i]![0], avanco, dentro[i]![1]), 'rgba(40,30,20,.55)', 0.8)
    // Por dentro: as paredes do vão na sombra, o piso e o fundo recuado.
    const boca = dentro.map(([a, z]) => em(a, avanco, z))
    const fundo = -1.5
    g.save()
    caminho(boca)
    g.clip()
    poli(boca, tom(cor.pedra, -0.55))
    poli([em(-meia, fundo, 0), em(meia, fundo, 0), em(meia, avanco, 0), em(-meia, avanco, 0)], tom(cor.pedra, -0.25))
    poli(
      dentro.map(([a, z]) => em(a, fundo, z)),
      folha,
      TINTA,
      1.1,
    )
    for (const k of [-0.34, 0.34]) linha(em(meia * k, fundo, 0), em(meia * k, fundo, alto * 0.93), 'rgba(30,16,8,.55)', 0.8)
    const [px, py] = em(meia * 0.6, fundo, alto * 0.42)
    elipse(px, py, 1, 1, '#e0bb4c')
    g.restore()
    poli(boca, null, TINTA, 1.1)
    // O degrau.
    const [l, n0, n1, z] = [meia + m + 1.5, avanco, avanco + 3.5, 2.5]
    for (const lado of [-1, 1])
      if (lado * ty > 0.02) poli([em(lado * l, n0, 0), em(lado * l, n1, 0), em(lado * l, n1, z), em(lado * l, n0, z)], tom(pedra, -0.2), TINTA, 1)
    poli([em(-l, n1, 0), em(l, n1, 0), em(l, n1, z), em(-l, n1, z)], tom(pedra, -0.08), TINTA, 1)
    poli([em(-l, n0, z), em(l, n0, z), em(l, n1, z), em(-l, n1, z)], tom(pedra, 0.2), TINTA, 1)
  }

  function torre(
    x: number,
    ty: number,
    raio: number,
    h: number,
    telha: string | null,
    pontas = 10,
    pedra = cor.pedra,
    /** `janelas` é onde cada uma fica nas torres redondas: o ângulo (π/2 é a frente) e a altura, de 0 a 1. */
    op: {
      rot?: number
      chamine?: boolean
      semSombra?: boolean
      semBandeira?: boolean
      giro?: number
      porta?: boolean
      cupula?: string
      janelas?: [number, number][]
      cinta?: boolean
      /** A altura da parede vizinha: o soco e uma cimalha nessa altura continuam as linhas dela. */
      encosto?: number
    } = {},
  ) {
    const y = ty / sen
    const rot = op.rot ?? 0
    const ang = (i: number) => (i / pontas) * Math.PI * 2 + (op.giro ?? 0.3 + rot)
    const roda = (z: number, rr = raio): XY[] =>
      Array.from({ length: pontas }, (_, i) => P([x + rr * Math.cos(ang(i)), y + rr * Math.sin(ang(i)), z]))
    if (!op.semSombra)
      sombra(
        Array.from({ length: pontas }, (_, i): XYZ => [x + raio * Math.cos(ang(i)), y + raio * Math.sin(ang(i)), 0]),
        (h + raio) * 0.55,
      )
    const b = roda(0)
    const t = roda(h)
    const semente = estado
    if (!cima)
      for (let i = 0; i < pontas; i++) {
        const j = (i + 1) % pontas
        const a = ang(i + 0.5)
        if (Math.sin(a) < 0) continue
        const q = [b[i]!, b[j]!, t[j]!, t[i]!]
        poli(q, tom(pedra, -Math.cos(a) * 0.35 - 0.05))
        // As pedras são da parede: o mesmo sorteio em qualquer giro, e nada passa da quina.
        estado = (semente + i * 7919) % 2147483646 || 1
        g.save()
        caminho(q)
        g.clip()
        for (let k = 0; k < h / 7; k++) {
          const s0 = entre(entre(q[0]!, q[1]!, R(0, 0.7)), entre(q[3]!, q[2]!, R(0, 0.7)), R(0, 0.95))
          linha(s0, [s0[0] + 6, s0[1] + 1], 'rgba(40,30,20,.35)', 1.2)
        }
        g.restore()
        // O contorno: a base e as quinas que fazem o perfil (na quadrada, todas).
        const vira = (k: number) => Math.sin(ang(k + 0.5)) < 0
        linha(q[0]!, q[1]!, TINTA, 1.2)
        if (pontas === 4 || vira((i + pontas - 1) % pontas)) linha(q[0]!, q[3]!, TINTA, 1.2)
        if (pontas === 4 || vira(j)) linha(q[1]!, q[2]!, TINTA, 1.2)
        if (op.encosto) {
          const faixa = (z0: number, z1: number, cor_: string) =>
            poli([roda(z0, raio + 0.8)[i]!, roda(z0, raio + 0.8)[j]!, roda(z1, raio + 0.8)[j]!, roda(z1, raio + 0.8)[i]!], cor_, TINTA, 1)
          faixa(0, op.encosto * 0.2, tom(cor.pedra, -Math.cos(a) * 0.16 - 0.06))
          faixa(op.encosto - 2, op.encosto + 2, tom(cor.pedra, -Math.cos(a) * 0.16 + 0.12))
        }
        if (mao) {
          traco(q[1]!, q[2]!, 1)
          if (Math.cos(a) > 0.3) hachura(q, 3.6)
        }
      }
    estado = (semente + 99991) % 2147483646 || 1
    if (op.cinta && !cima) {
      // Cinta de pedra entre os andares, acompanhando a volta.
      const faixa = (z: number): XY[] =>
        Array.from({ length: 17 }, (_, i) => P([x + (raio + 1.5) * Math.cos((i / 16) * Math.PI), y + (raio + 1.5) * Math.sin((i / 16) * Math.PI), z]))
      poli([...faixa(h * 0.44), ...faixa(h * 0.5).reverse()], tom(pedra, 0.2), TINTA, 1)
    }
    if (!cima) {
      const alto = Math.min(14, h * 0.2)
      if (pontas === 4) {
        // Torre quadrada: uma janela em cada andar, no meio de cada face à vista.
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4
          if (Math.sin(ang(i + 0.5)) < 0.3) continue
          const largo = Math.hypot(b[j]![0] - b[i]![0], b[j]![1] - b[i]![1])
          for (const f of [0.34, 0.66])
            janelaDePedra((lado, dz) => {
              const t = 0.5 + (lado * 4.5) / largo
              const [px, py] = entre(b[i]!, b[j]!, t)
              return [px, py - (h * f + dz) * cos]
            }, alto)
        }
      } else {
        const onde = op.janelas ?? [
          [Math.PI / 2 + 0.62, 0.62],
          [Math.PI / 2 - 0.62, 0.36],
          [-Math.PI / 2 + 0.62, 0.62],
          [-Math.PI / 2 - 0.62, 0.36],
        ]
        for (const [canto, f] of onde) {
          const meio = canto + rot
          if (Math.sin(meio) < 0.3) continue
          janelaDePedra(
            (lado, dz) => P([x + raio * Math.cos(meio - (lado * 5) / raio), y + raio * Math.sin(meio - (lado * 5) / raio), h * f + dz]),
            alto,
          )
        }
      }
    }
    const frenteDaPorta = Math.PI / 2 + rot
    if (op.porta && !cima && Math.sin(frenteDaPorta) > 0.2) {
      // Na face do prisma, que fica um pouco para dentro do círculo.
      const parede = raio * Math.cos(Math.PI / pontas)
      const [ca, sa] = [Math.cos(frenteDaPorta), Math.sin(frenteDaPorta)]
      vao((a, n, z) => P([x + (parede + n) * ca - a * sa, y + (parede + n) * sa + a * ca, z]), ca, 6, 16, {
        moldura: 2.4,
        avanco: 3,
        folha: mao ? '#8b6842' : '#6e452a',
      })
    }
    if (op.cupula) {
      // Cúpula com o remate dourado.
      const c = P([x, y, h])
      const rr = raio + 2
      const alto = cima ? rr : rr * 0.95
      // A cornija em que a cúpula assenta.
      if (!cima) elipse(c[0], c[1] + 4, raio + 4, (raio + 4) * sen, tom(pedra, 0.18), TINTA)
      const gd = g.createRadialGradient(c[0] - rr * 0.35, c[1] - (cima ? rr * 0.35 : alto * 0.6), 2, c[0], c[1] - (cima ? 0 : alto * 0.3), rr * 1.25)
      gd.addColorStop(0, tom(op.cupula, 0.45))
      gd.addColorStop(0.6, op.cupula)
      gd.addColorStop(1, tom(op.cupula, -0.45))
      g.beginPath()
      if (cima) g.arc(c[0], c[1], rr, 0, Math.PI * 2)
      else {
        g.ellipse(c[0], c[1], rr, alto, 0, Math.PI, Math.PI * 2)
        g.ellipse(c[0], c[1], rr, rr * sen, 0, 0, Math.PI)
      }
      g.fillStyle = gd
      g.fill()
      g.strokeStyle = TINTA
      g.lineWidth = 1.3
      g.stroke()
      for (const k of [-0.6, 0, 0.6]) {
        g.strokeStyle = 'rgba(40,18,14,.35)'
        g.beginPath()
        if (cima) g.ellipse(c[0], c[1], Math.abs(k) * rr || 1, rr, rot, 0, Math.PI * 2)
        else g.ellipse(c[0], c[1], Math.abs(k) * rr || 1, alto, 0, Math.PI, Math.PI * 2)
        g.stroke()
      }
      const topo = c[1] - (cima ? 0 : alto)
      if (!cima) linha([c[0], topo], [c[0], topo - 14], '#c59a48', 2.6)
      linha([c[0] - 5, topo - (cima ? 0 : 10)], [c[0] + 5, topo - (cima ? 0 : 10)], '#e0bb4c', 2.6)
      if (cima) linha([c[0], topo - 6], [c[0], topo + 6], '#e0bb4c', 2.6)
      return
    }
    if (!telha) {
      // Sem telhado: o parapeito avança um pouco, e cada ameia é um bloco com topo e lados, em toda a volta.
      const beira = raio + 3
      const volta = (rr: number, z: number): XY[] => roda(z, rr)
      if (!cima)
        for (let i = 0; i < pontas; i++) {
          const j = (i + 1) % pontas
          const a = ang(i + 0.5)
          if (Math.sin(a) < 0) continue
          poli(
            [volta(beira, h - 7)[i]!, volta(beira, h - 7)[j]!, volta(beira, h)[j]!, volta(beira, h)[i]!],
            tom(pedra, -Math.cos(a) * 0.35 + 0.04),
            TINTA,
            1,
          )
        }
      poli(volta(beira, h), tom(pedra, cima ? -0.12 : 0.14), TINTA, 1.3)
      poli(volta(beira - 6, h), tom(pedra, -0.32), TINTA, 1)
      const n = Math.round(pontas * 0.75)
      Array.from({ length: n }, (_, k) => ang(0) + ((k + 0.5) / n) * Math.PI * 2)
        .sort((p, q) => Math.sin(p) - Math.sin(q))
        .forEach((a) => ameia(x, y, h, beira, a, (Math.PI * 2 * beira) / n / 3.4, pedra))
      return
    }
    const ponta = P([x, y, h + raio * 1.9])
    // A chaminé fica presa a um ponto do telhado: do lado de lá, o cone a cobre em parte.
    const angulo = rot - 2.2
    const chamine = () => {
      const [cx, cy] = [x + raio * 0.55 * Math.cos(angulo), y + raio * 0.55 * Math.sin(angulo)]
      const pe = h + raio * 1.9 * (1 - (raio * 0.55) / (raio + 4))
      const topo = h + raio * 1.55
      const em = (u: number, w: number, z: number) => P([cx + u * Math.cos(rot) - w * Math.sin(rot), cy + u * Math.sin(rot) + w * Math.cos(rot), z])
      if (!cima) bloco(em, rot, 4, 4, pe - 4, topo, tom(cor.pedra, -0.08))
      bloco(em, rot, 5.5, 5.5, topo, topo + 3, tom(cor.pedra, 0.05))
      const [bx, by] = em(0, 0, cima ? 0 : topo + 3)
      elipse(bx, by, 2.6, cima ? 2.6 : 2.6 * sen, '#231a14')
    }
    const atras = Math.sin(angulo) < 0
    if (op.chamine && !cima && atras) chamine()
    const borda = roda(h - 2, raio + 4)
    const faces = borda.map((q, i) => ({ q: [q, borda[(i + 1) % pontas]!, ponta], a: ang(i + 0.5) })).sort((p, q) => Math.sin(p.a) - Math.sin(q.a))
    for (const f of faces) {
      const q = f.q
      poli(q, tom(telha, -Math.cos(f.a) * 0.3 + (cima ? -Math.sin(f.a) * 0.15 : 0.02)), mao ? TINTA : 'rgba(30,14,10,.6)', 1)
      for (let k = 1; k < 4; k++) linha(entre(q[0]!, q[2]!, k / 4), entre(q[1]!, q[2]!, k / 4), 'rgba(40,18,14,.4)', 0.9)
      if (mao && Math.cos(f.a) > 0.2) hachura(q, 3.6)
    }
    if (op.chamine && (cima || !atras)) chamine()
    if (!cima && !op.semBandeira) {
      linha(ponta, [ponta[0], ponta[1] - 13], TINTA, 1.6)
      poli(
        [
          [ponta[0], ponta[1] - 13],
          [ponta[0] + 15, ponta[1] - 9],
          [ponta[0], ponta[1] - 5],
        ],
        '#a8443a',
        TINTA,
        1,
      )
    }
  }

  /** Uma caixa em pé no chão, com os lados que se veem e o topo. `em` põe um ponto dela na tela e `vira` é o giro. */
  function bloco(em: (u: number, w: number, z: number) => XY, vira: number, mu: number, mw: number, z0: number, z1: number, base: string) {
    const canto = [
      [-mu, -mw],
      [mu, -mw],
      [mu, mw],
      [-mu, mw],
    ] as const
    if (!cima)
      canto.forEach(([u, w], i) => {
        const [u2, w2] = canto[(i + 1) % 4]!
        const n = vira + (i * Math.PI) / 2 - Math.PI / 2
        if (Math.sin(n) > 0.02) poli([em(u, w, z0), em(u2, w2, z0), em(u2, w2, z1), em(u, w, z1)], tom(base, -Math.cos(n) * LUZ_DO_GIRO), TINTA, 1.1)
      })
    poli(
      canto.map(([u, w]) => em(u, w, cima ? 0 : z1)),
      tom(base, 0.16),
      TINTA,
      1.1,
    )
  }

  /** Um corpo redondo em pé, com o meio do pé em (x, y): tina, cepo, barril (com `bojo`). */
  function cilindro(x: number, y: number, r: number, h: number, base: string, bojo = 0) {
    const ry = r * sen
    const topo = y - (cima ? 0 : h)
    if (!cima) {
      const luz = g.createLinearGradient(x - r - bojo, 0, x + r + bojo, 0)
      luz.addColorStop(0, tom(base, 0.18))
      luz.addColorStop(0.55, base)
      luz.addColorStop(1, tom(base, -0.4))
      g.beginPath()
      g.ellipse(x, y, r, ry, 0, 0, Math.PI)
      g.quadraticCurveTo(x - r - bojo * 2, y - h / 2, x - r, topo)
      g.lineTo(x + r, topo)
      g.quadraticCurveTo(x + r + bojo * 2, y - h / 2, x + r, y)
      g.fillStyle = luz
      g.fill()
      g.strokeStyle = TINTA
      g.lineWidth = 1.1
      g.stroke()
    }
    elipse(x, topo, r, cima ? r : ry, tom(base, 0.25), TINTA)
    return topo
  }

  /** Uma ameia na borda de uma torre redonda: bloco com grossura, `a` onde fica na volta, `meia` a meia largura. */
  function ameia(x: number, y: number, z: number, raio: number, a: number, meia: number, pedra: string) {
    const [ca, sa] = [Math.cos(a), Math.sin(a)]
    // `r` para fora do centro, `t` ao longo da borda.
    const em = (r: number, t: number, sobe: number): XY => P([x + r * ca - t * sa, y + r * sa + t * ca, z + sobe])
    const canto = [
      [raio, -meia],
      [raio, meia],
      [raio - 6, meia],
      [raio - 6, -meia],
    ] as const
    if (!cima)
      canto.forEach(([r, t], i) => {
        const [r2, t2] = canto[(i + 1) % 4]!
        const n = a + [0, Math.PI / 2, Math.PI, -Math.PI / 2][i]!
        if (Math.sin(n) > 0.03) poli([em(r, t, 0), em(r2, t2, 0), em(r2, t2, 9), em(r, t, 9)], tom(pedra, -Math.cos(n) * 0.35), TINTA, 1)
      })
    poli(
      canto.map(([r, t]) => em(r, t, cima ? 0 : 9)),
      tom(pedra, 0.24),
      TINTA,
      1,
    )
  }

  /** Um pano de muralha com ameias. `alturas` irregulares viram ruína. */
  function muro(ax: number, ay: number, bx: number, by: number, h: number, quebrado = false) {
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 14))
    const base = (t: number): XY => [ax + (bx - ax) * t, ay + (by - ay) * t]
    const alturas = Array.from({ length: n + 1 }, () => (quebrado ? h * R(0.25, 1.1) : h))
    const topo = alturas.map((z, i): XY => {
      const [x, y] = base(i / n)
      return [x, y - z * cos]
    })
    poli([base(0), base(1), [bx + h * 0.5, by + h * 0.12], [ax + h * 0.5, ay + h * 0.12]], mao ? 'rgba(90,64,32,.16)' : 'rgba(16,20,30,.28)')
    if (cima) {
      linha(base(0), base(1), TINTA, 14)
      linha(base(0), base(1), tom(cor.pedra, 0.05), 11)
      for (let i = 0; i <= n; i++) {
        const [x, y] = base(i / n)
        g.fillStyle = tom(cor.pedra, quebrado ? R(-0.3, 0.2) : -0.2)
        g.fillRect(x - 3, y - 3, 6, 6)
      }
      return
    }
    const face = [base(0), base(1), ...[...topo].reverse()]
    poli(face, tom(cor.pedra, -0.08), TINTA, 1.3)
    if (!mao) moitas(base(0), base(1))
    for (let k = 0; k < n * 4; k++) {
      const i = Math.floor(rnd() * n)
      const q = entre(entre(base(i / n), base((i + 1) / n), rnd()), entre(topo[i]!, topo[i + 1]!, rnd()), R(0.1, 0.85))
      linha(q, [q[0] + 6, q[1]], 'rgba(40,30,20,.35)', 1.3)
    }
    if (mao && by !== ay) hachura(face, 4, 0.3)
    if (!quebrado)
      for (const [x, y] of topo) {
        g.fillStyle = tom(cor.pedra, 0.12)
        g.fillRect(x - 4, y - 7, 8, 8)
        g.strokeStyle = TINTA
        g.lineWidth = 1
        g.strokeRect(x - 4, y - 7, 8, 8)
      }
  }

  function tabuado(ax: number, ay: number, bx: number, by: number, largura: number) {
    linha([ax, ay], [bx, by], TINTA, largura + 3)
    linha([ax, ay], [bx, by], cor.madeira, largura)
    const d = Math.hypot(bx - ax, by - ay) || 1
    const [px, py] = [(-(by - ay) / d) * (largura / 2), ((bx - ax) / d) * (largura / 2)]
    for (let t = 8; t < d; t += 9) {
      const [x, y] = entre([ax, ay], [bx, by], t / d)
      linha([x - px, y - py], [x + px, y + py], 'rgba(30,18,8,.5)', 1)
    }
  }

  /**
   * Passarelas e estrados desenhados como uma peça só: os contornos vão todos antes da madeira, para não
   * sobrar risco em nenhum encontro. Os `nos` são os estradinhos onde as passarelas se encontram.
   */
  function passarelas(trechos: [XY, XY][], nos: XY[], casas: XY[][], largura: number, alto: number) {
    const estrados = nos.map(([x, y]): XY[] => [
      [x - 13, y - 10],
      [x + 13, y - 10],
      [x + 13, y + 10],
      [x - 13, y + 10],
    ])
    const escura = tom(cor.madeira, -0.3)
    const tabua = 'rgba(30,18,8,.5)'
    g.save()
    g.lineCap = 'butt'
    // As estacas ficam por baixo de tudo, sob o meio de cada passarela e sob os estradinhos.
    if (alto)
      for (const [x, y] of [...trechos.map(([a, b]) => entre(a, b, 0.55)), ...estrados.flatMap((e) => [e[2]!, e[3]!])])
        linha([x, y], [x, y + alto * 0.8], escura, 4)
    for (const [a, b] of trechos) linha(a, b, TINTA, largura + 3)
    for (const c of [...estrados, ...casas]) poli(c, cor.madeira, TINTA, 3)
    for (const [a, b] of trechos) linha(a, b, cor.madeira, largura)
    for (const c of estrados) poli(c, cor.madeira)
    for (const [a, b] of trechos) {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [px, py] = [(-(b[1] - a[1]) / d) * (largura / 2), ((b[0] - a[0]) / d) * (largura / 2)]
      for (let t = 4; t < d; t += 9) {
        const [x, y] = entre(a, b, t / d)
        // Dentro do estradinho valem as tábuas dele.
        if (nos.some(([nx, ny]) => Math.abs(x - nx) < 16 && Math.abs(y - ny) < 14)) continue
        linha([x - px, y - py], [x + px, y + py], tabua, 1)
      }
    }
    for (const [x, y] of nos) for (let dx = -7; dx <= 7; dx += 7) linha([x + dx, y - 8.5], [x + dx, y + 8.5], tabua, 1)
    // Por último o piso das casas, que cobre a ponta de cada passarela.
    for (const c of casas) poli(c, cor.madeira)
    g.restore()
  }

  /** Pontes de tábuas que acompanham a rua, com as duas guardas. Onde duas se cruzam, a guarda abre. */
  function pontes(trechos: XY[][], largura: number, comSombra = true) {
    g.save()
    g.lineCap = 'butt'
    const risco = (p: XY[], c: string, w: number) => {
      g.strokeStyle = c
      g.lineWidth = w
      g.beginPath()
      p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
      g.stroke()
    }
    /** O traço deslocado para o lado. */
    const lado = (pontos: XY[], d: number) =>
      pontos.map(([x, y], i): XY => {
        const a = pontos[Math.max(0, i - 1)]!
        const b = pontos[Math.min(pontos.length - 1, i + 1)]!
        const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        return [x - ((b[1] - a[1]) / n) * d, y + ((b[0] - a[0]) / n) * d]
      })
    const meia = largura / 2
    // O Realista faz a própria sombra, esfumada e sobre a água.
    for (const pontos of comSombra ? trechos : [])
      risco(
        pontos.map(([x, y]): XY => [x + 4, y + 7]),
        'rgba(10,20,30,.3)',
        largura + 2,
      )
    for (const pontos of trechos) risco(pontos, TINTA, largura + 3)
    for (const pontos of trechos) {
      risco(pontos, cor.madeira, largura)
      const [e, d] = [lado(pontos, -meia), lado(pontos, meia)]
      let andou = 0
      for (let i = 1; i < pontos.length; i++) {
        andou += Math.hypot(pontos[i]![0] - pontos[i - 1]![0], pontos[i]![1] - pontos[i - 1]![1])
        if (andou < 9) continue
        andou = 0
        linha(e[i]!, d[i]!, 'rgba(30,18,8,.5)', 1)
      }
    }
    // O corrimão é o contorno de todas as pontes juntas: onde duas se cruzam, um emenda no outro.
    const camada = document.createElement('canvas')
    camada.width = g.canvas.width
    camada.height = g.canvas.height
    const c = camada.getContext('2d')!
    c.setTransform(g.getTransform())
    c.lineJoin = 'round'
    const passar = (w: number, tinta: string) => {
      c.strokeStyle = tinta
      c.lineWidth = w
      for (const p of trechos) {
        c.beginPath()
        p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
        c.stroke()
      }
    }
    const contorno = (fora: number, dentro: number, tinta: string) => {
      c.save()
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, camada.width, camada.height)
      c.restore()
      passar(fora, tinta)
      c.globalCompositeOperation = 'destination-out'
      passar(dentro, '#000')
      c.globalCompositeOperation = 'source-over'
    }
    const alto = cima ? 0 : 7
    const por = () => {
      const escala = g.getTransform().d
      g.save()
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.drawImage(camada, 0, -alto * escala)
      g.restore()
    }
    // Os balaústres, só na beira de fora.
    if (alto)
      trechos.forEach((pontos, n) => {
        const noOutro = ([x, y]: XY) => trechos.some((t, k) => k !== n && t.some((q) => Math.hypot(q[0] - x, q[1] - y) < meia))
        for (const borda of [lado(pontos, -meia), lado(pontos, meia)])
          for (let i = 0; i < borda.length; i += 4)
            if (!noOutro(borda[i]!)) linha(borda[i]!, [borda[i]![0], borda[i]![1] - alto], tom(cor.madeira, -0.35), 2.6)
      })
    contorno(largura + 4, largura - 4, TINTA)
    por()
    contorno(largura + 2, largura - 2, tom(cor.madeira, 0.15))
    por()
    g.restore()
  }

  function poco(x: number, y: number, rot = 0) {
    const telha = um(cor.telha)
    const raio = 14
    const h = cima ? 0 : 14
    const ry = raio * sen
    const boca = y - h * (cima ? 0 : 1)
    const [co, si] = [Math.cos(rot), Math.sin(rot)]
    /** Um ponto do poço girado: `u` para o lado, `w` para a frente, `z` para cima. */
    const em = (u: number, w: number, z: number): XY => [x + u * co - w * si, y + (u * si + w * co) * sen - z * cos]
    elipse(x + 7, y + 2, raio + 5, ry + 2, mao ? 'rgba(90,64,32,.2)' : 'rgba(16,20,30,.3)')
    if (cima) {
      elipse(x, y, raio, raio, tom(cor.pedra, 0.12), TINTA)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        linha([x + Math.cos(a) * 9, y + Math.sin(a) * 9], [x + Math.cos(a) * raio, y + Math.sin(a) * raio], 'rgba(40,30,20,.55)', 1)
      }
      elipse(x, y, 9, 9, '#1d343d', TINTA)
      elipse(x + 1.5, y + 1.5, 6, 6, '#2f5563')
      cobertura()
      return
    }
    const parede = g.createLinearGradient(x - raio, 0, x + raio, 0)
    parede.addColorStop(0, tom(cor.pedra, 0.2))
    parede.addColorStop(0.55, tom(cor.pedra, -0.05))
    parede.addColorStop(1, tom(cor.pedra, -0.45))
    g.beginPath()
    g.ellipse(x, y, raio, ry, 0, 0, Math.PI)
    g.lineTo(x - raio, boca)
    g.ellipse(x, boca, raio, ry, 0, Math.PI, Math.PI * 2)
    g.closePath()
    g.fillStyle = parede
    g.fill()
    g.strokeStyle = TINTA
    g.lineWidth = 1.2
    g.stroke()
    for (let f = 0; f < 3; f++) {
      const sobe = (h / 3) * f
      g.strokeStyle = 'rgba(40,30,20,.5)'
      g.lineWidth = 0.9
      g.beginPath()
      g.ellipse(x, y - sobe, raio, ry, 0, 0, Math.PI)
      g.stroke()
      for (let k = 0; k < 6; k++) {
        const a = ((k + (f % 2) * 0.5 + 0.2) / 6) * Math.PI
        const [px, py] = [x + Math.cos(a) * raio, y + Math.sin(a) * ry - sobe]
        linha([px, py], [px, py - h / 3], 'rgba(40,30,20,.45)', 0.9)
      }
    }
    elipse(x, boca, raio, ry, tom(cor.pedra, 0.22), TINTA)
    elipse(x, boca, raio - 4, ry - 2.5, '#16282f', TINTA)
    elipse(x + 1, boca + 1.5, raio - 7, ry - 4.5, '#2f5563')
    const esteios = [-1, 1].map((l) => [em(l * (raio - 2), 0, h), em(l * (raio - 2), 0, 40)] as const)
    esteios.sort((a, b) => a[0][1] - b[0][1])
    for (const [de, ate] of esteios) {
      linha(de, ate, TINTA, 4.6)
      linha(de, ate, cor.madeira, 3)
    }
    // Eixo, corda e balde.
    linha(esteios[0]![0].map((v, i) => (i ? v - 13 : v)) as XY, esteios[1]![0].map((v, i) => (i ? v - 13 : v)) as XY, cor.madeira, 2.6)
    linha([x, boca - 13], [x, boca - 7], '#d9c9a0', 1)
    poli(
      [
        [x - 3.5, boca - 7],
        [x + 3.5, boca - 7],
        [x + 2.5, boca - 1],
        [x - 2.5, boca - 1],
      ],
      tom(cor.madeira, 0.1),
      TINTA,
      1,
    )
    cobertura()

    // Telhado de duas águas, centrado nos esteios e mais largo que a boca: tampa o poço inteiro.
    function cobertura() {
      const [meia, aba, beira, cume] = [raio + 4, raio + 3, 37, 49]
      const aguas = [-1, 1].map((l) => ({
        n: l * co,
        q: [em(-meia, l * aba, beira), em(meia, l * aba, beira), em(meia, 0, cume), em(-meia, 0, cume)],
        luz: l < 0 ? 0.22 : 0.02,
      }))
      const empenas = [-1, 1].map((l) => ({ n: l * si, q: [em(l * meia, -aba, beira), em(l * meia, aba, beira), em(l * meia, 0, cume)], l }))
      for (const a of aguas.sort((a, b) => a.n - b.n)) {
        poli(a.q, tom(telha, a.luz), TINTA, 1.2)
        for (let k = 1; k < 3; k++) linha(entre(a.q[0]!, a.q[3]!, k / 3), entre(a.q[1]!, a.q[2]!, k / 3), 'rgba(40,18,14,.45)', 0.9)
      }
      for (const e of empenas) if (e.n > 0.05) poli(e.q, tom(cor.madeira, e.l * -0.2), TINTA, 1.2)
      linha(aguas[0]!.q[3]!, aguas[0]!.q[2]!, tom(telha, -0.4), 2.4)
    }
  }

  function cerca(ax: number, ay: number, bx: number, by: number) {
    const n = Math.round(Math.hypot(bx - ax, by - ay) / 14)
    const h = cima ? 0 : 10
    let antes: XY | null = null
    for (let i = 0; i <= n; i++) {
      const [x, y] = entre([ax, ay], [bx, by], i / n)
      if (antes) for (const k of [0.75, 0.35]) linha([antes[0], antes[1] - h * k], [x, y - h * k], cor.madeira, 2)
      linha([x, y], [x, y - h - 1], tom(cor.madeira, -0.3), 3)
      if (!h) {
        g.fillStyle = tom(cor.madeira, -0.3)
        g.fillRect(x - 2, y - 2, 4, 4)
      }
      antes = [x, y]
    }
  }

  /** O que fica em pé é desenhado do fundo para a frente. */
  const emOrdem = (coisas: [number, () => void][]) => coisas.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f())

  /** Casas em volta de um largo, com o que houver no meio. */
  function roda(n: number, rx: number, ry: number, casa: (x: number, y: number) => Casa, meio: [number, () => void][]) {
    const giro = R(0, 6.28)
    emOrdem([
      ...meio,
      ...Array.from({ length: n }, (_, i): [number, () => void] => {
        const a = giro + (i / n) * Math.PI * 2 + R(-0.18, 0.18)
        const x = Math.cos(a) * rx * R(0.88, 1.08)
        const y = Math.sin(a) * ry * R(0.88, 1.08)
        return [y, () => predio(casa(x, y))]
      }),
    ])
  }

  /**
   * A muralha do mapa de cidade em volta de um povoado, `k` vezes o tamanho de lá. `cantos` fecham a volta, cada um
   * com a sua torre; o portão, se houver, é o de torres, no meio do pano de baixo.
   */
  function cercado(k: number, cantos: XY[], portaoEm: number): [number, () => void][] {
    const de = ([x, y]: XY) => ({ x: x / k, y: y / k })
    const torres = cantos.map(de)
    const portao = { ...de([0, portaoEm]), dx: 1, dy: 0, vao: VAO_DO_PORTAO, semente: semente % 997, casa: false }
    const fila: [number, () => void][] = []
    const naEscala = (f: () => void) => () => {
      g.save()
      g.scale(k, k)
      f()
      g.restore()
    }
    naEscala(() => muralhaEmPe(g, g, torre, fila, { visao, muralhas: [[...torres, torres[0]!]] }, [portao], [], () => torres))()
    return fila.map(([y, f]) => [y * k, naEscala(f)])
  }

  const povoados: Record<TipoDesenhado, () => void> = {
    vila() {
      const t = rnd() < 0.5 ? cor.palha : undefined
      roda(5 + Math.floor(rnd() * 2), 120, 92, (x, y) => ({ x, y, telha: rnd() < 0.5 ? t : undefined }), [
        [0, () => poco(R(-8, 8), R(-6, 6))],
        [140, () => cerca(-130, 118, -30, 142)],
      ])
    },
    aldeia() {
      roda(
        7,
        130,
        100,
        (x, y) => ({ x, y, pedra: true, parede: cor.pedra, telha: rnd() < 0.75 ? cor.ardosia : cor.palha, l: R(58, 76), d: R(44, 52) }),
        [
          [0, () => predio({ x: R(-10, 10), y: R(-8, 8), pedra: true, parede: cor.pedra, telha: cor.ardosia, l: 66, d: 48 })],
          [145, () => cerca(20, 146, 130, 122)],
        ],
      )
    },
    cidade() {
      const N = 8
      const canto = (i: number): XY => {
        const a = (i / N) * Math.PI * 2 + Math.PI / N
        return [Math.cos(a) * 196, Math.sin(a) * 140]
      }
      const cantos = Array.from({ length: N }, (_, i) => canto(i))
      const coisas = cercado(0.6, cantos, canto(1)[1])
      // Capela no meio e as casas em duas voltas.
      coisas.push([
        -4,
        () => predio({ x: 18, y: -6, pedra: true, parede: cor.pedra, telha: cor.ardosia, l: 76, d: 48, h: 44, rot: -0.2, lisa: true }),
      ])
      coisas.push([2, () => torre(-30, -2, 18, 80, cor.ardosia, 8)])
      for (const [x, y] of [
        [-132, -34],
        [-84, -84],
        [-8, -98],
        [70, -86],
        [130, -40],
        [124, 36],
        [66, 80],
        [-58, 82],
        [-126, 34],
      ] as const) {
        const [px, py] = [x + R(-8, 8), y + R(-6, 6)]
        coisas.push([py, () => predio({ x: px, y: py, l: R(46, 62), d: R(34, 42), h: R(24, 38) })])
      }
      tabuado(190, -16, 268, -20, 15)
      tabuado(188, 40, 262, 46, 15)
      emOrdem(coisas)
    },
    palafitas() {
      // A lagoa só vai junto no desenho à mão; nos outros estilos o mapa a pinta no chão.
      if (mao) elipse(0, 4, 165, 112, mistura(cor.agua, '#5d7048', 0.3))
      for (let i = 0; i < 26; i++) {
        const [x, y] = [R(-140, 140), R(-92, 100)]
        if (mao) linha([x - 7, y], [x + 7, y], 'rgba(230,240,220,.35)', 1.4)
      }
      // Tudo na mesma altura: as passarelas saem de um estrado no meio e acabam na beira de cada casa.
      const z = cima ? 0 : 20
      const alto = z * cos
      // Onde cada casa fica, em que ponto da beira do estrado dela a passarela encosta e, nas de baixo, a
      // parede da porta: elas viram de lado para a porta dar na passarela.
      const casas: [XY, XY, (1 | 3)?][] = [
        [
          [-88, -48],
          [28, 19],
        ],
        [
          [82, -54],
          [-28, 19],
        ],
        [[-88, 40], [35, 2], 1],
        [[90, 34], [-35, 2], 3],
      ]
      const meio: XY = [0, 14 - alto]
      const margem: XY = [R(-8, 8), 130]
      const estrados = casas.map(([[x, y]]): XY[] => [
        [x - 42, y - 18 - alto],
        [x + 42, y - 18 - alto],
        [x + 42, y + 26 - alto],
        [x - 42, y + 26 - alto],
      ])
      if (z)
        for (const [[x, y]] of casas)
          for (const [dx, dy] of [
            [-38, -14],
            [38, -14],
            [-38, 22],
            [38, 22],
          ] as const)
            linha([x + dx, y + dy - alto], [x + dx, y + dy], tom(cor.madeira, -0.3), 4)
      const pontas = casas.map(([[x, y], [dx, dy]]): XY => [x + dx, y + dy - alto])
      passarelas(
        [...pontas, margem].map((p): [XY, XY] => [meio, p]),
        [meio],
        estrados,
        13,
        alto,
      )
      emOrdem(
        casas.map(([[x, y], , porta]): [number, () => void] => [
          y,
          () =>
            predio({
              x,
              y,
              l: R(52, 62),
              d: R(36, 44),
              h: R(24, 30),
              // De porta no lado, gira o bastante para a empena dela aparecer.
              rot: porta ? (porta === 1 ? 1 : -1) * R(0.45, 0.6) : R(-0.3, 0.3),
              portaNa: porta,
              z,
              telha: cor.palha,
              parede: um(['#a57c4e', '#94714a', '#b08a58']),
              tabuas: true,
              colmo: true,
              chamine: false,
              lisa: true,
            }),
        ]),
      )
    },
    forte() {
      const [w, h] = [108, 74]
      const telha = um(cor.telha)
      emOrdem([
        ...cercado(
          0.72,
          [
            [-w, -h],
            [w, -h],
            [w, h],
            [-w, h],
          ],
          h,
        ),
        [-8, () => predio({ x: 8, y: -10, l: 92, d: 62, h: 58, rot: R(-0.15, 0.15), pedra: true, parede: cor.pedra, telha, lisa: true })],
        [-20, () => torre(-52, -22, 21, 100, telha)],
      ])
    },
    ruina() {
      for (let i = 0; i < 46; i++) {
        const [x, y] = [R(-140, 140), R(-50, 96)]
        const t = R(5, 12)
        poli(
          [
            [x, y],
            [x + t, y - t * 0.3],
            [x + t * 1.2, y + t * 0.5],
            [x + t * 0.2, y + t * 0.7],
          ],
          tom(cor.pedra, R(-0.3, 0.15)),
          TINTA,
          1,
        )
      }
      emOrdem([
        [-60, () => muro(-118, -46, -34, -70, 38, true)],
        [-50, () => muro(34, -66, 118, -40, 30, true)],
        [-6, () => torre(R(-20, 6), -6, 36, 74, null, 11)],
        [40, () => muro(-120, -40, -96, 46, 26, true)],
        [58, () => muro(44, 58, 122, 40, 22, true)],
      ])
      for (let i = 0; i < 26; i++) elipse(R(-50, 50), R(-40, 34) - (cima ? 0 : 30), R(3, 9), R(2, 5), 'rgba(96,120,46,.65)')
    },
    navio() {
      const casco: XY[] = [
        [-78, -8],
        [-40, -14],
        [44, -14],
        [86, -2],
        [44, 14],
        [-40, 16],
        [-74, 10],
      ]
      for (let i = 0; i < 4; i++) linha([-90 - i * 14, -6 + i * 5], [-112 - i * 16, -8 + i * 8], 'rgba(230,240,236,.65)', 2)
      if (!cima)
        poli(
          casco.map(([x, y]): XY => [x * 0.94, y + 13]),
          tom(cor.madeira, -0.35),
          TINTA,
          1.5,
        )
      poli(casco, cor.madeira, TINTA, 2)
      poli(
        casco.map(([x, y]): XY => [x * 0.78, y * 0.6]),
        tom(cor.madeira, 0.22),
        TINTA,
        1,
      )
      const vela = (x: number, larg: number, alt: number) => {
        const pano = um(['#efe6cc', '#e8dcc0', '#d9c6a0'])
        if (cima) {
          linha([x, -larg / 2], [x, larg / 2], tom(cor.madeira, -0.3), 4)
          poli(
            [
              [x, -larg / 2],
              [x + 18, 0],
              [x, larg / 2],
            ],
            pano,
            TINTA,
            1.4,
          )
          return
        }
        linha([x, 2], [x, -alt - 12], tom(cor.madeira, -0.35), 4)
        g.beginPath()
        g.moveTo(x - larg / 2, -alt)
        g.quadraticCurveTo(x, -alt + 8, x + larg / 2, -alt)
        g.quadraticCurveTo(x + larg * 0.66, -alt * 0.6, x + larg / 2, -16)
        g.quadraticCurveTo(x, -6, x - larg / 2, -16)
        g.quadraticCurveTo(x - larg * 0.3, -alt * 0.6, x - larg / 2, -alt)
        g.fillStyle = pano
        g.fill()
        g.strokeStyle = TINTA
        g.lineWidth = 1.5
        g.stroke()
        poli(
          [
            [x, -alt - 12],
            [x + 16, -alt - 8],
            [x, -alt - 4],
          ],
          '#a8443a',
          TINTA,
          1,
        )
      }
      vela(-28, 46, 66)
      vela(30, 56, 82)
    },
  }
  /** Canteiro com borda de tábua, leiras de terra e um legume em cada uma, com sombra. */
  function horta(rot = 0, formato = 'simples') {
    const [l, d] = [66, 48]
    const borda = cima ? 0 : 6
    // De frente o canteiro se deita como o chão das casas, sem entortar para o lado.
    const fundo = cima ? 1 : 0.72
    const [co, si] = [Math.cos(rot), Math.sin(rot)]
    const em = (u: number, v: number, z = borda): XY => {
      const [x, y] = [u * co - v * si, u * si + v * co]
      return [x, y * fundo - z]
    }
    const canto = (z: number): XY[] => [em(-l / 2, -d / 2, z), em(l / 2, -d / 2, z), em(l / 2, d / 2, z), em(-l / 2, d / 2, z)]
    const chao = canto(0)
    poli(
      chao.map(([x, y]): XY => [x + 7, y + 4]),
      mao ? 'rgba(90,64,32,.18)' : 'rgba(16,20,30,.28)',
    )
    // As cercas dos dois lados compridos: a de trás antes do canteiro, a da frente por cima.
    const cercas = [
      [em(-l / 2 - 5, -d / 2 - 4, 0), em(l / 2 + 5, -d / 2 - 4, 0)],
      [em(-l / 2 - 5, d / 2 + 5, 0), em(l / 2 + 5, d / 2 + 5, 0)],
    ].sort((p, q) => p[0]![1] + p[1]![1] - q[0]![1] - q[1]![1])
    const cercar = ([p, q]: XY[]) => cerca(p![0], p![1], q![0], q![1])
    cercar(cercas[0]!)
    const alto = canto(borda)
    if (borda)
      for (let i = 0; i < 4; i++) {
        // Só as bordas do canteiro viradas para quem olha.
        const n = rot + (i * Math.PI) / 2 - Math.PI / 2
        if (Math.sin(n) < 0.05) continue
        const j = (i + 1) % 4
        poli([alto[i]!, alto[j]!, chao[j]!, chao[i]!], mao ? '#a5825a' : tom(cor.madeira, -0.2 - Math.cos(n) * LUZ_DO_GIRO), TINTA, 1.2)
      }
    poli(alto, mao ? '#cdb182' : '#6b4a2c', TINTA, 1.6)
    const variada = ['repolho', 'trigo', 'abobora', 'folhas'].sort(() => rnd() - 0.5)
    const so = { trigo: 'trigo', aboboras: 'abobora', repolhos: 'repolho', ervas: 'folhas' }[formato]
    const especies = so ? variada.map(() => so) : variada
    const leiras = 4
    const plantas: { especie: string; onde: XY; porte: number; sorteio: number }[] = []
    for (let i = 0; i < leiras; i++) {
      const v = -d / 2 + ((i + 0.5) * d) / leiras
      // A leira: o vão escuro e o lombo claro.
      linha(em(-l / 2 + 4, v + 4.5), em(l / 2 - 4, v + 4.5), mao ? 'rgba(90,64,32,.45)' : 'rgba(30,18,8,.55)', 2.4)
      linha(em(-l / 2 + 4, v + 1), em(l / 2 - 4, v + 1), mao ? '#dcc496' : '#8a6238', 4)
      for (let k = 0; k < 6; k++) {
        const onde = em(-l / 2 + 7 + (k * (l - 14)) / 5 + R(-1.5, 1.5), v + R(-1, 1))
        plantas.push({ especie: especies[i]!, onde, porte: R(0.85, 1.15), sorteio: estado })
      }
    }
    // As de trás primeiro, para a da frente cobrir.
    for (const p of plantas.sort((a, b) => a.onde[1] - b.onde[1])) {
      const [px, py] = p.onde
      estado = p.sorteio
      elipse(px + 3, py + 1.5, 4.5, 2.2, mao ? 'rgba(70,46,24,.3)' : 'rgba(16,12,6,.4)')
      planta(p.especie, px, py, p.porte)
    }
    cercar(cercas[1]!)
  }

  function planta(especie: string, x: number, y: number, v: number) {
    const sobe = cima ? 0 : 1
    const verde = (a: string, b: string) => {
      const primeiro = rnd() < 0.5
      return mao ? mistura(a, '#c2b47a', 0.55) : primeiro ? a : b
    }
    const traço = mao ? TINTA : 'rgba(20,30,10,.55)'
    if (especie === 'trigo') {
      for (const [dx, a] of [
        [-3, 9],
        [0, 12],
        [3, 9],
      ] as const) {
        const ponta: XY = [x + dx * 1.3 * v, y - a * v * (cima ? 0.35 : 1)]
        linha([x + dx * 0.4, y], ponta, mao ? '#7a6a38' : '#9a8a3c', 1.2)
        elipse(ponta[0], ponta[1], 1.5 * v, (cima ? 1.5 : 3) * v, mao ? '#c2a466' : '#e0bb4c', traço)
      }
      return
    }
    if (especie === 'abobora') {
      elipse(x - 3 * v, y - sobe, 3.4 * v, 2.6 * v, verde('#5d8432', '#6f9a3a'), traço)
      const cy = y - 3.5 * sobe * v
      elipse(x + 1.5 * v, cy, 4.6 * v, 3.8 * v, mao ? '#b9854a' : '#d9792b', traço)
      elipse(x + 1.5 * v, cy, 2 * v, 3.8 * v, mao ? '#c4975a' : '#ea9440', traço)
      return linha([x + 1.5 * v, cy - 3.6 * v], [x + 2.5 * v, cy - 5.8 * v], '#5a6a2a', 1.6)
    }
    if (especie === 'repolho') {
      elipse(x, y - 2.5 * sobe, 5 * v, 4 * v, verde('#5f8a45', '#6c9650'), traço)
      elipse(x - 0.5, y - 3.8 * sobe, 3.4 * v, 2.9 * v, verde('#86ad5c', '#90b866'), traço)
      return elipse(x - 1, y - 4.6 * sobe, 1.6 * v, 1.4 * v, mao ? '#d9cf9a' : '#c3dc92')
    }
    for (const [dx, dy] of [
      [-3, -1],
      [3, -1.5],
      [0, -5],
    ] as const)
      elipse(x + dx * v, y + dy * v * (cima ? 0.6 : 1), 2.8 * v, 3.4 * v, verde('#4f7d2c', '#6b9a34'), traço)
    if (rnd() < 0.5) elipse(x + 1, y - 3 * sobe, 1.4, 1.4, mao ? '#a0503c' : '#d8462f')
  }

  /** Banca de feira em volume, um pouco de lado: balcão, caixotes de mercadoria, quatro esteios e o toldo caído. */
  function banca(telha?: string, rot = 0, vende = 'simples') {
    // Sorteia sempre: trocar a cor do toldo não pode remexer a mercadoria.
    const sorteada = um(['#a8443a', '#3f5f8a', '#56783a', '#c29340'])
    const c = telha ?? sorteada
    const vira = rot
    const [co, si] = [Math.cos(vira), Math.sin(vira)]
    const em = (u: number, w: number, z: number): XY => [u * co - w * si, (u * si + w * co) * sen - z * cos]
    const [l, d, mesa] = [20, 11, cima ? 0 : 15]
    const cantos = (lu: number, lw: number, z: number): XY[] => [em(-lu, -lw, z), em(lu, -lw, z), em(lu, lw, z), em(-lu, lw, z)]
    const chao = cantos(l, d, 0)
    poli(
      chao.map(([x, y]): XY => [x + 9, y + 5]),
      mao ? 'rgba(90,64,32,.18)' : 'rgba(16,20,30,.28)',
    )
    const esteio = (u: number, w: number, z: number) => {
      linha(em(u, w, 0), em(u, w, z), TINTA, 4)
      linha(em(u, w, 0), em(u, w, z), cor.madeira, 2.4)
    }
    const frutas = ['#d8552f', '#e8b23c', '#7fa336', '#a34a6a'].sort(() => rnd() - 0.5)
    // Os esteios do lado de lá saem antes do balcão; os de cá, depois das mercadorias.
    const esteios = [-d, d].flatMap((w) => [-l, l].map((u) => ({ u, w, z: w < 0 ? 53 : 43 })))
    const longe = ({ u, w }: { u: number; w: number }) => em(u, w, 0)[1] < 0
    // O caixote no chão, ao lado: do lado de lá, a banca passa na frente dele.
    const porTras = em(l + 7, d - 2, 0)[1] < 0
    if (!cima) {
      if (porTras) caixote()
      for (const e of esteios) if (longe(e)) esteio(e.u, e.w, e.z)
      // As faces do balcão que dão para quem olha, com as tábuas.
      const alto = cantos(l, d, mesa)
      cantos(l, d, 0).forEach((_, i) => {
        const n = vira + (i * Math.PI) / 2 - Math.PI / 2
        if (Math.sin(n) <= 0.02) return
        const q = [chao[i]!, chao[(i + 1) % 4]!, alto[(i + 1) % 4]!, alto[i]!]
        poli(q, tom(cor.madeira, -Math.cos(n) * LUZ_DO_GIRO), TINTA, 1.2)
        for (let k = 1; k < 5; k++) linha(entre(q[0]!, q[1]!, k / 5), entre(q[3]!, q[2]!, k / 5), 'rgba(40,24,10,.4)', 0.9)
      })
    }
    poli(cantos(l, d, mesa), tom(cor.madeira, 0.22), TINTA, 1.2)
    // Três tabuleiros com o que a banca vende.
    const tinta = (c: string) => (mao ? mistura(c, '#e3d0a6', 0.35) : c)
    const fundo3 = { paes: '#c9a46a', peixes: '#9fb7bd', pocoes: '#4a3327', armas: '#5b4a3c' }[vende]
    ;[-13, 0, 13].forEach((u, i) => {
      poli(
        [em(u - 5.5, -3, mesa + 1), em(u + 5.5, -3, mesa + 1), em(u + 5.5, 9, mesa + 1), em(u - 5.5, 9, mesa + 1)],
        fundo3 ? tinta(fundo3) : tom(cor.madeira, -0.3),
        TINTA,
        1,
      )
      mercadoria(u, i)
    })
    /** Um risco grosso com contorno, de um ponto a outro do balcão. */
    function vara(a: XY, b: XY, cheio: string, larg: number) {
      linha(a, b, TINTA, larg + 1.6)
      linha(a, b, cheio, larg)
    }
    function mercadoria(u: number, i: number) {
      const z = mesa + 2
      const no = (du: number, w: number, sobe = 0) => em(u + du, w, z + sobe)
      if (vende === 'paes') {
        if (i === 1) {
          // Os compridos, deitados lado a lado, com os cortes.
          for (const du of [-3, 0.2, 3.4]) {
            vara(no(du, -1.5), no(du, 7.5), tinta('#c98b3c'), 2.4)
            for (const w of [0.5, 3, 5.5]) linha(no(du - 1, w, 0.8), no(du + 1, w + 1, 0.8), tinta('#f0cf8a'), 0.8)
          }
        } else
          for (const [du, w] of [
            [-2.4, 0],
            [2.4, 0.6],
            [-2.2, 4.6],
            [2.6, 5.2],
          ]) {
            const [px, py] = no(du!, w!, 1)
            elipse(px, py, 2.8, 2.1, tinta(i ? '#a8692f' : '#d09a4a'), TINTA)
            linha([px - 1.4, py - 0.3], [px + 1.4, py - 0.9], tinta('#f0cf8a'), 0.8)
          }
        return
      }
      if (vende === 'peixes') {
        const escama = tinta(['#7d93a6', '#c9d2d6', '#d98a6a'][i]!)
        for (const [du, lado] of [
          [-3, 1],
          [0.2, -1],
          [3.4, 1],
        ] as const) {
          const [cab, cau] = lado > 0 ? [7, -0.5] : [-1, 6.5]
          vara(no(du, cab), no(du, cau), escama, 2.6)
          poli([no(du, cau), no(du - 1.8, cau - lado * 2.6), no(du + 1.8, cau - lado * 2.6)], escama, TINTA, 0.9)
          const [ox, oy] = no(du, cab - lado, 0.6)
          elipse(ox, oy, 0.6, 0.6, '#14222a')
        }
        return
      }
      if (vende === 'tecidos') {
        // Rolos de pano deitados, um em cima de dois.
        const panos = ['#a8443a', '#3f5f8a', '#c29340', '#56783a', '#7a5a86', '#d8d0bc']
        for (const [du, sobe, k] of [
          [-2.6, 0.6, 0],
          [2.6, 0.6, 1],
          [0, 4.6, 2],
        ] as const) {
          const pano = tinta(panos[(i * 2 + k) % panos.length]!)
          vara(no(du, -1.5, sobe), no(du, 7, sobe), pano, 4)
          const [px, py] = no(du, co < 0 ? -1.5 : 7, sobe)
          elipse(px, py, 2, 2, tom(pano, 0.2), TINTA)
          elipse(px, py, 0.7, 0.7, tom(pano, -0.3))
        }
        return
      }
      if (vende === 'pocoes') {
        const vidros = ['#c8402f', '#3f7fb8', '#4f9a4a', '#8a52b0', '#e0a33a', '#3aa6a0']
        const lugares = [
          [-2.6, 0],
          [2.6, 0.4],
          [0, 3.4],
          [-2.6, 6.6],
          [2.6, 7],
        ].map(([du, w], k) => ({ p: no(du!, w!), k }))
        // Os de trás primeiro, para os da frente passarem por cima.
        for (const { p, k } of lugares.sort((a, b) => a.p[1] - b.p[1])) {
          const vidro = tinta(vidros[(i * 2 + k) % vidros.length]!)
          const [px, py] = p
          linha([px, py - 3], [px, py - 7], TINTA, 3)
          linha([px, py - 3], [px, py - 6.4], vidro, 1.6)
          elipse(px, py - 2, 2.3, 2.5, vidro, TINTA)
          elipse(px - 0.8, py - 2.8, 0.7, 0.9, 'rgba(255,255,255,.75)')
          linha([px, py - 7], [px, py - 8.2], tinta('#b98a55'), 1.8)
        }
        return
      }
      if (vende === 'armas') {
        if (i === 1) {
          for (const w of [0.5, 5.5]) {
            const [px, py] = no(0, w, 0.5)
            elipse(px, py, 4.4, cima ? 4.4 : 3, tinta(w < 3 ? '#8f3b32' : '#3f5f8a'), TINTA)
            elipse(px, py, 1.4, cima ? 1.4 : 1, tinta('#d8d0bc'), TINTA)
          }
          return
        }
        for (const du of [-2.8, 2.8]) {
          vara(no(du, 0.5), no(du, 9), tinta('#c3cad0'), 1.6)
          vara(no(du, -2), no(du, 0.5), tinta('#6b4a2c'), 1.4)
          vara(no(du - 2, 0.5, 0.4), no(du + 2, 0.5, 0.4), tinta('#c29340'), 1)
        }
        return
      }
      for (let k = 0; k < 9; k++) {
        const [px, py] = em(u + ((k % 3) - 1) * 3.2 + R(-0.6, 0.6), -0.5 + Math.floor(k / 3) * 3.6, mesa + 2.5 + (k === 4 ? 2.5 : 0))
        elipse(px, py, 2.3, 2.3, tinta(frutas[i]!), 'rgba(30,14,10,.45)')
      }
    }
    if (!cima) for (const e of esteios) if (!longe(e)) esteio(e.u, e.w, e.z)
    // O toldo listrado, mais alto atrás, com a franja caída na frente. De cima, deixa a frente à mostra.
    const [ax, ay] = [l + 3, d + 4]
    const [fundo, frente, atras] = [cima ? 0 : 54, cima ? 0 : 44, cima ? 2 : ay]
    const panos = Array.from({ length: 6 }, (_, i) => {
      const [u0, u1] = [-ax + (i * ax) / 3, -ax + ((i + 1) * ax) / 3]
      return { u0, u1, pano: i % 2 ? '#efe3c4' : mao ? mistura(c, '#e3d0a6', 0.35) : c }
    })
    const franja = () => {
      if (cima) return
      for (const { u0, u1, pano } of panos) {
        const [p0, p1] = [em(u0, ay, frente), em(u1, ay, frente)]
        poli(
          [p0, p1, [p1[0], p1[1] + 3], entre([p0[0], p0[1] + 6], [p1[0], p1[1] + 6], 0.5), [p0[0], p0[1] + 3]],
          tom(pano, -0.12),
          'rgba(30,14,10,.55)',
          1,
        )
      }
    }
    // A franja fica na beira da frente: virada para o outro lado, o toldo passa por cima dela.
    const deCostas = co < -0.01
    if (deCostas) franja()
    for (const { u0, u1, pano } of panos)
      poli([em(u0, -ay, fundo), em(u1, -ay, fundo), em(u1, atras, frente), em(u0, atras, frente)], pano, 'rgba(30,14,10,.55)', 1)
    if (!deCostas) franja()
    // A barra do lado que se vê acompanha o caimento e dá corpo ao toldo.
    if (!cima)
      for (const l of [-1, 1]) {
        if (l * si <= 0.05) continue
        const [alto, baixo] = [em(l * ax, -ay, fundo), em(l * ax, ay, frente)]
        poli([alto, baixo, [baixo[0], baixo[1] + 4], [alto[0], alto[1] + 4]], tom(panos[l < 0 ? 0 : 5]!.pano, -0.22), 'rgba(30,14,10,.55)', 1)
      }
    if (!cima && !porTras) caixote()
    function caixote() {
      const [cu, cw, alto] = [l + 7, d - 2, 8]
      const no = (u: number, w: number, z: number) => em(cu + u, cw + w, z)
      bloco(no, vira, 5, 5, 0, alto, cor.madeira)
      for (const u of [-2.2, 2.2]) {
        const [fx, fy] = no(u, 0, alto + 1.5)
        elipse(fx, fy, 2.4, 2, frutas[3]!, TINTA)
      }
    }
  }

  function barril(x: number, y: number) {
    const h = 13
    const topo = cilindro(x, y, 5, h, cor.madeira, 1.6)
    elipse(x, topo, 3.2, cima ? 3.2 : 3.2 * sen, tom(cor.madeira, -0.1), TINTA)
    if (cima) return
    // Dois aros de ferro, acompanhando a barriga.
    g.strokeStyle = '#3a3630'
    g.lineWidth = 1.5
    for (const [z, larg] of [
      [h * 0.26, 6.1],
      [h * 0.76, 6.1],
    ] as const) {
      g.beginPath()
      g.ellipse(x, y - z, larg, larg * sen, 0, 0.08, Math.PI - 0.08)
      g.stroke()
    }
  }

  function peca(p: Peca) {
    const v = p.tipo === 'poste' ? vezesDa(p) : TAMANHOS_DA_PECA[p.tamanho]
    const rot = (p.giro * Math.PI) / 180
    const escolhida = hexDaPeca(TELHADOS, p.telhado)
    const telha = escolhida && (mao ? mistura(escolhida, '#e3d0a6', 0.3) : escolhida)
    const pintada = hexDaPeca(PAREDES, p.parede)
    const parede = pintada && (mao ? mistura(pintada, '#efe1bd', 0.35) : pintada)
    const pedra = p.parede === PAREDE_DE_PEDRA
    const casa = (mais: Partial<Casa> & { l: number; d: number; h: number }, tel = telha, par = parede) =>
      predio({
        x: 0,
        y: 0,
        rot,
        telha: tel,
        parede: par,
        pedra,
        puxado: p.formato === 'puxado',
        ...mais,
        l: mais.l * v,
        d: mais.d * v,
        h: mais.h * v * (p.formato === 'sobrado' ? 1.55 : 1),
      })
    /** Desenha a construção e o que fica ao lado dela, que gira junto: atrás antes, na frente depois. */
    const aoLado = (u: number, w: number, casaDela: () => void, coisa: (x: number, y: number) => void, porBaixo = false) => {
      const x = u * Math.cos(rot) - w * Math.sin(rot)
      const y = (u * Math.sin(rot) + w * Math.cos(rot)) * sen
      const inicio = estado
      const depois = () => {
        estado = inicio + 1
        coisa(x, y)
      }
      const antes = y < 0 || porBaixo
      if (antes) depois()
      estado = inicio
      casaDela()
      if (!antes) depois()
    }
    /** As quatro pás, numa roda em pé presa à frente do moinho: `w` quanto à frente do meio, `z` a altura do eixo. */
    const pas = (w: number, z: number, compr: number) => {
      // De cima, a roda em pé aparece achatada.
      const em = (du: number, dz: number, dw = 0): XY => (cima ? no(du, w + dz * 0.22, 0) : no(du, w + dw, z - dz / cos))
      linha(cima ? no(0, w - 12 * v, 0) : no(0, w - 9 * v, z), em(0, 0), tom(cor.madeira, -0.2), 5)
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.45
        // Cada tela tem uma torção, virada para o lado que a deixa com corpo quando a roda é vista de banda.
        const torcao = -0.6 * Math.sin(rot) * (Math.sign(-Math.sin(a) * Math.cos(rot)) || 1)
        const p = (t: number, lado: number) =>
          em(Math.cos(a) * t * v - Math.sin(a) * lado * 0.9 * v, Math.sin(a) * t * v + Math.cos(a) * lado * 0.9 * v, torcao * lado * v)
        linha(em(0, 0), p(compr, 0), tom(cor.madeira, -0.3), 3.5)
        poli([p(16, 0), p(compr, 0), p(compr, 15), p(16, 15)], mao ? '#efe1bd' : '#e9dfc2', TINTA, 1.2)
        for (let t = 26; t < compr; t += 10) linha(p(t, 0), p(t, 15), cor.madeira, 1.1)
      }
      elipse(...em(0, 0), cima ? 4 : 6, cima ? 4 : 6, cor.madeira, TINTA)
    }
    /** Um ponto da construção girada, na tela. */
    const no = (u: number, w: number, z: number): XY => P([u * Math.cos(rot) - w * Math.sin(rot), u * Math.sin(rot) + w * Math.cos(rot), z])
    /** Casa de moleiro com a roda numa parede, sempre a mesma. */
    function moinhoDeAgua() {
      const w = 27 * v + 7
      const [raio, u0] = [24 * v, -16 * v]
      const roda = () => {
        const em = (a: number, r: number, dw = 0): XY => no(u0 + Math.cos(a) * r, w + dw, cima ? 0 : raio + Math.sin(a) * r)
        if (cima) {
          // De cima, a roda é uma faixa de tábuas na água.
          poli([no(u0 - raio - 9, w - 8, 0), no(u0 + raio + 9, w - 8, 0), no(u0 + raio + 9, w + 11, 0), no(u0 - raio - 9, w + 11, 0)], cor.agua)
          poli([no(u0 - raio, w - 7, 0), no(u0 + raio, w - 7, 0), no(u0 + raio, w + 7, 0), no(u0 - raio, w + 7, 0)], cor.madeira, TINTA, 1.4)
          for (let t = -raio + 6; t < raio; t += 7) linha(no(u0 + t, w - 9, 0), no(u0 + t, w + 9, 0), tom(cor.madeira, -0.35), 2.4)
          return
        }
        // A água num canal rente à parede.
        const canal = (du: number, dw: number): XY => no(u0 + du, w + dw, 0)
        const meio = raio + 9
        poli([canal(-meio, -8), canal(meio, -8), canal(meio, 9), canal(-meio, 9)], mao ? '#a9bcae' : cor.agua)
        for (let du = -meio + 4; du < meio - 6; du += 10) linha(canal(du, 6), canal(du + 6, 6), 'rgba(230,244,240,.7)', 1.4)
        const arco = (r: number, dw: number, cor2: string, largura: number) => {
          g.strokeStyle = cor2
          g.lineWidth = largura
          g.beginPath()
          for (let i = 0; i <= 24; i++) {
            const q = em((i / 24) * Math.PI * 2, r, dw)
            g[i ? 'lineTo' : 'moveTo'](q[0], q[1])
          }
          g.stroke()
        }
        // Dois aros ligados pelas pás: o de lá primeiro.
        const lados = [-5, 5].sort((a, b) => no(u0, w + a, 0)[1] - no(u0, w + b, 0)[1])
        const aro = (dw: number, clara: number) => {
          arco(raio, dw, TINTA, 5)
          arco(raio, dw, tom(cor.madeira, clara), 3)
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2 + 0.2
            linha(em(a, 0, dw), em(a, raio, dw), tom(cor.madeira, clara - 0.2), 2.4)
          }
        }
        aro(lados[0]!, -0.3)
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + 0.2
          poli([em(a, raio - 3, -6), em(a, raio + 4, -6), em(a, raio + 4, 6), em(a, raio - 3, 6)], tom(cor.madeira, 0.12), TINTA, 1)
        }
        aro(lados[1]!, 0)
        linha(em(0, 0, -8), em(0, 0, 8), TINTA, 5)
        elipse(...em(0, 0, lados[1]!), 4, 4, cor.madeira, TINTA)
      }
      // Com a roda virada para trás, a casa passa na frente dela.
      const atras = Math.cos(rot) < -0.01
      if (atras) roda()
      casa({ l: 76, d: 54, h: 38, puxado: false }, telha, parede)
      if (!atras) roda()
    }
    /** Moinho de poste: a caixa de tábuas em cima de um mastro, com as pás na frente. */
    function moinhoDeMadeira() {
      const z = cima ? 0 : 24 * v
      if (z) {
        for (const [dx, dy] of [
          [-24, 8],
          [24, 8],
          [-14, -10],
          [14, -10],
        ] as const)
          linha([dx * v, dy * v], [0, -z * cos], tom(cor.madeira, -0.3), 4)
        linha([0, 4 * v], [0, -z * cos], cor.madeira, 9)
      }
      const roda = () => pas(cima ? 34 * v : 29 * v, z + 44 * v, 46)
      const atras = !cima && Math.cos(rot) < -0.01
      if (atras) roda()
      predio({
        x: 0,
        y: 0,
        rot,
        l: 58 * v,
        d: 48 * v,
        h: 50 * v,
        z,
        telha: telha ?? cor.palha,
        parede: parede ?? (mao ? '#d9c6a0' : '#a9804f'),
        chamine: false,
        lisa: true,
      })
      if (!atras) roda()
    }
    /** Torre de vigia: pé de pedra, corpo de tábuas, o posto com guarda-corpo e o telhado apoiado nos quatro esteios. */
    function torreDeVigia() {
      // Um pouco de lado, como a banca: de frente só apareceria uma face. De cima, o mesmo ângulo.
      const vira = rot + 0.45
      const no = (u: number, w: number, z: number): XY => P([u * Math.cos(vira) - w * Math.sin(vira), u * Math.sin(vira) + w * Math.cos(vira), z])
      const [pedraZ, piso, mureta, beiral] = [18 * v, 62 * v, 76 * v, 96 * v]
      const [embaixo, emcima, posto] = [23 * v, 19 * v, 23 * v]
      const cantos = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const
      const quadro = (lado: number, z: number): XY[] => cantos.map(([a, b]) => no(a * lado, b * lado, z))
      sombra(
        cantos.map(([a, b]): XYZ => [(a * Math.cos(vira) - b * Math.sin(vira)) * embaixo, (a * Math.sin(vira) + b * Math.cos(vira)) * embaixo, 0]),
        56 * v,
      )
      if (cima) {
        // De cima é o mesmo telhado da fachada, cobrindo o posto; a escada aparece no pé, do lado dela.
        const em = (u: number, t: number) => no(u * v, embaixo + 14 * v - t * 14 * v, 0)
        for (const u of [-6, 6]) linha(em(u, 0), em(u, 1), tom(cor.madeira, -0.4), 2.6)
        for (let k = 0; k < 4; k++) linha(em(-6, k / 4), em(6, k / 4), tom(cor.madeira, -0.25), 1.8)
        const beira = quadro(posto + 5, 0)
        const ponta = no(0, 0, 0)
        for (let i = 0; i < 4; i++) {
          const q = [beira[i]!, beira[(i + 1) % 4]!, ponta]
          poli(q, tom(telha ?? cor.palha, -Math.cos(vira + (i * Math.PI) / 2 - Math.PI / 2) * LUZ_DO_GIRO), TINTA, 1.3)
          for (let k = 1; k < 4; k++) linha(entre(q[0]!, q[2]!, k / 4), entre(q[1]!, q[2]!, k / 4), 'rgba(40,18,14,.4)', 0.9)
        }
        return
      }
      /** As faces à vista entre dois quadros, a mais ao fundo primeiro. */
      const faces = (de: XY[], ate: XY[], desenhar: (q: XY[], luz: number) => void) =>
        cantos.forEach((_, i) => {
          const j = (i + 1) % 4
          const n = vira + (i * Math.PI) / 2 - Math.PI / 2
          if (Math.sin(n) > 0.02) desenhar([de[i]!, de[j]!, ate[j]!, ate[i]!], -Math.cos(n) * LUZ_DO_GIRO)
        })
      faces(quadro(embaixo + 3, 0), quadro(embaixo, pedraZ), (q, luz) => {
        poli(q, tom(cor.pedra, luz), TINTA, 1.3)
        linha(entre(q[0]!, q[3]!, 0.5), entre(q[1]!, q[2]!, 0.5), 'rgba(40,30,20,.45)', 1)
      })
      faces(quadro(embaixo - 1, pedraZ), quadro(emcima, piso), (q, luz) => {
        poli(q, tom(parede ?? cor.madeira, luz + 0.08), TINTA, 1.3)
        for (let k = 1; k < 5; k++) linha(entre(q[0]!, q[1]!, k / 5), entre(q[3]!, q[2]!, k / 5), 'rgba(40,24,10,.45)', 1)
        linha(q[0]!, q[2]!, tom(cor.madeira, luz - 0.3), 3.4)
        linha(q[1]!, q[3]!, tom(cor.madeira, luz - 0.3), 3.4)
      })
      // A escada de mão, sempre na mesma face.
      if (Math.cos(vira) > 0.05) {
        const em = (u: number, t: number) => no(u * v, embaixo + 7 * v - t * (embaixo + 7 * v - posto), t * piso)
        for (const u of [-6, 6]) linha(em(u, 0), em(u, 1), tom(cor.madeira, -0.4), 2.6)
        for (let k = 1; k < 9; k++) linha(em(-6, k / 9), em(6, k / 9), tom(cor.madeira, -0.25), 1.8)
      }
      // O piso do posto, os esteios de trás, a mureta e os esteios da frente.
      poli(quadro(posto, piso), tom(cor.madeira, 0.2), TINTA, 1.4)
      const [chao, teto] = [quadro(posto - 2, piso), quadro(posto - 2, beiral)]
      const esteio = (i: number) => {
        linha(chao[i]!, teto[i]!, TINTA, 6)
        linha(chao[i]!, teto[i]!, cor.madeira, 4)
      }
      const fundo = [0, 1, 2, 3].sort((i, j) => chao[i]![1] - chao[j]![1])
      fundo.slice(0, 2).forEach(esteio)
      faces(quadro(posto, piso - 3), quadro(posto, mureta), (q, luz) => {
        poli(q, tom(parede ?? cor.madeira, luz - 0.05), TINTA, 1.3)
        linha(q[3]!, q[2]!, tom(cor.madeira, luz + 0.25), 2.6)
      })
      fundo.slice(2).forEach(esteio)
      // Telhado: a beira assenta nos esteios e sobra um pouco para fora.
      const beira = quadro(posto + 5, beiral)
      const ponta = no(0, 0, beiral + 24 * v)
      poli(quadro(posto + 5, beiral), tom(cor.madeira, -0.45), TINTA, 1)
      beira
        .map((q, i) => ({ q: [q, beira[(i + 1) % 4]!, ponta] as XY[], n: vira + (i * Math.PI) / 2 - Math.PI / 2 }))
        .sort((a, b) => Math.sin(a.n) - Math.sin(b.n))
        .forEach(({ q, n }) => {
          poli(q, tom(telha ?? cor.palha, -Math.cos(n) * LUZ_DO_GIRO), TINTA, 1.3)
          for (let k = 1; k < 4; k++) linha(entre(q[0]!, q[2]!, k / 4), entre(q[1]!, q[2]!, k / 4), 'rgba(40,18,14,.4)', 0.9)
        })
    }
    /** A placa pendurada da taverna. */
    const placa = (x: number, y: number) => {
      const vira = rot + 0.3
      const [co, si] = [Math.cos(vira), Math.sin(vira)]
      /** `u` ao longo do braço, `w` para a frente, `z` para cima, a partir do pé do poste. */
      const em = (u: number, w: number, z: number): XY =>
        cima ? [x + u * co - w * si, y + u * si + w * co] : [x + u * co - w * si, y + (u * si + w * co) * sen - z]
      const madeira = tom(cor.madeira, -0.3)
      if (!cima) linha(em(0, 0, 0), em(0, 0, 30), madeira, 3)
      linha(em(0, 0, 29), em(16, 0, 29), madeira, 2.4)
      bloco((u, w, z) => em(10 + u, w, z), vira, 7.5, 1.6, 13, 26, mao ? '#cdb182' : '#d9b46a')
      // A caneca, na face que se vê.
      if (cima || Math.abs(co) < 0.2) return
      const f = co > 0 ? 1.7 : -1.7
      poli([em(7, f, 16), em(12, f, 16), em(12, f, 23), em(7, f, 23)], TINTA)
      linha(em(12, f, 21), em(14.5, f, 19), TINTA, 1.4)
    }
    /** A oficina encostada na parede: telheiro com a forja acesa, a bigorna no cepo e a tina d'água. */
    function oficina(lado: number, meia: number, comChamine: boolean) {
      // Do lado de dentro encosta na parede; o de fora fica nos dois esteios.
      const [dentro, fora, fundo] = [lado * meia, lado * (meia + (comChamine ? 64 : 42) * v), comChamine ? 18 * v : 21 * v]
      // Na torre, o telheiro cobre só a forja. Na casa, cobre a lenha, a bigorna e a tina, e a fornalha fica fora.
      const beira = comChamine ? 17 * v : 4
      const em = (u: number, w: number, z: number) => no(u, w, cima ? 0 : z)
      const meio = (dentro + fora) / 2
      const patio = comChamine ? lado * (meia + 92 * v) : fora
      const chao = comChamine ? beira + 5 * v : fundo
      poli([em(dentro, -fundo, 0), em(patio, -fundo, 0), em(patio, chao, 0), em(dentro, chao, 0)], mao ? '#c9ae7c' : '#6d5a44', TINTA, 1.2)
      /** Uma coisa solta no chão, um pouco de lado, para sempre mostrar mais de uma face. */
      const solta = (cu: number, cw: number) => {
        const vira = rot + 0.55
        const [co, si] = [Math.cos(vira), Math.sin(vira)]
        const [px, py] = [cu * Math.cos(rot) - cw * Math.sin(rot), cu * Math.sin(rot) + cw * Math.cos(rot)]
        const em = (u: number, w: number, z: number): XY => P([px + (u * co - w * si) * v, py + (u * si + w * co) * v, cima ? 0 : z * v])
        return { em, vira, fundura: py }
      }
      const forja = solta(meio, -fundo * 0.45)
      const bigorna = comChamine ? solta(lado * (meia + 49 * v), 0) : solta(meio + lado * 5 * v, fundo * 0.68)
      const tina = comChamine ? solta(lado * (meia + 31 * v), 0) : solta(dentro + lado * 7 * v, fundo * 0.8)
      const fogao = () => {
        const { em, vira } = forja
        // O fundo de pedra, mais alto, com a coifa; a mesa de alvenaria com as brasas na frente dele.
        const atras = (u: number, w: number, z: number) => em(u, w - 7, z)
        /** As juntas das pedras nas faces que se veem. */
        const juntas = (em: (u: number, w: number, z: number) => XY, mu: number, mw: number, alturas: number[]) => {
          if (cima) return
          const canto = [
            [-mu, -mw],
            [mu, -mw],
            [mu, mw],
            [-mu, mw],
          ] as const
          canto.forEach(([u, w], i) => {
            const [u2, w2] = canto[(i + 1) % 4]!
            if (Math.sin(vira + (i * Math.PI) / 2 - Math.PI / 2) <= 0.02) return
            for (const [k, z] of alturas.entries()) {
              linha(em(u, w, z), em(u2, w2, z), 'rgba(40,30,20,.45)', 0.8)
              const t = k % 2 ? 0.35 : 0.65
              const meio = [u + (u2 - u) * t, w + (w2 - w) * t] as const
              linha(em(meio[0], meio[1], z), em(meio[0], meio[1], z - 4), 'rgba(40,30,20,.45)', 0.8)
            }
          })
        }
        const mesa = () => {
          bloco(em, vira, 11, 6, 0, 12, tom(cor.pedra, -0.08))
          juntas(em, 11, 6, [4, 8])
          poli([em(-8, -4, 12), em(8, -4, 12), em(8, 4, 12), em(-8, 4, 12)], '#2a1a14', TINTA, 1)
          const [fx, fy] = em(0, 0, 13)
          const gd = g.createRadialGradient(fx, fy, 1, fx, fy, 12 * v)
          gd.addColorStop(0, 'rgba(255,214,110,.75)')
          gd.addColorStop(1, 'rgba(255,90,20,0)')
          g.fillStyle = gd
          g.fillRect(fx - 12 * v, fy - 12 * v, 24 * v, 24 * v)
          for (const [u, w, r] of [
            [-4, 0, 2.6],
            [0, -1, 3],
            [4, 1, 2.4],
            [1, 2, 1.8],
          ] as const) {
            const [bx, by] = em(u, w, 12.5)
            elipse(bx, by, r * v, r * v * 0.6, r > 2.5 ? '#ffc24a' : '#e8702a')
          }
        }
        const coifa = () => {
          bloco(atras, vira, 8, 2.5, 0, 20, tom(cor.pedra, -0.16))
          juntas(atras, 8, 2.5, [4, 8, 12, 16])
          bloco(atras, vira, 3.5, 2, 20, 28, tom(cor.pedra, -0.02))
        }
        if (!cima && Math.cos(vira) >= 0) {
          coifa()
          mesa()
        } else {
          mesa()
          coifa()
        }
      }
      const bigornaNoCepo = () => {
        const { em, vira } = bigorna
        const [cx, cy] = em(0, 0, 0)
        if (!cima) cilindro(cx, cy, 5 * v, 7 * v, cor.madeira)
        bloco(em, vira, 5, 3.5, 7, 9, '#3d3a36')
        bloco(em, vira, 2.5, 2, 9, 12, '#4a4640')
        // A mesa da bigorna, com o chifre numa ponta.
        const forma = [
          [-7, -3.5],
          [5, -3.5],
          [12, 0],
          [5, 3.5],
          [-7, 3.5],
        ] as const
        if (!cima)
          forma.forEach(([u, w], i) => {
            const [u2, w2] = forma[(i + 1) % forma.length]!
            const n = vira + Math.atan2(-(u2 - u), w2 - w)
            if (Math.sin(n) > 0.02)
              poli([em(u, w, 12), em(u2, w2, 12), em(u2, w2, 16), em(u, w, 16)], tom('#57524b', -Math.cos(n) * LUZ_DO_GIRO), TINTA, 1)
          })
        poli(
          forma.map(([u, w]) => em(u, w, 16)),
          '#8a847a',
          TINTA,
          1,
        )
        poli([em(-5, -1, 16), em(-3, -1, 16), em(-3, 1, 16), em(-5, 1, 16)], '#2b2926')
      }
      const tinaDAgua = () => {
        const [tx, ty] = tina.em(0, 0, 0)
        const boca = cilindro(tx, ty, 7 * v, 9 * v, cor.madeira, 0.8)
        if (!cima)
          for (const z of [2.5, 6.5]) {
            g.strokeStyle = '#3a3630'
            g.lineWidth = 1.4
            g.beginPath()
            g.ellipse(tx, ty - z * v, 7.6 * v, 7.6 * v * sen, 0, 0, Math.PI)
            g.stroke()
          }
        elipse(tx, boca, 5 * v, cima ? 5 * v : 5 * v * sen, cor.agua, TINTA)
      }
      const telheiro = () => {
        // Na casa, encosta na empena logo abaixo do beiral; na torre, mais alto, por causa da coifa.
        const [alto, baixo] = comChamine ? [32, 28] : [40, 30]
        const esteios = [-fundo + 3 * v, beira - 3 * v]
          .map((w) => [no(fora - lado * v, w, 0), no(fora - lado * v, w, (baixo - 3) * v)] as const)
          .sort((a, b) => a[0][1] - b[0][1])
        const esteio = ([pe, topo]: readonly [XY, XY]) => {
          if (cima) return
          linha(pe, topo, TINTA, 5)
          linha(pe, topo, cor.madeira, 3.2)
        }
        const meioDoVao = no(fora, (beira - fundo) / 2, 0)[1]
        for (const e of esteios) if (e[0][1] < meioDoVao) esteio(e)
        if (!comChamine) fogao()
        else {
          // Debaixo do telheiro, a lenha da fornalha, em toras empilhadas.
          const toras = [5, 10.5, 16, 7.8, 13.2].map((u, i) => ({ u: lado * (meia + u * v), z: (i < 3 ? 3 : 7.5) * v }))
          const [de, ate] = [-11 * v, 4 * v]
          // Primeiro as de baixo e, em cada fileira, as do lado de lá.
          for (const { u, z } of toras.sort((a, b) => a.z - b.z || no(a.u, 0, 0)[1] - no(b.u, 0, 0)[1])) {
            const [p, q] = [em(u, de, z), em(u, ate, z)]
            linha(p, q, TINTA, 6 * v)
            linha(p, q, tom(cor.madeira, -0.12), 4.4 * v)
            const [x, y] = Math.cos(rot) < 0 ? p : q
            elipse(x, y, 2.6 * v, 2.6 * v, '#d9b077', TINTA)
            elipse(x, y, 0.9 * v, 0.9 * v, tom(cor.madeira, -0.1))
          }
        }
        if (comChamine)
          emOrdem([
            [bigorna.fundura, bigornaNoCepo],
            [tina.fundura, tinaDAgua],
          ])
        for (const e of esteios) if (e[0][1] >= meioDoVao) esteio(e)
        const aba = [
          em(dentro, -fundo, alto * v),
          em(fora + lado * 4, -fundo, baixo * v),
          em(fora + lado * 4, beira, baixo * v),
          em(dentro, beira, alto * v),
        ]
        poli(aba, tom(cor.madeira, 0.05), TINTA, 1.4)
        for (let k = 1; k < 5; k++) linha(entre(aba[0]!, aba[1]!, k / 5), entre(aba[3]!, aba[2]!, k / 5), 'rgba(40,24,10,.45)', 1)
      }
      /** A fornalha grande: base de pedra com a boca do fogo, a coifa que afina e a saída da fumaça em cima, numa peça só. */
      const [cu, cw] = [lado * (meia + 81 * v), -3 * v]
      /** A fornalha é desenhada um pouco menor que as medidas abaixo. */
      const menor = 0.82 * v
      const fornalha = () => {
        const em = (u: number, w: number, z: number) => no(cu + u * menor, cw + w * menor, cima ? 0 : z * menor)
        const junta = 'rgba(40,30,20,.45)'
        /** As quinas de um retângulo, na ordem das faces: fundo, direita, frente, esquerda. */
        const quinas = (mu: number, mw: number, z: number): XY[] => [em(-mu, -mw, z), em(mu, -mw, z), em(mu, mw, z), em(-mu, mw, z)]
        const faces = (baixo: XY[], alto: XY[], base: string) => {
          if (cima) return
          for (let i = 0; i < 4; i++) {
            const n = rot + (i * Math.PI) / 2 - Math.PI / 2
            if (Math.sin(n) <= 0.02) continue
            const j = (i + 1) % 4
            const q = [baixo[i]!, baixo[j]!, alto[j]!, alto[i]!]
            poli(q, tom(base, -Math.cos(n) * LUZ_DO_GIRO), TINTA, 1.2)
            for (const f of [1 / 3, 2 / 3]) linha(entre(q[0]!, q[3]!, f), entre(q[1]!, q[2]!, f), junta, 0.9)
          }
        }
        faces(quinas(10, 9, 0), quinas(10, 9, 21), tom(cor.pedra, -0.06))
        // A boca, em arco, na frente: o fogo fica dentro da pedra.
        if (!cima && Math.cos(rot) > 0.05) {
          const arco = (l: number, topo: number): XY[] =>
            [
              [-l, 2],
              [l, 2],
              [l, topo * 0.65],
              [l * 0.65, topo * 0.92],
              [0, topo],
              [-l * 0.65, topo * 0.92],
              [-l, topo * 0.65],
            ].map(([u, z]) => em(u!, 9, z!))
          poli(arco(7.5, 19), tom(cor.pedra, 0.26), TINTA, 1.2)
          poli(arco(5.5, 15.5), '#231410', TINTA, 1)
          poli(arco(4.2, 10), '#e8702a')
          poli(arco(2.5, 7), '#ffc24a')
        }
        // A coifa afina até a chaminé.
        const [pe, topo] = [quinas(10, 9, 21), quinas(4, 3.5, 38)]
        faces(pe, topo, tom(cor.pedra, -0.06))
        if (cima) poli(pe, tom(cor.pedra, -0.06), TINTA, 1.2)
        faces(quinas(5.5, 5, 38), quinas(5.5, 5, 43), tom(cor.pedra, 0.1))
        poli(quinas(5.5, 5, 43), tom(cor.pedra, 0.22), TINTA, 1.2)
        const [bx, by] = em(0, 0, 43)
        elipse(bx, by, 2.6 * menor, (cima ? 2.6 : 2.6 * sen) * menor, '#231a14')
        fumaca([bx, by - 4])
      }
      emOrdem([
        // De cima o telheiro fica acima de tudo; de frente, cada coisa entra pela distância.
        [cima && !comChamine ? Infinity : no(meio, (beira - fundo) / 2, 0)[1], telheiro],
        ...(comChamine
          ? []
          : ([
              [bigorna.fundura, bigornaNoCepo],
              [tina.fundura, tinaDAgua],
            ] as [number, () => void][])),
        ...(comChamine ? [[cima ? Infinity : no(cu, cw, 0)[1], fornalha] as [number, () => void]] : []),
      ])
    }
    /** Torre da forja: porta comum (o fogo fica na oficina ao lado) e a chaminé de pedra subindo do chão, atrás do telhado. */
    function forjaRedonda() {
      const [raio, alto] = [28 * v, 40 * v]
      const t = telha ?? cor.ardosia
      const chamine = () => {
        const [cu, cw] = [raio * 0.82, -raio * 0.6]
        const em = (u: number, w: number, z: number) => no(cu + u, cw + w, z)
        const alto2 = alto + raio * 1.6
        if (!cima) {
          bloco(em, rot, 6, 6, 0, alto2, tom(cor.pedra, -0.08))
          g.strokeStyle = 'rgba(40,30,20,.4)'
          for (let z = 8; z < alto2; z += 8) {
            for (let i = 0; i < 4; i++) {
              const n = rot + (i * Math.PI) / 2 - Math.PI / 2
              if (Math.sin(n) <= 0.02) continue
              const q = [
                [-6, -6],
                [6, -6],
                [6, 6],
                [-6, 6],
              ] as const
              linha(em(q[i]![0], q[i]![1], z), em(q[(i + 1) % 4]![0], q[(i + 1) % 4]![1], z), 'rgba(40,30,20,.45)', 1)
            }
          }
        }
        bloco(em, rot, 8, 8, alto2, alto2 + 5, tom(cor.pedra, 0.1))
        const [bx, by] = em(0, 0, cima ? 0 : alto2 + 5)
        elipse(bx, by, 4, cima ? 4 : 4 * sen, '#231a14')
        fumaca([bx, by - 4])
      }
      // Na fachada a chaminé sobe por trás ou pela frente, conforme o giro; de cima, fica por cima do telhado.
      const atras = no(raio * 0.82, -raio * 0.6, 0)[1] < 0
      const inicio = estado
      if (!cima && atras) chamine()
      estado = inicio
      torre(0, 0, raio, alto, t, 10, parede ?? cor.pedra, {
        rot,
        semBandeira: true,
        porta: true,
        janelas: [
          [Math.PI / 2 - 0.95, 0.4],
          [-Math.PI / 2 - 0.95, 0.4],
        ],
      })
      if (cima) return chamine()
      if (!atras) chamine()
    }
    const redonda = (raio: number, alto: number) =>
      torre(0, 0, raio * v, alto * v, telha ?? um(cor.telha), 10, parede ?? cor.pedra, {
        rot,
        porta: true,
        chamine: p.tipo !== 'torre',
        semBandeira: p.tipo !== 'torre',
      })
    /** A construção e um enfeite da fachada: de costas, o enfeite sai antes e a parede o cobre. */
    const comFachada = (construir: () => void, enfeite: () => void) => {
      const inicio = estado
      const depois = () => {
        estado = inicio + 1
        enfeite()
      }
      const atras = !cima && Math.cos(rot) < -0.01
      if (atras) depois()
      estado = inicio
      construir()
      if (!atras) depois()
    }
    const PANO = 'rgba(30,14,10,.55)'
    /** A vitrine da loja: toldo listrado sobre a porta, as mesas com mercadoria e a placa redonda na empena. */
    const vitrine = (frente: number, meia: number, altura: number) => {
      const mesas = () => {
        for (const lado of [-1, 1]) {
          const em = (u: number, w: number, z: number) => no(lado * (meia - 8) * v + u * v, frente + 8 * v + w * v, z * v)
          bloco(em, rot, 8 * v, 5 * v, 0, 8 * v, cor.madeira)
          ;[-5, 0, 5].forEach((u, k) => {
            const [px, py] = em(u, 0, 9.5)
            elipse(px, py, 2.6 * v, 2.3 * v, ['#c8402f', '#e0a33a', '#4f9a4a', '#3f7fb8'][(k + (lado > 0 ? 1 : 0)) % 4]!, TINTA)
          })
        }
      }
      const toldo = () => {
        const n = 7
        for (let k = 0; k < n; k++) {
          const [u0, u1] = [(-meia + (2 * meia * k) / n) * v, (-meia + (2 * meia * (k + 1)) / n) * v]
          const pano = k % 2 ? '#efe3c4' : mao ? mistura('#a8443a', '#e3d0a6', 0.35) : '#a8443a'
          const [a, b] = [no(u0, frente + 11 * v, 30 * v), no(u1, frente + 11 * v, 30 * v)]
          poli([no(u0, frente, 38 * v), no(u1, frente, 38 * v), b, a], pano, PANO, 1)
          if (!cima && Math.cos(rot) > -0.01) poli([a, b, entre([a[0], a[1] + 6], [b[0], b[1] + 6], 0.5)], tom(pano, -0.14), PANO, 1)
        }
      }
      if (Math.cos(rot) < 0) {
        toldo()
        mesas()
      } else {
        mesas()
        toldo()
      }
      if (cima || Math.cos(rot) < 0.12 || !altura) return
      const disco = (r: number, fundo: string) =>
        poli(
          Array.from({ length: 16 }, (_, k): XY =>
            no(r * v * Math.cos((k / 16) * 2 * Math.PI), frente + 2, altura + r * v * Math.sin((k / 16) * 2 * Math.PI)),
          ),
          fundo,
          TINTA,
          1.3,
        )
      disco(10, tom(cor.madeira, -0.1))
      disco(6.5, '#e0bb4c')
      disco(2.2, tom(cor.madeira, -0.1))
    }
    /** O alpendre da taverna: telhadinho em esteios sobre a metade da frente, com a mesa e as canecas. */
    const alpendre = (frente: number) => {
      const [u0, u1, w1] = [-50 * v, -10 * v, frente + 22 * v]
      const esteio = (u: number) => {
        if (cima) return
        linha(no(u, w1, 0), no(u, w1, 24 * v), TINTA, 4.6)
        linha(no(u, w1, 0), no(u, w1, 24 * v), cor.madeira, 3)
      }
      const mesa = () => {
        const em = (u: number, w: number, z: number) => no(-30 * v + u * v, frente + 13 * v + w * v, z * v)
        for (const du of [-13, 13]) bloco((u, w, z) => em(du + u / v, w / v, z / v), rot, 3 * v, 3 * v, 0, 5 * v, tom(cor.madeira, -0.15))
        bloco(em, rot, 8 * v, 5 * v, 6 * v, 9 * v, cor.madeira)
        for (const u of [-4, 3]) {
          const [px, py] = em(u, 0, 11)
          elipse(px, py, 1.8 * v, 2.4 * v, '#d9b46a', TINTA)
        }
      }
      const telha_ = () => {
        const aba = [no(u0, frente, 34 * v), no(u1, frente, 34 * v), no(u1, w1 + 4 * v, 24 * v), no(u0, w1 + 4 * v, 24 * v)]
        poli(aba, tom(cor.madeira, 0.08), TINTA, 1.4)
        for (let k = 1; k < 6; k++) linha(entre(aba[0]!, aba[1]!, k / 6), entre(aba[3]!, aba[2]!, k / 6), 'rgba(40,24,10,.45)', 1)
      }
      mesa()
      esteio(u0)
      esteio(u1)
      telha_()
    }
    /** A escadaria e o óculo colorido da fachada do templo. */
    const degraus = (frente: number) => {
      // Empilhados e encostados na parede, cada um mais curto que o de baixo: em qualquer giro, o de cima cobre.
      for (const [k, fundo] of [14, 10.5, 7].entries()) {
        const em = (u: number, w: number, z: number) => no(u, frente + (fundo / 2) * v + w, z)
        bloco(em, rot, (13 - k * 2) * v, (fundo / 2) * v, k * 1.5 * v, (k + 1) * 1.5 * v, tom(cor.pedra, 0.04 + k * 0.08))
      }
    }
    const oculo = (frente: number, altura: number) => {
      if (cima || Math.cos(rot) < 0.12) return
      const roda = (r: number): XY[] =>
        Array.from({ length: 16 }, (_, k): XY =>
          no(r * v * Math.cos((k / 16) * 2 * Math.PI), frente + 1.5, altura + r * v * Math.sin((k / 16) * 2 * Math.PI)),
        )
      poli(roda(11), tom(cor.pedra, 0.3), TINTA, 1.3)
      const q = roda(8)
      const cores_ = ['#c8402f', '#e0a33a', '#3f7fb8', '#4f9a4a']
      const meio = no(0, frente + 1.5, altura)
      q.forEach((a, k) => poli([meio, a, q[(k + 1) % q.length]!], cores_[(k >> 1) % 4]!, TINTA, 0.8))
      elipse(meio[0], meio[1], 2 * v, 2 * v, '#efe3c4', TINTA)
    }
    const l = R(64, 80)
    const d = R(46, 56)
    const h = R(32, 40)
    switch (p.tipo) {
      case 'casa':
        // Redonda, a casa é uma choupana: parede baixa, palha e sem bandeira.
        return p.formato === 'redonda'
          ? torre(0, 0, 30 * v, 24 * v, telha ?? cor.palha, 12, parede ?? cor.parede[0]!, {
              rot,
              chamine: true,
              semBandeira: true,
              porta: true,
              janelas: emVolta(0.2),
            })
          : casa({ l, d, h })
      case 'mansao': {
        if (p.formato !== 'redonda') {
          // Um corpo alto no meio e duas alas com a empena para a frente. As alas só encostam nele e têm o telhado
          // abaixo do beiral do meio: um telhado nunca atravessa o outro.
          const tel = telha ?? um(cor.telha)
          const par = parede ?? um(cor.parede)
          const alt = p.formato === 'sobrado' ? 1.55 : 1
          const inicio = estado
          const corpo = (cu: number, cw: number, k: number, mais: Partial<Casa> & { l: number; d: number; h: number }) => {
            estado = inicio + k
            const [x, y] = [cu * v * Math.cos(rot) - cw * v * Math.sin(rot), (cu * v * Math.sin(rot) + cw * v * Math.cos(rot)) * sen]
            casa({ x, y, puxado: false, semSombra: true, ...mais }, tel, par)
          }
          const ponto = (u: number, w: number): XYZ => [no(u * v, w * v, 0)[0], no(u * v, w * v, 0)[1] / sen, 0]
          sombra([ponto(-64, -28), ponto(64, -28), ponto(64, 43), ponto(-64, 43)], 62 * v * alt)
          const fundura = (u: number, w: number) => no(u * v, w * v, 0)[1]
          const ala = (lado: number) => () =>
            corpo(lado * 49, 10, lado + 3, {
              l: 66,
              d: 30,
              h: 34,
              rot: rot + Math.PI / 2,
              portaNa: -1,
              chamine: false,
              lisa: true,
              parte: ` da ala ${lado}`,
            })
          const meio = () => corpo(0, 0, 1, { l: 66, d: 54, h: 60 })
          const coisas: [number, () => void][] = [
            [cima ? 1 : fundura(0, 0), meio],
            [cima ? 0 : fundura(-49, 10), ala(-1)],
            [cima ? 0 : fundura(49, 10), ala(1)],
          ]
          if (p.formato === 'puxado')
            coisas.push([cima ? -1 : fundura(76, 0), () => corpo(76, 0, 9, { l: 28, d: 34, h: 26, lisa: true, chamine: false, parte: ' do puxado' })])
          return emOrdem(coisas)
        }
        // Redonda, é um solar em roda: dois andares de janelas, cinta de pedra e a porta no meio.
        return torre(0, 0, 40 * v, 60 * v, telha ?? um(cor.telha), 16, parede ?? cor.parede[0]!, {
          rot,
          chamine: true,
          porta: true,
          cinta: true,
          janelas: [
            [Math.PI / 2 + 0.85, 0.14],
            [Math.PI / 2 - 0.85, 0.14],
            [Math.PI / 2 + 0.85, 0.62],
            [Math.PI / 2, 0.62],
            [Math.PI / 2 - 0.85, 0.62],
            [-Math.PI / 2 + 0.85, 0.14],
            [-Math.PI / 2 - 0.85, 0.14],
            [-Math.PI / 2 + 0.85, 0.62],
            [-Math.PI / 2, 0.62],
            [-Math.PI / 2 - 0.85, 0.62],
          ],
        })
      }
      case 'taverna':
        return aoLado(
          (p.formato === 'redonda' ? 50 : 62) * v,
          16 * v,
          () => {
            if (p.formato !== 'redonda') {
              // Alta, com o alpendre das mesas e a placa grande no poste, na beira da rua.
              return comFachada(
                () => casa({ l: 100, d: 58, h: 52 }),
                () => {
                  alpendre(29 * v)
                  const [px, py] = no(24 * v, 44 * v, 0)
                  g.save()
                  g.translate(px, py)
                  g.scale(1.5 * v, 1.5 * v)
                  placa(0, 0)
                  g.restore()
                },
              )
            }
            // A redonda ganha a placa com a caneca ao lado da porta.
            const [px, py] = no(-28 * v, 34 * v, 0)
            const inicio = estado
            if (py < 0) placa(px, py)
            estado = inicio
            redonda(36, 54)
            if (py >= 0) placa(px, py)
          },
          (x, y) => {
            // Os três giram juntos, e o de trás sai primeiro.
            const lugares = [
              [-6, 0],
              [6, 5],
              [1, -7],
            ].map(([du, dw]): XY => {
              const [co, si] = [Math.cos(rot), Math.sin(rot)]
              return [x + (du! * co - dw! * si) * v, y + (du! * si + dw! * co) * sen * v]
            })
            for (const [bx, by] of lugares.sort((a, b) => a[1] - b[1])) barril(bx, by)
          },
        )
      case 'loja': {
        // Estreita, de empena para a rua, com vitrine e toldo: não se confunde com casa.
        if (p.formato === 'redonda')
          return comFachada(
            () => redonda(29, 46),
            () => vitrine(29 * v, 21, 0),
          )
        const alt = p.formato === 'sobrado' ? 1.55 : 1
        return comFachada(
          () => casa({ l: 58, d: 58, h: 40, rot: rot + Math.PI / 2, portaNa: 1, chamine: false, lisa: true }),
          () => vitrine(29 * v, 27, 40 * v * alt + 7 * v),
        )
      }
      case 'ferraria': {
        const eRedonda = p.formato === 'redonda'
        const meia = (eRedonda ? 26 : 35) * v
        // A sombra da casa vai para o chão antes: por cima, escurecia a oficina e a chaminé.
        if (!eRedonda) {
          const canto = (u: number, w: number): XYZ => {
            const [x, y] = no(u * v, w * v, 0)
            return [x, y / sen, 0]
          }
          sombra([canto(-35, -25), canto(35, -25), canto(35, 25), canto(-35, 25)], 26 * v)
        }
        return aoLado(
          -(meia + (eRedonda ? 21 : 40) * v),
          4 * v,
          () =>
            eRedonda
              ? forjaRedonda()
              : casa(
                  { l: 70, d: 50, h: 28, pedra: parede ? pedra : true, chamine: false, lisa: true, semSombra: true },
                  telha ?? cor.ardosia,
                  parede ?? cor.pedra,
                ),
          () => oficina(-1, meia, !eRedonda),
          !eRedonda && Math.abs(Math.sin(rot)) < 0.01,
        )
      }
      case 'templo': {
        if (p.formato === 'redonda')
          return torre(0, 0, 44 * v, 48 * v, null, 14, parede ?? cor.pedra, { rot, porta: true, cupula: telha ?? '#66707c', janelas: emVolta(0.3) })
        // Nave de empena para a frente, com o óculo, a escadaria e uma torre de cada lado da entrada.
        const inicio = estado
        const tel = telha ?? cor.ardosia
        const par = parede ?? cor.pedra
        const alt = p.formato === 'sobrado' ? 1.55 : 1
        const nave = () => {
          estado = inicio
          casa(
            { l: 96, d: 54, h: 46, rot: rot + Math.PI / 2, portaNa: 1, chamine: false, lisa: true, semSombra: true, pedra: parede ? pedra : true },
            tel,
            par,
          )
        }
        const fachada = () => {
          estado = inicio + 5
          degraus(48 * v)
          oculo(48 * v, 46 * v * alt + 9 * v)
        }
        const onde = (u: number, w: number): XY => [u * v * Math.cos(rot) - w * v * Math.sin(rot), u * v * Math.sin(rot) + w * v * Math.cos(rot)]
        const torreDe = (lado: number) => () => {
          estado = inicio + 2 + lado
          const [tx, ty] = onde(lado * 40, 35)
          // Quadrada e no mesmo prumo da nave: duas faces encostam nas paredes dela.
          torre(tx, ty * sen, 13 * Math.SQRT2 * v, 78 * v * alt, tel, 4, par, {
            rot,
            semSombra: true,
            giro: rot + Math.PI / 4,
            encosto: 46 * v * alt,
          })
        }
        const ponto = (u: number, w: number): XYZ => [...onde(u, w), 0]
        sombra([ponto(-28, -48), ponto(28, -48), ponto(53, 24), ponto(53, 48), ponto(-53, 48), ponto(-53, 24)], 62 * v * alt)
        const frenteAtras = !cima && Math.cos(rot) < -0.01
        // Do lado de quem olha, a torre passa na frente da nave; do outro, fica atrás dela.
        const vez = (lado: number) => {
          const perto = Math.abs(Math.sin(rot)) > 0.01 ? lado * Math.sin(rot) > 0 : Math.cos(rot) > 0
          return cima ? 2 : (perto ? 1 : -1) + onde(lado * 40, 35)[1] / 1000
        }
        return emOrdem([
          [
            0,
            () => {
              if (frenteAtras) fachada()
              nave()
              if (!frenteAtras) fachada()
            },
          ],
          [vez(-1), torreDe(-1)],
          [vez(1), torreDe(1)],
        ])
      }
      case 'moinho': {
        if (p.formato === 'agua') return moinhoDeAgua()
        if (p.formato === 'madeira') return moinhoDeMadeira()
        const roda = () => pas(cima ? 34 * v : 30 * v, 62 * v, 62)
        const atras = !cima && Math.cos(rot) < -0.01
        if (atras) roda()
        torre(0, 0, 28 * v, 68 * v, telha ?? um(cor.telha), 10, parede ?? cor.parede[0]!, { rot })
        if (!atras) roda()
        return
      }
      case 'torre':
        if (p.formato === 'vigia') return torreDeVigia()
        if (p.formato === 'ameias') return torre(0, 0, 26 * v, 80 * v, null, 12, parede ?? cor.pedra, { rot, porta: true })
        if (p.formato === 'quadrada')
          return torre(0, 0, 30 * v, 84 * v, telha ?? um(cor.telha), 4, parede ?? cor.pedra, {
            rot: rot + 0.45,
            giro: rot + Math.PI / 4 + 0.45,
            porta: true,
          })
        return redonda(23, 92)
      case 'banca':
      case 'poco':
      case 'horta':
        g.save()
        g.scale(v, v)
        if (p.tipo === 'banca') banca(telha, rot, p.formato)
        else if (p.tipo === 'poco') poco(0, 0, rot)
        else horta(rot, p.formato)
        return g.restore()
      case 'poste': {
        // Pedestal de pedra, mastro de madeira e o lampião pendurado num braço. No Realista entra a imagem em 3D.
        const bola = (u: number, z: number, r: number, tinta: string) => {
          const [x, y] = no(u * v, 0, z * v)
          g.beginPath()
          g.ellipse(x, y, r * v, r * v * (cima ? 1 : 0.6), 0, 0, 7)
          g.fillStyle = tinta
          g.fill()
        }
        const trave = (u0: number, z0: number, u1: number, z1: number, grossura: number) => {
          g.beginPath()
          g.moveTo(...no(u0 * v, 0, z0 * v))
          g.lineTo(...no(u1 * v, 0, z1 * v))
          g.strokeStyle = '#4a3526'
          g.lineWidth = grossura * v
          g.stroke()
        }
        bola(0, 0, 4.2, '#8d877c')
        bola(0, 3, 3, '#a39d91')
        trave(0, 3, 0, 37, 2.6)
        trave(0, 34, 11, 34, 2)
        trave(0, 27, 7, 34, 1.4)
        // Lampião: vidro com o telhadinho de ferro.
        bola(9.6, 24, 2.6, '#25221f')
        if (!cima) {
          const [x, y] = no(9.6 * v, 0, 29 * v)
          g.fillStyle = p.apagado ? '#2b3036' : '#d9a752'
          g.fillRect(x - 2.2 * v, y, 4.4 * v, 4.6 * v * cos)
        }
        bola(9.6, 30, 3, '#25221f')
        // Visto de cima o vidro fica embaixo do telhadinho: a luz aparece no alto dele.
        if (cima && !p.apagado) bola(9.6, 30, 1.6, '#d9a752')
        return
      }
      case 'arvore': {
        const planta = p.formato === 'simples' ? (p.semente % 3 === 0 ? 'pinheiro' : 'folhosa') : (p.formato as Planta)
        return plantar(g, planta, visao, 0, 0, (planta === 'seca' ? 21 : 17) * v, p.semente, 2)
      }
    }
  }

  return { povoados, peca, muro, torre, tabuado, pontes, barril }
}

const TAMANHOS_DA_PECA = { p: 0.78, m: 1, g: 1.32 }

const guardados = new Map<string, HTMLCanvasElement>()
/** Folga em volta do desenho (torres, fumaça, píer), em vezes o lado. */
const FOLGA = 1.5

/**
 * Desenha o lugar com o meio em (x, y). O desenho fica guardado: redesenhar o mapa a cada toque não refaz
 * casa por casa.
 */
export function desenharPovoado(g: Ctx, tipo: TipoDesenhado, visao: Visao, x: number, y: number, semente: number, escala: number) {
  const lado = LADOS[tipo] * FOLGA
  const chave = `${tipo}:${visao}:${semente}:${escala}`
  let tela = guardados.get(chave)
  if (!tela) {
    tela = document.createElement('canvas')
    tela.width = tela.height = Math.round(lado * escala)
    const t = tela.getContext('2d')
    if (!t) return
    t.scale(escala / 2, escala / 2)
    t.translate(lado, lado)
    t.lineCap = t.lineJoin = 'round'
    // Como nas construções da cidade, a vista de cima usa as tintas da fachada.
    pincel(t, visao, semente, coresDe(visao)).povoados[tipo]()
    if (guardados.size > 120) guardados.delete(guardados.keys().next().value!)
    guardados.set(chave, tela)
  }
  g.drawImage(tela, x - lado / 2, y - lado / 2, lado, lado)
}

/** O lado da folha de uma peça: tem de caber telhado, bandeira e fumaça das construções. */
const ladoDaPeca = (p: Peca) => (CONSTRUCOES.includes(p.tipo) ? Math.max(300, raioDaPeca(p) * (p.tipo === 'torre' ? 15 : 9)) : 160)
/** Até onde o desenho de uma peça chega, a partir do meio dela, em unidades do mapa. */
export const alcanceDaPeca = (p: Peca) => (ladoDaPeca(p) / 2) * Math.max(porteDaPeca(p.tipo), 1) * TAMANHOS_DA_PECA[p.tamanho]
export const ALCANCE_DA_ARVORE = 120

/** Quantos pixels de peças guardadas o celular aguenta: de perto cada folha é bem maior. */
const PIXELS_GUARDADOS = 96e6
let pixelsGuardados = 0

/** Uma construção ou enfeite do mapa de cidade, com o meio em (x, y). Também guardado depois de desenhado. */
export function desenharPeca(g: Ctx, p: Peca, visao: Visao, x: number, y: number, escala: number, telhas?: Veu) {
  const lado = ladoDaPeca(p)
  const chave = `peca:${visao}:${p.tipo}:${p.giro}:${p.formato}:${p.tamanho}:${p.telhado}:${p.parede}:${p.semente}:${escala}${telhas ? ':escuro' : ''}`
  let tela = guardados.get(chave)
  if (!tela) {
    tela = document.createElement('canvas')
    tela.width = tela.height = Math.ceil(lado * escala)
    const t = tela.getContext('2d')
    if (!t) return
    t.scale(escala, escala)
    t.translate(lado / 2, lado / 2)
    t.lineCap = t.lineJoin = 'round'
    // Trocar de vista não troca a cor das coisas: a de cima usa as tintas da fachada.
    veu.telhado = telhas
    pincel(t, visao, p.semente * 31 + 7, coresDe(visao)).peca(p)
    veu.telhado = undefined
    pixelsGuardados += tela.width * tela.height
    if (guardados.size > 400 || pixelsGuardados > PIXELS_GUARDADOS) {
      guardados.clear()
      pixelsGuardados = tela.width * tela.height
    }
    guardados.set(chave, tela)
  }
  g.drawImage(tela, x - lado / 2, y - lado / 2, lado, lado)
}
