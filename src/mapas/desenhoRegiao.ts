/**
 * Desenha o mapa de região num canvas, nos três estilos. Tudo sai dos dados e de um ruído fixo, então o mesmo
 * mapa dá sempre o mesmo desenho. O fundo (terreno) fica guardado enquanto o terreno e o estilo não mudam.
 */
import { COLUNAS, LINHAS, distanciaAoTraco, type EstiloDeRegiao, type Lugar, type Ponto, type Regiao, type TipoDeLugar } from './regiao'

/** Uma célula do terreno, em unidades do desenho. */
export const CELULA = 25
export const LARGURA = COLUNAS * CELULA
export const ALTURA = LINHAS * CELULA
/** Pixels do canvas por unidade do desenho. */
export const ESCALA = 1.2

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

// ---- ruído fixo ----
const RUIDO = (() => {
  const p = new Float32Array(65536)
  let s = 7
  for (let i = 0; i < p.length; i++) p[i] = (s = (s * 16807) % 2147483647) / 2147483647
  return p
})()
const no = (a: number, b: number) => RUIDO[((a & 255) << 8) | (b & 255)]!
function ruido(x: number, y: number) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = (x - xi) * (x - xi) * (3 - 2 * (x - xi))
  const v = (y - yi) * (y - yi) * (3 - 2 * (y - yi))
  return (no(xi, yi) * (1 - u) + no(xi + 1, yi) * u) * (1 - v) + (no(xi, yi + 1) * (1 - u) + no(xi + 1, yi + 1) * u) * v
}
function fbm(x: number, y: number, oitavas = 4) {
  let s = 0
  for (let i = 0, a = 0.5, f = 1; i < oitavas; i++, a *= 0.5, f *= 2.03) s += a * ruido(x * f, y * f)
  return s
}
/** Sorteio que depende só do lugar: mexer no mapa não embaralha o resto. */
function sorteio(i: number, j: number, k = 0) {
  let s = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k + 1, 2147483647)) | 0
  s = Math.imul(s ^ (s >>> 13), 1274126177)
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296
}

// ---- terreno ----
const celula = (r: Regiao, x: number, y: number) => r.terreno[Math.max(0, Math.min(LINHAS - 1, y)) * COLUNAS + Math.max(0, Math.min(COLUNAS - 1, x))]!
/** Quanto (0 a 1) o ponto é de um desses terrenos, com as beiras irregulares. */
function quanto(r: Regiao, letras: string, X: number, Y: number, dx: number, dy: number) {
  const u = (X + dx) / CELULA - 0.5
  const v = (Y + dy) / CELULA - 0.5
  const x = Math.floor(u)
  const y = Math.floor(v)
  const fx = u - x
  const fy = v - y
  const q = (a: number, b: number) => (letras.includes(celula(r, a, b)) ? 1 : 0)
  return (q(x, y) * (1 - fx) + q(x + 1, y) * fx) * (1 - fy) + (q(x, y + 1) * (1 - fx) + q(x + 1, y + 1) * fx) * fy
}
const torto = (X: number, Y: number): XY => [(fbm(X / 55 + 11, Y / 55, 4) - 0.47) * 56, (fbm(X / 55, Y / 55 + 29, 4) - 0.47) * 56]
const emTerra = (r: Regiao, X: number, Y: number) => quanto(r, 'cmhsb', X, Y, ...torto(X, Y)) > 0.5

/** Distância (em unidades) de cada ponto de uma grade até onde `alvo` vale. */
function distancias(w: number, h: number, passo: number, alvo: (i: number) => boolean) {
  const d = new Float32Array(w * h)
  for (let i = 0; i < d.length; i++) d[i] = alvo(i) ? 0 : 1e6
  const ver = (i: number, j: number, c: number) => {
    if (d[j]! + c < d[i]!) d[i] = d[j]! + c
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (x) ver(i, i - 1, 1)
      if (y) ver(i, i - w, 1)
      if (x && y) ver(i, i - w - 1, 1.41)
      if (y && x < w - 1) ver(i, i - w + 1, 1.41)
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (x < w - 1) ver(i, i + 1, 1)
      if (y < h - 1) ver(i, i + w, 1)
      if (x < w - 1 && y < h - 1) ver(i, i + w + 1, 1.41)
      if (y < h - 1 && x) ver(i, i + w - 1, 1.41)
    }
  for (let i = 0; i < d.length; i++) d[i] = d[i]! * passo
  return d
}

