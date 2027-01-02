/**
 * Rio e mar no visual Realista: água com fundo raso que vai escurecendo, sombra da barranca, correnteza na
 * superfície, lama molhada e terra até a grama, seixos e capim na beira. A forma é a mesma do visual Normal.
 * A parte cara é guardada e só muda com a água; os traços e as pedras são desenhados a cada vez, para saírem
 * nítidos de perto.
 */
import { alturaDa, costaDoMar, larguraDa, type Cidade } from './cidade'
import { fbm, mistura } from './desenhoRegiao'
import { formaDaAgua, RES_DA_AGUA } from './formaDaAgua'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]
type Aparece = (x: number, y: number, r: number) => boolean

/** Pixels da pintura por unidade do mapa. */
const RES = 1
/** Até onde a terra da beira avança na grama. */
const BARRANCO = 24

interface Pedra {
  x: number
  y: number
  r: number
  giro: number
  cor: string
  /** Dentro da água: sem sombra, com um fio de espuma. */
  molhada: boolean
}
interface Risco {
  x: number
  y: number
  /** A direção da correnteza, em unidade. */
  u: number
  v: number
  comprimento: number
  curva: number
  claro: boolean
  forca: number
}
interface Tufo {
  x: number
  y: number
  alto: number
  semente: number
}

const sorteio = (semente: number) => {
  let s = (semente % 2147483646) + 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const entre = (de: number, ate: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - de) / (ate - de)))
  return t * t * (3 - 2 * t)
}

