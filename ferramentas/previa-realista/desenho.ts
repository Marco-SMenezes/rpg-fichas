/**
 * Prévia de um estilo escuro e com textura para o mapa de cidade. Os desenhos das construções, da muralha, das
 * bancas e das pontes são os do site (casas.ts e muralhaEmPe.ts); aqui mudam o chão, as texturas (Poly Haven,
 * CC0), a cor e a sombra. É só teste: o site não importa este arquivo.
 */
import { desenharCidade } from '../../src/mapas/desenhoCidade'
import { desenharPeca, pincel, veu } from '../../src/mapas/casas'
import { muralhaEmPe } from '../../src/mapas/muralhaEmPe'
import { gerarCidade, porteDaPeca, portoesDa, raioDaPeca, trechosSobreAgua, CONSTRUCOES, type Cidade } from '../../src/mapas/cidade'
type Ctx = CanvasRenderingContext2D
type XY = [number, number]

const L = 1000
const A = 1300
/** Para onde a sombra cai, por unidade de altura. */
const SOMBRA: XY = [0.62, 0.8]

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
      const [x, y] = [p.x + Math.cos(a) * R * 1.8, p.y + Math.sin(a) * R * 1.6]
      const naRua = c.ruas.some((l) => l.some((q, i) => i && distancia({ x, y }, l[i - 1]!, q) < (l[0]!.l ?? 35) / 2 + 7))
      const naCasa = c.pecas.some((q) => Math.hypot(x - q.x, y - q.y) < raioDaPeca(q) * (q === p ? 1.5 : q.tipo === 'praca' ? 1 : 1.75))
      if (naRua || naCasa || postas.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 20)) continue
      postas.push([x, y])
      feitas++
      const tipo = Math.floor(r() * 4)
      const giro = p.giro + r() * 20 - 10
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
  const praca = c.pecas.find((p) => p.tipo === 'praca') ?? { x: -999, y: -999, tipo: 'praca' as const, tamanho: 'm' as const }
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

  const largura = (l: Cidade['rios'][number]) => l[0]!.l ?? 70
  for (const l of c.rios) riscar(g, l, '#1d1810', largura(l) + 16)
  for (const l of c.rios) riscar(g, l, '#24383a', largura(l))
  for (const l of c.rios) riscar(g, l, '#1a292e', largura(l) * 0.55)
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


  // O que fica em pé: os mesmos desenhos do site, numa camada só deles.
  const camada = tela(canvas.width, canvas.height)
  const gc = camada.getContext('2d')!
  gc.scale(escala, escala)
  gc.lineCap = gc.lineJoin = 'round'
  const grao = cinza('terra')
  veu.telhado = (t, pts, a, b) => {
    const giro = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
    t.save()
    t.globalCompositeOperation = 'multiply'
    poligono(t, pts)
    t.fillStyle = azulejo(t, cinza('ardosia'), 80, giro, a[0], a[1])
    t.fill()
    t.globalCompositeOperation = 'source-over'
    // Cada água pega a luz de um jeito: é o que dá volume ao telhado visto de cima.
    const meio: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const centro = pts.reduce<XY>((s, q) => [s[0] + q[0] / pts.length, s[1] + q[1] / pts.length], [0, 0])
    const d = Math.hypot(meio[0] - centro[0], meio[1] - centro[1]) || 1
    const luz = (-0.6 * (meio[0] - centro[0]) - 0.8 * (meio[1] - centro[1])) / d
    t.fillStyle = luz > 0 ? `rgba(255,236,196,${luz * 0.2})` : `rgba(3,6,14,${-luz * 0.45})`
    t.fill()
    // Do beiral para a cumeeira vai clareando.
    const cume: XY = [2 * centro[0] - meio[0], 2 * centro[1] - meio[1]]
    const grad = t.createLinearGradient(meio[0], meio[1], cume[0], cume[1])
    grad.addColorStop(0, 'rgba(0,0,0,.32)')
    grad.addColorStop(1, 'rgba(255,240,210,.14)')
    t.fillStyle = grad
    t.fill()
    t.restore()
  }
  const obra = pincel(gc, c.visao, 99, 'pintado')

  // As pontes do site, onde a rua passa sobre a água.
  const leitos = c.rios.map((l) => l.map((q) => ({ x: q.x, y: q.y, l: largura(l) })))
  for (const rua of c.ruas) {
    const juntos = rua.flatMap((q, i) => {
      const s = rua[i + 1]
      if (!s) return [q]
      const n = Math.max(1, Math.ceil(Math.hypot(s.x - q.x, s.y - q.y) / 6))
      return Array.from({ length: n }, (_, k) => ({ x: q.x + ((s.x - q.x) * k) / n, y: q.y + ((s.y - q.y) * k) / n }))
    })
    obra.pontes(
      trechosSobreAgua(juntos, leitos, [], c.mar).map((t) => t.map((q): XY => [q.x, q.y])),
      (rua[0]!.l ?? 35) + 1,
    )
  }

  const fila: [number, () => void][] = c.pecas
    .filter((p) => p.tipo !== 'praca')
    .map((p) => [
      p.y,
      () => {
        const porte = porteDaPeca(p.tipo)
        gc.save()
        gc.translate(p.x, p.y)
        gc.scale(porte, porte)
        desenharPeca(gc, p, c.visao, 0, 0, escala)
        gc.restore()
      },
    ])
  for (const t of tralha(c)) fila.push([t.y, () => t.desenhar(gc)])
  muralhaEmPe(
    g,
    gc,
    obra.torre,
    fila,
    c,
    portoesDa(c),
    c.pecas.filter((p) => CONSTRUCOES.includes(p.tipo)).map((p) => ({ x: p.x, y: p.y, raio: raioDaPeca(p) })),
  )
  fila.sort((a, b) => a[0] - b[0]).forEach(([, desenhar]) => desenhar())
  veu.telhado = undefined

  sombraLonga(g, camada, escala)
  escurecer(camada, grao, escala)
  g.drawImage(camada, 0, 0, L, A)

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