const mistura = (a: number[], b: number[], t: number) => {
  const k = t < 0 ? 0 : t > 1 ? 1 : t
  return [a[0]! + (b[0]! - a[0]!) * k, a[1]! + (b[1]! - a[1]!) * k, a[2]! + (b[2]! - a[2]!) * k]
}

function novaTela(w: number, h: number) {
  const t = document.createElement('canvas')
  t.width = w
  t.height = h
  return t
}

/** Preenche uma tela menor pixel a pixel e devolve-a; o desenho amplia. */
function porPixel(res: number, cor: (X: number, Y: number, i: number, x: number, y: number) => number[]) {
  const w = Math.round(LARGURA * res)
  const h = Math.round(ALTURA * res)
  const tela = novaTela(w, h)
  const g = tela.getContext('2d')!
  const im = g.createImageData(w, h)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const c = cor(x / res, y / res, i, x, y)
      im.data[i * 4] = c[0]!
      im.data[i * 4 + 1] = c[1]!
      im.data[i * 4 + 2] = c[2]!
      im.data[i * 4 + 3] = 255
    }
  g.putImageData(im, 0, 0)
  return tela
}

function papel(X: number, Y: number, base: number[]) {
  const m = fbm(X / 220, Y / 220) - 0.47
  const f = fbm(X / 4.5, Y / 4.5, 2) - 0.37
  const ex = X / LARGURA - 0.5
  const ey = Y / ALTURA - 0.5
  const v = (ex * ex * 3 + ey * ey * 3) ** 2 * 38
  return [base[0]! + m * 44 + f * 20 - v, base[1]! + m * 44 + f * 19 - v * 1.15, base[2]! + m * 36 + f * 16 - v * 1.3]
}

const TINTA = '#3f2d1b'

function fundoPergaminho(r: Regiao) {
  const res = 1
  const w = LARGURA
  const h = ALTURA
  const terra = new Uint8Array(w * h)
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) terra[i] = emTerra(r, x, y) ? 1 : 0
  const ateTerra = distancias(w, h, 1, (i) => !!terra[i])
  const ateMar = distancias(w, h, 1, (i) => !terra[i])
  return porPixel(res, (X, Y, i) => {
    const c = papel(X, Y, [222, 203, 161])
    if (terra[i]) return ateMar[i]! < 2.2 ? [63, 45, 27] : c
    let mar = mistura(c, [98, 128, 122], 0.34)
    const d = ateTerra[i]!
    // Linhas d'água, mais fracas quanto mais longe da costa.
    for (const [linha, forca] of [
      [9, 0.65],
      [21, 0.45],
      [38, 0.3],
      [58, 0.18],
    ] as const)
      if (Math.abs(d - linha) < 1.3) mar = mistura(mar, [63, 45, 27], forca)
    return mar
  })
}

