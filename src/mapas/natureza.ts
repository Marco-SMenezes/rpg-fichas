/**
 * Árvores, montanhas, colinas e brejo no mesmo jeito das casas: inclinados, com a luz de cima à esquerda e
 * sombra no chão. Cada tipo tem um punhado de variações desenhadas uma vez e depois carimbadas, porque uma
 * mata tem milhares de árvores.
 */
import { ehMao, ehDeCima } from './visao'
import type { Visao } from './casas'

export type Planta = 'folhosa' | 'pinheiro' | 'pico' | 'colina' | 'junco' | 'seca' | 'pedra' | 'carvalho' | 'outono' | 'florida' | 'palmeira'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

const TINTA = '#3b2a1a'
const VARIACOES = 18
/** Metade do lado da tela de cada variação, em vezes o raio da peça. */
const FOLGA = 2.4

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

const CORES = {
  mao: {
    folha: ['#8f9060', '#7f8250', '#9d9a68', '#858a5c'],
    pinho: ['#6f7650', '#7b8058', '#68704a'],
    tronco: '#6f5232',
    rocha: ['#c3ad85', '#b9a27c', '#cbb891'],
    neve: '#f4ead0',
    relva: '#b9ad74',
    junco: '#77733f',
    carvalho: ['#8f9060', '#7f8250'],
    outono: ['#c29a58', '#b98458', '#c8a866'],
    florida: ['#c9a092', '#d2b0a0'],
    palma: ['#8a9058', '#7d8450'],
  },
  pintado: {
    folha: ['#4d7a35', '#5f8838', '#3e6d37', '#718c36', '#9a8a34'],
    pinho: ['#2f5a3a', '#3a6440', '#294f37'],
    tronco: '#5a3c22',
    rocha: ['#9a8260', '#8c7a62', '#a38a66'],
    neve: '#eef0ee',
    relva: '#7f9148',
    junco: '#8d8a3a',
    carvalho: ['#4d7a35', '#5f8838', '#3e6d37'],
    outono: ['#c8742c', '#b5532f', '#cf9a32'],
    florida: ['#d4809c', '#c96f93', '#e09ab0'],
    palma: ['#3f7d3c', '#528a39'],
  },
}
const coresDe = (visao: Visao) => (ehMao(visao) ? CORES.mao : CORES.pintado)

