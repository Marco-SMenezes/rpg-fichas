/**
 * Desenha o mapa de região num canvas, nos três estilos. Tudo sai dos dados e de um ruído fixo, então o mesmo
 * mapa dá sempre o mesmo desenho. O fundo (terreno) fica guardado enquanto o terreno e o estilo não mudam.
 */
import { ehDeCima } from './visao'
import { destaque } from './cor'
import { assentar, camadaDe, corDoChao, enterrar, granular, lagoa, mancha, patio, texturizar } from './assentar'
import { LADOS, desenharPovoado, pincel, type Visao } from './casas'
import { alturaDa, larguraDa, larguraDoTraco, type Cidade } from './cidade'
import { calcamento, desenharCidade } from './desenhoCidade'
import { AMPLIACAO } from './escala'
import { plantar, type Planta } from './natureza'
import {
  colunasDe,
  linhasDe,
  POR_CIMA,
  distancia,
  distanciaAoTraco,
  porCimaEm,
  sobreAgua,
  type EstiloDeRegiao,
  type Lugar,
  type Ponto,
  type PorCima,
  type Regiao,
  type TipoDeLugar,
  QUADRADO,
  temQuadriculado,
  numerados,
} from './regiao'
import { arrumarNomes, raioDoLugar, tamanhoDoNome } from './nomes'

/** Uma célula do terreno, em unidades do desenho. */
export const CELULA = 25
export let LARGURA = 1000
export let ALTURA = 1300
/** Quantas vezes o tamanho de sempre cabe no mapa que está sendo desenhado, para baixo de 1. */
let folga = 1
/** Todo desenho começa medindo o seu mapa: as funções daqui trabalham sobre essas medidas. */
function medir(r: Regiao) {
  LARGURA = colunasDe(r) * CELULA
  ALTURA = linhasDe(r) * CELULA
  // Mapa maior gasta o mesmo tanto de pixels, para o celular aguentar.
  folga = Math.min(1, Math.sqrt((1000 * 1300) / (LARGURA * ALTURA)))
  RES_PINTADO = 0.9 * Math.max(0.65, folga)
}
/**
 * Pixels do canvas por unidade do desenho. O editor aproxima até 3 vezes: o canvas precisa de 3000 px de largura
 * para os detalhes não borrarem no celular. Aparelho com pouca memória fica com 2000.
 */
