/** A forma da água da cidade: a beira irregular do rio e do mar, igual nos visuais Normal e Realista. */
import { alturaDa, costaDoMar, larguraDa, type Cidade } from './cidade'
import { distancias, fbm, torto } from './desenhoRegiao'

type XY = [number, number]

/** Pixels da forma por unidade do mapa: a beira é irregular, não precisa de mais. */
export const RES_DA_AGUA = 0.6
/** Quanto da curva das margens da região vale na cidade: inteira, a água entraria nas casas da beira. */
const MEANDRO = 0.7

/** Os dois cantos fora do mapa que fecham o mar, a partir das pontas da costa. */
export function foraDoMapa(c: Cidade, costa: XY[]): XY[] {
  const [a, b] = [costa[0]!, costa[costa.length - 1]!]
  const [L, A] = [larguraDa(c) + 40, alturaDa(c) + 40]
  const cantos: Record<string, XY[]> = {
    cima: [
      [b[0], -40],
      [a[0], -40],
    ],
    baixo: [
      [b[0], A],
      [a[0], A],
    ],
    esquerda: [
      [-40, b[1]],
      [-40, a[1]],
    ],
    direita: [
      [L, b[1]],
      [L, a[1]],
    ],
  }
  return cantos[c.mar!]!
}

/** Onde é água, onde é mar aberto e as distâncias até a beira, em unidades do mapa. */
export function formaDaAgua(c: Cidade, rios: XY[][], larguras: number[]) {
  const w = Math.round(larguraDa(c) * RES_DA_AGUA)
  const h = Math.round(alturaDa(c) * RES_DA_AGUA)
  const mascara = (desenha: (m: CanvasRenderingContext2D) => void) => {
    const t = document.createElement('canvas')
    t.width = w
    t.height = h
    const m = t.getContext('2d', { willReadFrequently: true })!
    m.scale(RES_DA_AGUA, RES_DA_AGUA)
    desenha(m)
    return m.getImageData(0, 0, w, h).data
  }
  const mar = (m: CanvasRenderingContext2D) => {
    if (!c.mar) return
    const costa = costaDoMar(c.mar, 0, c).map((p): XY => [p.x, p.y])
    m.beginPath()
    for (const [i, q] of [...costa, ...foraDoMapa(c, costa)].entries()) m[i ? 'lineTo' : 'moveTo'](...q)
    m.fill()
  }
  const doMar = mascara(mar)
  const deTudo = mascara((m) => {
    m.strokeStyle = m.fillStyle = '#000'
    for (const [n, l] of rios.entries()) {
      m.beginPath()
      for (const [i, q] of l.entries()) m[i ? 'lineTo' : 'moveTo'](...q)
      m.lineWidth = larguras[n]!
      m.stroke()
    }
    mar(m)
  })
  // A mesma beira irregular da região, e o mapa continua para fora das bordas.
  const olhar = (m: Uint8ClampedArray, x: number, y: number) =>
    m[(Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4 + 3]! > 110
  const agua = new Uint8Array(w * h)
  const aberto = new Uint8Array(w * h)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const X = x / RES_DA_AGUA
      const Y = y / RES_DA_AGUA
      const [dx, dy] = torto(X, Y)
      const bx = x + Math.round((dx * MEANDRO + (fbm(X / 17 + 11, Y / 17, 3) - 0.44) * 9) * RES_DA_AGUA)
      const by = y + Math.round((dy * MEANDRO + (fbm(X / 17, Y / 17 + 29, 3) - 0.44) * 9) * RES_DA_AGUA)
      agua[i] = olhar(deTudo, bx, by) ? 1 : 0
      aberto[i] = olhar(doMar, bx, by) ? 1 : 0
    }
  const passo = 1 / RES_DA_AGUA
  return {
    w,
    h,
    agua,
    aberto,
    ateTerra: distancias(w, h, passo, (i) => !agua[i]),
    ateAgua: distancias(w, h, passo, (i) => !!agua[i]),
    ateMar: c.mar ? distancias(w, h, passo, (i) => !!aberto[i]) : null,
  }
}
