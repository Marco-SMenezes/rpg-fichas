/** Desenha o mapa de cidade: chão, rio, ruas e, de cima para baixo, muralha e construções. */
import { assentar, camadaDe, corDoChao, enterrar, granular, patio } from './assentar'
import { desenharPeca, pincel } from './casas'
import {
  ALTURA_DA_CIDADE,
  CONSTRUCOES,
  cortarTraco,
  LARGURA_DA_CIDADE,
  larguraDoTraco,
  naMuralha,
  naMuralhaMaisPerto,
  porteDaPeca,
  QUADRADO,
  raioDaPeca,
  torresDaMuralha,
  trechosSobreAgua,
  VAO_DO_PORTAO,
  type Cidade,
  type Peca,
  type VisaoDaCidade,
} from './cidade'
import { encaixeNoCanto, folhaAberta, pedacoDoMuro, sombraDoMuro } from './muralha'
import { fbm, mistura, papel, porPixel, suave, texto } from './desenhoRegiao'
import { type Ponto } from './regiao'

/** Pixels do canvas por unidade do desenho. */
export const ESCALA_DA_CIDADE = 1.6

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

const chaos = new Map<VisaoDaCidade, HTMLCanvasElement>()
function chao(visao: VisaoDaCidade) {
  let tela = chaos.get(visao)
  if (tela) return tela
  tela = porPixel(0.6, (X, Y) => {
    if (visao === 'mao') return papel(X, Y, [224, 206, 164])
    let c = mistura([100, 120, 66], [142, 146, 84], (fbm(X / 110 + 3, Y / 110 + 7) - 0.3) * 2.4)
    c = mistura(c, [156, 138, 92], (fbm(X / 240 + 20, Y / 240) - 0.52) * 3)
    const grao = (fbm(X / 5, Y / 5, 2) - 0.37) * 34
    return [c[0]! + grao, c[1]! + grao, c[2]! + grao * 0.7]
  })
  chaos.set(visao, tela)
  return tela
}

const curva = (l: Ponto[]) => suave(l.map((p) => [p.x, p.y] as XY))
function caminho(g: Ctx, p: XY[]) {
  g.beginPath()
  p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
}
function riscar(g: Ctx, p: XY[], cor: string, largura: number) {
  caminho(g, p)
  g.strokeStyle = cor
  g.lineWidth = largura
  g.stroke()
}

