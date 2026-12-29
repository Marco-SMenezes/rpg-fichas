/**
 * Prévia de um estilo realista para o mapa de cidade: visto bem de cima, com textura (Poly Haven, CC0),
 * cores apagadas e sombra comprida. É só teste: o site não importa este arquivo.
 */
import { desenharCidade } from '../../src/mapas/desenhoCidade'
import { gerarCidade, porteDaPeca, trechosSobreAgua, raioDaPeca, TAMANHOS, TELHADOS, hexDaPeca, type Cidade, type Peca } from '../../src/mapas/cidade'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

const L = 1000
const A = 1300
/** Para onde a sombra cai, por unidade de altura. */
const SOMBRA: XY = [0.62, 0.8]
const SOL: XY = [-0.6, -0.8]

const sorteio = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647

const tex: Record<string, HTMLCanvasElement> = {}
async function carregar(nome: string, arquivo: string, lado = 512) {
  const img = new Image()
  img.src = new URL(`./tex/${arquivo}.jpg`, import.meta.url).href
  await img.decode()
  const c = tela(lado, lado)
  c.getContext('2d')!.drawImage(img, 0, 0, lado, lado)
  tex[nome] = c
}
function tela(l: number, a: number) {
  const c = document.createElement('canvas')
  c.width = l
  c.height = a
  return c
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]

/** A textura passada para uma cor: fica o relevo dela, com um resto da cor original. */
const tingidas = new Map<string, HTMLCanvasElement>()
function tingir(nome: string, cor: string, resto = 0.2, contraste = 1.25) {
  const chave = `${nome}${cor}${resto}${contraste}`
  let c = tingidas.get(chave)
  if (c) return c
  const base = tex[nome]!
  c = tela(base.width, base.height)
  const g = c.getContext('2d')!
  g.drawImage(base, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height)
  const px = d.data
  let media = 0
  for (let i = 0; i < px.length; i += 4) media += px[i]! * 0.3 + px[i + 1]! * 0.59 + px[i + 2]! * 0.11
  media /= px.length / 4
  const alvo = rgb(cor)
  for (let i = 0; i < px.length; i += 4) {
    const l = px[i]! * 0.3 + px[i + 1]! * 0.59 + px[i + 2]! * 0.11
    const k = 1 + (l / media - 1) * contraste
    for (let j = 0; j < 3; j++) px[i + j] = alvo[j]! * k * (1 - resto) + (px[i + j]! * alvo[j]! * resto) / media
  }
  g.putImageData(d, 0, 0)
  tingidas.set(chave, c)
  return c
}

/** Preenchimento com a textura: `lado` é quanto o azulejo mede no mapa. */
function azulejo(g: Ctx, t: HTMLCanvasElement, lado: number, giro = 0, dx = 0, dy = 0) {
  const p = g.createPattern(t, 'repeat')!
  p.setTransform(new DOMMatrix().translate(dx, dy).rotate(giro).scale(lado / t.width))
  return p
}

function poligono(g: Ctx, p: XY[]) {
  g.beginPath()
  p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
  g.closePath()
}
function linha(g: Ctx, a: XY, b: XY, cor: string, largura: number) {
  g.beginPath()
  g.moveTo(...a)
  g.lineTo(...b)
  g.strokeStyle = cor
  g.lineWidth = largura
  g.stroke()
}

function casco(p: XY[]): XY[] {
  const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const z = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const meia = (l: XY[]) => {
    const r: XY[] = []
    for (const q of l) {
      while (r.length > 1 && z(r[r.length - 2]!, r[r.length - 1]!, q) <= 0) r.pop()
      r.push(q)
    }
    r.pop()
    return r
  }
  return [...meia(s), ...meia([...s].reverse())]
}

/** Retângulo girado, nas medidas do mapa. */
function caixa(cx: number, cy: number, w: number, h: number, graus: number): XY[] {
  const a = (graus * Math.PI) / 180
  const [c, s] = [Math.cos(a), Math.sin(a)]
  return (
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ] as XY[]
  ).map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c])
}
const redondo = (cx: number, cy: number, r: number, n: number): XY[] =>
  Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2 + 0.3) * r, cy + Math.sin((i / n) * Math.PI * 2 + 0.3) * r])

let sombras: Ctx
const sombra = (base: XY[], altura: number) => {
  poligono(sombras, casco([...base, ...base.map(([x, y]): XY => [x + SOMBRA[0] * altura, y + SOMBRA[1] * altura])]))
  sombras.fillStyle = '#05070a'
  sombras.fill()
}