function fundoPintado(r: Regiao) {
  const res = 0.9
  const w = Math.round(LARGURA * res)
  const h = Math.round(ALTURA * res)
  const n = w * h
  const terra = new Uint8Array(n)
  const serra = new Float32Array(n)
  const colina = new Float32Array(n)
  const brejo = new Float32Array(n)
  const serraCheia = new Uint8Array(n)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const X = x / res
      const Y = y / res
      const [dx, dy] = torto(X, Y)
      terra[i] = quanto(r, 'cmhsb', X, Y, dx, dy) > 0.5 ? 1 : 0
      serra[i] = quanto(r, 's', X, Y, dx, dy)
      serraCheia[i] = serra[i]! > 0.5 ? 1 : 0
      colina[i] = quanto(r, 'h', X, Y, dx, dy)
      brejo[i] = quanto(r, 'b', X, Y, dx, dy)
    }
  const passo = 1 / res
  const ateTerra = distancias(w, h, passo, (i) => !!terra[i])
  const ateMar = distancias(w, h, passo, (i) => !terra[i])
  const foraDaSerra = distancias(w, h, passo, (i) => !serraCheia[i])
  const E = new Float32Array(n)
  const M = new Float32Array(n)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const X = x / res
      const Y = y / res
      // Quanto mais para dentro da mancha de montanha, mais alto.
      const m = Math.min(1, serra[i]! * 0.55 + Math.min(foraDaSerra[i]!, 60) / 75)
      M[i] = m
      let e = fbm(X / 150, Y / 150, 4) * 24
      if (m > 0.02) {
        const crista = 1 - Math.abs(fbm(X / 62 + 9, Y / 62, 4) * 2.06 - 1)
        e += m * (crista * crista * 78 + fbm(X / 26, Y / 26, 3) * 12) + m * 62
      }
      if (colina[i]! > 0.02) e += colina[i]! * Math.max(0, fbm(X / 30, Y / 30, 3) - 0.28) * 90
      E[i] = e
    }
  return porPixel(res, (X, Y, i, x, y) => {
    const dx = E[i + (x < w - 2 ? 2 : 0)]! - E[i - (x > 1 ? 2 : 0)]!
    const dy = E[i + (y < h - 2 ? 2 * w : 0)]! - E[i - (y > 1 ? 2 * w : 0)]!
    const nx = -dx * 0.2
    const ny = -dy * 0.2
    const luz = (-0.55 * nx - 0.6 * ny + 0.58) / Math.hypot(nx, ny, 1)
    const m = M[i]!
    const grao = fbm(X / 6, Y / 6, 2) - 0.37
    if (!terra[i]) {
      const d = ateTerra[i]!
      let a = mistura([44, 84, 100], [24, 50, 70], (d - 30) / 110)
      a = mistura(a, [96, 146, 144], 1 - d / 40)
      const onda = (fbm(X / 8, Y / 3.4, 2) - 0.37) * 15
      a = [a[0]! + onda, a[1]! + onda, a[2]! + onda]
      return d < 9 ? mistura(a, [198, 214, 204], (1 - d / 9) * 1.6 * fbm(X / 7, Y / 7, 2)) : a
    }
    let c = mistura([92, 112, 62], [145, 142, 84], (fbm(X / 90 + 3, Y / 90 + 7) - 0.3) * 2.6)
    c = mistura(c, [170, 148, 100], (fbm(X / 190 + 20, Y / 190) - 0.5) * 3.2)
    c = mistura(c, [112, 98, 78], (m - 0.22) * 2.4)
    c = mistura(c, [140, 133, 122], (E[i]! - 62) / 40)
    if (E[i]! > 90) c = mistura(c, [236, 239, 242], (E[i]! - 112 + fbm(X / 14, Y / 14, 3) * 36 - 17) / 16)
    if (brejo[i]! > 0.05) c = mistura(c, fbm(X / 17, Y / 13, 3) > 0.53 ? [58, 88, 88] : [88, 98, 62], (brejo[i]! - 0.15) * 2.2)
    c = mistura(c, [190, 170, 124], (1 - ateMar[i]! / 14) * (1 - m))
    const s = 0.5 + luz * 0.88
    return [c[0]! * s + grao * 26, c[1]! * s + grao * 26, c[2]! * s + grao * 20]
  })
}

// ---- hexágonos ----
const RAIO = 45
function hexagonos(r: Regiao) {
  const dx = RAIO * Math.sqrt(3)
  const dy = RAIO * 1.5
  const todos: { x: number; y: number; t: string }[] = []
  for (let j = -1; j * dy < ALTURA + RAIO; j++)
    for (let i = -1; i * dx < LARGURA + RAIO; i++) {
      const x = i * dx + (j & 1 ? dx / 2 : 0)
      const y = j * dy + 18
      // O terreno do hexágono é o que mais aparece dentro dele.
      const votos: Record<string, number> = {}
      for (const [a, b] of [
        [0, 0],
        [0, -24],
        [21, -12],
        [21, 12],
        [0, 24],
        [-21, 12],
        [-21, -12],
      ] as const) {
        const t = celula(r, Math.floor((x + a) / CELULA), Math.floor((y + b) / CELULA))
        votos[t] = (votos[t] ?? 0) + (a || b ? 1 : 1.5)
      }
      todos.push({ x, y, t: Object.entries(votos).sort((a, b) => b[1] - a[1])[0]![0] })
    }
  return todos
}
function hexagono(g: Ctx, x: number, y: number, raio = RAIO) {
  g.beginPath()
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k - Math.PI / 2
    g[k ? 'lineTo' : 'moveTo'](x + raio * Math.cos(a), y + raio * Math.sin(a))
  }
  g.closePath()
}
function fundoHexagonos(r: Regiao) {
  const tela = novaTela(LARGURA, ALTURA)
  const g = tela.getContext('2d')!
  g.drawImage(
    porPixel(0.5, (X, Y) => papel(X, Y, [224, 210, 176])),
    0,
    0,
    LARGURA,
    ALTURA,
  )
  const cor: Record<string, string> = { c: '#cfc489', a: '#8fada8', s: '#bca882', h: '#c4b17a', m: '#98a06a', b: '#a8ab7c' }
  const todos = hexagonos(r)
  todos.forEach((q, n) => {
    hexagono(g, q.x, q.y)
    g.globalAlpha = 0.88
    g.fillStyle = cor[q.t]!
    g.fill()
    g.globalAlpha = 1
    g.save()
    g.clip()
    for (let k = 0; k < 35; k++) {
      g.fillStyle = sorteio(n, k, 1) < 0.5 ? 'rgba(255,248,220,.14)' : 'rgba(70,52,28,.09)'
      g.beginPath()
      g.arc(q.x + (sorteio(n, k, 2) - 0.5) * 2 * RAIO, q.y + (sorteio(n, k, 3) - 0.5) * 2 * RAIO, 1 + sorteio(n, k, 4) * 3, 0, 7)
      g.fill()
    }
    g.restore()
  })
  g.strokeStyle = 'rgba(63,45,27,.35)'
  g.lineWidth = 1.3
  for (const q of todos) {
    hexagono(g, q.x, q.y)
    g.stroke()
  }
  return tela
}