function pintor(g: Ctx, visao: Visao, semente: number) {
  let estado = semente % 2147483646 || 1
  const rnd = () => (estado = (estado * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 4; i++) rnd()
  const R = (a: number, b: number) => a + rnd() * (b - a)
  const um = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)]!
  const cor = coresDe(visao)
  const mao = ehMao(visao)
  const cima = ehDeCima(visao)
  const clara = (c: string, t: number) => mistura(c, '#fff0c8', t)
  const escura = (c: string, t: number) => mistura(c, mao ? '#4a3018' : '#141a2c', t)

  const caminho = (p: XY[]) => {
    g.beginPath()
    p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
    g.closePath()
  }
  const poli = (p: XY[], fundo: string | CanvasGradient, risco?: string, largura = 1) => {
    caminho(p)
    g.fillStyle = fundo
    g.fill()
    if (risco) {
      g.strokeStyle = risco
      g.lineWidth = largura
      g.stroke()
    }
  }
  const linha = (p: XY[], c: string, largura: number) => {
    g.beginPath()
    p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
    g.strokeStyle = c
    g.lineWidth = largura
    g.stroke()
  }
  const oval = (x: number, y: number, rx: number, ry: number, c: string, giro = 0) => {
    g.fillStyle = c
    g.beginPath()
    g.ellipse(x, y, rx, ry, giro, 0, 7)
    g.fill()
  }
  const sombra = (x: number, y: number, rx: number, ry: number) => oval(x, y, rx, ry, mao ? 'rgba(90,64,32,.22)' : 'rgba(12,20,18,.34)')
  /** Quebra cada trecho em dois, desviando o meio: beiras de pedra e de galho. */
  const rasgada = (p: XY[], forca: number, voltas: number): XY[] => {
    let atual = p
    for (let v = 0; v < voltas; v++) {
      const q: XY[] = []
      for (let i = 0; i < atual.length - 1; i++) {
        const a = atual[i]!
        const b = atual[i + 1]!
        const d = R(-forca, forca)
        q.push(a, [(a[0] + b[0]) / 2 - (b[1] - a[1]) * d, (a[1] + b[1]) / 2 + (b[0] - a[0]) * d])
      }
      q.push(atual[atual.length - 1]!)
      atual = q
    }
    return atual
  }

  /** Um tufo de folhas: várias folhinhas, escuras embaixo e claras na luz. */
  const folhagem = (x: number, y: number, q: number, base: string) => {
    const borda: XY[] = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2
      const k = q * R(0.82, 1.18)
      return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.9]
    })
    borda[11] = borda[0]!
    poli(rasgada(borda, 0.22, 2), escura(base, 0.22), mao ? TINTA : 'rgba(12,24,14,.55)', mao ? 0.9 : 0.7)
    for (let i = 0; i < q * 3.2; i++) {
      const a = R(0, 6.28)
      const d = Math.sqrt(rnd()) * q * 0.82
      const px = x + Math.cos(a) * d - q * 0.1
      const py = y + Math.sin(a) * d * 0.85 - q * 0.12
      const luz = (-(px - x) - (py - y)) / q
      oval(px, py, R(1, 2.3), R(0.7, 1.4), luz > 0.25 ? clara(base, R(0.08, 0.32)) : luz > -0.4 ? base : escura(base, 0.12), R(0, 3))
    }
  }

  function pedregulho(r: number, x: number, y: number) {
    const rocha = um(cor.rocha)
    sombra(x + r * 0.5, y + r * 0.2, r, r * 0.45)
    const p: XY[] = [
      [x - r, y],
      [x - r * R(0.4, 0.7), y - r * R(0.6, 1)],
      [x + r * R(0.1, 0.5), y - r * R(0.7, 1.1)],
      [x + r, y],
    ]
    poli(p, clara(rocha, 0.08), mao ? TINTA : 'rgba(30,20,20,.55)', 0.8)
    poli([p[2]!, p[3]!, [x + r * 0.1, y]], escura(rocha, 0.3))
  }

  /** Árvore de copa redonda, numa das cores dadas. */
  const copa = (r: number, tons: readonly string[]) => {
      const base = um(tons)
      const alto = cima ? 0 : r * R(0.8, 1.15)
      sombra(r * 0.6, r * (cima ? 0.55 : 0.15), r * 1.05, r * (cima ? 0.9 : 0.42))
      if (alto) {
        const t = r * 0.16
        poli(
          [
            [-t * 1.5, 0],
            [-t * 0.7, -alto],
            [t * 0.7, -alto],
            [t * 1.5, 0],
          ],
          cor.tronco,
          TINTA,
          0.8,
        )
        linha(
          [
            [0, -alto * 0.45],
            [r * R(-0.5, 0.5), -alto * 1.05],
          ],
          cor.tronco,
          t,
        )
      }
      const tufos = Array.from({ length: 4 + Math.floor(rnd() * 3) }, (): [number, number, number] => [
        R(-0.55, 0.55) * r,
        R(-0.5, 0.35) * r - alto,
        r * R(0.42, 0.62),
      ])
      tufos.push([0, -alto - r * 0.15, r * 0.7])
      tufos.sort((a, b) => a[1] - b[1]).forEach(([x, y, q]) => folhagem(x, y, q, base))
    }
  const pecas = {
    folhosa: (r) => copa(r, cor.folha),
    carvalho: (r) => copa(r, cor.carvalho),
    outono: (r) => copa(r, cor.outono),
    florida: (r) => copa(r, cor.florida),
    palmeira(r) {
      const base = um(cor.palma)
      const alto = cima ? 0 : r * R(1.45, 1.85)
      const torto = cima ? 0 : r * R(-0.5, 0.5)
      sombra(torto + r * 0.7, r * (cima ? 0.4 : 0.1), r * 0.9, r * (cima ? 0.7 : 0.3))
      if (alto) {
        // O tronco sobe curvado, em anéis que afinam.
        for (let k = 0; k < 9; k++) {
          const t = k / 8
          oval(torto * t * t, -alto * t, r * (0.17 - t * 0.06), r * 0.17, k % 2 ? cor.tronco : clara(cor.tronco, 0.14))
        }
      }
      const giro = R(0, 1)
      const folhas = Array.from({ length: 7 }, (_, i) => giro + (i / 7) * Math.PI * 2).sort((a, b) => Math.sin(a) - Math.sin(b))
      for (const a of folhas) {
        const comp = r * R(1.25, 1.55)
        const cai = cima ? 0 : r * R(0.35, 0.6)
        const fim: XY = [torto + Math.cos(a) * comp, -alto + Math.sin(a) * comp * (cima ? 1 : 0.55) + cai]
        const meio: XY = [(torto + fim[0]) / 2, (-alto + fim[1]) / 2 - (cima ? 0 : r * 0.55)]
        const lado = (s: number): XY => [meio[0] - Math.sin(a) * r * 0.26 * s, meio[1] + Math.cos(a) * r * 0.2 * s]
        g.beginPath()
        g.moveTo(torto, -alto)
        g.quadraticCurveTo(...lado(1), ...fim)
        g.quadraticCurveTo(...lado(-1), torto, -alto)
        g.fillStyle = Math.sin(a) > 0 ? base : escura(base, 0.22)
        g.fill()
        g.strokeStyle = mao ? TINTA : 'rgba(12,30,16,.55)'
        g.lineWidth = 0.7
        g.stroke()
        g.beginPath()
        g.moveTo(torto, -alto)
        g.quadraticCurveTo(...meio, ...fim)
        g.strokeStyle = clara(base, 0.28)
        g.lineWidth = 0.9
        g.stroke()
      }
      for (const [x, y] of [
        [-0.14, 0.08],
        [0.14, 0.1],
        [0, -0.06],
      ] as const)
        oval(torto + x * r, -alto + y * r, r * 0.13, r * 0.13, '#6a4a26')
    },
    pinheiro(r) {
      const base = um(cor.pinho)
      sombra(r * 0.65, r * (cima ? 0.5 : 0.1), r * 0.95, r * (cima ? 0.8 : 0.34))
      if (cima) {
        // De cima, uma estrela de galhos em voltas cada vez menores.
        for (let n = 0; n < 3; n++) {
          const raio = r * (1 - n * 0.28)
          const pontas = 9
          const giro = R(0, 6)
          const p: XY[] = Array.from({ length: pontas * 2 }, (_, i) => {
            const a = giro + (i / (pontas * 2)) * Math.PI * 2
            const k = raio * (i % 2 ? R(0.55, 0.68) : R(0.9, 1.1))
            return [Math.cos(a) * k - n * 0.6, Math.sin(a) * k - n * 0.6]
          })
          poli(p, n === 2 ? clara(base, 0.14) : n ? base : escura(base, 0.2), 'rgba(10,22,14,.5)', 0.7)
        }
        return
      }
      const alto = r * R(2, 2.6)
      linha(
        [
          [0, 0],
          [0, -alto * 0.3],
        ],
        cor.tronco,
        r * 0.24,
      )
      const andares = 4
      for (let n = 0; n < andares; n++) {
        const pe = -alto * (0.16 + n * 0.19)
        const larg = r * (0.95 - n * 0.17)
        const topo = n === andares - 1 ? -alto : pe - alto * 0.34
        const beira = rasgada(
          [
            [-larg, pe + R(-1, 1.5)],
            [-larg * 0.45, pe - 1],
            [0, pe + R(0, 2)],
            [larg * 0.45, pe - 1],
            [larg, pe + R(-1, 1.5)],
          ],
          0.28,
          2,
        )
        const p: XY[] = [[R(-0.6, 0.6), topo], ...beira]
        poli(p, base, mao ? TINTA : 'rgba(10,22,14,.55)', mao ? 0.9 : 0.7)
        poli([[0, topo], ...beira.slice(beira.length / 2)], escura(base, 0.3))
        for (let k = 0; k < 6; k++) {
          const x = R(-larg * 0.7, 0)
          const y = R(pe - (pe - topo) * 0.45, pe - 1)
          linha(
            [
              [x, y],
              [x - R(1.5, 3), y + R(2, 3.5)],
            ],
            clara(base, 0.22),
            0.9,
          )
        }
      }
    },
    pico(r) {
      const rocha = um(cor.rocha)
      const alto = r * R(1.15, 1.75)
      const nevado = alto > r * 1.42
      // De cima, a sombra é curta, para não cair sobre a montanha vizinha.
      if (cima) sombra(r * 0.2, r * 0.18, r * 1.05, r * 0.95)
      else if (mao) sombra(r * 0.45, 0, r * 1.25, r * 0.3)
      // O pé some no chão, para a montanha não parecer colada por cima.
      const pe = (y0: number, y1: number, c: string) => {
        const gd = g.createLinearGradient(0, y0, 0, y1)
        gd.addColorStop(0, c)
        gd.addColorStop(1, `${c}00`)
        return gd
      }
      if (cima) {
        const n = 7
        const giro = R(0, 6)
        const cume: XY = [R(-0.12, 0.12) * r, R(-0.12, 0.12) * r]
        const borda: XY[] = Array.from({ length: n }, (_, i) => {
          const a = giro + (i / n) * Math.PI * 2
          const k = r * R(0.85, 1.25)
          return [Math.cos(a) * k, Math.sin(a) * k * 0.92]
        })
        // Cada aresta é sorteada uma vez só: as duas faces encostam nela, sem vão entre os gomos.
        const arestas = borda.map((p) => rasgada([cume, p], 0.14, 2))
        for (let i = 0; i < n; i++) {
          const a = borda[i]!
          const b = borda[(i + 1) % n]!
          const aresta = arestas[i]!
          const meio = Math.atan2((a[1] + b[1]) / 2, (a[0] + b[0]) / 2)
          const luz = Math.cos(meio + (3 * Math.PI) / 4)
          const face = [...aresta, ...rasgada([a, b], 0.2, 2), ...[...arestas[(i + 1) % n]!].reverse()]
          poli(face, luz > 0 ? clara(rocha, luz * 0.35) : escura(rocha, -luz * 0.5))
          if (nevado) {
            const ate = (p: XY): XY => [cume[0] + (p[0] - cume[0]) * 0.34, cume[1] + (p[1] - cume[1]) * 0.34]
            poli([cume, ...rasgada([ate(a), ate(b)], 0.4, 2)], luz > 0 ? cor.neve : mistura(cor.neve, '#8c96a8', 0.45))
          }
        }
        // Os riscos vão depois de todas as faces, por cima das emendas.
        for (const aresta of arestas) linha(aresta, 'rgba(40,28,16,.5)', 1)
        return
      }
      const topo: XY = [R(-0.22, 0.22) * r, -alto]
      const ombro: XY = [topo[0] - r * R(0.4, 0.6), -alto * R(0.45, 0.66)]
      const esq = rasgada([[-r * 1.2, 2], ombro, topo], 0.13, 3)
      const dir = rasgada([topo, [topo[0] + r * R(0.4, 0.65), -alto * R(0.4, 0.62)], [r * 1.2, 2]], 0.13, 3)
      const crista = rasgada(
        [topo, [topo[0] + r * R(0, 0.22), -alto * 0.55], [topo[0] - r * R(0.02, 0.2), -alto * 0.26], [topo[0] + r * R(0, 0.3), 2]],
        0.18,
        3,
      )
      poli([...esq, ...dir], pe(-alto * 0.25, r * 0.18, clara(rocha, 0.12)))
      poli([...crista, ...[...dir].reverse()], pe(-alto * 0.25, r * 0.18, escura(rocha, 0.34)))
      // Sulcos que descem do cume.
      for (let k = 0; k < 9; k++) {
        const lado = k < 5 ? -1 : 1
        const x = topo[0] + lado * R(0.05, 0.75) * r
        const y = -alto * R(0.1, 0.6)
        linha(
          rasgada(
            [
              [x, y],
              [x + lado * R(1, r * 0.25), y + R(6, alto * 0.3)],
            ],
            0.2,
            2,
          ),
          lado < 0 ? 'rgba(60,44,28,.4)' : 'rgba(20,16,24,.45)',
          1,
        )
      }
      if (nevado) {
        const linhaDaNeve = -alto * 0.68
        const acima = (p: XY[]) => p.filter((q) => q[1] < linhaDaNeve)
        const e = acima(esq)
        const d = acima(dir)
        if (e.length && d.length) {
          const borda = rasgada(
            [
              d[d.length - 1]!,
              [topo[0] + r * 0.12, linhaDaNeve + R(2, 9)],
              [topo[0] - r * 0.05, linhaDaNeve - R(0, 6)],
              [topo[0] - r * 0.2, linhaDaNeve + R(2, 10)],
              e[0]!,
            ],
            0.22,
            2,
          )
          poli([...e, ...d, ...borda], cor.neve)
          poli([...crista.filter((q) => q[1] < linhaDaNeve), ...[...d].reverse()], mistura(cor.neve, mao ? '#b59a70' : '#8c96a8', 0.5))
        }
      }
      const risco = mao ? TINTA : 'rgba(30,20,20,.22)'
      linha(
        esq.filter((q) => q[1] < -alto * 0.12),
        risco,
        mao ? 1.8 : 1.1,
      )
      linha(
        dir.filter((q) => q[1] < -alto * 0.12),
        risco,
        mao ? 1.8 : 1.1,
      )
      linha(
        crista.filter((q) => q[1] < -alto * 0.2),
        risco,
        mao ? 1.1 : 0.8,
      )
      if (mao) for (let k = 0; k < 6; k++) pedregulho(R(2, 4.5), R(-r, r), R(-3, 7))
      else {
        const some = g.createLinearGradient(0, -alto * 0.3, 0, 2)
        some.addColorStop(0, 'rgba(0,0,0,0)')
        some.addColorStop(1, '#000')
        g.globalCompositeOperation = 'destination-out'
        g.fillStyle = some
        g.fillRect(-r * 2, -alto * 0.3, r * 4, r * 2)
        g.globalCompositeOperation = 'source-over'
      }
    },
    colina(r) {
      sombra(r * 0.3, r * (cima ? 0.15 : 0), r * 1.15, r * (cima ? 0.8 : 0.22))
      const alto = cima ? r * 0.75 : r * R(0.5, 0.75)
      const gd = g.createRadialGradient(-r * 0.4, -alto * 0.8, 1, 0, cima ? 0 : -alto * 0.2, r * 1.2)
      gd.addColorStop(0, clara(cor.relva, 0.25))
      gd.addColorStop(0.7, cor.relva)
      gd.addColorStop(1, `${cor.relva}00`)
      g.fillStyle = gd
      g.beginPath()
      if (cima) g.ellipse(0, 0, r * 1.1, alto, 0, 0, 7)
      else {
        g.moveTo(-r * 1.2, 3)
        g.bezierCurveTo(-r * 0.55, -alto * 1.3, r * 0.45, -alto * 1.35, r * 1.2, 3)
      }
      g.fill()
      // Lado de sombra, beira de terra e moitas: relevo, e não uma bolha lisa.
      if (!cima) {
        const lombo: XY[] = rasgada(
          [
            [-r * 1.15, 3],
            [-r * R(0.4, 0.7), -alto * R(0.55, 0.85)],
            [r * R(-0.2, 0.1), -alto],
            [r * R(0.4, 0.7), -alto * R(0.5, 0.8)],
            [r * 1.15, 3],
          ],
          0.14,
          3,
        )
        const cume = lombo[Math.floor(lombo.length / 2)]!
        poli([...lombo.slice(Math.floor(lombo.length / 2)), [r * 0.05, 2], cume], `${escura(cor.relva, 0.45)}66`)
        linha(lombo.slice(2, -2), mao ? TINTA : `${escura(cor.relva, 0.55)}bb`, mao ? 1.4 : 1)
        if (rnd() < 0.55) pedregulho(R(2.5, 4.5), R(-r * 0.5, r * 0.6), R(-alto * 0.35, -1))
      }
      for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) folhagem(R(-r * 0.8, r * 0.8), R(-alto * 0.3, 2), R(2.2, 3.6), um(cor.folha))
      for (let i = 0; i < 16; i++) {
        const x = R(-r * 0.7, r * 0.8)
        const y = cima ? R(-alto * 0.6, alto * 0.6) : R(-alto * 0.7 * (1 - Math.abs(x) / r), -1)
        linha(
          [
            [x, y],
            [x + R(-1, 1), y - R(2, 4)],
          ],
          x > 0 ? escura(cor.relva, 0.35) : escura(cor.relva, 0.18),
          0.9,
        )
      }
    },
    junco(r) {
      // À mão, cada moita leva a sua água; nos outros, a água já está pintada no chão.
      const poca = [R(-3, 3), r * R(0.9, 1.3), r * R(0.3, 0.5)] as const
      if (mao) oval(poca[0], 3, poca[1], poca[2], 'rgba(98,128,122,.6)')
      for (let i = 0; i < 9; i++) {
        const x = R(-r * 0.8, r * 0.8)
        const y = R(-1, 3)
        const alto = cima ? R(3, 6) : R(6, r * 1.1)
        const vira = R(-4, 4)
        g.strokeStyle = i % 3 ? cor.junco : escura(cor.junco, 0.3)
        g.lineWidth = 1.2
        g.beginPath()
        g.moveTo(x, y)
        g.quadraticCurveTo(x, y - alto * 0.7, x + vira, y - alto)
        g.stroke()
        if (i % 4 === 0) oval(x + vira, y - alto, 1.3, 3, '#6a4424', vira * 0.1)
      }
    },
    seca(r) {
      sombra(r * 0.4, 1, r * 0.6, r * 0.2)
      const galho = (x: number, y: number, ang: number, comp: number, grosso: number) => {
        const x2 = x + Math.cos(ang) * comp
        const y2 = y + Math.sin(ang) * comp
        linha(
          [
            [x, y],
            [x2, y2],
          ],
          mao ? TINTA : '#4a3a2a',
          grosso,
        )
        if (grosso > 1) for (const lado of [-1, 1]) galho(x2, y2, ang + lado * R(0.3, 0.9), comp * R(0.55, 0.75), grosso * 0.6)
      }
      galho(0, 0, -Math.PI / 2 + R(-0.2, 0.2), r * 0.9, r * 0.22)
    },
    pedra: (r) => pedregulho(r, 0, 0),
  } satisfies Record<Planta, (r: number) => void>
  return pecas
}

