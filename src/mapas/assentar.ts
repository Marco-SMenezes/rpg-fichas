/**
 * Faz o que está em pé parecer parte do chão, e não um recorte posto em cima: tudo é desenhado numa camada
 * à parte, que puxa para a cor e a textura do terreno de baixo, e o pé de cada coisa some no chão dali.
 */
type Ctx = CanvasRenderingContext2D
type Cor = [number, number, number]

const acaso = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453
  return s - Math.floor(s)
}

export function camadaDe(g: Ctx) {
  const tela = document.createElement('canvas')
  tela.width = g.canvas.width
  tela.height = g.canvas.height
  const c = tela.getContext('2d')!
  c.setTransform(g.getTransform())
  c.imageSmoothingQuality = 'high'
  c.lineCap = c.lineJoin = 'round'
  return c
}

/** Devolve a cor do chão em qualquer ponto, em unidades do mapa. */
export function corDoChao(fundo: HTMLCanvasElement, largura: number) {
  const { width: w, height: h } = fundo
  const dados = fundo.getContext('2d')!.getImageData(0, 0, w, h).data
  const k = w / largura
  return (x: number, y: number): Cor => {
    const i = (Math.max(0, Math.min(h - 1, Math.round(y * k))) * w + Math.max(0, Math.min(w - 1, Math.round(x * k)))) * 4
    return [dados[i]!, dados[i + 1]!, dados[i + 2]!]
  }
}

const rgb = ([r, g, b]: Cor, vezes: number, alfa = 1) => `rgba(${(r * vezes) | 0},${(g * vezes) | 0},${(b * vezes) | 0},${alfa})`

/** A mancha de chão batido e sombra embaixo de uma coisa. */
export function mancha(g: Ctx, chao: (x: number, y: number) => Cor, x: number, y: number, raio: number, forca: number) {
  const cor = chao(x, y)
  g.save()
  g.translate(x, y)
  g.scale(1, 0.55)
  const gd = g.createRadialGradient(0, 0, 0, 0, 0, raio)
  gd.addColorStop(0, rgb(cor, 0.62, forca))
  gd.addColorStop(1, rgb(cor, 0.62, 0))
  g.fillStyle = gd
  g.beginPath()
  g.arc(0, 0, raio, 0, 7)
  g.fill()
  g.restore()
}

/** Terra e capim, na cor do lugar, por cima do pé: a base deixa de ser uma linha reta. */
export function enterrar(g: Ctx, chao: (x: number, y: number) => Cor, x: number, y: number, meia: number, quantos: number) {
  for (let i = 0; i < quantos; i++) {
    const s = x * 7.31 + y * 3.77 + i * 1.93
    const px = x + (acaso(s) - 0.5) * 2 * meia
    const py = y + (acaso(s + 1) - 0.35) * meia * 0.28
    const cor = chao(px, py + 6)
    const claro = 0.82 + acaso(s + 2) * 0.34
    g.fillStyle = rgb(cor, claro, 0.92)
    g.beginPath()
    g.ellipse(px, py, 1.4 + acaso(s + 3) * Math.min(5, meia * 0.18), 0.8 + acaso(s + 4) * Math.min(2.4, meia * 0.08), 0, 0, 7)
    g.fill()
    if (i % 3 === 0) {
      g.strokeStyle = rgb(cor, claro * 0.8)
      g.lineWidth = 0.9
      g.beginPath()
      g.moveTo(px - 1.5, py - 3.5)
      g.lineTo(px, py)
      g.lineTo(px + 1.8, py - 4)
      g.stroke()
    }
  }
}

/** Pinta a camada com o chão (só onde há desenho): as coisas pegam a textura do mapa. */
export function texturizar(camada: Ctx, fundo: HTMLCanvasElement, forca: number, largura?: number, altura?: number) {
  camada.save()
  // Com as medidas do mapa, o chão cai no lugar dele mesmo quando a camada é só um pedaço.
  if (largura === undefined) camada.setTransform(1, 0, 0, 1, 0, 0)
  camada.globalCompositeOperation = 'source-atop'
  camada.globalAlpha = forca
  camada.drawImage(fundo, 0, 0, largura ?? camada.canvas.width, altura ?? camada.canvas.height)
  camada.restore()
}