function pintar(c: Cidade, rios: XY[][], larguras: number[]) {
  const forma = formaDaAgua(c, rios, larguras)
  const { w, h, agua, aberto, ateTerra, ateAgua } = forma
  const [L, A] = [larguraDa(c), alturaDa(c)]
  /** Distância até a beira: positiva na água, negativa em terra. Entre um ponto e outro da forma, na média. */
  const beira = (X: number, Y: number) => {
    const x = Math.max(0, Math.min(w - 1.001, X * RES_DA_AGUA))
    const y = Math.max(0, Math.min(h - 1.001, Y * RES_DA_AGUA))
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [fx, fy] = [x - i, y - j]
    const em = (k: number) => (agua[k]! ? ateTerra[k]! - 0.8 : 0.8 - ateAgua[k]!)
    const k = j * w + i
    return (em(k) * (1 - fx) + em(k + 1) * fx) * (1 - fy) + (em(k + w) * (1 - fx) + em(k + w + 1) * fx) * fy
  }
  const perto = (X: number, Y: number) =>
    Math.max(0, Math.min(h - 1, Math.round(Y * RES_DA_AGUA))) * w + Math.max(0, Math.min(w - 1, Math.round(X * RES_DA_AGUA)))

  const tela = document.createElement('canvas')
  tela.width = Math.round(L * RES)
  tela.height = Math.round(A * RES)
  const g = tela.getContext('2d')!
  const im = g.createImageData(tela.width, tela.height)
  for (let y = 0, n = 0; y < tela.height; y++)
    for (let x = 0; x < tela.width; x++, n += 4) {
      const X = x / RES
      const Y = y / RES
      const k = perto(X, Y)
      if (!agua[k] && ateAgua[k]! > BARRANCO + 6) continue
      // Uma segunda irregularidade, miúda, para a beira não sair lisa de perto.
      const s = beira(X, Y) + (fbm(X / 6.5 + 3, Y / 6.5, 3) - 0.44) * 6
      const grao = (fbm(X / 2.6, Y / 2.6, 2) - 0.37) * 38
      let cor: number[]
      let alfa = 1
      if (s <= 0) {
        // A terra: lama escura rente à água, depois terra seca que a grama vai tomando.
        const longe = -s + (fbm(X / 14 + 7, Y / 14, 3) - 0.44) * 16
        if (longe >= BARRANCO) continue
        cor = mistura([50, 41, 28], mistura([124, 102, 68], [104, 98, 58], entre(12, BARRANCO, longe)), entre(2, 9, longe))
        cor = [cor[0]! + grao, cor[1]! + grao, cor[2]! + grao * 0.8]
        alfa = 1 - entre(9, BARRANCO, longe)
      } else {
        const noMar = !!aberto[k]
        // Na foz o rio tem os tons do mar; rio acima não há mar por perto.
        const fundo = s * (noMar ? 0.62 : 1)
        const seixo = fbm(X / 4.2 + 40, Y / 4.2, 2) - 0.37
        cor = mistura([104, 96, 62], [62, 88, 72], entre(1, 11, fundo))
        cor = mistura(cor, [30, 66, 72], entre(9, 24, fundo))
        cor = mistura(cor, [17, 45, 58], entre(22, 48, fundo))
        // O fundo aparece no raso.
        const raso = 1 - entre(3, 17, fundo)
        cor = [cor[0]! + seixo * 70 * raso, cor[1]! + seixo * 62 * raso, cor[2]! + seixo * 46 * raso]
        // A superfície: manchas compridas de céu e de sombra.
        const manso = fbm(X / 46 + 5, Y / 19 + 9, 3) - 0.44
        cor = manso > 0 ? mistura(cor, [112, 146, 156], manso * 1.1) : mistura(cor, [8, 24, 32], -manso * 1.1)
        const miudo = (fbm(X / 9, Y / 4.5, 2) - 0.37) * 22
        cor = [cor[0]! + miudo, cor[1]! + miudo, cor[2]! + miudo]
        // A barranca do lado do sol (cima, esquerda) faz sombra na água.
        const sombra = Math.max(1 - entre(-2, 5, beira(X - 6, Y - 8)), (1 - entre(-2, 7, beira(X - 11, Y - 15))) * 0.6)
        cor = mistura(cor, [10, 18, 18], sombra * 0.55 * entre(0, 3, s))
        // O fio claro onde a água encosta, só em pedaços.
        const fio = (1 - entre(0.6, 3.2, s)) * entre(0.38, 0.55, fbm(X / 11 + 17, Y / 11, 3))
        cor = mistura(cor, [206, 214, 190], fio * 0.75 * (1 - sombra))
        alfa = Math.min(1, 0.55 + s / 3)
      }
      im.data[n] = cor[0]!
      im.data[n + 1] = cor[1]!
      im.data[n + 2] = cor[2]!
      im.data[n + 3] = Math.round(alfa * 255)
    }
  g.putImageData(im, 0, 0)

  // Pedras e capim ao longo da beira, um sorteio por pedacinho do mapa.
  const pedras: Pedra[] = []
  const tufos: Tufo[] = []
  const PASSO = 7
  const CORES = ['#8d877a', '#6f6a60', '#a29a88', '#7b6a52', '#5d5a52']
  for (let j = 0; j * PASSO < A; j++)
    for (let i = 0; i * PASSO < L; i++) {
      const R = sorteio((((i * 73856093) ^ (j * 19349663)) >>> 0) + 11)
      R()
      const [x, y] = [(i + R()) * PASSO, (j + R()) * PASSO]
      const s = beira(x, y)
      if (s < -16 || s > 8) continue
      // Em trechos há cascalho, em outros quase nada.
      const cascalho = fbm(x / 70 + 13, y / 70, 3)
      const sorte = R()
      if (s > -8 && s < 3 && sorte < (cascalho > 0.46 ? 0.75 : 0.16))
        pedras.push({ x, y, r: 1.1 + R() * R() * 3.2, giro: R() * 3, cor: CORES[Math.floor(R() * CORES.length)]!, molhada: s > 0.5 })
      else if (s >= 3 && sorte < 0.025) pedras.push({ x, y, r: 3.4 + R() * 2.6, giro: R() * 3, cor: CORES[Math.floor(R() * 2)]!, molhada: true })
      else if (s < -6 && sorte < (cascalho < 0.44 ? 0.3 : 0.08)) tufos.push({ x, y, alto: 5 + R() * 6, semente: Math.floor(R() * 1e6) })
    }

  // A correnteza: traços finos no sentido do rio; no mar, ao longo da costa.
  const riscos: Risco[] = []
  const R = sorteio(91)
  const riscar = (l: XY[], meia: number, porTrecho: number, minimo: number) => {
    let sobra = 0
    for (let i = 1; i < l.length; i++) {
      const [[ax, ay], [bx, by]] = [l[i - 1]!, l[i]!]
      const d = Math.hypot(bx - ax, by - ay)
      if (!d) continue
      const [u, v] = [(bx - ax) / d, (by - ay) / d]
      for (sobra += d; sobra >= 12; sobra -= 12)
        for (let n = 0; n < porTrecho; n++) {
          const ao = R() * d
          const lado = (R() * 2 - 1) * meia
          const x = ax + u * ao - v * lado
          const y = ay + v * ao + u * lado
          const claro = R() < 0.6
          // Cada ondulação sai um pouco atravessada: todas no mesmo sentido pareceriam chuva.
          const torce = (R() - 0.5) * 1.1
          const [co, si] = [Math.cos(torce), Math.sin(torce)]
          const risco = {
            x,
            y,
            u: u * co - v * si,
            v: u * si + v * co,
            comprimento: 4 + R() * 10,
            curva: (R() - 0.5) * 5,
            claro,
            forca: 0.06 + R() * 0.12,
          }
          if (x > -20 && y > -20 && x < L + 20 && y < A + 20 && beira(x, y) > minimo) riscos.push(risco)
        }
    }
  }
  rios.forEach((l, n) => riscar(l, larguras[n]! * 0.55, Math.max(1, Math.round(larguras[n]! / 24)), 6))
  if (c.mar)
    for (const adentro of [14, 32, 52, 76, 104, 136])
      riscar(
        costaDoMar(c.mar, adentro, c).map((p): XY => [p.x, p.y]),
        12,
        1,
        9,
      )

  const naAgua = (x: number, y: number) => x > 0 && y > 0 && x < L && y < A && beira(x, y) > 4
  return { tela, pedras, tufos, riscos, naAgua, L, A }
}