// ---- desenhos a tinta ----
function linha(g: Ctx, p: XY[], fechar = false) {
  g.beginPath()
  p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
  if (fechar) g.closePath()
}
/** Linha tremida, partindo sempre igual do mesmo lugar. */
function tremida(p: XY[], forca: number, voltas = 3): XY[] {
  let atual = p
  for (let v = 0; v < voltas; v++) {
    const q: XY[] = []
    for (let i = 0; i < atual.length - 1; i++) {
      const a = atual[i]!
      const b = atual[i + 1]!
      const d = (sorteio(Math.round(a[0] * 3), Math.round(b[1] * 3), v) - 0.5) * 2 * forca
      q.push(a, [(a[0] + b[0]) / 2 - (b[1] - a[1]) * d, (a[1] + b[1]) / 2 + (b[0] - a[0]) * d])
    }
    q.push(atual[atual.length - 1]!)
    atual = q
  }
  return atual
}
/** Curva suave que passa pelos pontos (Catmull-Rom). */
function suave(p: XY[], n = 10): XY[] {
  const out: XY[] = []
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i]!
    const b = p[i]!
    const c = p[i + 1]!
    const d = p[i + 2] ?? c
    for (let j = 0; j < n; j++) {
      const t = j / n
      const k = (e: 0 | 1) =>
        0.5 * (2 * b[e] + (-a[e] + c[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (-a[e] + 3 * b[e] - 3 * c[e] + d[e]) * t * t * t)
      out.push([k(0), k(1)])
    }
  }
  out.push(p[p.length - 1]!)
  return out
}