/** A textura em cinza quase branco, para multiplicar sem mudar a cor. */
const cinzas = new Map<string, HTMLCanvasElement>()
function cinza(nome: string) {
  let c = cinzas.get(nome)
  if (c) return c
  const base = tex[nome]!
  c = tela(base.width, base.height)
  const g = c.getContext('2d')!
  g.drawImage(base, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height)
  let media = 0
  for (let i = 0; i < d.data.length; i += 4) media += d.data[i]! * 0.3 + d.data[i + 1]! * 0.59 + d.data[i + 2]! * 0.11
  media /= d.data.length / 4
  for (let i = 0; i < d.data.length; i += 4) {
    const l = d.data[i]! * 0.3 + d.data[i + 1]! * 0.59 + d.data[i + 2]! * 0.11
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 226 * (1 + (l / media - 1) * 1.5)
  }
  g.putImageData(d, 0, 0)
  cinzas.set(nome, c)
  return c
}

/** Sombra comprida e macia, tirada da silhueta do que está em pé (a fumaça e as sombras curtas não contam). */
function sombraLonga(g: Ctx, camada: HTMLCanvasElement, escala: number) {
  const forma = tela(camada.width, camada.height)
  const f = forma.getContext('2d')!
  f.drawImage(camada, 0, 0)
  const d = f.getImageData(0, 0, forma.width, forma.height)
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 4
    d.data[i + 3] = d.data[i + 3]! > 200 ? 255 : 0
  }
  f.putImageData(d, 0, 0)
  const soma = tela(camada.width, camada.height)
  const s = soma.getContext('2d')!
  for (let k = 2; k <= 22; k += 2) s.drawImage(forma, SOMBRA[0] * k * escala, SOMBRA[1] * k * escala)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.filter = `blur(${2.6 * escala}px)`
  g.globalAlpha = 0.55
  g.drawImage(soma, 0, 0)
  g.restore()
}

/** Cores apagadas e escuras, com manchas de tempo. O fogo continua aceso. */
function escurecer(camada: HTMLCanvasElement, grao: HTMLCanvasElement, escala: number) {
  const g = camada.getContext('2d')!
  const d = g.getImageData(0, 0, camada.width, camada.height)
  const t = grao.getContext('2d')!.getImageData(0, 0, grao.width, grao.height).data
  const passo = grao.width / (90 * escala)
  const px = d.data
  for (let y = 0; y < camada.height; y++)
    for (let x = 0; x < camada.width; x++) {
      const i = (y * camada.width + x) * 4
      if (!px[i + 3]) continue
      const [r, v, b] = [px[i]!, px[i + 1]!, px[i + 2]!]
      if (r > 225 && v > 120 && v < 225 && b < 110) continue
      const j = ((Math.floor(y * passo) % grao.width) * grao.width + (Math.floor(x * passo) % grao.width)) * 4
      const sujo = 0.72 + 0.28 * (t[j]! / 226)
      const l = r * 0.3 + v * 0.59 + b * 0.11
      px[i] = (r * 0.66 + l * 0.34) * 0.8 * sujo
      px[i + 1] = (v * 0.66 + l * 0.34) * 0.78 * sujo
      px[i + 2] = (b * 0.66 + l * 0.34) * 0.78 * sujo
    }
  g.putImageData(d, 0, 0)
}

export async function previa(semente: number, ajustar: (c: Cidade) => Cidade = (c) => c, visao: 'cima' | 'pintado' = 'cima') {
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
  const c = ajustar(gerarCidade({ tamanho: 'vila', muralha: true, rio: true, visao }, semente))
  const [atual, novo] = [tela(1, 1), tela(1, 1)]
  desenharCidade(atual, { ...c, pecas: c.pecas.map((p) => ({ ...p, semNome: true })) })
  const inicio = performance.now()
  desenharRealista(novo, c, 2)
  return { atual, novo, ms: Math.round(performance.now() - inicio) }
}
