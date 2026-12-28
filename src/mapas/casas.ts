/**
 * Os lugares do mapa de região, desenhados casa a casa: à mão (pergaminho), pintados com fachada ou vistos de
 * cima. O sorteio parte da posição do lugar, então cada povoado é único e sai sempre igual.
 */
import { TELHADOS, PAREDES, raioDaPeca, type Peca } from './cidade'
import { plantar } from './natureza'
import type { TipoDeLugar } from './regiao'

/** `mao` é o traço do pergaminho; as outras duas o mestre escolhe nos demais estilos. */
export type Visao = 'mao' | 'pintado' | 'cima'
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
  chamine?: boolean
  /** Altura do chão, para as palafitas. */
  z?: number
  /** Sem anexo nem água-furtada. */
  lisa?: boolean
  /** Com ou sem anexo; sem isso, o sorteio decide. */
  puxado?: boolean
}

/** Desenha um povoado ou uma peça com o meio em (0, 0). No mapa de região, em unidades próprias (o dobro das do mapa). */
export function pincel(g: Ctx, visao: Visao, semente: number) {
  let estado = semente % 2147483646 || 1
  const rnd = () => (estado = (estado * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 4; i++) rnd()
  const R = (a: number, b: number) => a + rnd() * (b - a)
  const um = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)]!
  const cor = PALETAS[visao]
  const mao = visao === 'mao'
  const cima = visao === 'cima'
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
  /** Traço de pena, levemente tremido. */
  const traco = (a: XY, b: XY, largura = 1.2, c = TINTA) => {
    const m = entre(a, b, 0.5)
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.025
    g.strokeStyle = c
    g.lineWidth = largura
    g.beginPath()
    g.moveTo(a[0], a[1])
    g.quadraticCurveTo(m[0] + R(-d, d), m[1] + R(-d, d), b[0], b[1])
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
  const moitas = (a: XY, b: XY) => {
    const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6))
    for (let k = 0; k <= n; k++) {
      const v = Math.abs(Math.sin((a[0] + k) * 12.9898 + a[1] * 4.13) * 43758.5453) % 1
      const [x, y] = entre(a, b, k / n)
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
    const [c, s] = [Math.cos(rot), Math.sin(rot)]
    const z0 = o.z ?? 0
    const [x, y] = [o.x, o.y / sen]
    const T = (u: number, v: number, z: number): XYZ => [x + u * c - v * s, y + u * s + v * c, z + z0]
    const pj = (q: XYZ) => P(q)
    const telha = o.telha ?? um(cor.telha)
    const parede = o.parede ?? um(cor.parede)
    const r = d * R(0.36, 0.56)
    const beiral = 3.5
    const caida = cima ? 0 : R(0.04, 0.16) * r
    sombra([T(-l / 2, -d / 2, 0), T(l / 2, -d / 2, 0), T(l / 2, d / 2, 0), T(-l / 2, d / 2, 0)], (h + r * 0.6) * 0.7, z0)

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
          const luz = -nx * 0.34 - 0.06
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
          poli([W(0, 0), W(1, 0), W(1, h * 0.2), W(0, h * 0.2)], tom(cor.pedra, luz))
          if (o.pedra) {
            for (let k = 0; k < (L * h) / 80; k++) {
              const t = R(0, 0.9)
              const z = R(h * 0.2, h * 0.85)
              const larg = R(0.04, 0.1)
              const bloco = [W(t, z), W(t + larg, z), W(t + larg, z + 3.5), W(t, z + 3.5)]
              if (mao) traco(bloco[0]!, bloco[1]!, 0.7)
              else poli(bloco, tom(cor.pedra, R(-0.3, 0.25)))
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
            const j = [W(t - w / 2, z), W(t + w / 2, z), W(t + w / 2, z + alt), W(t - w / 2, z + alt)]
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
          const porta = i === 0 || i === 2
          const wj = Math.min(0.34, 9 / L)
          const aj = h * 0.24
          for (const [andar, z] of (h > 40 ? [h * 0.3, h * 0.68] : [h * 0.36]).entries()) {
            const n = Math.max(1, Math.floor(L / 22))
            for (let k = 0; k < n; k++) {
              const t = (k + 0.5) / n + R(-0.04, 0.04)
              if (porta && andar === 0 && Math.abs(t - 0.5) < 0.22) continue
              janela(t, z, wj, andar ? aj * 0.8 : aj)
            }
          }
          if (f.empena && r > 18 && rnd() < 0.75) janela(0.5, h + r * 0.2, wj * 0.75, r * 0.24)
          if (porta && !f.empena) {
            const w = Math.min(0.3, 10 / L)
            const alt = Math.min(h * 0.6, 19)
            const p = [W(0.5 - w / 2, 0), W(0.5 + w / 2, 0), W(0.5 + w / 2, alt * 0.82), W(0.5, alt), W(0.5 - w / 2, alt * 0.82)]
            poli(p, mao ? '#8b6842' : um(['#6e452a', '#8a3d32', '#3f5a5a', '#5a4a2e']))
            if (mao) contorno(p, 1.4)
            else poli(p, null, cor.viga, 1.8)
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
      const luz = -nx * 0.55 + ny * 0.25 + (d / 2 / len) * 0.62 - 0.5
      const pts = [...beira.map(pj), ...cume.map(pj).reverse()]
      const desenhar = () => {
        poli(pts, tom(telha, Math.max(-0.45, Math.min(0.3, luz * 0.75))))
        const fiadas = Math.max(4, Math.round(Math.hypot(d / 2 + beiral, r) / 5.2))
        g.save()
        caminho(pts)
        g.clip()
        for (let j = 0; j < fiadas; j++) {
          const nivel = (t: number) => beira.map((q, i) => pj([0, 1, 2].map((k) => q[k]! + (cume[i]![k]! - q[k]!) * t) as XYZ))
          const fiada = nivel(j / fiadas)
          const acima = nivel((j + 1) / fiadas)
          const total = Math.hypot(fiada[N]![0] - fiada[0]![0], fiada[N]![1] - fiada[0]![1])
          const n = Math.max(3, Math.round(total / (cima ? 5 : 6.5)))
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
        // Um pouco de musgo perto da beira.
        if (!mao && rnd() < 0.4)
          for (let k = 0; k < 18; k++) {
            const q = entre(pj(beira[1]!), pj(beira[3]!), rnd())
            elipse(q[0] + R(-5, 9), q[1] - R(0, 8), R(1.5, 4), R(1, 2.5), 'rgba(96,120,46,.5)')
          }
        g.restore()
        if (mao) {
          contorno([pts[0]!, ...pts.slice(1, N + 1), ...pts.slice(N + 1)], 1.8)
          if (luz < -0.05) hachura(pts, 4, 0.4)
        } else poli(pts, null, 'rgba(30,14,10,.8)', 1.3)
        const cm = cume.map(pj)
        for (let i = 0; i < N; i++) {
          if (mao) traco(cm[i]!, cm[i + 1]!, 2.6)
          else linha(cm[i]!, cm[i + 1]!, tom(telha, -0.4), 3.4)
        }
      }
      faces.push({ ordem: lado * c > 0 ? 2 : 0, p: ny, desenhar })
    }
    faces.sort((a, b) => a.ordem - b.ordem || a.p - b.p).forEach((f) => f.desenhar())

    if (o.chamine !== false) {
      const u = l * um([-0.28, 0.3])
      const v = d * 0.14
      const zb = h + r * (1 - v / (d / 2)) - 4
      const alt = r * 0.35 + 12
      const q = (du: number, dv: number, z: number) => pj(T(u + du, v + dv, z))
      if (!cima) {
        const frente = [q(-4, 4, zb), q(4, 4, zb), q(4, 4, zb + alt), q(-4, 4, zb + alt)]
        poli(frente, tom(cor.pedra, 0.05), TINTA, 1)
        poli([q(4, -4, zb), q(4, 4, zb), q(4, 4, zb + alt), q(4, -4, zb + alt)], tom(cor.pedra, -0.3), TINTA, 1)
      }
      poli([q(-5, -5, zb + alt), q(5, -5, zb + alt), q(5, 5, zb + alt), q(-5, 5, zb + alt)], tom(cor.pedra, 0.12), TINTA, 1.2)
      poli([q(-2.5, -2.5, zb + alt), q(2.5, -2.5, zb + alt), q(2.5, 2.5, zb + alt), q(-2.5, 2.5, zb + alt)], '#231a14')
      if (rnd() < 0.55) fumaca(q(0, 0, zb + alt + 3))
    }

    // Capim e terra no pé das paredes que dão para quem olha: a casa nasce do chão.
    if (!mao && !cima)
      for (const f of lados) {
        if (f.n[0] * s + f.n[1] * c < 0.05) continue
        const a = pj(T(f.a[0], f.a[1], 0))
        const b = pj(T(f.b[0], f.b[1], 0))
        moitas(a, b)
      }

    if (!o.lisa) agua()
    if (o.puxado ?? (!o.lisa && rnd() < 0.45)) puxado()

    // Água-furtada: a janelinha que sai do telhado.
    function agua() {
      if (rnd() >= 0.6 || c <= 0.4) return
      const u = R(-0.22, 0.22) * l
      const v = d * 0.3
      const z = h + r * (1 - v / (d / 2)) - 2
      const q = (a: number, b: number, zz: number) => pj(T(u + a, v + b, zz))
      if (!cima) {
        const frente = [q(-7.5, 6, z - 4), q(7.5, 6, z - 4), q(7.5, 6, z + 8), q(0, 6, z + 15), q(-7.5, 6, z + 8)]
        poli(frente, mao ? '#efe1bd' : parede, TINTA, 1.3)
        poli([q(-3.5, 6, z), q(3.5, 6, z), q(3.5, 6, z + 8), q(-3.5, 6, z + 8)], cor.janela, TINTA, 1)
      }
      for (const lado of [-1, 1])
        poli(
          [q(lado * 10.5, 9, z + 7), q(0, 9, z + 17), q(0, -9, z + 17), q(lado * 10.5, -9, z + 7)],
          tom(telha, lado < 0 ? 0.22 : -0.22),
          TINTA,
          1.3,
        )
    }
    // Um anexo na frente, para a planta não ser sempre um retângulo.
    function puxado() {
      const u = (rnd() < 0.5 ? -1 : 1) * l * 0.28
      // Sempre do lado de quem olha, mesmo com a casa virada.
      const v = d * 0.55 * (c < 0 ? -1 : 1)
      predio({
        x: x + u * c - v * s,
        y: (y + u * s + v * c) * sen,
        rot: rot + Math.PI / 2,
        l: d * 0.75,
        d: l * 0.36,
        h: h * 0.72,
        telha: rnd() < 0.5 ? telha : um(cor.telha),
        parede,
        pedra: o.pedra,
        z: z0,
        chamine: false,
        lisa: true,
      })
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

  function torre(x: number, ty: number, raio: number, h: number, telha: string | null, pontas = 10, pedra = cor.pedra) {
    const y = ty / sen
    const ang = (i: number) => (i / pontas) * Math.PI * 2 + 0.3
    const roda = (z: number, rr = raio): XY[] =>
      Array.from({ length: pontas }, (_, i) => P([x + rr * Math.cos(ang(i)), y + rr * Math.sin(ang(i)), z]))
    sombra(
      Array.from({ length: pontas }, (_, i): XYZ => [x + raio * Math.cos(ang(i)), y + raio * Math.sin(ang(i)), 0]),
      (h + raio) * 0.55,
    )
    const b = roda(0)
    const t = roda(h)
    if (!cima)
      for (let i = 0; i < pontas; i++) {
        const j = (i + 1) % pontas
        const a = ang(i + 0.5)
        if (Math.sin(a) < 0) continue
        const q = [b[i]!, b[j]!, t[j]!, t[i]!]
        poli(q, tom(pedra, -Math.cos(a) * 0.35 - 0.05))
        for (let k = 0; k < h / 7; k++) {
          const s0 = entre(entre(q[0]!, q[1]!, R(0, 0.7)), entre(q[3]!, q[2]!, R(0, 0.7)), R(0, 0.95))
          linha(s0, [s0[0] + 6, s0[1] + 1], 'rgba(40,30,20,.35)', 1.2)
        }
        if (mao) {
          traco(q[1]!, q[2]!, 1)
          if (Math.cos(a) > 0.3) hachura(q, 3.6)
        }
        if (i % 3 === 1) {
          const m = entre(entre(q[0]!, q[1]!, 0.5), entre(q[3]!, q[2]!, 0.5), 0.62)
          elipse(m[0], m[1], 2.4, 5, cor.janela, TINTA)
        }
      }
    if (!telha) {
      // Sem telhado: o topo com ameias.
      poli(t, tom(pedra, 0.1), TINTA, 1.3)
      poli(roda(h, raio * 0.65), tom(pedra, -0.3), TINTA, 1)
      for (const [mx, my] of t) {
        g.fillStyle = tom(pedra, 0.2)
        g.fillRect(mx - 3, my - 5, 6, 6)
        g.strokeStyle = TINTA
        g.lineWidth = 1
        g.strokeRect(mx - 3, my - 5, 6, 6)
      }
      return
    }
    const ponta = P([x, y, h + raio * 1.9])
    const borda = roda(h - 2, raio + 4)
    const faces = borda.map((q, i) => ({ q: [q, borda[(i + 1) % pontas]!, ponta], a: ang(i + 0.5) })).sort((p, q) => Math.sin(p.a) - Math.sin(q.a))
    for (const f of faces) {
      const q = f.q
      poli(q, tom(telha, -Math.cos(f.a) * 0.3 + (cima ? -Math.sin(f.a) * 0.15 : 0.02)), mao ? TINTA : 'rgba(30,14,10,.6)', 1)
      for (let k = 1; k < 4; k++) linha(entre(q[0]!, q[2]!, k / 4), entre(q[1]!, q[2]!, k / 4), 'rgba(40,18,14,.4)', 0.9)
      if (mao && Math.cos(f.a) > 0.2) hachura(q, 3.6)
    }
    if (!cima) {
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

  function poco(x: number, y: number) {
    const ry = cima ? 15 : 8
    const h = cima ? 0 : 10
    elipse(x, y, 15, ry, tom(cor.pedra, -0.15), TINTA)
    elipse(x, y - h, 15, ry, tom(cor.pedra, 0.15), TINTA)
    elipse(x, y - h, 9, ry * 0.6, '#2a4550', TINTA)
    if (cima) return linha([x - 15, y], [x + 15, y], cor.madeira, 4)
    linha([x - 12, y - h], [x - 12, y - 34], cor.madeira, 3)
    linha([x + 12, y - h], [x + 12, y - 34], cor.madeira, 3)
    poli(
      [
        [x - 20, y - 32],
        [x, y - 47],
        [x + 20, y - 32],
      ],
      um(cor.telha),
      TINTA,
      1.3,
    )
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
      const coisas: [number, () => void][] = []
      for (let i = 0; i < N; i++) {
        const [a, b] = [canto(i), canto(i + 1)]
        const portao = Math.abs((a[0] + b[0]) / 2) < 20 && a[1] > 0
        const [p, q] = portao ? [entre(a, b, 0.33), entre(a, b, 0.67)] : [a, b]
        if (portao) coisas.push([(a[1] + b[1]) / 2, () => (muro(a[0], a[1], p[0], p[1], 30), muro(q[0], q[1], b[0], b[1], 30))])
        else coisas.push([(a[1] + b[1]) / 2, () => muro(a[0], a[1], b[0], b[1], 30)])
        coisas.push([a[1] + 1, () => torre(a[0], a[1], 17, 46, cor.ardosia, 8)])
      }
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
      const casas: XY[] = [
        [-82, -40],
        [66, -54],
        [-52, 52],
        [86, 36],
      ]
      for (const [x, y] of casas) tabuado(0, 0, x, y, 13)
      tabuado(0, 0, R(-20, 20), 130, 13)
      emOrdem(
        casas.map(([x, y]): [number, () => void] => [
          y,
          () => {
            const z = cima ? 0 : 20
            const q = (dx: number, dy: number, zz: number): XY => [x + dx, y + dy - zz * cos]
            if (z)
              for (const [dx, dy] of [
                [-38, -14],
                [38, -14],
                [-38, 22],
                [38, 22],
              ] as const)
                linha(q(dx, dy, 0), q(dx, dy, z), tom(cor.madeira, -0.3), 4)
            poli([q(-42, -18, z), q(42, -18, z), q(42, 26, z), q(-42, 26, z)], cor.madeira, TINTA, 1.3)
            predio({ x, y, l: R(52, 62), d: R(36, 44), h: R(24, 30), rot: R(-0.3, 0.3), z, telha: cor.palha, chamine: false, lisa: true })
          },
        ]),
      )
    },
    forte() {
      const [w, h] = [108, 74]
      const telha = um(cor.telha)
      emOrdem([
        [-h - 2, () => muro(-w, -h, w, -h, 40)],
        [-6, () => muro(-w, -h, -w, h, 40)],
        [-5, () => muro(w, -h, w, h, 40)],
        [-h, () => (torre(-w, -h, 24, 68, telha), torre(w, -h, 24, 68, telha))],
        [-8, () => predio({ x: 8, y: -10, l: 92, d: 62, h: 58, rot: R(-0.15, 0.15), pedra: true, parede: cor.pedra, telha, lisa: true })],
        [-20, () => torre(-52, -22, 21, 100, telha)],
        [h, () => (muro(-w, h, -26, h, 36), muro(26, h, w, h, 36))],
        [h + 1, () => (torre(-26, h, 15, 50, null, 8), torre(26, h, 15, 50, null, 8))],
        [h + 2, () => (torre(-w, h, 24, 60, telha), torre(w, h, 24, 60, telha))],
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
  function horta() {
    const [l, d] = [62, 46]
    poli(
      [
        [-l / 2, -d / 2],
        [l / 2, -d / 2],
        [l / 2, d / 2],
        [-l / 2, d / 2],
      ],
      mao ? '#cdb182' : '#7a5a38',
      mao ? TINTA : undefined,
      1,
    )
    for (let v = -d / 2 + 7; v < d / 2; v += 11)
      for (let u = -l / 2 + 7; u < l / 2; u += 10)
        elipse(u + R(-2, 2), v, 4, 3, mao ? '#7f8248' : um(['#6f9a3a', '#86ad44', '#c7a43a']), mao ? TINTA : undefined)
    cerca(-l / 2 - 4, d / 2 + 6, l / 2 + 4, d / 2 + 6)
  }

  function banca(telha?: string) {
    const c = telha ?? um(['#a8443a', '#3f5f8a', '#56783a', '#c29340'])
    const z = cima ? 0 : 22
    const [l, d] = [36, 20]
    const q = (u: number, v: number, zz: number): XY => [u - l / 2, v - d / 2 - zz * cos]
    poli([q(0, 0, 0), q(l, 0, 0), q(l + 9, d + 4, 0), q(9, d + 4, 0)], 'rgba(30,20,10,.22)')
    if (z) {
      for (const [u, v] of [
        [0, d],
        [l, d],
        [0, 0],
        [l, 0],
      ] as const)
        linha(q(u, v, 0), q(u, v, z), tom(cor.madeira, -0.2), 2.4)
      poli([q(0, 0, 10), q(l, 0, 10), q(l, d, 10), q(0, d, 10)], cor.madeira, TINTA, 1)
    }
    for (let i = 0; i < 10; i++) {
      const [a, b] = q(R(4, l - 4), R(3, d * 0.6), z ? 11 : 0)
      elipse(a, b, 3, 3, um(['#d8552f', '#e8b23c', '#7fa336', '#a34a6a']))
    }
    for (let i = 0; i < 6; i++)
      poli(
        [
          q((i * l) / 6, -3, z),
          q(((i + 1) * l) / 6, -3, z),
          q(((i + 1) * l) / 6, z ? d : d * 0.55, z + (z ? 7 : 0)),
          q((i * l) / 6, z ? d : d * 0.55, z + (z ? 7 : 0)),
        ],
        i % 2 ? '#efe3c4' : mao ? mistura(c, '#e3d0a6', 0.35) : c,
        mao ? TINTA : 'rgba(30,14,10,.5)',
        1,
      )
  }

  function barril(x: number, y: number) {
    const h = cima ? 0 : 11
    if (h) {
      g.fillStyle = cor.madeira
      g.fillRect(x - 5, y - h, 10, h)
      for (const k of [0.75, 0.25]) linha([x - 5, y - h * k], [x + 5, y - h * k], TINTA, 1)
      g.strokeStyle = TINTA
      g.strokeRect(x - 5, y - h, 10, h)
    }
    elipse(x, y - h, 5, h ? 2.6 : 5, tom(cor.madeira, 0.25), TINTA)
  }

  function peca(p: Peca) {
    const v = TAMANHOS_DA_PECA[p.tamanho]
    const rot = (p.giro * Math.PI) / 180
    const escolhida = p.telhado === undefined ? undefined : TELHADOS[p.telhado]!.cor
    const telha = escolhida && (mao ? mistura(escolhida, '#e3d0a6', 0.3) : escolhida)
    const pintada = p.parede === undefined ? undefined : PAREDES[p.parede]!.cor
    const parede = pintada && (mao ? mistura(pintada, '#efe1bd', 0.35) : pintada)
    const pedra = p.parede === PAREDES.length - 1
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
    const redonda = (raio: number, alto: number) => torre(0, 0, raio * v, alto * v, telha ?? um(cor.telha), 10, parede ?? cor.pedra)
    const l = R(64, 80)
    const d = R(46, 56)
    const h = R(32, 40)
    switch (p.tipo) {
      case 'casa':
        return p.formato === 'redonda' ? redonda(25, h) : casa({ l, d, h })
      case 'mansao':
        return p.formato === 'redonda'
          ? redonda(38, 66)
          : casa({ l: 104, d: 62, h: 52, puxado: p.formato !== 'simples' && p.formato !== 'sobrado' ? true : undefined })
      case 'taverna':
        if (p.formato === 'redonda') redonda(36, 54)
        else casa({ l: 96, d: 60, h: 46 })
        barril(52 * v, 30 * v)
        barril(62 * v, 36 * v)
        return barril(58 * v, 24 * v)
      case 'loja':
        if (p.formato === 'redonda') redonda(27, 42)
        else casa({ l: 68, d: 50, h: 36 })
        g.save()
        g.translate(-18 * v, 38 * v)
        banca()
        return g.restore()
      case 'ferraria': {
        if (p.formato === 'redonda') redonda(28, 40)
        else casa({ l: 70, d: 50, h: 32, pedra: parede ? pedra : true }, telha ?? cor.ardosia, parede ?? cor.pedra)
        const [fx, fy] = [-48 * v, 28 * v]
        const gd = g.createRadialGradient(fx, fy, 1, fx, fy, 26)
        gd.addColorStop(0, 'rgba(255,190,70,.95)')
        gd.addColorStop(1, 'rgba(255,90,20,0)')
        g.fillStyle = gd
        g.fillRect(fx - 26, fy - 26, 52, 52)
        g.fillStyle = '#3a3630'
        g.fillRect(fx + 10, fy - 4, 18, 7)
        return g.fillRect(fx + 16, fy, 6, 8)
      }
      case 'templo':
        if (p.formato === 'redonda') return redonda(46, 66)
        casa({ l: 100, d: 60, h: 46, pedra: parede ? pedra : true, lisa: true }, telha ?? cor.ardosia, parede ?? cor.pedra)
        return torre(-Math.cos(rot) * 56 * v, (-Math.sin(rot) * 56 * v + 14) * sen, 22 * v, 96 * v, telha ?? cor.ardosia, 8, parede ?? cor.pedra)
      case 'moinho': {
        torre(0, 0, 28 * v, 68 * v, telha ?? um(cor.telha), 10, parede ?? cor.parede[0]!)
        const [cx, cy] = [0, -62 * v * cos + 26 * v * sen]
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + 0.45
          const em = (t: number, lado: number): XY => [
            cx + Math.cos(a) * t * v - Math.sin(a) * lado * v,
            cy + Math.sin(a) * t * v + Math.cos(a) * lado * v,
          ]
          linha([cx, cy], em(62, 0), tom(cor.madeira, -0.3), 3.5)
          poli([em(16, 0), em(62, 0), em(62, 15), em(16, 15)], mao ? '#efe1bd' : '#e9dfc2', TINTA, 1.2)
          for (let t = 26; t < 62; t += 10) linha(em(t, 0), em(t, 15), cor.madeira, 1.1)
        }
        return elipse(cx, cy, 6, 6, cor.madeira, TINTA)
      }
      case 'torre':
        return redonda(23, 92)
      case 'banca':
        return banca(telha)
      case 'poco':
        return poco(0, 0)
      case 'horta':
        return horta()
      case 'arvore':
        return plantar(g, p.semente % 3 === 0 ? 'pinheiro' : 'folhosa', visao, 0, 0, 17 * v, p.semente, 2)
      case 'praca': {
        const raio = raioDaPeca(p)
        elipse(0, 0, raio, raio * 0.8, mao ? '#d4bd8c' : '#bfa67a')
        for (let i = 0; i < 520 * v * v; i++) {
          const a = R(0, 6.3)
          const q = Math.sqrt(rnd()) * 0.95
          elipse(
            Math.cos(a) * raio * q,
            Math.sin(a) * raio * 0.8 * q,
            R(2.5, 5),
            R(1.8, 3.4),
            um(['rgba(120,100,70,.35)', 'rgba(230,214,170,.5)', 'rgba(90,76,56,.25)']),
          )
        }
      }
    }
  }

  return { povoados, peca, muro, torre, tabuado }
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
    pincel(t, visao, semente).povoados[tipo]()
    if (guardados.size > 120) guardados.delete(guardados.keys().next().value!)
    guardados.set(chave, tela)
  }
  g.drawImage(tela, x - lado / 2, y - lado / 2, lado, lado)
}

/** Uma construção ou enfeite do mapa de cidade, com o meio em (x, y). Também guardado depois de desenhado. */
export function desenharPeca(g: Ctx, p: Peca, visao: Visao, x: number, y: number, escala: number) {
  const lado = p.tipo === 'praca' ? raioDaPeca(p) * 2.2 : Math.max(160, raioDaPeca(p) * 8)
  const chave = `peca:${visao}:${p.tipo}:${p.giro}:${p.formato}:${p.tamanho}:${p.telhado}:${p.parede}:${p.semente}:${escala}`
  let tela = guardados.get(chave)
  if (!tela) {
    tela = document.createElement('canvas')
    tela.width = tela.height = Math.ceil(lado * escala)
    const t = tela.getContext('2d')
    if (!t) return
    t.scale(escala, escala)
    t.translate(lado / 2, lado / 2)
    t.lineCap = t.lineJoin = 'round'
    pincel(t, visao, p.semente * 31 + 7).peca(p)
    if (guardados.size > 700) guardados.clear()
    guardados.set(chave, tela)
  }
  g.drawImage(tela, x - lado / 2, y - lado / 2, lado, lado)
}