/** O quadriculado é ferramenta de quem constrói: só o editor pede. */
export function desenharCidade(canvas: HTMLCanvasElement, c: Cidade, marcada?: Peca | null, comGrade = false) {
  canvas.width = LARGURA_DA_CIDADE * ESCALA_DA_CIDADE
  canvas.height = ALTURA_DA_CIDADE * ESCALA_DA_CIDADE
  const g = canvas.getContext('2d')
  if (!g) return
  const mao = c.visao === 'mao'
  g.setTransform(ESCALA_DA_CIDADE, 0, 0, ESCALA_DA_CIDADE, 0, 0)
  g.imageSmoothingQuality = 'high'
  g.drawImage(chao(c.visao), 0, 0, LARGURA_DA_CIDADE, ALTURA_DA_CIDADE)
  g.lineCap = g.lineJoin = 'round'
  // Capim solto no chão.
  for (let i = 0; i < 900; i++) {
    const x = (i * 379.7) % LARGURA_DA_CIDADE
    const y = (i * 911.3) % ALTURA_DA_CIDADE
    riscar(
      g,
      [
        [x - 3, y - 4],
        [x, y],
        [x + 1, y - 6],
      ],
      mao ? 'rgba(90,70,36,.45)' : 'rgba(52,80,28,.55)',
      1,
    )
  }

  const ruas = c.ruas.map(curva)
  const rios = c.rios.map(curva)
  const largurasDosRios = c.rios.map((l) => larguraDoTraco('rios', l))
  // Primeiro todas as margens, depois toda a água: onde dois rios se encontram, viram um só.
  rios.forEach((l, n) => riscar(g, l, mao ? '#3b2a1a' : '#a99a6a', largurasDosRios[n]! + 14))
  rios.forEach((l, n) => riscar(g, l, mao ? '#a9bcae' : '#46798a', largurasDosRios[n]! + (mao ? 10 : 0)))
  for (const [n, l] of rios.entries())
    for (let i = 2; i < l.length - 2; i += 2) {
      const [x, y] = l[i]!
      const dy = (((i * 37) % 44) - 22) * (largurasDosRios[n]! / 70)
      g.strokeStyle = mao ? 'rgba(59,42,26,.5)' : 'rgba(220,240,235,.35)'
      g.lineWidth = 1.4
      g.beginPath()
      g.moveTo(x - 9, y + dy)
      g.quadraticCurveTo(x, y + dy - 5, x + 9, y + dy)
      g.stroke()
    }
  // A praça é calçamento igual ao das ruas: a mesma borda em volta das duas e o mesmo chão por dentro.
  const pracas = c.pecas.filter((p) => p.tipo === 'praca')
  const largo = (p: Peca, sobra: number) => {
    const r = raioDaPeca(p)
    g.beginPath()
    g.ellipse(p.x, p.y, r + sobra, r * 0.8 + sobra, 0, 0, 7)
    g.fill()
  }
  const pedrinha = (x: number, y: number, s: number) => {
    g.fillStyle = s % 2 ? 'rgba(240,224,184,.6)' : 'rgba(96,76,48,.3)'
    g.beginPath()
    g.ellipse(x, y, 3.2, 2.2, s, 0, 7)
    g.fill()
  }
  const borda = mao ? 'rgba(59,42,26,.55)' : 'rgba(70,52,30,.45)'
  const calcada = mao ? '#d4bd8c' : '#bfa67a'
  const largurasDasRuas = c.ruas.map((l) => larguraDoTraco('ruas', l))
  ruas.forEach((l, n) => riscar(g, l, borda, largurasDasRuas[n]! + 5))
  g.fillStyle = borda
  for (const p of pracas) largo(p, 2.5)
  g.fillStyle = calcada
  for (const p of pracas) largo(p, 0)
  ruas.forEach((l, n) => riscar(g, l, calcada, largurasDasRuas[n]!))
  ruas.forEach((l, n) => {
    for (let i = 0; i < l.length; i++)
      for (let k = 0; k < 4; k++) {
        const s = (i * 53 + k * 97 + n * 31) % 101
        const v = largurasDasRuas[n]! / 35
        pedrinha(l[i]![0] + (((s * 7) % 29) - 14) * v, l[i]![1] + (((s * 13) % 29) - 14) * v, s)
      }
  })
  for (const p of pracas) {
    const r = raioDaPeca(p) * 0.94
    const quantas = Math.round((r * r) / 34)
    // Espalhadas em espiral, para não sobrar falha nem fazer desenho.
    for (let i = 0; i < quantas; i++) {
      const a = i * 2.39996 + p.semente
      const d = Math.sqrt((i + 0.5) / quantas) * r
      const s = (i * 53 + p.semente) % 101
      pedrinha(p.x + Math.cos(a) * d + (s % 7) - 3, p.y + (Math.sin(a) * d + (s % 5) - 2) * 0.8, s)
    }
  }

  const obra = pincel(g, c.visao, 99)
  // Onde a rua passa sobre a água, uma ponte que segue o caminho dela.
  // A grossura vai junto: a água de um rio largo começa mais longe do meio.
  const agua = rios.map((r, n) => r.map(([x, y]) => ({ x, y, l: largurasDosRios[n]! })))
  // Pontos bem juntos, para a ponte começar e acabar na margem e ter tábuas por igual.
  const juntar = (l: XY[]) =>
    l.flatMap((p, i): XY[] => {
      const q = l[i + 1]
      if (!q) return [p]
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6))
      return Array.from({ length: n }, (_, k): XY => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])
    })
  // Uma leva por grossura de rua: a ponte tem a largura dela, e as iguais que se cruzam se emendam.
  for (const largura of new Set(largurasDasRuas)) {
    const trechos = ruas
      .filter((_, n) => largurasDasRuas[n] === largura)
      .map(juntar)
      .flatMap((rua) =>
        trechosSobreAgua(
          rua.map(([x, y]) => ({ x, y })),
          agua,
          pracas,
        ),
      )
    obra.pontes(
      trechos.map((t) => t.map((p): XY => [p.x, p.y])),
      largura + 1,
    )
  }

  // No chão, por baixo do que fica em pé.
  if (comGrade) {
    const linhas = (cor: string, largura: number, desvio: number) => {
      g.beginPath()
      for (let x = QUADRADO; x < LARGURA_DA_CIDADE; x += QUADRADO) {
        g.moveTo(x + desvio, 0)
        g.lineTo(x + desvio, ALTURA_DA_CIDADE)
      }
      for (let y = QUADRADO; y < ALTURA_DA_CIDADE; y += QUADRADO) {
        g.moveTo(0, y + desvio)
        g.lineTo(LARGURA_DA_CIDADE, y + desvio)
      }
      g.strokeStyle = cor
      g.lineWidth = largura
      g.stroke()
    }
    // Um risco claro ao lado do escuro, para aparecer na grama, na água e no papel.
    linhas('rgba(255,248,224,.28)', 1.2, 1.4)
    linhas('rgba(30,24,12,.42)', 1.4, 0)
  }

  // Fora do desenho à mão, o que fica em pé se assenta no chão: pátio embaixo e a cor dele por cima.
  const base = chao(c.visao)
  const cor = mao ? null : corDoChao(base, LARGURA_DA_CIDADE)
  const camada = cor ? camadaDe(g) : g
  const emPe = pincel(camada, c.visao, 99)
  if (cor)
    for (const p of c.pecas) {
      if (p.tipo === 'praca' || p.tipo === 'horta' || naMuralha(c, p)) continue
      const raio = raioDaPeca(p) * (p.tipo === 'arvore' ? 0.8 : 1.05)
      patio(g, cor, p.x, p.y + raio * 0.3, raio, raio * 0.62)
    }

  // A marca da escolhida vai no chão, antes de tudo o que fica em pé: a casa passa por cima dela.
  if (marcada) {
    const r = Math.max(26, raioDaPeca(marcada)) * 1.3 + 6
    g.strokeStyle = '#d0783f'
    g.lineWidth = 5
    g.beginPath()
    g.ellipse(marcada.x, marcada.y + r * 0.2, r, r * 0.6, 0, 0, 7)
    g.stroke()
  }

  // O que fica em pé, de trás para a frente.
  const fila: [number, () => void][] = c.pecas
    .filter((p) => p.tipo !== 'praca' && !naMuralha(c, p))
    .map((p) => [
      p.y,
      () => {
        const porte = porteDaPeca(p.tipo)
        camada.save()
        camada.translate(p.x, p.y)
        camada.scale(porte, porte)
        desenharPeca(camada, p, c.visao, 0, 0, ESCALA_DA_CIDADE)
        camada.restore()
        if (cor && (p.tipo === 'arvore' || p.tipo === 'poco' || p.tipo === 'banca'))
          enterrar(camada, cor, p.x, p.y + raioDaPeca(p) * 0.35, raioDaPeca(p) * 0.8, 9)
      },
    ])
  const telhaDaTorre = mao ? '#8d8a7c' : '#66707c'
  // O portão abre um vão no muro, com uma torre de cada lado; o muro também para nas laterais de uma construção.
  const portoes = (c.portoes ?? []).flatMap((p) => {
    const no = naMuralhaMaisPerto(c.muralhas, p)
    return no ? [no] : []
  })
  // No pano que desce, o portão visto de frente sumiria: ali ele fica aberto, com um vão maior.
  const desce = (p: { dx: number; dy: number }) => c.visao !== 'cima' && Math.abs(p.dy) > Math.abs(p.dx)
  const vaoDe = (p: { dx: number; dy: number }) => (desce(p) ? VAO_DO_PORTAO * 1.7 : VAO_DO_PORTAO)
  const vaos = [
    ...portoes.map((p) => ({ x: p.x, y: p.y, raio: vaoDe(p) })),
    ...c.pecas.filter((p) => CONSTRUCOES.includes(p.tipo)).map((p) => ({ x: p.x, y: p.y, raio: raioDaPeca(p) })),
  ]
  // A torre vem depois dos panos que encostam nela. Nada de capim em volta: ele comia o começo do pano.
  const torre = (p: Ponto, raio: number, alto: number) => fila.push([p.y + 30, () => emPe.torre(p.x, p.y, raio, alto, telhaDaTorre, 8)])
  for (const l of c.muralhas) {
    let panos = [l]
    for (const v of vaos) panos = panos.flatMap((t) => cortarTraco(t, v, v.raio))
    for (const t of panos) {
      for (let i = 0; i < t.length - 1; i++) sombraDoMuro(g, t[i]!, t[i + 1]!, c.visao)
      // De cima, o pano é um traço só: pedaço a pedaço, a ponta de um passava por cima do vizinho.
      if (c.visao === 'cima') {
        fila.push([Math.min(...t.map((p) => p.y)) - 1, () => muroDeCima(camada, t)])
        continue
      }
      let desde = 0
      for (let i = 0; i < t.length - 1; i++) {
        const [a, b] = encaixeNoCanto(t[i]!, t[i + 1]!, c.muralhas, c.visao)
        const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
        // O trecho que desce vai em pedaços, para cada casa ao lado ficar na frente ou atrás dele no lugar certo.
        const partes = Math.abs(b.y - a.y) > Math.abs(b.x - a.x) * 0.4 ? Math.max(1, Math.ceil(Math.abs(b.y - a.y) / 40)) : 1
        for (let k = 0; k < partes; k++) {
          const em = (n: number) => ({ x: a.x + ((b.x - a.x) * n) / partes, y: a.y + ((b.y - a.y) * n) / partes })
          const [de, ate] = [em(k), em(k + 1)]
          const pontas: [boolean, boolean] = [k === 0, k === partes - 1]
          const passo = desde + (comprimento * k) / partes
          fila.push([(de.y + ate.y) / 2, () => pedacoDoMuro(camada, de, ate, c.visao, pontas, passo)])
        }
        desde += comprimento
      }
    }
    for (const p of torresDaMuralha(l)) if (!vaos.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < v.raio + 20)) torre(p, 23, 62)
  }
  for (const p of portoes) {
    const vao = vaoDe(p)
    const a = { x: p.x - p.dx * vao, y: p.y - p.dy * vao }
    const b = { x: p.x + p.dx * vao, y: p.y + p.dy * vao }
    if (desce(p)) {
      for (const q of [a, b]) {
        torre(q, 14, 40)
        fila.push([q.y + 31, () => folhaAberta(camada, { x: q.x + 11, y: q.y + 4 }, c.visao)])
      }
      continue
    }
    torre(a, 18, 66)
    torre(b, 18, 66)
    fila.push([p.y + 29, () => folhasDoPortao(camada, a, b, mao, c.visao === 'cima')])
  }
  fila.sort((a, b) => a[0] - b[0]).forEach(([, desenhar]) => desenhar())
  if (cor) {
    assentar(g, camada, base, 0.2)
    granular(g, 0.14)
  }

  // Nome que cairia em cima de outro desce uma linha.
  const escritos: XY[] = []
  for (const p of [...c.pecas].sort((a, b) => a.y - b.y)) {
    if (!p.nome || !CONSTRUCOES.includes(p.tipo)) continue
    let y = p.y + raioDaPeca(p) * 0.75 + 20
    while (escritos.some(([ox, oy]) => Math.abs(ox - p.x) < 170 && Math.abs(oy - y) < 24)) y += 24
    y = Math.min(ALTURA_DA_CIDADE - 8, y)
    escritos.push([p.x, y])
    texto(g, p.nome, p.x, y, 22, mao ? {} : { cor: '#f6f0de', halo: 'rgba(14,16,12,.85)', largura: 6 })
  }
}