/** Um pano de telhado: textura, a luz conforme a virada dele e a sujeira. */
function pano(g: Ctx, p: XY[], t: HTMLCanvasElement, giroTex: number, normal: XY, girado: number, semente: number) {
  const a = (girado * Math.PI) / 180
  const n: XY = [normal[0] * Math.cos(a) - normal[1] * Math.sin(a), normal[0] * Math.sin(a) + normal[1] * Math.cos(a)]
  const luz = n[0] * SOL[0] + n[1] * SOL[1]
  poligono(g, p)
  g.fillStyle = azulejo(g, t, 46, giroTex, semente % 46, semente % 31)
  g.fill()
  g.fillStyle = luz > 0 ? `rgba(255,236,200,${luz * 0.17})` : `rgba(4,8,16,${-luz * 0.45})`
  g.fill()
  // Beiral mais escuro que a cumeeira.
  g.save()
  g.clip()
  const xs = p.map((q) => q[0])
  const ys = p.map((q) => q[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const d = g.createLinearGradient(
    (x0 + x1) / 2 - (normal[0] * (x1 - x0)) / 2,
    (y0 + y1) / 2 - (normal[1] * (y1 - y0)) / 2,
    (x0 + x1) / 2 + (normal[0] * (x1 - x0)) / 2,
    (y0 + y1) / 2 + (normal[1] * (y1 - y0)) / 2,
  )
  d.addColorStop(0, 'rgba(255,240,210,.07)')
  d.addColorStop(1, 'rgba(0,0,0,.3)')
  g.fillStyle = d
  g.fillRect(x0, y0, x1 - x0, y1 - y0)
  const r = sorteio(semente + 11)
  for (let i = 0; i < 5; i++) {
    const [x, y, raio] = [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 4 + r() * 11]
    const m = g.createRadialGradient(x, y, 0, x, y, raio)
    m.addColorStop(0, i % 3 ? 'rgba(12,14,8,.34)' : 'rgba(104,112,62,.28)')
    m.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = m
    g.fillRect(x - raio, y - raio, raio * 2, raio * 2)
  }
  g.restore()
}

/** Telhado de duas águas (`empena`) ou de quatro, comprido no eixo x. */
function telhado(g: Ctx, cx: number, cy: number, w: number, h: number, graus: number, t: HTMLCanvasElement, empena: boolean, semente: number) {
  g.save()
  g.translate(cx, cy)
  g.rotate((graus * Math.PI) / 180)
  const [a, b] = [w / 2, h / 2]
  const c = empena ? a : Math.max(0, a - b)
  const [e, d]: XY[] = [
    [-c, 0],
    [c, 0],
  ]
  pano(g, [[-a, -b], [a, -b], d!, e!], t, 0, [0, -1], graus, semente)
  pano(g, [e!, d!, [a, b], [-a, b]], t, 180, [0, 1], graus, semente + 5)
  if (!empena) {
    pano(g, [[-a, -b], e!, [-a, b]], t, -90, [-1, 0], graus, semente + 9)
    pano(g, [[a, -b], [a, b], d!], t, 90, [1, 0], graus, semente + 13)
    for (const [x, y] of [
      [-a, -b],
      [-a, b],
    ] as XY[])
      linha(g, [x, y], e!, 'rgba(0,0,0,.45)', 1.3)
    for (const [x, y] of [
      [a, -b],
      [a, b],
    ] as XY[])
      linha(g, [x, y], d!, 'rgba(0,0,0,.45)', 1.3)
  }
  // Cumeeira.
  linha(g, [e![0], 0.9], [d![0], 0.9], 'rgba(0,0,0,.55)', 2)
  linha(g, [e![0], -0.3], [d![0], -0.3], 'rgba(214,206,190,.5)', 1.4)
  poligono(g, [[-a, -b], [a, -b], [a, b], [-a, b]])
  g.strokeStyle = 'rgba(8,8,8,.75)'
  g.lineWidth = 1.2
  g.stroke()
  g.restore()
}

function pontudo(g: Ctx, cx: number, cy: number, r: number, n: number, t: HTMLCanvasElement, semente: number) {
  const p = redondo(cx, cy, r, n)
  p.forEach((q, i) => {
    const s = p[(i + 1) % n]!
    const meio = Math.atan2((q[1] + s[1]) / 2 - cy, (q[0] + s[0]) / 2 - cx)
    g.save()
    g.translate(cx, cy)
    g.rotate(meio - Math.PI / 2)
    const gira = (v: XY): XY => {
      const a = -(meio - Math.PI / 2)
      const [x, y] = [v[0] - cx, v[1] - cy]
      return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
    }
    pano(g, [[0, 0], gira(q), gira(s)], t, 180, [0, 1], (meio * 180) / Math.PI - 90, semente + i)
    linha(g, [0, 0], gira(q), 'rgba(0,0,0,.5)', 1)
    g.restore()
  })
  g.fillStyle = '#1a1916'
  g.beginPath()
  g.arc(cx, cy, 2.4, 0, 7)
  g.fill()
}

function chamine(g: Ctx, x: number, y: number, graus: number, fumaca: boolean, semente: number) {
  const p = caixa(x, y, 9, 8, graus)
  g.save()
  g.fillStyle = 'rgba(0,0,0,.45)'
  poligono(g, casco([...p, ...p.map(([a, b]): XY => [a + 5, b + 7])]))
  g.fill()
  poligono(g, p)
  g.fillStyle = azulejo(g, tingir('muro', '#7b7368'), 26)
  g.fill()
  g.strokeStyle = '#191714'
  g.lineWidth = 1
  g.stroke()
  poligono(g, caixa(x, y, 4, 3.5, graus))
  g.fillStyle = '#0c0b0a'
  g.fill()
  g.restore()
  if (!fumaca) return
  const r = sorteio(semente + 3)
  for (let i = 0; i < 16; i++) {
    const [fx, fy, raio] = [x - i * 2.1 + r() * 4, y - i * 4 + r() * 4, 3 + i * 0.75]
    const m = g.createRadialGradient(fx, fy, 0, fx, fy, raio)
    m.addColorStop(0, `rgba(226,224,218,${0.34 - i * 0.018})`)
    m.addColorStop(1, 'rgba(226,224,218,0)')
    g.fillStyle = m
    g.fillRect(fx - raio, fy - raio, raio * 2, raio * 2)
  }
}

/** A cor escolhida no editor, mais apagada e escura; sem escolha, um dos telhados da imagem. */
function cobertura(p: Peca, r: () => number): HTMLCanvasElement {
  const escolhida = hexDaPeca(TELHADOS, p.telhado)
  if (escolhida) {
    const [R, G, B] = rgb(escolhida)
    const cinza = R * 0.3 + G * 0.59 + B * 0.11
    const hex = '#' + [R, G, B].map((v) => Math.round((v * 0.55 + cinza * 0.45) * 0.72).toString(16).padStart(2, '0')).join('')
    return tingir('ardosia', hex)
  }
  const opcoes: [string, string, number][] = [
    ['ardosia', '#4b4f55', 0.2],
    ['ardosia', '#3c3b3a', 0.2],
    ['escama', '#5a5550', 0.2],
    ['telha', '#4a5243', 0.45],
    ['telha', '#5e4a3c', 0.55],
    ['barro', '#5d3d30', 0.5],
    ['ardosia', '#4a3b30', 0.3],
    ['palha', '#77674a', 0.15],
  ]
  const [n, c, resto] = opcoes[Math.floor(r() * opcoes.length)]!
  return tingir(n, c, resto)
}

/** Cada construção: primeiro a sombra, e devolve como desenhar o resto. */
function construcao(p: Peca): (g: Ctx) => void {
  const r = sorteio((p.semente % 100000) + 7)
  const k = porteDaPeca(p.tipo) * TAMANHOS.find((t) => t.tipo === p.tamanho)!.vezes
  const R = raioDaPeca(p)
  const t = cobertura(p, r)
  const { x, y, giro } = p
  const local = (dx: number, dy: number): XY => {
    const a = (giro * Math.PI) / 180
    return [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)]
  }
  const s = p.semente % 9973

  if (p.tipo === 'poco') {
    sombra(redondo(x, y, R, 14), 9)
    return (g) => {
      for (const [raio, cor] of [
        [R * 1.15, azulejo(g, tingir('muro', '#8a857a'), 40)],
        [R * 0.68, '#0d1a1c'],
      ] as const) {
        poligono(g, redondo(x, y, raio, 16))
        g.fillStyle = cor
        g.fill()
        g.strokeStyle = 'rgba(0,0,0,.6)'
        g.lineWidth = 1
        g.stroke()
      }
    }
  }
  if (p.tipo === 'arvore') {
    const raio = R * 1.05
    sombra(redondo(x, y, raio * 0.85, 10), 22)
    return (g) => folhagem(g, x, y, raio, s)
  }
  if (p.tipo === 'horta') {
    const chao = caixa(x, y, R * 2.3, R * 1.7, giro)
    return (g) => {
      poligono(g, chao)
      g.fillStyle = azulejo(g, tingir('terra', '#4c3a28'), 90)
      g.fill()
      g.strokeStyle = '#54432d'
      g.lineWidth = 2
      g.stroke()
      for (let j = -2; j <= 2; j++)
        for (let i = -6; i <= 6; i++) {
          const q = local(i * R * 0.16 + r() * 2, j * R * 0.3 + r() * 2)
          folhagem(g, q[0], q[1], 2.6 + r() * 1.4, s + i * 7 + j)
        }
    }
  }
  if (p.tipo === 'banca') {
    const [w, h] = [R * 2.4, R * 1.7]
    const lona = ['#6e2f26', '#2f4a5c', '#57602f', '#7a5b24', '#4d3550'][s % 5]!
    sombra(caixa(x, y, w, h, giro), 10)
    return (g) => {
      const balcao = caixa(...local(0, h / 2 + 4), w, 9, giro)
      poligono(g, balcao)
      g.fillStyle = azulejo(g, tingir('tabua', '#6b5036', 0.3), 30, giro)
      g.fill()
      g.strokeStyle = '#170f08'
      g.lineWidth = 1
      g.stroke()
      const cores: Record<string, string[]> = {
        simples: ['#a8402c', '#c78a2c', '#6f8a34'],
        paes: ['#c59456', '#a9713a', '#d8b074'],
        peixes: ['#8fa6b0', '#5f7884', '#b9c6c8'],
        tecidos: ['#7a2f4e', '#2f5e7a', '#c0a24a'],
        pocoes: ['#48a86a', '#7a52b0', '#4a8ac0'],
        armas: ['#aab0b6', '#6a6e74', '#7a5a3a'],
      }
      for (let i = 0; i < 9; i++) {
        const [mx, my] = local(-w / 2 + (w / 9) * (i + 0.5), h / 2 + 4 + ((i % 2) * 2 - 1) * 1.6)
        g.fillStyle = cores[p.formato]![i % 3]!
        g.beginPath()
        if (p.formato === 'peixes' || p.formato === 'armas') g.ellipse(mx, my, 1.3, 4, (giro * Math.PI) / 180 + 0.5, 0, 7)
        else if (p.formato === 'tecidos') g.rect(mx - 2, my - 3, 4, 6)
        else g.arc(mx, my, 2.2, 0, 7)
        g.fill()
      }
      for (let i = 0; i < 6; i++) {
        const faixa = caixa(...local(-w / 2 + (w / 6) * (i + 0.5), 0), w / 6 + 0.3, h, giro)
        poligono(g, faixa)
        g.fillStyle = i % 2 ? '#8d8470' : lona
        g.fill()
      }
      poligono(g, caixa(...local(0, h / 4), w, h / 2, giro))
      g.fillStyle = 'rgba(0,0,0,.28)'
      g.fill()
      poligono(g, caixa(x, y, w, h, giro))
      g.strokeStyle = 'rgba(0,0,0,.7)'
      g.lineWidth = 1
      g.stroke()
    }
  }
  if (p.tipo === 'templo') {
    const [w, h] = [R * 1.95, R * 0.95]
    const nave = caixa(x, y, w, h, giro)
    const braco = caixa(...local(w * 0.12, 0), h * 0.85, R * 1.5, giro)
    const [ax, ay] = local(w / 2 - 2, 0)
    sombra(nave, 34)
    sombra(braco, 30)
    sombra(redondo(ax, ay, h * 0.52, 12), 46)
    const pedra = tingir('ardosia', '#565b5a', 0.25)
    return (g) => {
      telhado(g, ...local(w * 0.12, 0), R * 1.5, h * 0.85, giro + 90, pedra, true, s + 2)
      telhado(g, x, y, w, h, giro, pedra, true, s)
      pontudo(g, ax, ay, h * 0.58, 8, tingir('ardosia', '#3f4a4c'), s)
    }
  }
  if (p.tipo === 'torre' || p.formato === 'redonda' || p.tipo === 'moinho') {
    const raio = R * (p.tipo === 'torre' ? 1.25 : 1.1)
    const alto = p.tipo === 'torre' ? 55 : 24
    sombra(redondo(x, y, raio, 8), alto)
    return (g) => {
      poligono(g, redondo(x, y, raio + 2.5, 8))
      g.fillStyle = azulejo(g, tingir('muro', '#6f6a60'), 46)
      g.fill()
      pontudo(g, x, y, raio, 8, t, s)
      if (p.tipo !== 'moinho') return
      for (let i = 0; i < 4; i++) {
        const a = giro + 40 + i * 90
        const c = (a * Math.PI) / 180
        const pa = caixa(x + Math.cos(c) * raio * 0.85, y + Math.sin(c) * raio * 0.85, raio * 1.5, 7, a)
        poligono(g, pa)
        g.fillStyle = azulejo(g, tingir('tabua', '#8c7a5c'), 40, a)
        g.fill()
        g.strokeStyle = '#1c160f'
        g.lineWidth = 0.8
        g.stroke()
      }
    }
  }

  // Casas, lojas, tavernas, ferrarias e mansões: um corpo e, conforme o formato, um anexo.
  const grande = p.tipo === 'mansao' || p.tipo === 'taverna'
  const w = R * (p.tipo === 'mansao' ? 1.95 : grande ? 2.25 : 2.5) * (0.92 + r() * 0.2)
  const h = R * (p.tipo === 'mansao' ? 1.3 : grande ? 1.55 : 1.66) * (0.9 + r() * 0.2)
  const alto = (p.formato === 'sobrado' ? 34 : grande ? 30 : 20) * Math.max(0.8, k / 0.7)
  const corpo = caixa(x, y, w, h, giro)
  const temAnexo = p.formato === 'puxado' || p.tipo === 'mansao'
  const lado = r() < 0.5 ? -1 : 1
  const [aw, ah] = [w * 0.42, h * 0.75]
  const anexo = local((lado * (w - aw)) / 2, h * 0.62)
  sombra(corpo, alto)
  if (temAnexo) sombra(caixa(...anexo, aw, ah, giro), alto * 0.7)
  const empena = p.tipo !== 'mansao' && r() < 0.65
  const forja = p.tipo === 'ferraria'
  const telheiro = local((-lado * (w + R)) / 2 - 1, h * 0.1)
  if (forja) sombra(caixa(...telheiro, R, h * 0.8, giro), 10)
  const fumaca = p.tipo === 'taverna' || forja || r() < 0.22
  return (g) => {
    if (forja) {
      const q = caixa(...telheiro, R, h * 0.8, giro)
      poligono(g, q)
      g.fillStyle = azulejo(g, tingir('tabua', '#3d3023', 0.3), 50, giro + 90)
      g.fill()
      g.strokeStyle = '#150f0a'
      g.lineWidth = 2.5
      g.stroke()
      const [fx, fy] = telheiro
      const luz = g.createRadialGradient(fx, fy, 0, fx, fy, R * 0.6)
      luz.addColorStop(0, 'rgba(255,196,90,.95)')
      luz.addColorStop(0.18, 'rgba(240,110,30,.6)')
      luz.addColorStop(1, 'rgba(230,100,30,0)')
      g.fillStyle = luz
      g.fillRect(fx - R, fy - R, R * 2, R * 2)
      poligono(g, caixa(fx + 6, fy + 5, 9, 4, giro + 20))
      g.fillStyle = '#17191c'
      g.fill()
    }
    if (temAnexo) telhado(g, ...anexo, ah * 1.25, aw, giro + 90, t, true, s + 3)
    telhado(g, x, y, w, h, giro, t, empena, s)
    // Água-furtada em alguns, para não ficarem todos iguais.
    if (!forja && r() < 0.4) telhado(g, ...local(-lado * w * 0.2, h * 0.26), h * 0.34, w * 0.2, giro + 90, t, true, s + 21)
    chamine(g, ...local(lado * w * 0.3, -h * 0.14), giro, fumaca, s)
  }
}

/** Pedrinhas, palha e folhas soltas pelo chão. */
function cisco(g: Ctx, c: Cidade) {
  const r = sorteio(97)
  const entorno = casco(c.muralhas.flat().map((p): XY => [p.x, p.y]))
  poligono(g, entorno)
  const dentro = g.getTransform()
  for (let i = 0; i < 5200; i++) {
    const [x, y] = [r() * L, r() * A]
    const q = dentro.transformPoint({ x, y })
    if (!g.isPointInPath(q.x, q.y)) continue
    g.fillStyle = ['rgba(20,16,10,.55)', 'rgba(196,184,156,.45)', 'rgba(150,122,70,.5)', 'rgba(70,84,40,.55)'][i % 4]!
    g.beginPath()
    g.ellipse(x, y, 0.6 + r() * 1.5, 0.5 + r(), r() * 3, 0, 7)
    g.fill()
  }
}

/** Barris, caixotes, lenha e sacos encostados nas casas, onde não há rua nem outra construção. */
function tralha(c: Cidade): { y: number; desenhar: (g: Ctx) => void }[] {
  const lista: { y: number; desenhar: (g: Ctx) => void }[] = []
  const postas: XY[] = []
  const r = sorteio(4321)
  const barril = (g: Ctx, x: number, y: number, raio: number) => {
    poligono(g, redondo(x, y, raio, 12))
    g.fillStyle = azulejo(g, tingir('tabua', '#7a5a3a', 0.3), 22)
    g.fill()
    g.strokeStyle = '#161008'
    g.lineWidth = 1.3
    g.stroke()
    poligono(g, redondo(x, y, raio * 0.6, 12))
    g.lineWidth = 0.7
    g.stroke()
  }
  const caixote = (g: Ctx, x: number, y: number, lado: number, a: number) => {
    const q = caixa(x, y, lado, lado, a)
    poligono(g, q)
    g.fillStyle = azulejo(g, tingir('tabua', '#8a6c46', 0.3), 30, a)
    g.fill()
    g.strokeStyle = '#1c140b'
    g.lineWidth = 1.1
    g.stroke()
    linha(g, q[0]!, q[2]!, 'rgba(20,12,4,.6)', 1)
  }
  for (const p of c.pecas) {
    if (!['casa', 'loja', 'taverna', 'ferraria', 'mansao'].includes(p.tipo)) continue
    const R = raioDaPeca(p)
    for (let t = 0, feitas = 0; t < 14 && feitas < 3; t++) {
      const a = r() * Math.PI * 2
      const [x, y] = [p.x + Math.cos(a) * R * 1.65, p.y + Math.sin(a) * R * 1.45]
      const naRua = c.ruas.some((l) => l.some((q, i) => i && distancia({ x, y }, l[i - 1]!, q) < (l[0]!.l ?? 35) / 2 + 7))
      const naCasa = c.pecas.some((q) => q !== p && Math.hypot(x - q.x, y - q.y) < raioDaPeca(q) * (q.tipo === 'praca' ? 1 : 1.45))
      if (naRua || naCasa || postas.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 20)) continue
      postas.push([x, y])
      feitas++
      const tipo = Math.floor(r() * 4)
      const giro = p.giro + r() * 20 - 10
      sombra(redondo(x, y, 7, 8), 9)
      lista.push({
        y,
        desenhar: (g) => {
          if (tipo === 0) for (const [dx, dy] of [[-5, -2], [5, 1], [-1, 8]] as XY[]) barril(g, x + dx, y + dy, 5)
          else if (tipo === 1) {
            caixote(g, x - 4, y, 10, giro)
            caixote(g, x + 7, y + 2, 8, giro + 25)
          } else if (tipo === 2) {
            // Pilha de lenha.
            for (let i = 0; i < 6; i++) {
              const q = caixa(x - 10 + i * 4, y, 3.4, 15, giro)
              poligono(g, q)
              g.fillStyle = i % 2 ? '#4f3a24' : '#665033'
              g.fill()
              g.strokeStyle = '#181008'
              g.lineWidth = 0.6
              g.stroke()
            }
          } else {
            barril(g, x - 5, y, 5.5)
            for (const [dx, dy] of [[5, -2], [7, 6]] as XY[]) {
              g.fillStyle = '#8a7a58'
              g.beginPath()
              g.ellipse(x + dx, y + dy, 5.5, 4, dx, 0, 7)
              g.fill()
              g.strokeStyle = '#2a2214'
              g.lineWidth = 0.9
              g.stroke()
            }
          }
        },
      })
    }
  }
  return lista
}