function curvar(g: Ctx, x: number, y: number, u: number, v: number, comprimento: number, curva: number) {
  const meia = comprimento / 2
  g.beginPath()
  g.moveTo(x - u * meia, y - v * meia)
  g.quadraticCurveTo(x - v * curva, y + u * curva, x + u * meia, y + v * meia)
  g.stroke()
}

let guardada: { chave: string; pintura: ReturnType<typeof pintar> } | null = null

export function aguaRealista(c: Cidade, rios: XY[][], larguras: number[]) {
  if (!c.rios.length && !c.mar) return null
  const chave = JSON.stringify([c.rios, c.mar, larguraDa(c), alturaDa(c), larguras])
  if (guardada?.chave !== chave) guardada = { chave, pintura: pintar(c, rios, larguras) }
  const { tela, pedras, tufos, riscos, naAgua, L, A } = guardada.pintura

  return {
    desenhar(g: Ctx, aparece: Aparece) {
      g.save()
      g.lineCap = 'round'
      g.drawImage(tela, 0, 0, L, A)
      for (const r of riscos) {
        if (!aparece(r.x, r.y, 20)) continue
        g.strokeStyle = r.claro ? `rgba(178,208,204,${r.forca})` : `rgba(5,18,24,${r.forca * 1.3})`
        g.lineWidth = r.claro ? 0.9 : 1.6
        curvar(g, r.x, r.y, r.u, r.v, r.comprimento, r.curva)
      }
      for (const p of pedras) {
        if (!aparece(p.x, p.y, 10)) continue
        const oval = (dx: number, dy: number, rx: number, ry: number, cor: string) => {
          g.fillStyle = cor
          g.beginPath()
          g.ellipse(p.x + dx, p.y + dy, rx, ry, p.giro, 0, 7)
          g.fill()
        }
        if (p.molhada) {
          g.strokeStyle = 'rgba(200,220,212,.3)'
          g.lineWidth = 0.9
          g.beginPath()
          g.ellipse(p.x, p.y + p.r * 0.25, p.r * 1.35, p.r, 0, 0.15, 3)
          g.stroke()
        } else oval(p.r * 0.35, p.r * 0.45, p.r, p.r * 0.75, 'rgba(12,10,6,.45)')
        oval(0, 0, p.r, p.r * 0.72, p.cor)
        oval(-p.r * 0.25, -p.r * 0.25, p.r * 0.5, p.r * 0.3, 'rgba(255,246,220,.28)')
      }
      for (const t of tufos) {
        if (!aparece(t.x, t.y, 14)) continue
        const R = sorteio(t.semente)
        for (let i = 0; i < 6; i++) {
          const [pe, ponta] = [(R() - 0.5) * 7, (R() - 0.5) * 9]
          g.strokeStyle = ['#3f4a22', '#5d6830', '#787b3e'][i % 3]!
          g.lineWidth = 1.1
          g.beginPath()
          g.moveTo(t.x + pe, t.y)
          g.quadraticCurveTo(t.x + pe, t.y - t.alto * 0.6, t.x + pe + ponta, t.y - t.alto * (0.6 + R() * 0.5))
          g.stroke()
        }
      }
      g.restore()
    },
    /** De noite: o luar em risquinhos frios e o reflexo quente e tremido dos lampiões perto da margem. */
    refletir(g: Ctx, lampioes: { x: number; y: number }[], coberto: (x: number, y: number) => boolean, aparece: Aparece) {
      g.save()
      g.lineCap = 'round'
      g.globalCompositeOperation = 'screen'
      for (let i = 0; i < riscos.length; i += 4) {
        const r = riscos[i]!
        if (!r.claro || !aparece(r.x, r.y, 20) || coberto(r.x, r.y)) continue
        g.strokeStyle = `rgba(150,182,232,${r.forca * 1.4})`
        g.lineWidth = 1
        curvar(g, r.x, r.y, r.u, r.v, r.comprimento * 0.7, r.curva)
      }
      for (const [n, { x, y }] of lampioes.entries()) {
        if (!aparece(x, y, 170)) continue
        const R = sorteio(n * 131 + 7)
        for (let i = 0; i < 260; i++) {
          const [px, py] = [x + (R() - 0.5) * 220, y + (R() - 0.5) * 220]
          const d = Math.hypot(px - x, (py - y) / 0.8)
          // Mais forte na coluna embaixo do lampião, que é como o reflexo se estica.
          const coluna = Math.max(0, 1 - Math.abs(px - x) / 45)
          const forca = Math.max(0, 1 - d / 130) * (0.22 + 0.6 * coluna)
          const meia = 2 + R() * 6
          if (forca < 0.06 || !naAgua(px, py) || coberto(px, py)) continue
          g.strokeStyle = `rgba(255,170,84,${forca})`
          g.lineWidth = 1.5
          g.beginPath()
          g.moveTo(px - meia, py)
          g.lineTo(px + meia, py)
          g.stroke()
        }
      }
      g.restore()
    },
  }
}