/**
 * O pano visto de cima, contínuo de uma ponta à outra: o caminho largo em cima, o parapeito com as ameias nas
 * duas beiras e o lado sem luz aparecendo à direita, para se ler a altura.
 */
function muroDeCima(g: Ctx, t: Ponto[]) {
  const linha = t.map((p): XY => [p.x, p.y])
  g.save()
  g.lineCap = 'butt'
  g.lineJoin = 'miter'
  const lado = linha.map(([x, y]): XY => [x + 5, y + 3])
  riscar(g, lado, '#241810', 24)
  riscar(g, lado, '#69665e', 21)
  riscar(g, linha, '#241810', 24)
  riscar(g, linha, '#a7a294', 21)
  riscar(g, linha, '#cbc6b6', 11)
  let falta = 6
  for (let i = 1; i < t.length; i++) {
    const [a, b] = [t[i - 1]!, t[i]!]
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    const [ux, uy] = [(b.x - a.x) / (d || 1), (b.y - a.y) / (d || 1)]
    for (; falta < d; falta += 13) {
      for (const s of [-1, 1]) {
        g.save()
        g.translate(a.x + ux * falta - uy * s * 8, a.y + uy * falta + ux * s * 8)
        g.rotate(Math.atan2(uy, ux))
        g.fillStyle = '#c3beaf'
        g.fillRect(-3.5, -3, 7, 6)
        g.strokeStyle = '#241810'
        g.lineWidth = 1
        g.strokeRect(-3.5, -3, 7, 6)
        g.restore()
      }
    }
    falta -= d
  }
  g.restore()
}