function montanha(g: Ctx, x: number, y: number, w: number, h: number, neve: boolean) {
  const px = x + (sorteio(x | 0, y | 0, 5) - 0.5) * w * 0.24
  const topo = y - h
  const esq = tremida(
    [
      [x - w, y],
      [x - w * 0.45, y - h * 0.55],
      [px, topo],
    ],
    0.09,
  )
  const dir = tremida(
    [
      [px, topo],
      [x + w * 0.5, y - h * 0.45],
      [x + w, y],
    ],
    0.09,
  )
  const crista = tremida(
    [
      [px, topo],
      [px + w * 0.12, y - h * 0.55],
      [px - w * 0.02, y - h * 0.3],
      [px + w * 0.14, y],
    ],
    0.14,
  )
  linha(g, [...esq, ...dir], true)
  g.fillStyle = '#dcc89c'
  g.fill()
  linha(g, [...crista, ...[...dir].reverse()], true)
  g.fillStyle = neve ? '#a9906a' : '#b29a72'
  g.fill()
  g.save()
  g.clip()
  g.strokeStyle = 'rgba(63,45,27,.55)'
  g.lineWidth = 1.3
  for (let k = -w; k < w * 1.6; k += 6.5) {
    linha(g, [
      [px + k, topo],
      [px + k - h * 0.5, y + 6],
    ])
    g.stroke()
  }
  g.restore()
  if (neve) {
    linha(
      g,
      [
        [px, topo],
        [x - w * 0.3, y - h * 0.62],
        [px - w * 0.08, y - h * 0.68],
        [px, y - h * 0.55],
        [px + w * 0.14, y - h * 0.68],
        [x + w * 0.3, y - h * 0.63],
      ],
      true,
    )
    g.fillStyle = '#f2e8cd'
    g.fill()
  }
  g.strokeStyle = TINTA
  g.lineWidth = 2.6
  g.lineJoin = 'round'
  linha(g, esq)
  g.stroke()
  linha(g, dir)
  g.stroke()
  g.lineWidth = 1.4
  linha(g, crista)
  g.stroke()
}
function colina(g: Ctx, x: number, y: number, w: number) {
  g.strokeStyle = TINTA
  g.lineWidth = 1.8
  g.beginPath()
  g.moveTo(x - w, y)
  g.quadraticCurveTo(x, y - w * 1.25, x + w, y)
  g.stroke()
  g.lineWidth = 1
  for (let i = 0; i < 4; i++) {
    linha(g, [
      [x + w * 0.15 + i * 4, y - w * 0.5 + i * 3.5],
      [x + w * 0.1 + i * 4, y - 2],
    ])
    g.stroke()
  }
}
function arvore(g: Ctx, x: number, y: number, raio: number, cor: string) {
  g.strokeStyle = TINTA
  g.lineWidth = 1.6
  linha(g, [
    [x, y],
    [x, y + raio * 0.8],
  ])
  g.stroke()
  g.beginPath()
  const n = 8
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const rr = raio * (0.85 + sorteio(x | 0, y | 0, i % n) * 0.3)
    const ax = x + Math.cos(a) * rr
    const ay = y - raio * 0.35 + Math.sin(a) * rr * 1.05
    if (i) g.quadraticCurveTo(x + Math.cos(a - Math.PI / n) * rr * 1.25, y - raio * 0.35 + Math.sin(a - Math.PI / n) * rr * 1.3, ax, ay)
    else g.moveTo(ax, ay)
  }
  g.fillStyle = cor
  g.fill()
  g.stroke()
  g.fillStyle = 'rgba(63,45,27,.32)'
  g.beginPath()
  g.ellipse(x + raio * 0.33, y - raio * 0.1, raio * 0.45, raio * 0.62, -0.4, 0, 7)
  g.fill()
}
function copa(g: Ctx, x: number, y: number, raio: number) {
  const t = sorteio(x | 0, y | 0, 9) * 22 - 10
  const gd = g.createRadialGradient(x - raio * 0.4, y - raio * 0.45, 1, x, y, raio * 1.1)
  gd.addColorStop(0, `rgb(${108 + t},${134 + t},66)`)
  gd.addColorStop(1, `rgb(${38 + t / 2},${62 + t / 2},36)`)
  g.fillStyle = gd
  g.beginPath()
  g.arc(x, y, raio, 0, 7)
  g.fill()
}
function tufo(g: Ctx, x: number, y: number) {
  g.strokeStyle = TINTA
  g.lineWidth = 1.3
  g.beginPath()
  g.moveTo(x - 13, y)
  g.lineTo(x + 13, y)
  for (let i = -2; i < 3; i++) {
    g.moveTo(x + i * 3, y)
    g.lineTo(x + i * 5, y - 7 - sorteio(x | 0, y | 0, i + 2) * 6)
  }
  g.stroke()
}

/** Pontos espalhados numa grade mexida, de cima para baixo. */
function espalhados(passo: number, semente: number, serve: (x: number, y: number) => boolean): XY[] {
  const v: XY[] = []
  for (let j = 0; j * passo < ALTURA + passo; j++)
    for (let i = 0; i * passo < LARGURA + passo; i++) {
      const x = (i + (j & 1) * 0.5 + (sorteio(i, j, semente) - 0.5) * 0.7) * passo
      const y = (j + (sorteio(i, j, semente + 1) - 0.5) * 0.7) * passo
      if (serve(x, y)) v.push([x, y])
    }
  return v.sort((a, b) => a[1] - b[1])
}