const guardadas = new Map<string, HTMLCanvasElement>()

/**
 * Carimba uma peça com o pé em (x, y). `r` é a meia largura em unidades do mapa; `n` escolhe a variação,
 * então o mesmo ponto recebe sempre a mesma.
 */
export function plantar(g: Ctx, planta: Planta, visao: Visao, x: number, y: number, r: number, n: number, escala: number) {
  const tamanho = Math.max(2, Math.round(r))
  const variacao = Math.abs(n) % VARIACOES
  const chave = `${planta}:${visao}:${tamanho}:${variacao}:${escala}`
  const lado = tamanho * FOLGA * 2
  let tela = guardadas.get(chave)
  if (!tela) {
    tela = document.createElement('canvas')
    tela.width = tela.height = Math.ceil(lado * escala)
    const t = tela.getContext('2d')
    if (!t) return
    t.scale(escala, escala)
    // O pé fica no terço de baixo: montanha e pinheiro sobem mais do que descem.
    t.translate(lado / 2, lado * 0.7)
    t.lineCap = t.lineJoin = 'round'
    pintor(t, visao, (variacao + 1) * 7919 + planta.length * 104729)[planta](tamanho)
    if (guardadas.size > 600) guardadas.clear()
    guardadas.set(chave, tela)
  }
  g.drawImage(tela, x - lado / 2, y - lado * 0.7, lado, lado)
}