export const ESCALA = typeof navigator !== 'undefined' && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 4 ? 2 : 3
/** Enquanto o dedo leva um lugar o mapa é redesenhado a cada passo: menor, para o arrasto continuar leve. */
export const ESCALA_DO_RASCUNHO = 1.2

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
export function fbm(x: number, y: number, oitavas = 4) {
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
const celula = (r: Regiao, x: number, y: number) =>
  r.terreno[Math.max(0, Math.min(linhasDe(r) - 1, y)) * colunasDe(r) + Math.max(0, Math.min(colunasDe(r) - 1, x))]!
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
/** O desenho das margens do pintado: a costa e o rio serpenteiam, na região e na cidade. */
export const torto = (X: number, Y: number): XY => [(fbm(X / 55 + 11, Y / 55, 4) - 0.47) * 56, (fbm(X / 55, Y / 55 + 29, 4) - 0.47) * 56]
const emTerra = (r: Regiao, X: number, Y: number) => quanto(r, 'cmhsb', X, Y, ...torto(X, Y)) > 0.5

/** Largura do rio em cada trecho: cresce da nascente até a foz. */
const larguraDoRio = (i: number, n: number) => 8 + 14 * (i / n)

/** O curso de cada rio no chão. Riscado do mar para a terra, ele é virado: a foz larga fica na água. */
function cursos(r: Regiao): XY[][] {
  return r.rios.map((l) => {
    const p = tracoEmPontos(l)
    if (!emTerra(r, ...p[0]!) && emTerra(r, ...p[p.length - 1]!)) p.reverse()
    return tremida(p, 0.14, 2)
  })
}

/**
 * Onde há água de rio. O fundo de cada estilo soma isto ao mar, e os dois ganham a mesma beira, sem contorno
 * entre um e outro nem onde dois rios se cruzam.
 */
function leitos(r: Regiao): (X: number, Y: number) => boolean {
  if (!r.rios.length) return () => false
  const g = novaTela(LARGURA, ALTURA).getContext('2d')!
  g.lineCap = g.lineJoin = 'round'
  for (const l of cursos(r))
    for (let i = 0; i < l.length - 1; i++) {
      g.lineWidth = larguraDoRio(i, l.length)
      linha(g, [l[i]!, l[i + 1]!])
      g.stroke()
    }
  const d = g.getImageData(0, 0, LARGURA, ALTURA).data
  return (X, Y) => {
    // A mesma beira irregular da costa, mais miúda.
    const x = Math.round(X + (fbm(X / 17 + 11, Y / 17, 3) - 0.44) * 9)
    const y = Math.round(Y + (fbm(X / 17, Y / 17 + 29, 3) - 0.44) * 9)
    return x >= 0 && y >= 0 && x < LARGURA && y < ALTURA && d[(y * LARGURA + x) * 4 + 3]! > 110
  }
}

/** Distância (em unidades) de cada ponto de uma grade até onde `alvo` vale. */
export function distancias(w: number, h: number, passo: number, alvo: (i: number) => boolean) {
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

export const mistura = (a: number[], b: number[], t: number) => {
  const k = t < 0 ? 0 : t > 1 ? 1 : t
  return [a[0]! + (b[0]! - a[0]!) * k, a[1]! + (b[1]! - a[1]!) * k, a[2]! + (b[2]! - a[2]!) * k]
}

function novaTela(w: number, h: number) {
  const t = document.createElement('canvas')
  t.width = w
  t.height = h
  return t
}

/** Devolve a memória de uma camada já usada: num canvas deste tamanho, são dezenas de MB cada. */
const soltar = (c: Ctx) => {
  c.canvas.width = c.canvas.height = 0
}

/** Preenche uma tela menor pixel a pixel e devolve-a; o desenho amplia. */
export function porPixel(res: number, cor: (X: number, Y: number, i: number, x: number, y: number) => number[], largura = LARGURA, altura = ALTURA) {
  const w = Math.round(largura * res)
  const h = Math.round(altura * res)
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

export function papel(X: number, Y: number, base: number[], largura = LARGURA, altura = ALTURA) {
  const m = fbm(X / 220, Y / 220) - 0.47
  const f = fbm(X / 4.5, Y / 4.5, 2) - 0.37
  const ex = X / largura - 0.5
  const ey = Y / altura - 0.5
  const v = (ex * ex * 3 + ey * ey * 3) ** 2 * 38
  return [base[0]! + m * 44 + f * 20 - v, base[1]! + m * 44 + f * 19 - v * 1.15, base[2]! + m * 36 + f * 16 - v * 1.3]
}

const TINTA = '#3f2d1b'

function fundoPergaminho(r: Regiao) {
  const res = 1
  const w = LARGURA
  const h = ALTURA
  const terra = new Uint8Array(w * h)
  const rio = leitos(r)
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) terra[i] = emTerra(r, x, y) && !rio(x, y) ? 1 : 0
  const ateTerra = distancias(w, h, 1, (i) => !!terra[i])
  const ateMar = distancias(w, h, 1, (i) => !terra[i])
  return porPixel(res, (X, Y, i) => {
    const c = papel(X, Y, [222, 203, 161])
    // A beira da tinta passa em meio-tom para o papel e para a água: ampliada, a costa não vira escada.
    if (terra[i]) return ateMar[i]! < 2.2 ? [63, 45, 27] : ateMar[i]! < 3.3 ? mistura(c, [63, 45, 27], 0.45) : c
    let mar = mistura(c, [98, 128, 122], 0.34)
    const d = ateTerra[i]!
    if (d < 1.5) mar = mistura(mar, [63, 45, 27], 0.45)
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

/** O relevo do estilo pintado: quanto cada ponto do chão sobe na tela e se continua à vista. */
let relevo: { terreno: string; altura: Float32Array; visivel: Uint8Array } | null = null
let RES_PINTADO = 0.9
const noRelevo = (X: number, Y: number) =>
  Math.max(0, Math.min(Math.round(ALTURA * RES_PINTADO) - 1, Math.round(Y * RES_PINTADO))) * Math.round(LARGURA * RES_PINTADO) +
  Math.max(0, Math.min(Math.round(LARGURA * RES_PINTADO) - 1, Math.round(X * RES_PINTADO)))

/** A água do pintado, a mesma na região e na cidade: `d` é a distância até a terra. */
export function corDaAgua(d: number, X: number, Y: number): number[] {
  let a = mistura([44, 84, 100], [24, 50, 70], (d - 30) / 110)
  a = mistura(a, [96, 146, 144], 1 - d / 40)
  const onda = (fbm(X / 8, Y / 3.4, 2) - 0.37) * 15
  a = [a[0]! + onda, a[1]! + onda, a[2]! + onda]
  return d < 9 ? mistura(a, [198, 214, 204], (1 - d / 9) * 1.6 * fbm(X / 7, Y / 7, 2)) : a
}
/** A areia da beira, que some na terra. */
export const AREIA = [190, 170, 124]

function fundoPintado(r: Regiao) {
  const res = RES_PINTADO
  // Desenhadas: o chão fica plano na serra e as montanhas vão por cima, uma a uma.
  const planas = r.montanhas === 'desenhadas'
  const w = Math.round(LARGURA * res)
  const h = Math.round(ALTURA * res)
  const n = w * h
  const terra = new Uint8Array(n)
  const serra = new Uint8Array(n)
  const colina = new Float32Array(n)
  const brejo = new Float32Array(n)
  const rio = leitos(r)
  const doRio = new Uint8Array(n)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const X = x / res
      const Y = y / res
      const [dx, dy] = torto(X, Y)
      const chao = quanto(r, 'cmhsb', X, Y, dx, dy) > 0.5
      doRio[i] = chao && rio(X, Y) ? 1 : 0
      terra[i] = chao && !doRio[i] ? 1 : 0
      serra[i] = quanto(r, 's', X, Y, dx, dy) > 0.5 ? 1 : 0
      colina[i] = quanto(r, 'h', X, Y, dx, dy)
      brejo[i] = quanto(r, 'b', X, Y, dx, dy)
    }
  const passo = 1 / res
  const ateTerra = distancias(w, h, passo, (i) => !!terra[i])
  const ateMar = distancias(w, h, passo, (i) => !terra[i])
  const ateMarAberto = r.rios.length ? distancias(w, h, passo, (i) => !terra[i] && !doRio[i]) : null
  const foraDaSerra = distancias(w, h, passo, (i) => !serra[i])
  // As montanhas e os morros são o próprio chão que sobe: sem recorte nem contorno.
  const altura = new Float32Array(n)
  const E = new Float32Array(n)
  const M = new Float32Array(n)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const X = x / res
      const Y = y / res
      const q = Math.min(1, foraDaSerra[i]! / 75)
      const m = q * q * (3 - 2 * q)
      M[i] = m
      let a = 0
      if (m > 0 && !planas) a = m * (12 + Math.max(0, fbm(X / 80 + 9, Y / 64, 3) - 0.28) * 260)
      const c = Math.max(0, colina[i]! - 0.25) / 0.75
      if (c > 0) a += c * Math.max(0, fbm(X / 38 + 3, Y / 30, 3) - 0.3) * 75
      altura[i] = a
      E[i] = a + fbm(X / 150, Y / 150, 4) * 20 + (m > 0 && !planas ? m * fbm(X / 9, Y / 9, 2) * 6 : 0)
    }

  const cor = new Uint8ClampedArray(n * 3)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const X = x / res
      const Y = y / res
      const dx = E[i + (x < w - 2 ? 2 : 0)]! - E[i - (x > 1 ? 2 : 0)]!
      const dy = E[i + (y < h - 2 ? 2 * w : 0)]! - E[i - (y > 1 ? 2 * w : 0)]!
      const nx = -dx * 0.15
      const ny = -dy * 0.15
      const luz = (-0.55 * nx - 0.45 * ny + 0.7) / Math.hypot(nx, ny, 1)
      const grao = fbm(X / 6, Y / 6, 2) - 0.37
      let c: number[]
      if (!terra[i]) {
        // O rio é estreito: passa pelos mesmos tons da costa em menos espaço, para não ficar só espuma.
        // Na foz ele tem os tons do mar; rio acima, escurece.
        const d = doRio[i] ? ateTerra[i]! * (1 + 2 * Math.min(1, ateMarAberto![i]! / 60)) : ateTerra[i]!
        c = corDaAgua(d, X, Y)
      } else {
        const a = altura[i]!
        c = mistura([92, 112, 62], [145, 142, 84], (fbm(X / 90 + 3, Y / 90 + 7) - 0.3) * 2.6)
        c = mistura(c, [170, 148, 100], (fbm(X / 190 + 20, Y / 190) - 0.5) * 3.2)
        // Do verde do pé ao capim seco, à terra, à pedra e à neve, sem degrau.
        const sobe = a + (fbm(X / 21, Y / 21, 3) - 0.45) * 30
        c = mistura(c, [128, 122, 78], (sobe - 14) / 22)
        c = mistura(c, [130, 108, 80], (sobe - 52) / 24)
        c = mistura(c, fbm(X / 19, Y / 17, 3) > 0.47 ? [138, 126, 110] : [118, 106, 94], (sobe - 68) / 24)
        c = mistura(c, [232, 232, 226], ((sobe - 84 + (fbm(X / 13, Y / 15, 3) - 0.45) * 44) / 16) * M[i]!)
        // Terra pedregosa no pé das montanhas desenhadas.
        if (planas) c = mistura(c, [132, 118, 94], M[i]! * 1.5 * (fbm(X / 40, Y / 36, 3) - 0.12))
        if (brejo[i]! > 0.05) {
          const molhado = Math.max(0, Math.min(1, (brejo[i]! - 0.15) * 2.2))
          c = mistura(c, [90, 104, 62], molhado * 0.85)
          c = mistura(c, [70, 94, 76], molhado * (fbm(X / 19, Y / 13, 3) - 0.5) * 9)
        }
        c = mistura(c, AREIA, (1 - ateMar[i]! / 14) * (1 - M[i]!))
        const s = 0.55 + Math.max(0, luz) * 0.66
        // A sombra puxa para o azul; a luz, para o quente.
        const frio = Math.max(0, 1 - s)
        c = [c[0]! * s + grao * 24 - frio * 10, c[1]! * s + grao * 24 - frio * 4, c[2]! * s + grao * 18 + frio * 14]
      }
      cor[i * 3] = c[0]!
      cor[i * 3 + 1] = c[1]!
      cor[i * 3 + 2] = c[2]!
    }

  const tela = novaTela(w, h)
  const g = tela.getContext('2d')!
  const im = g.createImageData(w, h)
  const visivel = new Uint8Array(n)
  // De perto para longe, coluna por coluna: o que está atrás de um pico fica escondido por ele.
  for (let x = 0; x < w; x++) {
    let topo = h
    let cresta = false
    for (let y = h - 1; y >= 0; y--) {
      const i = y * w + x
      const sy = Math.max(0, Math.floor(y - altura[i]! * res))
      if (sy >= topo) {
        // Sumiu atrás: um fio mais escuro marca a crista da frente.
        if (!cresta && topo > 0 && altura[i + w]! > 12)
          for (let k = 0; k < 3; k++) im.data[(topo * w + x) * 4 + k] = im.data[(topo * w + x) * 4 + k]! * 0.76
        cresta = true
        continue
      }
      cresta = false
      visivel[i] = 1
      for (let q = sy; q < topo; q++) {
        const p = (q * w + x) * 4
        im.data[p] = cor[i * 3]!
        im.data[p + 1] = cor[i * 3 + 1]!
        im.data[p + 2] = cor[i * 3 + 2]!
        im.data[p + 3] = 255
      }
      topo = sy
    }
    for (let q = 0; q < topo; q++) {
      const p = (q * w + x) * 4
      im.data.set([cor[x * 3]!, cor[x * 3 + 1]!, cor[x * 3 + 2]!, 255], p)
    }
  }
  g.putImageData(im, 0, 0)
  relevo = { terreno: r.terreno, altura, visivel }
  return tela
}

// ---- hexágonos ----
const RAIO = 45
function centros() {
  const dx = RAIO * Math.sqrt(3)
  const dy = RAIO * 1.5
  const todos: XY[] = []
  for (let j = -1; j * dy < ALTURA + RAIO; j++)
    for (let i = -1; i * dx < LARGURA + RAIO; i++) todos.push([i * dx + (j & 1 ? dx / 2 : 0), j * dy + 18])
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
/** O chão é um só, sem parar na beira das casas: a grade vai por cima, para contar a viagem. */
function fundoHexagonos(r: Regiao) {
  const tons: [string, number[]][] = [
    ['s', [186, 164, 124]],
    ['h', [196, 176, 119]],
    ['m', [148, 156, 98]],
    ['b', [160, 164, 116]],
  ]
  const rio = leitos(r)
  const tela = porPixel(1, (X, Y) => {
    const [dx, dy] = torto(X, Y)
    if (quanto(r, 'cmhsb', X, Y, dx, dy) <= 0.5 || rio(X, Y)) return papel(X, Y, [143, 173, 168])
    let c = [209, 197, 140]
    for (const [letra, tom] of tons) c = mistura(c, tom, (quanto(r, letra, X, Y, dx, dy) - 0.15) * 1.6)
    const molhado = Math.max(0, Math.min(1, (quanto(r, 'b', X, Y, dx, dy) - 0.2) * 2))
    if (molhado) c = mistura(c, [126, 142, 112], molhado * Math.max(0, Math.min(1, (fbm(X / 19, Y / 13, 3) - 0.5) * 9)))
    return papel(X, Y, c)
  })
  const g = tela.getContext('2d')!
  grade(g, 0.42)
  return tela
}

function grade(g: Ctx, forca: number) {
  g.strokeStyle = `rgba(63,45,27,${forca})`
  g.lineWidth = 1.3
  for (const [x, y] of centros()) {
    hexagono(g, x, y)
    g.stroke()
  }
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
export function suave(p: XY[], n = 10): XY[] {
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
/** Os povoados são desenhados menores que a peça original, para não dominarem a região. */
export const PORTE = 0.66
const vao = (t: TipoDeLugar) => (t === 'nome' ? 30 : LADOS[t] * PORTE * 0.3)
export const visaoDe = (r: Pick<Regiao, 'estilo' | 'casas'>): Visao => (r.estilo === 'pergaminho' ? (r.casas === 'cima' ? 'mao-cima' : 'mao') : (r.casas ?? 'pintado'))

export function texto(
  g: Ctx,
  t: string,
  x: number,
  y: number,
  tam: number,
  { italico = false, cor = '#3a2a18', halo = '#e4d3ab', largura = 8, ate = LARGURA } = {},
) {
  g.font = `${italico ? 'italic 400' : '700'} ${tam}px Alegreya, serif`
  g.textAlign = 'center'
  g.lineJoin = 'round'
  // O nome não sai pela beira do mapa.
  const meio = g.measureText(t).width / 2 + 8
  const dentro = Math.max(meio, Math.min(ate - meio, x))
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

/** Lado da tela da rosa dos ventos, que fica por cima do mapa, presa à janela. */
export const LADO_DA_ROSA = 300
const RUMOS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO']

export function desenharRosaDosVentos(tela: HTMLCanvasElement, estilo: Regiao['estilo']) {
  const g = tela.getContext('2d')!
  const pintado = estilo === 'pintado'
  const [cor, claro, halo] = pintado ? ['#f6f0de', '#5d6a66', 'rgba(14,16,12,.85)'] : [TINTA, '#e4d3ab', '#e4d3ab']
  const raio = 84
  g.clearRect(0, 0, LADO_DA_ROSA, LADO_DA_ROSA)
  g.save()
  g.translate(LADO_DA_ROSA / 2, LADO_DA_ROSA / 2)
  g.strokeStyle = cor
  g.lineWidth = 2
  for (const k of [0.68, 0.6]) {
    g.beginPath()
    g.arc(0, 0, raio * k, 0, 7)
    g.stroke()
  }
  for (let i = 7; i >= 0; i--) {
    g.save()
    g.rotate((i * Math.PI) / 4)
    const c = i % 2 ? raio * 0.68 : raio
    for (const [lado, tinta] of [
      [1, cor],
      [-1, claro],
    ] as const) {
      linha(
        g,
        [
          [0, -c],
          [raio * 0.16 * lado, -raio * 0.16],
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
  // Só um contorno nas letras, para se lerem em cima de qualquer terreno.
  g.strokeStyle = halo
  g.lineWidth = 7
  g.lineJoin = 'round'
  g.fillStyle = cor
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  RUMOS.forEach((letra, i) => {
    const a = (i * Math.PI) / 4
    const longe = i % 2 ? 112 : 117
    g.font = `700 ${i % 2 ? 32 : 44}px Alegreya, serif`
    const [x, y] = [Math.sin(a) * longe, -Math.cos(a) * longe + 2]
    g.strokeText(letra, x, y)
    g.fillText(letra, x, y)
  })
  g.restore()
}

let guardado: { chave: string; tela: HTMLCanvasElement } | null = null
function fundo(r: Regiao) {
  const chave = `${colunasDe(r)}x${linhasDe(r)}:${r.estilo}:${r.montanhas ?? ''}:${r.terreno}:${JSON.stringify(r.rios)}`
  // O relevo acompanha o fundo pintado que está guardado.
  if (guardado?.chave !== chave || (r.estilo === 'pintado' && relevo?.terreno !== r.terreno))
    guardado = { chave, tela: r.estilo === 'pintado' ? fundoPintado(r) : r.estilo === 'pergaminho' ? fundoPergaminho(r) : fundoHexagonos(r) }
  return guardado.tela
}

const tracoEmPontos = (l: Ponto[]) => suave(l.map((p) => [p.x * CELULA, p.y * CELULA] as XY))

/** Quanto uma unidade do mapa de cidade mede na região, e a rua de sempre de lá. */
const DA_CIDADE = CELULA / AMPLIACAO
const RUA = larguraDoTraco('ruas', [])
const naMedidaDaCidade = (l: XY[]) => l.map(([x, y]): XY => [x / DA_CIDADE, y / DA_CIDADE])

/** As estradas também vão juntas: o contorno de todas antes do miolo, para os cruzamentos se emendarem. */
function desenharEstradas(g: Ctx, estilo: EstiloDeRegiao, estradas: XY[][]) {
  if (!estradas.length) return
  if (estilo !== 'pintado') {
    g.strokeStyle = '#7a3f26'
    g.lineWidth = 3.6
    g.setLineDash([11, 8])
    for (const l of estradas) {
      linha(g, l)
      g.stroke()
    }
    g.setLineDash([])
    return
  }
  // A mesma rua do mapa de cidade, na medida em que ele cabe na região.
  g.save()
  g.scale(DA_CIDADE, DA_CIDADE)
  calcamento(
    g,
    estradas.map(naMedidaDaCidade),
    estradas.map(() => RUA),
  )
  g.restore()
}

/** Onde a estrada passa sobre o mar ou um rio, ela vira ponte. */
function desenharPontes(g: Ctx, r: Regiao, estradas: XY[][], rios: XY[][]) {
  const molhado = ({ x, y }: Ponto) =>
    quanto(r, 'cmhsb', x, y, ...torto(x, y)) < 0.42 ||
    rios.some((l) =>
      l.some((p, i) => {
        const q = l[i + 1]
        return !!q && distancia({ x, y }, { x: p[0], y: p[1] }, { x: q[0], y: q[1] }) < larguraDoRio(i, l.length) / 2 + 1
      }),
    )
  const pontes = estradas.flatMap((l) =>
    sobreAgua(
      l.map(([x, y]) => ({ x, y })),
      molhado,
      3,
      3,
    ).map((t) => t.map((p) => [p.x, p.y] as XY)),
  )
  if (!pontes.length) return
  if (r.estilo === 'pintado') {
    // A ponte da cidade, com os pontos bem juntos para as tábuas saírem por igual.
    const juntos = pontes.map((l) =>
      naMedidaDaCidade(l).flatMap((p, i, todos): XY[] => {
        const q = todos[i + 1]
        if (!q) return [p]
        const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6))
        return Array.from({ length: n }, (_, k): XY => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])
      }),
    )
    g.save()
    g.scale(DA_CIDADE, DA_CIDADE)
    pincel(g, 'pintado', 99).pontes(juntos, RUA + 1)
    g.restore()
    return
  }
  const [borda, tabua, fresta] = [TINTA, '#d8bd8a', TINTA]
  const riscar = (largura: number, cor: string, desce = 0) => {
    g.strokeStyle = cor
    g.lineWidth = largura
    for (const l of pontes) {
      linha(g, desce ? l.map(([x, y]) => [x, y + desce] as XY) : l)
      g.stroke()
    }
  }
  g.save()
  g.lineCap = 'butt'
  riscar(14, 'rgba(10,20,24,.35)', 5)
  riscar(14, borda)
  riscar(9, tabua)
  g.lineWidth = 1.2
  g.strokeStyle = fresta
  // Onde duas pontes se cruzam o tabuleiro fica liso, sem tábua de uma por cima da outra.
  const noCruzamento = (l: XY[], [x, y]: XY) => pontes.some((o) => o !== l && o.some(([a, b]) => Math.hypot(a - x, b - y) < 8))
  for (const l of pontes)
    for (let i = 1; i < l.length - 1; i++) {
      if (noCruzamento(l, l[i]!)) continue
      const [a, b] = [l[i - 1]!, l[i + 1]!]
      const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [nx, ny] = [-(b[1] - a[1]) / n, (b[0] - a[0]) / n]
      const [x, y] = l[i]!
      linha(g, [
        [x - nx * 4.5, y - ny * 4.5],
        [x + nx * 4.5, y + ny * 4.5],
      ])
      g.stroke()
      // Os esteios da amurada.
      if (i % 4 !== 1) continue
      g.fillStyle = borda
      for (const lado of [-7, 7]) g.fillRect(x + nx * lado - 2, y + ny * lado - 2, 4, 4)
    }
  g.restore()
}

/**
 * O raio de cada círculo para que nenhum cubra outro, sem tirar nenhum do lugar: um par que se cobre encolhe
 * na mesma proporção. Ninguém some nem fica com menos de `minimo`.
 */
export function semCobrir(montes: { x: number; y: number; r: number }[], minimo = 14): number[] {
  // As beiras podem se encostar, como os pés das montanhas vistas de frente, mas nenhuma entra na outra.
  return montes.map((a) =>
    montes.reduce((raio, b) => {
      if (a === b) return raio
      const cabe = (Math.hypot(a.x - b.x, a.y - b.y) / 0.9) * (a.r / (a.r + b.r))
      return Math.max(Math.min(minimo, a.r), Math.min(raio, cabe))
    }, a.r),
  )
}

/** Como cada enfeite posto por cima se espalha. */
const ENFEITES: Record<
  Exclude<PorCima, 'limpar'>,
  { passo: number; semente: number; qual: (s: number, x: number, y: number) => [Planta, number] }
> = {
  arvores: { passo: 17, semente: 43, qual: (s, x, y) => [fbm(x / 70 + 5, y / 70, 3) > 0.47 ? 'pinheiro' : 'folhosa', 6 + s * 5] },
  secas: { passo: 27, semente: 53, qual: (s) => ['seca', 9 + s * 5] },
  juncos: { passo: 22, semente: 59, qual: (s) => ['junco', 9 + s * 5] },
  pedras: { passo: 24, semente: 47, qual: (s) => ['pedra', 4 + s * 5] },
  morros: { passo: 40, semente: 61, qual: (s) => ['colina', 16 + s * 12] },
  picos: { passo: 52, semente: 67, qual: (s) => ['pico', 22 + s * 24] },
}

/** Onde o lugar aparece: nos hexágonos, o povoado vai para o meio da casa mais perto. */
function noMapa(r: Regiao, l: Lugar): XY {
  const X = l.x * CELULA
  const Y = l.y * CELULA
  if (r.estilo !== 'hexagonos' || l.tipo === 'nome' || l.tipo === 'navio') return [X, Y]
  return centros().sort((a, b) => Math.hypot(a[0] - X, a[1] - Y) - Math.hypot(b[0] - X, b[1] - Y))[0]!
}

/** As mesmas linhas do mapa de cidade: um fio escuro e outro claro ao lado, para aparecer em qualquer chão. */
function quadriculado(g: Ctx) {
  const lado = QUADRADO * CELULA
  for (const [cor, desvio] of [
    ['rgba(28,20,12,.4)', 0],
    ['rgba(255,246,220,.22)', 1.4],
  ] as const) {
    g.beginPath()
    for (let x = lado; x < LARGURA; x += lado) {
      g.moveTo(x + desvio, 0)
      g.lineTo(x + desvio, ALTURA)
    }
    for (let y = lado; y < ALTURA; y += lado) {
      g.moveTo(0, y + desvio)
      g.lineTo(LARGURA, y + desvio)
    }
    g.strokeStyle = cor
    g.lineWidth = 1.4
    g.stroke()
  }
}

/** Quanto o relevo do pintado ergue um ponto do chão. */
const erguer = (r: Regiao, [x, y]: XY): XY => (r.estilo === 'pintado' && relevo ? [x, y - (relevo.altura[noRelevo(x, y)] ?? 0)] : [x, y])

/** Onde um ponto de rio ou estrada aparece no desenho, em casas. */
export function caminhoNaTela(r: Regiao, p: Ponto): Ponto {
  medir(r)
  const [x, y] = erguer(r, [p.x * CELULA, p.y * CELULA])
  return { x: x / CELULA, y: y / CELULA }
}

/** Onde o desenho de um lugar aparece, em casas. */
export function lugarNaTela(r: Regiao, l: Lugar): Ponto {
  medir(r)
  const [x, y] = noMapa(r, l)
  return { x: x / CELULA, y: y / CELULA }
}

/** `marcado`: o lugar escolhido, que ganha um anel. O quadriculado é de quem constrói: só o editor pede. */
/** Os nomes (ou os números) por cima de tudo, do jeito que o mapa pede. */
function escreverNomes(
  g: Ctx,
  r: Regiao,
  lugares: (Lugar & { X: number; Y: number })[],
  letra: { cor?: string; halo?: string },
  marcado: Lugar | null | undefined,
  perto: boolean,
) {
  // O marcado chega como o lugar do mapa; aqui a lista é de cópias com a posição na tela.
  const escolhido = marcado ? lugares[r.lugares.indexOf(marcado)] : undefined
  const grande = (l: Lugar) => l.tipo === 'cidade' || l.tipo === 'vila' || l.tipo === 'nome'
  const numeros = r.nomes === 'numeros' ? numerados(r) : []
  const escritos = lugares.filter((l) => {
    if (!l.nome || (l.semNome && l.tipo !== 'nome')) return false
    if (r.nomes === 'numeros') return l.tipo === 'nome'
    return r.nomes !== 'zoom' || perto || grande(l) || l === escolhido
  })
  const fonte = (l: { tipo: TipoDeLugar }) => `${l.tipo === 'nome' ? 'italic 400' : '700'} ${tamanhoDoNome(l.tipo)}px Alegreya, serif`
  const reservado = r.estilo === 'hexagonos' ? [{ x0: 0, x1: 320, y0: ALTURA - 80, y1: ALTURA }] : []
  const posicoes = arrumarNomes(
    escritos,
    (l) => {
      g.font = fonte(l)
      return g.measureText(l.nome).width
    },
    LARGURA,
    ALTURA,
    reservado,
  )
  escritos.forEach((l, i) => {
    // O letreiro é só o nome: oculto, fica apagado para o mestre achar de novo (os jogadores não o recebem).
    g.globalAlpha = l.semNome ? 0.35 : 1
    texto(g, l.nome, posicoes[i]!.x, posicoes[i]!.y, tamanhoDoNome(l.tipo), { ...letra, italico: l.tipo === 'nome', largura: 7 })
    g.globalAlpha = 1
  })
  numeros.forEach((n, i) => {
    const l = lugares[r.lugares.indexOf(n)]!
    const y = Math.min(ALTURA - 24, l.Y + raioDoLugar(l.tipo) * 0.75)
    g.beginPath()
    g.arc(l.X, y, 20, 0, 7)
    g.fillStyle = '#f6f0de'
    g.fill()
    g.lineWidth = 3
    g.strokeStyle = '#2a1d10'
    g.stroke()
    g.fillStyle = '#2a1d10'
    g.font = '700 26px Alegreya, serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(i + 1), l.X, y + 1)
    g.textBaseline = 'alphabetic'
  })
}

/**
 * O mapa pronto em duas telas, sem a marca do escolhido nem os nomes: `baixo` é o chão e `cima` o que fica em pé
 * e passa por cima da marca. Montar isto custa caro (no celular, o mapa trava); escolher um lugar ou aproximar só
 * junta as duas de novo.
 */
interface Camadas {
  r: Regiao
  escala: number
  comGrade: boolean
  cidades?: Cidades
  baixo: HTMLCanvasElement
  cima: HTMLCanvasElement
}
let prontas: Camadas | null = null

/** As cidades ligadas aos lugares, por id: o lugar mostra uma cópia do mapa delas. */
export type Cidades = Record<string, Cidade>
/** Onde o mapa da cidade do lugar cabe na região. Nos hexágonos o povoado segue enchendo a casa. */
function janela(r: Regiao, l: Lugar, X: number, Y: number, cidades?: Cidades) {
  const c = r.estilo !== 'hexagonos' && l.cidadeId ? cidades?.[l.cidadeId] : undefined
  if (!c || !c.pecas.length) return null
  const k = CELULA / AMPLIACAO
  const [largura, altura] = [larguraDa(c) * k, alturaDa(c) * k]
  return { cidade: c, x: X - largura / 2, y: Y - altura / 2, largura, altura }
}

const copias = new WeakMap<Cidade, HTMLCanvasElement>()
/** O próprio mapa da cidade, encolhido e com a beira sumindo no chão da região. */
function copia(c: Cidade): HTMLCanvasElement {
  const pronta = copias.get(c)
  if (pronta) return pronta
  const inteira = document.createElement('canvas')
  desenharCidade(inteira, c, null, false, undefined, true)
  const pequena = novaTela(Math.round(larguraDa(c) * 0.5), Math.round(alturaDa(c) * 0.5))
  const g = pequena.getContext('2d')!
  const { width: w, height: h } = pequena
  g.imageSmoothingQuality = 'high'
  g.drawImage(inteira, 0, 0, w, h)
  inteira.width = inteira.height = 0
  g.globalCompositeOperation = 'destination-in'
  for (const [x1, y1] of [
    [w, 0],
    [0, h],
  ] as const) {
    const some = g.createLinearGradient(0, 0, x1, y1)
    for (const [em, alfa] of [
      [0, 0],
      [0.09, 1],
      [0.91, 1],
      [1, 0],
    ] as const)
      some.addColorStop(em, `rgba(0,0,0,${alfa})`)
    g.fillStyle = some
    g.fillRect(0, 0, w, h)
  }
  copias.set(c, pequena)
  return pequena
}

export function desenharRegiao(canvas: HTMLCanvasElement, r: Regiao, marcado?: Lugar | null, escala = ESCALA, comGrade = false, perto = false, cidades?: Cidades) {
  medir(r)
  // Redimensionar já limpa a tela.
  canvas.width = Math.round(LARGURA * escala * folga)
  canvas.height = Math.round(ALTURA * escala * folga)
  const g = canvas.getContext('2d')
  if (!g) return
  // O rascunho do arrasto muda a cada passo: não vale guardar.
  const guardar = escala === ESCALA
  let camadas = guardar && prontas?.r === r && prontas.escala === escala && prontas.comGrade === comGrade && prontas.cidades === cidades ? prontas : null
  if (!camadas) {
    // Solta as telas velhas antes de criar as novas: o celular tem pouca memória para desenho.
    if (guardar && prontas) {
      soltar(prontas.baixo.getContext('2d')!)
      soltar(prontas.cima.getContext('2d')!)
      prontas = null
    }
    camadas = montarCamadas(g, r, escala, comGrade, cidades)
    if (guardar) prontas = camadas
  }
  compor(g, camadas, r, marcado, escala, perto)
  if (!guardar) {
    soltar(camadas.baixo.getContext('2d')!)
    soltar(camadas.cima.getContext('2d')!)
  }
}

/** Os lugares nas unidades do desenho. */
const lugaresNoMapa = (r: Regiao) =>
  r.lugares.map((l) => {
    const [X, Y] = noMapa(r, l)
    return { ...l, X, Y }
  })

function montarCamadas(tela: Ctx, r: Regiao, escala: number, comGrade: boolean, cidades?: Cidades): Camadas {
  const g = camadaDe(tela)
  const estilo: EstiloDeRegiao = r.estilo
  const pintado = estilo === 'pintado'
  g.setTransform(escala * folga, 0, 0, escala * folga, 0, 0)
  g.imageSmoothingQuality = 'high'
  g.drawImage(fundo(r), 0, 0, LARGURA, ALTURA)
  g.lineCap = g.lineJoin = 'round'

  const sobeCom = (p: XY) => erguer(r, p)
  const rios = cursos(r).map((l) => l.map(sobeCom))
  const estradas = r.estradas.map((l) => tracoEmPontos(l).map(sobeCom))
  desenharEstradas(g, estilo, estradas)
  desenharPontes(g, r, estradas, rios)

  // Árvores, serras e tufos não cobrem rio, estrada nem lugar.
  // Nos hexágonos, o povoado ocupa a casa em que está.
  const lugares = lugaresNoMapa(r)
  const caminhos = [...rios, ...estradas].map((l) => l.map(([x, y]) => ({ x, y })))
  const janelas = lugares.flatMap((l) => janela(r, l, l.X, l.Y, cidades) ?? [])
  for (const j of janelas) g.drawImage(copia(j.cidade), j.x, j.y, j.largura, j.altura)
  const livre = (x: number, y: number, raio: number) =>
    janelas.every((j) => x < j.x - raio || x > j.x + j.largura + raio || y < j.y - raio || y > j.y + j.altura + raio) &&
    lugares.every(
      (l) =>
        l.tipo === 'navio' ||
        Math.hypot(x - l.X, (y - l.Y) * 1.35) > raio + (l.tipo === 'nome' ? 40 : LADOS[l.tipo] * PORTE * (estilo === 'pergaminho' ? 0.45 : 0.36)),
    ) && caminhos.every((l) => distanciaAoTraco({ x, y }, l) > raio)
  const terreno = (x: number, y: number) => {
    const [dx, dy] = torto(x, y)
    return celula(r, Math.floor((x + dx * 0.6) / CELULA), Math.floor((y + dy * 0.6) / CELULA))
  }
  const sobre = (letra: string, raio: number) => (x: number, y: number) =>
    x > 0 && y > 0 && x < LARGURA && y < ALTURA && terreno(x, y) === letra && emTerra(r, x, y) && livre(x, y, raio)

  // A natureza toda vai numa fila só, de cima para baixo, para o que está na frente cobrir o que está atrás.
  const fila: { planta: Planta; x: number; y: number; r: number; posto?: boolean; sobre?: number }[] = []
  const plantas = (passo: number, semente: number, letra: string, folga: number, qual: (s: number, x: number, y: number) => [Planta, number]) => {
    for (const [x, y] of espalhados(passo, semente, sobre(letra, folga))) {
      const [planta, raio] = qual(sorteio(x | 0, y | 0, 7), x, y)
      fila.push({ planta, x, y, r: raio })
    }
  }
  // Pinheiros e folhosas em manchas, não misturados um a um.
  plantas(pintado ? 13 : 17, 3, 'm', 12, (s, x, y) => [fbm(x / 70 + 5, y / 70, 3) > 0.47 ? 'pinheiro' : 'folhosa', 6 + s * 5])
  // No pintado a serra é só a montanha, sem árvore nem pedra solta.
  if (!pintado) plantas(27, 31, 's', 10, (s) => [s < 0.55 ? 'pedra' : 'pinheiro', 3 + s * 4])
  plantas(52, 19, 'h', 12, (s) => [s < 0.5 ? 'folhosa' : 'pedra', 4 + s * 4])
  plantas(23, 11, 'b', 12, (s) => [s < 0.12 ? 'seca' : 'junco', 9 + s * 5])
  // No pergaminho os montes são desenhados; no pintado eles já são o relevo do chão.
  if (pintado && r.montanhas === 'desenhadas') plantas(66, 23, 's', 22, (s) => ['pico', 30 + s * 30])
  if (!pintado) {
    plantas(46, 23, 's', 24, (s) => ['pico', 24 + s * 24])
    plantas(40, 17, 'h', 18, (s) => ['colina', 17 + s * 13])
  }
  if (estilo === 'hexagonos')
    for (const [x, y] of espalhados(58, 41, sobre('a', 14))) {
      if (sorteio(x | 0, y | 0, 4) > 0.45) continue
      g.strokeStyle = 'rgba(36,64,66,.5)'
      g.lineWidth = 1.6
      g.beginPath()
      g.moveTo(x - 12, y)
      g.quadraticCurveTo(x - 6, y - 7, x, y)
      g.quadraticCurveTo(x + 6, y - 7, x + 12, y)
      g.stroke()
    }
  // O que o mestre pôs por cima. Árvore, pedra e junco sobre serra ou morro vão na frente dos montes.
  const { porCima } = r
  if (porCima) {
    const casaEm = (x: number, y: number) => {
      const [dx, dy] = torto(x, y)
      const c = Math.max(0, Math.min(colunasDe(r) - 1, Math.floor((x + dx * 0.6) / CELULA)))
      return Math.max(0, Math.min(linhasDe(r) - 1, Math.floor((y + dy * 0.6) / CELULA))) * colunasDe(r) + c
    }
    const naAgua: Planta[] = ['pedra', 'junco']
    for (const { tipo, bit } of POR_CIMA) {
      if (!bit) continue
      const { passo, semente, qual } = ENFEITES[tipo as keyof typeof ENFEITES]
      for (const [x, y] of espalhados(passo, semente, (x, y) => x > 0 && y > 0 && x < LARGURA && y < ALTURA && livre(x, y, 8))) {
        const i = casaEm(x, y)
        if (!(porCimaEm(porCima, i) & bit)) continue
        const [planta, raio] = qual(sorteio(x | 0, y | 0, 7), x, y)
        // Pedra no mar é recife e junco na beira d'água existe; o resto fica em terra.
        if (!naAgua.includes(planta) && !emTerra(r, x, y)) continue
        const monte = planta === 'pico' || planta === 'colina'
        const t = terreno(x, y)
        const sobreMonte = !monte && (t === 's' || t === 'h' || !!(porCimaEm(porCima, i) & 48))
        // Pedras e juncos ganham um pouco de frente para não sumirem sob as copas.
        // Visto de cima o monte vem depois do que está em volta (ver abaixo), e o posto por cima passa dele.
        const sobe = sobreMonte ? 60 : planta === 'pedra' || planta === 'junco' ? 14 : 0
        fila.push({ planta, x, y, r: raio, posto: true, sobre: sobe })
      }
    }
  }
  fila.sort((a, b) => a.y + (a.sobre ?? 0) - (b.y + (b.sobre ?? 0)))
  // O pergaminho é tinta sobre papel e já é uma coisa só; nos outros, o que fica em pé se assenta no chão.
  const assentado = estilo !== 'pergaminho'
  const base = fundo(r)
  const chao = assentado ? corDoChao(base, LARGURA) : null
  const camada = camadaDe(g)
  const visao = visaoDe(r)
  // Nos hexágonos, com fachada, os montes vão a tinta, como o resto do chão; vistas de cima, eles também são.
  const visaoDaPlanta = (planta: Planta): Visao =>
    estilo === 'hexagonos' && !ehDeCima(visao) && (planta === 'pico' || planta === 'colina') ? 'mao' : visao
  const monteDeCima = (planta: Planta) => (planta === 'pico' || planta === 'colina') && ehDeCima(visaoDaPlanta(planta))
  // `ordem` é a altura em que a peça entra na fila do desenho: quem vem depois cobre.
  const naTela: { planta: Planta; x: number; y: number; r: number; ordem?: number; sorte?: number; encosta?: boolean }[] = []
  const sorteDe = (x: number, y: number) => (sorteio(x | 0, y | 0, 13) * 997) | 0
  for (const p of fila) {
    let y = p.y
    if (pintado && relevo) {
      const i = noRelevo(p.x, p.y)
      const a = relevo.altura[i]!
      // Nada atrás de um pico, e árvore não cresce no alto da serra.
      if (!relevo.visivel[i] || (!p.posto && p.planta !== 'pedra' && p.planta !== 'pico' && a > 42)) continue
      y -= a
      // Na encosta da serra a árvore entra no chão: com o tronco e a sombra solta ela parecia boiar.
      const arvore = p.planta !== 'pedra' && p.planta !== 'junco' && p.planta !== 'pico' && p.planta !== 'colina'
      if (arvore && a > 10) {
        naTela.push({ planta: p.planta, x: p.x, y, r: p.r, encosta: true })
        continue
      }
    }
    naTela.push({ planta: p.planta, x: p.x, y, r: p.r })
  }
  // Visto de cima, cada monte fica no mesmo lugar do de frente: o centro no meio do corpo dele, com o mesmo
  // desenho sorteado (e a mesma neve). Entra na fila pela beira de baixo, para as árvores e pedras que caem
  // dentro dele não aparecerem por cima.
  const montes = naTela.filter((p) => monteDeCima(p.planta))
  for (const p of montes) {
    p.sorte = sorteDe(p.x, p.y)
    p.y -= p.r * 0.45
    p.r *= 1.1
  }
  semCobrir(montes).forEach((raio, i) => {
    const p = montes[i]!
    p.r = raio
    p.ordem = p.y + raio
  })
  const povoados = lugares.filter((l): l is typeof l & { tipo: Exclude<TipoDeLugar, 'nome'> } => l.tipo !== 'nome').sort((a, b) => a.Y - b.Y)
  // Em volta de cada povoado, árvores soltas e pedras do próprio mapa, para ele não começar do nada.
  const hex = estilo === 'hexagonos'
  if (chao && !hex)
    for (const l of povoados) {
      if (l.tipo === 'navio' || l.tipo === 'palafitas' || janela(r, l, l.X, l.Y, cidades)) continue
      const raio = LADOS[l.tipo] * PORTE * 0.46
      for (let i = 0; i < 12; i++) {
        const a = sorteio(l.X | 0, l.Y | 0, i + 90) * 6.28
        const d = raio * (0.92 + sorteio(l.X | 0, l.Y | 0, i + 120) * 0.45)
        const [x, y] = [l.X + Math.cos(a) * d, l.Y + Math.sin(a) * d * 0.68]
        if (!emTerra(r, x, y) || !caminhos.every((c) => distanciaAoTraco({ x, y }, c) > 9)) continue
        const s = sorteio(x | 0, y | 0, 7)
        naTela.push({ planta: s < 0.55 ? 'folhosa' : s < 0.75 ? 'pinheiro' : 'pedra', x, y, r: 3.5 + s * 4 })
      }
    }

  // O chão de baixo de cada coisa vai todo antes, para uma mancha não cobrir a vizinha.
  for (const l of hex ? [] : povoados) {
    // A cópia da cidade já tem o chão dela.
    if (janela(r, l, l.X, l.Y, cidades)) continue
    const rx = l.tipo === 'navio' || l.tipo === 'palafitas' ? 0 : (l.tipo === 'cidade' ? 118 : LADOS[l.tipo] * 0.4) * PORTE
    if (chao && rx) patio(g, chao, l.X, l.Y, rx, rx * 0.66)
    else if (!chao) terreiro(g, l, l.X, l.Y, '140,104,62')
    // As palafitas ficam numa lagoa do próprio chão, e não num disco por cima dele.
    else if (l.tipo === 'palafitas' && emTerra(r, l.X, l.Y)) lagoa(g, chao, l.X, l.Y, LADOS[l.tipo] * PORTE * 0.52)
  }
  if (chao)
    for (const p of naTela) {
      if (p.encosta) continue
      const monte = p.planta === 'pico' || p.planta === 'colina'
      mancha(g, chao, p.x, p.y - (monte ? p.r * 0.25 : 0), p.r * (monte ? 1.9 : 2.1), monte ? 0.4 : 0.26)
    }

  if (comGrade && temQuadriculado(r)) quadriculado(g)
  // Natureza e povoados numa fila só: a árvore da frente cobre o pé da casa.
  const desenhos: [number, () => void][] = naTela.map((p) => [
    p.ordem ?? p.y,
    () => {
      if (p.encosta) {
        const afunda = p.r * 0.45
        camada.fillStyle = 'rgba(14,20,10,.42)'
        camada.beginPath()
        camada.ellipse(p.x + p.r * 0.15, p.y, p.r * 0.95, p.r * 0.38, 0, 0, 7)
        camada.fill()
        camada.save()
        camada.beginPath()
        camada.rect(p.x - p.r * 4, p.y - p.r * 8, p.r * 8, p.r * 8)
        camada.clip()
        plantar(camada, p.planta, visaoDaPlanta(p.planta), p.x, p.y + afunda, p.r, p.sorte ?? sorteDe(p.x, p.y), escala)
        camada.restore()
        return
      }
      plantar(camada, p.planta, visaoDaPlanta(p.planta), p.x, p.y, p.r, p.sorte ?? sorteDe(p.x, p.y), escala)
      // De cima não há pé para enterrar: o capim cairia no meio do monte.
      if (!chao || monteDeCima(p.planta)) return
      if (p.planta === 'pico' || p.planta === 'colina') enterrar(camada, chao, p.x, p.y - 2, p.r * 1.1, Math.round(p.r * 0.7))
      else if (p.planta !== 'pedra') enterrar(camada, chao, p.x, p.y + (p.planta === 'junco' ? 2 : 0), p.r * 0.8, p.planta === 'junco' ? 4 : 6)
    },
  ])
  const povoar = (em: Ctx, l: (typeof povoados)[number]) => {
    // Nos hexágonos o povoado enche a casa, e pode passar um pouco da beira.
    const porte = hex && l.tipo !== 'navio' ? (RAIO * 2.1) / LADOS[l.tipo] : PORTE
    if (janela(r, l, l.X, l.Y, cidades)) return
    em.save()
    em.translate(l.X, l.Y)
    em.scale(porte, porte)
    desenharPovoado(em, l.tipo, visao, 0, -6, Math.round(l.x * 10) * 7919 + Math.round(l.y * 10) * 104729 + 1, escala)
    em.restore()
  }
  if (!hex)
    for (const l of povoados)
      // No pergaminho o povoado segue por cima de tudo.
      desenhos.push([chao ? l.Y + LADOS[l.tipo] * PORTE * 0.14 : ALTURA * 2 + l.Y, () => povoar(camada, l)])
  desenhos.sort((a, b) => a[0] - b[0]).forEach(([, desenhar]) => desenhar())

  const feitas = (cima: Ctx) => ({ r, escala, comGrade, cidades, baixo: g.canvas, cima: cima.canvas })
  if (!(hex && chao)) {
    if (chao) texturizar(camada, base, pintado ? 0.2 : 0.15)
    return feitas(camada)
  }
  // Nos hexágonos, as árvores e os montes ficam por baixo da grade, das casas dos povoados e da marca.
  assentar(g, camada, base, pintado ? 0.2 : 0.15)
  soltar(camada)
  granular(g, pintado ? 0.15 : 0.1)
  {
    grade(g, 0.2)
    // A casa do povoado vira o chão dele. As linhas ficam todas por baixo das construções.
    for (const l of povoados) {
      if (l.tipo === 'navio') continue
      hexagono(g, l.X, l.Y)
      g.fillStyle = l.tipo === 'palafitas' ? 'rgba(122,152,140,.9)' : 'rgba(189,152,99,.82)'
      g.fill()
      g.strokeStyle = TINTA
      g.lineWidth = 2.6
      g.stroke()
    }
    const casario = camadaDe(g)
    for (const l of povoados) povoar(casario, l)
    texturizar(casario, base, 0.12)
    return feitas(casario)
  }
}

/** Junta as camadas na tela, com a marca do escolhido entre elas, e escreve os nomes. */
function compor(g: Ctx, camadas: Camadas, r: Regiao, marcado: Lugar | null | undefined, escala: number, perto: boolean) {
  const estilo: EstiloDeRegiao = r.estilo
  const pintado = estilo === 'pintado'
  g.drawImage(camadas.baixo, 0, 0)
  g.setTransform(escala * folga, 0, 0, escala * folga, 0, 0)
  g.imageSmoothingQuality = 'high'
  g.lineCap = g.lineJoin = 'round'
  // A marca do lugar escolhido vai no chão: casas e árvores passam por cima dela.
  const marcar = () => {
    if (!marcado) return
    const [x, y] = noMapa(r, marcado)
    const raio = Math.max(vao(marcado.tipo) + 14, marcado.tipo === 'nome' ? 0 : LADOS[marcado.tipo] * PORTE * 0.52)
    g.strokeStyle = destaque(g.canvas)
    g.lineWidth = 6
    g.beginPath()
    g.ellipse(x, y + 8, raio, raio * 0.65, 0, 0, 7)
    g.stroke()
  }
  marcar()
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.drawImage(camadas.cima, 0, 0)
  g.restore()
  // Nos hexágonos o grão já foi no chão; no pergaminho não há.
  if (estilo === 'pintado') granular(g, 0.15)
  const lugares = lugaresNoMapa(r)

  const letra = pintado ? { cor: '#f6f0de', halo: 'rgba(14,16,12,.85)' } : {}
  escreverNomes(g, r, lugares, letra, marcado, perto)

  if (estilo === 'hexagonos') texto(g, '1 hexágono = 1 dia', 150, ALTURA - 45, 28, { italico: true })
  if (estilo === 'pergaminho') {
    g.strokeStyle = TINTA
    g.lineWidth = 5
    g.strokeRect(14, 14, LARGURA - 28, ALTURA - 28)
    g.lineWidth = 1.5
    g.strokeRect(24, 24, LARGURA - 48, ALTURA - 48)
  }
}