/** As duas folhas de madeira entre as torres do portão; de frente, com o arco de pedra por cima. */
export function folhasDoPortao(g: Ctx, a: Ponto, b: Ponto, mao: boolean, cima: boolean) {
  const madeira = mao ? '#b08a58' : '#7a5232'
  const tinta = mao ? '#3b2a1a' : '#241810'
  g.save()
  g.lineCap = 'butt'
  if (cima) {
    riscar(
      g,
      [
        [a.x, a.y],
        [b.x, b.y],
      ],
      tinta,
      15,
    )
    riscar(
      g,
      [
        [a.x, a.y],
        [b.x, b.y],
      ],
      madeira,
      11,
    )
    riscar(
      g,
      [
        [(a.x + b.x) / 2 - 1, (a.y + b.y) / 2 - 1],
        [(a.x + b.x) / 2 + 1, (a.y + b.y) / 2 + 1],
      ],
      tinta,
      15,
    )
    g.restore()
    return
  }
  const alto = 26
  const em = (t: number, z: number): XY => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - z]
  const forma = (pontos: XY[], fundo: string) => {
    caminho(g, pontos)
    g.closePath()
    g.fillStyle = fundo
    g.fill()
    g.strokeStyle = tinta
    g.lineWidth = 1.4
    g.stroke()
  }
  forma([em(0, 0), em(1, 0), em(1, alto), em(0.5, alto + 7), em(0, alto)], madeira)
  for (let t = 0.125; t < 1; t += 0.125) riscar(g, [em(t, 1), em(t, alto)], t === 0.5 ? tinta : 'rgba(30,18,8,.45)', t === 0.5 ? 2 : 1)
  for (const z of [7, 19]) riscar(g, [em(0.04, z), em(0.96, z)], '#3a3630', 2.6)
  riscar(g, [em(0, alto + 2), em(0.5, alto + 10), em(1, alto + 2)], tinta, 8)
  riscar(g, [em(0, alto + 2), em(0.5, alto + 10), em(1, alto + 2)], mao ? '#cdbb92' : '#9a958a', 5.5)
  g.restore()
}