// ---- construções e letreiros ----
/** A imagem de cada tipo e o lado dela no desenho. */
export const SPRITES: Record<Exclude<TipoDeLugar, 'nome'>, { arquivo: string; lado: number }> = {
  cidade: { arquivo: 'porto', lado: 270 },
  vila: { arquivo: 'vila', lado: 170 },
  aldeia: { arquivo: 'pedra', lado: 180 },
  palafitas: { arquivo: 'brejo', lado: 150 },
  forte: { arquivo: 'forte', lado: 180 },
  ruina: { arquivo: 'ruina', lado: 160 },
  navio: { arquivo: 'navio', lado: 90 },
}
export type Imagens = Partial<Record<Exclude<TipoDeLugar, 'nome'>, HTMLImageElement>>
export function carregarImagens(): Promise<Imagens> {
  return Promise.all(
    Object.entries(SPRITES).map(
      ([tipo, { arquivo }]) =>
        new Promise<[string, HTMLImageElement | undefined]>((ok) => {
          const i = new Image()
          i.onload = () => ok([tipo, i])
          i.onerror = () => ok([tipo, undefined])
          i.src = `${import.meta.env.BASE_URL}mapas/regiao/${arquivo}.webp`
        }),
    ),
  ).then(Object.fromEntries)
}
const vao = (t: TipoDeLugar) => (t === 'nome' ? 30 : SPRITES[t].lado * 0.3)

function texto(g: Ctx, t: string, x: number, y: number, tam: number, { italico = false, cor = '#3a2a18', halo = '#e4d3ab', largura = 8 } = {}) {
  g.font = `${italico ? 'italic 400' : '700'} ${tam}px Alegreya, serif`
  g.textAlign = 'center'
  g.lineJoin = 'round'
  // O nome não sai pela beira do mapa.
  const meio = g.measureText(t).width / 2 + 8
  const dentro = Math.max(meio, Math.min(LARGURA - meio, x))
  g.strokeStyle = halo
  g.lineWidth = largura
  g.strokeText(t, dentro, y)
  g.fillStyle = cor
  g.fillText(t, dentro, y)
}

function terreiro(g: Ctx, l: Lugar, x: number, y: number, cor: string) {
  const rx = l.tipo === 'cidade' ? 125 : l.tipo === 'navio' || l.tipo === 'palafitas' ? 0 : 90
  if (!rx) return
  for (let i = 0; i < 26; i++) {
    const a = sorteio(x | 0, y | 0, i) * 6.28
    const d = Math.sqrt(sorteio(x | 0, y | 0, i + 30))
    const cx = x + Math.cos(a) * d * rx * 0.7
    const cy = y + 4 + Math.sin(a) * d * rx * 0.45
    const q = (0.3 + sorteio(x | 0, y | 0, i + 60) * 0.25) * rx
    const gd = g.createRadialGradient(cx, cy, 0, cx, cy, q)
    gd.addColorStop(0, `rgba(${cor},.34)`)
    gd.addColorStop(1, `rgba(${cor},0)`)
    g.fillStyle = gd
    g.beginPath()
    g.ellipse(cx, cy, q, q * 0.66, 0, 0, 7)
    g.fill()
  }
}

function rosa(g: Ctx, x: number, y: number, raio: number, cor: string, claro: string) {
  g.save()
  g.translate(x, y)
  g.strokeStyle = cor
  g.lineWidth = 1.4
  for (const k of [0.68, 0.6]) {
    g.beginPath()
    g.arc(0, 0, raio * k, 0, 7)
    g.stroke()
  }
  for (let i = 7; i >= 0; i--) {
    g.save()
    g.rotate((i * Math.PI) / 4)
    const c = i % 2 ? raio * 0.6 : raio
    for (const [lado, tinta] of [
      [1, cor],
      [-1, claro],
    ] as const) {
      linha(
        g,
        [
          [0, -c],
          [raio * 0.14 * lado, -raio * 0.14],
          [0, 0],
        ],
        true,
      )
      g.fillStyle = tinta
      g.fill()
      g.stroke()
    }
    g.restore()
  }
  g.font = '700 26px Alegreya, serif'
  g.fillStyle = cor
  g.textAlign = 'center'
  g.fillText('N', 0, -raio - 8)
  g.restore()
}

let guardado: { chave: string; tela: HTMLCanvasElement } | null = null
function fundo(r: Regiao) {
  const chave = `${r.estilo}:${r.terreno}`
  if (guardado?.chave !== chave)
    guardado = { chave, tela: r.estilo === 'pintado' ? fundoPintado(r) : r.estilo === 'pergaminho' ? fundoPergaminho(r) : fundoHexagonos(r) }
  return guardado.tela
}