/** Texturiza a camada e a assenta no mapa. */
export function assentar(g: Ctx, camada: Ctx, fundo: HTMLCanvasElement, forca: number, largura?: number, altura?: number) {
  texturizar(camada, fundo, forca, largura, altura)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.drawImage(camada.canvas, 0, 0)
  g.restore()
}

let grao: HTMLCanvasElement | null = null
/** O mesmo grão por cima de tudo, chão e coisas: é o que mais junta as duas. */
export function granular(g: Ctx, forca: number, textura?: DOMMatrix) {
  if (!grao) {
    grao = document.createElement('canvas')
    grao.width = grao.height = 192
    const t = grao.getContext('2d')!
    const im = t.createImageData(192, 192)
    for (let i = 0; i < 192 * 192; i++) {
      const v = 128 + (acaso(i * 1.37) - 0.5) * 120 + (acaso(((i % 192) >> 2) * 7.1 + ((i / 768) | 0) * 13.7) - 0.5) * 110
      im.data.set([v, v, v, 255], i * 4)
    }
    t.putImageData(im, 0, 0)
  }
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'overlay'
  g.globalAlpha = forca
  const padrao = g.createPattern(grao, 'repeat')!
  if (textura) padrao.setTransform(textura)
  g.fillStyle = padrao
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  g.restore()
}

/** Chão batido de um povoado, com a beira irregular e capim entrando por ela. */
export function patio(g: Ctx, chao: (x: number, y: number) => Cor, x: number, y: number, rx: number, ry: number) {
  const beira = (k: number, vezes: number) => {
    g.beginPath()
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2
      const q = vezes * (0.82 + acaso(x + y + (i % 40) * 3.1 + k) * 0.34)
      const [px, py] = [x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q]
      if (i) g.lineTo(px, py)
      else g.moveTo(px, py)
    }
    g.closePath()
  }
  const [r, v, b] = chao(x, y)
  const terra: Cor = [r * 0.4 + 96, v * 0.4 + 76, b * 0.4 + 48]
  for (const [k, vezes, alfa] of [
    [1, 1.22, 0.22],
    [2, 1.02, 0.34],
    [3, 0.8, 0.4],
  ] as const) {
    beira(k, vezes)
    g.fillStyle = rgb(terra, 1, alfa)
    g.fill()
  }
  for (let i = 0; i < rx * 2.4; i++) {
    const s = x * 1.7 + y * 2.3 + i * 5.11
    const a = acaso(s) * Math.PI * 2
    const d = 0.55 + acaso(s + 1) * 0.75
    const [px, py] = [x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d]
    enterrar(g, chao, px, py, 3, 1)
  }
}

/** Água parada no meio do terreno: beira torta que passa de chão molhado a fundo, com capim entrando. */
export function lagoa(g: Ctx, chao: (x: number, y: number) => Cor, x: number, y: number, rx: number) {
  const ry = rx * 0.68
  const [r, v, b] = chao(x, y)
  const tons: [number, Cor, number][] = [
    [1.22, [r * 0.66, v * 0.7, b * 0.66], 0.45],
    [1.04, [r * 0.3 + 46, v * 0.3 + 66, b * 0.3 + 54], 0.75],
    [0.9, [r * 0.12 + 50, v * 0.12 + 78, b * 0.12 + 76], 0.85],
    [0.6, [44, 78, 82], 0.6],
  ]
  tons.forEach(([vezes, cor, alfa], k) => {
    g.beginPath()
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2
      const q = vezes * (0.82 + acaso(x + y + (i % 48) * 2.7 + k) * 0.32)
      const [px, py] = [x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q]
      if (i) g.lineTo(px, py)
      else g.moveTo(px, py)
    }
    g.closePath()
    g.fillStyle = rgb(cor, 1, alfa)
    g.fill()
  })
  g.strokeStyle = 'rgba(220,232,214,.3)'
  g.lineWidth = 1
  for (let i = 0; i < 14; i++) {
    const px = x + (acaso(x + i * 3.3) - 0.5) * rx * 1.3
    const py = y + (acaso(y + i * 5.9) - 0.5) * ry * 1.2
    g.beginPath()
    g.moveTo(px - 5, py)
    g.lineTo(px + 5, py)
    g.stroke()
  }
  for (let i = 0; i < 46; i++) {
    const a = acaso(x * 1.3 + i * 7.7) * Math.PI * 2
    const d = 0.9 + acaso(y * 2.1 + i * 3.1) * 0.3
    enterrar(g, chao, x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, 4, 1)
  }
}