/** Distância do ponto ao trecho ab. */
function distancia(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

function folhagem(g: Ctx, x: number, y: number, raio: number, semente: number) {
  const r = sorteio((semente % 9999) + 17)
  const n = raio > 6 ? 130 : 14
  for (let i = 0; i < n; i++) {
    const [a, d] = [r() * 7, Math.sqrt(r()) * raio]
    const [fx, fy] = [x + Math.cos(a) * d, y + Math.sin(a) * d]
    const luz = (-(fx - x) * 0.6 - (fy - y) * 0.8) / raio
    const tom = 44 + luz * 26 + r() * 20 - (i < n / 3 ? 18 : 0)
    g.fillStyle = `rgb(${tom * 0.82},${tom},${tom * 0.62})`
    g.beginPath()
    g.ellipse(fx, fy, raio > 6 ? 3 + r() * 2.6 : 1.4, raio > 6 ? 2 + r() * 1.8 : 1, r() * 3, 0, 7)
    g.fill()
  }
}

const trilha = (g: Ctx, l: { x: number; y: number }[]) => {
  g.beginPath()
  g.moveTo(l[0]!.x, l[0]!.y)
  for (let i = 1; i < l.length - 1; i++) g.quadraticCurveTo(l[i]!.x, l[i]!.y, (l[i]!.x + l[i + 1]!.x) / 2, (l[i]!.y + l[i + 1]!.y) / 2)
  g.lineTo(l[l.length - 1]!.x, l[l.length - 1]!.y)
}
const riscar = (g: Ctx, l: { x: number; y: number }[], cor: string | CanvasPattern, largura: number) => {
  trilha(g, l)
  g.strokeStyle = cor
  g.lineWidth = largura
  g.stroke()
}

/** Manchas grandes por cima do chão, para o azulejo não aparecer repetido. */
function manchas(g: Ctx, quantas: number, cor: string, min: number, max: number, semente: number, onde: () => boolean = () => true) {
  const r = sorteio(semente)
  for (let i = 0; i < quantas; i++) {
    const [x, y, raio] = [r() * L, r() * A, min + r() * (max - min)]
    if (!onde()) continue
    const m = g.createRadialGradient(x, y, 0, x, y, raio)
    m.addColorStop(0, `rgba(${cor})`)
    m.addColorStop(1, `rgba(${cor.replace(/[\d.]+$/, '0')})`)
    g.fillStyle = m
    g.fillRect(x - raio, y - raio, raio * 2, raio * 2)
  }
}

function desenharRealista(canvas: HTMLCanvasElement, c: Cidade, escala: number) {
  canvas.width = L * escala
  canvas.height = A * escala
  const g = canvas.getContext('2d')!
  g.scale(escala, escala)
  g.lineCap = g.lineJoin = 'round'

  // Fora da cidade: terra e mato.
  g.fillStyle = azulejo(g, tingir('terra', '#4f4c36', 0.55, 0.9), 230)
  g.fillRect(0, 0, L, A)
  manchas(g, 160, '26,30,14,.45', 30, 110, 5)
  manchas(g, 90, '120,104,72,.3', 20, 80, 8)

  // Dentro da muralha o chão é todo calçado, como na imagem.
  const praca = c.pecas.find((p) => p.tipo === 'praca')!
  const pontos = c.muralhas.flat()
  const entorno = casco(pontos.map((p): XY => [p.x, p.y]))
  g.save()
  poligono(g, entorno)
  g.clip()
  g.fillStyle = azulejo(g, tingir('calcada', '#77716a', 0.3, 0.8), 62)
  g.fillRect(0, 0, L, A)
  manchas(g, 260, '40,34,24,.4', 14, 70, 21)
  manchas(g, 90, '176,164,140,.2', 14, 50, 33)
  manchas(g, 120, '70,78,40,.3', 8, 30, 41)
  g.restore()

  for (const l of c.rios) {
    riscar(g, l, 'rgba(30,24,14,.8)', (l[0]!.l ?? 70) + 16)
    riscar(g, l, '#26383a', l[0]!.l ?? 70)
    riscar(g, l, 'rgba(8,16,20,.45)', (l[0]!.l ?? 70) * 0.55)
  }
  // A rua se mistura com o chão: várias passadas, cada uma mais estreita e mais forte, sem contorno.
  const pedraDaRua = azulejo(g, tingir('calcada', '#8d857a', 0.3, 0.9), 62)
  for (const [vezes, forca] of [
    [1.35, 0.22],
    [1.1, 0.45],
    [0.85, 0.8],
  ] as const) {
    g.globalAlpha = forca
    for (const l of c.ruas) riscar(g, l, pedraDaRua, (l[0]!.l ?? 35) * vezes)
  }
  g.globalAlpha = 1
  const largo = tela(canvas.width, canvas.height)
  const gp = largo.getContext('2d')!
  gp.scale(escala, escala)
  gp.fillStyle = azulejo(gp, tingir('calcada2', '#8f877a', 0.25, 0.9), 66)
  gp.fillRect(0, 0, L, A)
  gp.globalCompositeOperation = 'destination-in'
  gp.translate(praca.x, praca.y)
  gp.scale(1, 0.82)
  const borda = gp.createRadialGradient(0, 0, raioDaPeca(praca) * 0.7, 0, 0, raioDaPeca(praca) * 1.08)
  borda.addColorStop(0, '#000')
  borda.addColorStop(1, 'rgba(0,0,0,0)')
  gp.fillStyle = borda
  gp.fillRect(-L, -A, L * 2, A * 2)
  g.drawImage(largo, 0, 0, L, A)
  // Terra pisada e sujeira no meio das ruas e da praça.
  for (const l of c.ruas) riscar(g, l, 'rgba(70,52,32,.2)', (l[0]!.l ?? 35) * 0.45)
  manchas(g, 420, '46,36,22,.3', 6, 28, 57)
  cisco(g, c)

  // Pontes de tábua onde a rua passa sobre o rio.
  const leitos = c.rios.map((l) => l.map((q) => ({ x: q.x, y: q.y, l: l[0]!.l ?? 70 })))
  for (const rua of c.ruas) {
    const juntos = rua.flatMap((q, i) => {
      const s = rua[i + 1]
      if (!s) return [q]
      const n = Math.max(1, Math.ceil(Math.hypot(s.x - q.x, s.y - q.y) / 6))
      return Array.from({ length: n }, (_, k) => ({ x: q.x + ((s.x - q.x) * k) / n, y: q.y + ((s.y - q.y) * k) / n }))
    })
    for (const t of trechosSobreAgua(juntos, leitos, [], c.mar)) {
      const larga = (rua[0]!.l ?? 35) + 4
      riscar(g, t, 'rgba(0,0,0,.5)', larga + 10)
      riscar(g, t, '#1a120a', larga + 3)
      riscar(g, t, azulejo(g, tingir('tabua', '#6e5436', 0.3), 60, 90), larga)
      g.setLineDash([1, 6])
      g.lineCap = 'butt'
      riscar(g, t, 'rgba(15,9,4,.55)', larga)
      g.setLineDash([])
      g.lineCap = 'round'
    }
  }

  const somb = tela(canvas.width, canvas.height)
  sombras = somb.getContext('2d')!
  sombras.scale(escala, escala)

  const fila = c.pecas.filter((p) => p.tipo !== 'praca').map((p) => ({ y: p.y, desenhar: construcao(p) }))
  fila.push(...tralha(c))

  // A muralha: pano de pedra com ameias e torres redondas.
  const muro = tingir('muro', '#807a6e', 0.25, 1.1)
  for (const l of c.muralhas) {
    l.forEach((p, i) => {
      const q = l[i + 1]
      if (!q) return
      const a = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI
      sombra(caixa((p.x + q.x) / 2, (p.y + q.y) / 2, Math.hypot(q.x - p.x, q.y - p.y), 16, a), 20)
    })
    for (const t of [l[0]!, l[l.length - 1]!]) sombra(redondo(t.x, t.y, 17, 12), 34)
  }

  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.filter = `blur(${2.2 * escala}px)`
  g.globalAlpha = 0.58
  g.drawImage(somb, 0, 0)
  g.restore()

  for (const l of c.muralhas) {
    const reta = (cor: string | CanvasPattern, largura: number, traco: number[] = []) => {
      g.beginPath()
      l.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y))
      g.setLineDash(traco)
      g.lineCap = 'butt'
      g.strokeStyle = cor
      g.lineWidth = largura
      g.stroke()
      g.setLineDash([])
      g.lineCap = 'round'
    }
    reta('#12110e', 19)
    reta(azulejo(g, muro, 56), 17)
    reta('rgba(0,0,0,.45)', 17, [5, 6])
    reta(azulejo(g, muro, 44), 9)
    reta('rgba(0,0,0,.25)', 9)
    for (const t of [l[0]!, l[l.length - 1]!]) {
      poligono(g, redondo(t.x, t.y, 17, 20))
      g.fillStyle = azulejo(g, muro, 56)
      g.fill()
      g.strokeStyle = '#12110e'
      g.lineWidth = 1.5
      g.stroke()
      pontudo(g, t.x, t.y, 12, 8, tingir('ardosia', '#3c3b3a'), Math.round(t.x))
    }
  }
  fila.sort((a, b) => a.y - b.y).forEach((f) => f.desenhar(g))

  // A luz do conjunto: um pouco mais fria, com as bordas escuras.
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = '#e6e2da'
  g.fillRect(0, 0, L, A)
  g.globalCompositeOperation = 'source-over'
  const v = g.createRadialGradient(L / 2, A / 2, 260, L / 2, A / 2, 900)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(0,0,0,.45)')
  g.fillStyle = v
  g.fillRect(0, 0, L, A)
}

export async function previa(semente: number) {
  await Promise.all(
    Object.entries({
      ardosia: 'grey_roof_01',
      escama: 'roof_slates_02',
      telha: 'roof_07',
      barro: 'clay_roof_tiles_02',
      palha: 'thatch_roof_angled',
      calcada: 'cobblestone_floor_08',
      calcada2: 'cobblestone_floor_04',
      terra: 'brown_mud_leaves_01',
      muro: 'castle_wall_slates',
      tabua: 'wood_planks_dirt',
    }).map(([n, a]) => carregar(n, a)),
  )
  const c = gerarCidade({ tamanho: 'vila', muralha: true, rio: true, visao: 'cima' }, semente)
  const [atual, novo] = [tela(1, 1), tela(1, 1)]
  desenharCidade(atual, { ...c, pecas: c.pecas.map((p) => ({ ...p, semNome: true })) })
  const inicio = performance.now()
  desenharRealista(novo, c, 2)
  return { atual, novo, ms: Math.round(performance.now() - inicio) }
}