const tracoEmPontos = (l: Ponto[]) => suave(l.map((p) => [p.x * CELULA, p.y * CELULA] as XY))

/** `marcado`: o lugar escolhido, que ganha um anel. */
export function desenharRegiao(canvas: HTMLCanvasElement, r: Regiao, imagens: Imagens, marcado?: Lugar | null) {
  canvas.width = LARGURA * ESCALA
  canvas.height = ALTURA * ESCALA
  const g = canvas.getContext('2d')
  if (!g) return
  const estilo: EstiloDeRegiao = r.estilo
  const pintado = estilo === 'pintado'
  g.setTransform(ESCALA, 0, 0, ESCALA, 0, 0)
  g.imageSmoothingQuality = 'high'
  g.drawImage(fundo(r), 0, 0, LARGURA, ALTURA)
  g.lineCap = g.lineJoin = 'round'

  const rios = r.rios.map((l) => tremida(tracoEmPontos(l), 0.14, 2))
  const estradas = r.estradas.map((l) => tracoEmPontos(l))
  for (const l of rios) {
    const camadas: [number, string][] = pintado
      ? [
          [6, 'rgba(178,160,112,.75)'],
          [0, '#3f7180'],
        ]
      : [
          [3.4, estilo === 'pergaminho' ? TINTA : '#3d656b'],
          [0, estilo === 'pergaminho' ? '#93a9a0' : '#5c8d93'],
        ]
    for (const [extra, cor] of camadas) {
      g.strokeStyle = cor
      for (let i = 0; i < l.length - 1; i++) {
        g.lineWidth = 3 + 11 * (i / l.length) + extra
        linha(g, [l[i]!, l[i + 1]!])
        g.stroke()
      }
    }
  }
  for (const l of estradas) {
    linha(g, l)
    if (pintado) {
      g.strokeStyle = 'rgba(50,36,20,.5)'
      g.lineWidth = 6.5
      g.stroke()
      g.strokeStyle = '#cfb27c'
      g.lineWidth = 3.2
      g.stroke()
    } else {
      g.strokeStyle = '#7a3f26'
      g.lineWidth = 3.6
      g.setLineDash([11, 8])
      g.stroke()
      g.setLineDash([])
    }
  }

  // Árvores, serras e tufos não cobrem rio, estrada nem lugar.
  const lugares = r.lugares.map((l) => ({ ...l, X: l.x * CELULA, Y: l.y * CELULA }))
  const caminhos = [...rios, ...estradas].map((l) => l.map(([x, y]) => ({ x, y })))
  const livre = (x: number, y: number, raio: number) =>
    lugares.every(
      (l) => l.tipo === 'navio' || Math.hypot(x - l.X, (y - l.Y) * 1.35) > raio + (l.tipo === 'nome' ? 40 : SPRITES[l.tipo].lado * 0.45),
    ) && caminhos.every((l) => distanciaAoTraco({ x, y }, l) > raio)
  const terreno = (x: number, y: number) => {
    const [dx, dy] = torto(x, y)
    return celula(r, Math.floor((x + dx * 0.6) / CELULA), Math.floor((y + dy * 0.6) / CELULA))
  }
  const sobre = (letra: string, raio: number) => (x: number, y: number) =>
    x > 0 && y > 0 && x < LARGURA && y < ALTURA && terreno(x, y) === letra && emTerra(r, x, y) && livre(x, y, raio)

  if (pintado) {
    const arvores = espalhados(9, 3, sobre('m', 11))
    for (const [x, y] of arvores) {
      const raio = 5.5 + sorteio(x | 0, y | 0, 7) * 3.5
      g.fillStyle = 'rgba(14,22,10,.45)'
      g.beginPath()
      g.arc(x + raio * 0.55, y + raio * 0.6, raio, 0, 7)
      g.fill()
    }
    for (const [x, y] of arvores) copa(g, x, y, 5.5 + sorteio(x | 0, y | 0, 7) * 3.5)
  } else if (estilo === 'pergaminho') {
    for (const [x, y] of espalhados(26, 11, sobre('b', 14))) {
      tufo(g, x, y)
      if (sorteio(x | 0, y | 0, 3) < 0.35) {
        g.fillStyle = 'rgba(98,128,122,.6)'
        g.beginPath()
        g.ellipse(x, y + 8, 14, 4, 0, 0, 7)
        g.fill()
      }
    }
    for (const [x, y] of espalhados(42, 17, sobre('h', 20))) colina(g, x, y, 14 + sorteio(x | 0, y | 0, 2) * 9)
    for (const [x, y] of espalhados(16, 3, sobre('m', 13)))
      arvore(g, x, y, 8 + sorteio(x | 0, y | 0, 7) * 3.5, sorteio(x | 0, y | 0, 8) < 0.3 ? '#7f7d4e' : '#96915e')
    for (const [x, y] of espalhados(36, 23, sobre('s', 14))) {
      const grande = sorteio(x | 0, y | 0, 1)
      montanha(g, x, y + 16, 24 + grande * 28, 36 + grande * 62, grande > 0.55)
    }
  } else {
    const perto = (x: number, y: number) =>
      lugares.some((l) => l.tipo !== 'nome' && l.tipo !== 'navio' && Math.hypot(l.X - x, l.Y - y) < SPRITES[l.tipo].lado * 0.45)
    hexagonos(r).forEach((q, n) => {
      const { x, y, t } = q
      if (perto(x, y)) return
      if (t === 's') {
        montanha(g, x - 12, y + 20, 24, 40, true)
        montanha(g, x + 17, y + 27, 20, 30, false)
      } else if (t === 'h') {
        colina(g, x - 12, y + 4, 15)
        colina(g, x + 13, y + 20, 13)
      } else if (t === 'm') {
        for (const [a, b] of [
          [-17, -10],
          [9, -16],
          [-3, 4],
          [21, 2],
          [-22, 17],
          [8, 21],
        ] as const)
          arvore(g, x + a, y + b, 11, '#77804a')
      } else if (t === 'b') {
        for (const [a, b] of [
          [-14, -6],
          [14, 10],
          [-8, 20],
        ] as const)
          tufo(g, x + a, y + b)
      } else if (t === 'a' && sorteio(n, 0, 4) < 0.3) {
        g.strokeStyle = 'rgba(36,64,66,.55)'
        g.lineWidth = 1.8
        g.beginPath()
        g.moveTo(x - 16, y)
        g.quadraticCurveTo(x - 8, y - 9, x, y)
        g.quadraticCurveTo(x + 8, y - 9, x + 16, y)
        g.stroke()
      }
    })
  }

  const filtro = pintado
    ? 'brightness(1.14) saturate(1.05)'
    : estilo === 'pergaminho'
      ? 'sepia(.3) saturate(.92) brightness(1.12)'
      : 'sepia(.18) brightness(1.1)'
  for (const l of [...lugares].sort((a, b) => a.Y - b.Y)) {
    if (l.tipo === 'nome') continue
    terreiro(g, l, l.X, l.Y, pintado ? '164,134,88' : '140,104,62')
    const imagem = imagens[l.tipo]
    const lado = SPRITES[l.tipo].lado
    g.filter = filtro
    if (imagem) g.drawImage(imagem, l.X - lado / 2, l.Y - lado / 2 - 10, lado, lado)
    g.filter = 'none'
  }

  const letra = pintado ? { cor: '#f6f0de', halo: 'rgba(14,16,12,.85)' } : {}
  for (const l of lugares) {
    if (!l.nome) continue
    if (l.tipo === 'nome') texto(g, l.nome, l.X, l.Y + 12, 42, { ...letra, italico: true, largura: 10 })
    else texto(g, l.nome, l.X, Math.min(ALTURA - 12, l.Y + vao(l.tipo) + 30), 33, letra)
  }

  if (marcado) {
    g.strokeStyle = '#d0783f'
    g.lineWidth = 6
    g.beginPath()
    g.ellipse(marcado.x * CELULA, marcado.y * CELULA + 4, vao(marcado.tipo) + 14, (vao(marcado.tipo) + 14) * 0.65, 0, 0, 7)
    g.stroke()
  }

  rosa(g, LARGURA - 95, ALTURA - 100, 54, pintado ? '#efe6cc' : TINTA, pintado ? '#5d6a66' : '#e4d3ab')
  if (estilo === 'hexagonos') texto(g, '1 hexágono = 1 dia', 150, ALTURA - 45, 28, { italico: true })
  if (estilo === 'pergaminho') {
    g.strokeStyle = TINTA
    g.lineWidth = 5
    g.strokeRect(14, 14, LARGURA - 28, ALTURA - 28)
    g.lineWidth = 1.5
    g.strokeRect(24, 24, LARGURA - 48, ALTURA - 48)
  }
}
