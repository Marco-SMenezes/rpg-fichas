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
  porteDaPeca,
  QUADRADO,
  raioDaPeca,
  torresDaMuralha,
  trechosSobreAgua,
  portoesDa,
  type Portao,
  type Cidade,
  type Peca,
  type VisaoDaCidade,
} from './cidade'
import {
  contornoDaTorre,
  desceDe,
  encaixeNoCanto,
  PE_DA_TORRE,
  portaDaTorre,
  pedacoDoMuro,
  casaDoPortao,
  giroNoMuro,
  chegadaNaTorre,
  cobertoDeCima,
  folhasNoPano,
  saiDaTorre,
  sombraDaTorre,
  sombraDoMuro,
} from './muralha'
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
  // Uma só camada de pedras em todo o calçamento: cada lugar do chão tem a sua pedrinha ou não tem, passe por
  // ali uma rua, três ou a praça. Assim as ruas que se tocam viram uma, e repassar por cima não muda nada.
  const PASSO = 9
  const calcado = new Set<string>()
  const calcar = (x0: number, y0: number, x1: number, y1: number, dentro: (x: number, y: number) => boolean) => {
    for (let i = Math.floor(x0 / PASSO); i <= x1 / PASSO; i++)
      for (let j = Math.floor(y0 / PASSO); j <= y1 / PASSO; j++) if (dentro(i * PASSO, j * PASSO)) calcado.add(`${i} ${j}`)
  }
  ruas.forEach((l, n) => {
    const r = largurasDasRuas[n]! / 2 - 3
    for (let k = 1; k < l.length; k++) {
      const [[ax, ay], [bx, by]] = [l[k - 1]!, l[k]!]
      const d2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1
      calcar(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, (x, y) => {
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / d2))
        return Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t) <= r
      })
    }
  })
  for (const p of pracas) {
    const r = raioDaPeca(p) - 4
    calcar(p.x - r, p.y - r, p.x + r, p.y + r, (x, y) => Math.hypot(x - p.x, (y - p.y) / 0.8) <= r)
  }
  for (const chave of calcado) {
    const [i, j] = chave.split(' ').map(Number) as [number, number]
    const s = (((i * 73856093) ^ (j * 19349663)) >>> 0) % 101
    // Uma parte fica sem pedra, para não virar malha.
    if (s % 5) pedrinha(i * PASSO + (s % 7) - 3, j * PASSO + ((s * 3) % 7) - 3, s)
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
  const portoes = portoesDa(c)
  // No pano que desce, o portão fica de lado para quem olha.
  const desce = (p: { dx: number; dy: number }) => c.visao !== 'cima' && Math.abs(p.dy) > Math.abs(p.dx)
  // O de torres leva também elas; de lado, o vão é comprido para a de baixo não tapar a rua.
  const vaoDe = (p: Portao) => {
    if (c.visao === 'cima') return p.vao
    if (p.casa) return p.vao + 2
    return desce(p) ? p.vao + 66 : p.vao + 9
  }
  /** Meio comprimento do portão coberto no chão do mapa, onde o sul e o norte aparecem achatados. */
  const fundoDaCasa = (p: Portao) => Math.round((p.vao + 2) * 0.6)
  const vaos = [
    // No coberto de lado, o vão é o comprimento da casa no chão: o muro encosta nas duas paredes dela.
    ...portoes.map((p) => (p.casa && desce(p) ? { x: p.x, y: p.y, raio: fundoDaCasa(p) } : { x: p.x, y: p.y, raio: vaoDe(p) })),
    ...c.pecas.filter((p) => CONSTRUCOES.includes(p.tipo)).map((p) => ({ x: p.x, y: p.y, raio: raioDaPeca(p) })),
  ]
  // Onde há porta para o caminho, não há janela: as duas se atropelavam.
  const comPorta = new Set<string>()
  const chaveDa = (p: Ponto) => `${p.x} ${p.y}`
  // A torre vem depois dos panos que encostam nela. Nada de capim em volta: ele comia o começo do pano.
  const torre = (p: Ponto, raio: number, altura: number, semente: number) => {
    const alto = altura + variaDeAltura(semente)
    const pe = c.visao === 'cima' ? p : { x: p.x, y: p.y + PE_DA_TORRE }
    sombraDaTorre(g, pe, raio, alto, c.visao)
    fila.push([
      p.y + 30,
      () => {
        emPe.torre(pe.x, pe.y, raio, alto, telhaDaTorre, 8, undefined, {
          ...janelasDaTorre(semente),
          ...(comPorta.has(chaveDa(p)) && { janelas: [] }),
          semSombra: true,
        })
        contornoDaTorre(camada, pe, raio, alto, c.visao)
      },
    ])
  }
  const torresDe = (l: Ponto[]) => torresDaMuralha(l).filter((p) => !vaos.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < v.raio + 20))
  const pontasDoPortao = (p: Portao) => {
    const vao = vaoDe(p)
    return [
      { x: p.x - p.dx * vao, y: p.y - p.dy * vao },
      { x: p.x + p.dx * vao, y: p.y + p.dy * vao },
    ] as const
  }
  const torresTodas = [
    ...c.muralhas.flatMap(torresDe).map((p) => ({ ...p, raio: 28 })),
    ...portoes.filter((p) => !p.casa).flatMap((p) => pontasDoPortao(p).map((q) => ({ ...q, raio: 18 }))),
  ]
  const torreEm = (p: Ponto) => (c.visao === 'cima' ? undefined : torresTodas.find((t) => Math.hypot(t.x - p.x, t.y - p.y) < 3))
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
        let [a, b] = encaixeNoCanto(t[i]!, t[i + 1]!, c.muralhas, c.visao)
        // Saindo de uma torre para baixo, o pano vem na frente dela.
        let naFrenteDe = 0
        const [norte, sul] = t[i]!.y <= t[i + 1]!.y ? [t[i]!, t[i + 1]!] : [t[i + 1]!, t[i]!]
        const torreDeCima = desceDe(norte, sul) && torreEm(norte)
        let porta: ReturnType<typeof chegadaNaTorre> | undefined
        if (torreDeCima) {
          const chegada = chegadaNaTorre(norte, sul, torreDeCima.raio, c.visao)
          if (norte === t[i]) a = chegada.pe
          else b = chegada.pe
          porta = chegada
          comPorta.add(chaveDa(torreDeCima))
          naFrenteDe = torreDeCima.y + 31
        }
        const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
        // O trecho que desce vai em pedaços, para cada casa ao lado ficar na frente ou atrás dele no lugar certo.
        const partes = Math.abs(b.y - a.y) > Math.abs(b.x - a.x) * 0.4 ? Math.max(1, Math.ceil(Math.abs(b.y - a.y) / 40)) : 1
        for (let k = 0; k < partes; k++) {
          const em = (n: number) => ({ x: a.x + ((b.x - a.x) * n) / partes, y: a.y + ((b.y - a.y) * n) / partes })
          let [de, ate] = [em(k), em(k + 1)]
          // Na dobra, um pano entra um pouco no outro, para não sobrar fresta.
          const sobra = (5 / (comprimento || 1)) * partes
          if (k === 0 && i > 0 && !(porta && norte === t[i])) de = em(-sobra)
          if (k === partes - 1 && i < t.length - 2 && !(porta && norte !== t[i])) ate = em(k + 1 + sobra)
          // Numa dobra o pano continua: a tampa da ponta apareceria como uma lasca no meio do muro.
          const pontas: [boolean, boolean] = [k === 0 && i === 0, k === partes - 1 && i === t.length - 2]
          const passo = desde + (comprimento * k) / partes
          const naTorre = norte === t[i] ? k === 0 : k === partes - 1
          const vez = Math.max((de.y + ate.y) / 2, naTorre ? naFrenteDe : 0)
          fila.push([vez, () => pedacoDoMuro(camada, de, ate, c.visao, pontas, passo, porta?.pe)])
          const chegada = porta
          if (chegada && naTorre) fila.push([vez + 0.1, () => portaDaTorre(camada, chegada, c.visao)])
        }
        desde += comprimento
      }
    }
    for (const p of torresDe(l)) torre(p, 28, 86, sementeDa(p))
  }
  for (const p of portoes) {
    const [a, b] = pontasDoPortao(p)
    const vez = c.visao === 'cima' ? Math.min(a.y, b.y) + 29 : p.y + 29
    if (p.casa) {
      if (c.visao === 'cima') fila.push([vez, () => cobertoDeCima(camada, a, b, telhaDaTorre, c.visao)])
      else {
        // A mesma casa em qualquer pano, virada no sentido do muro.
        const giro = giroNoMuro(p, c.visao)
        const em = { x: p.x, y: desce(p) ? p.y : p.y + PE_DA_TORRE - 11 }
        // De lado, o muro de baixo vem depois e entra na casa; o de cima fica por baixo dela.
        fila.push([p.y + (desce(p) ? fundoDaCasa(p) : PE_DA_TORRE), () => casaDoPortao(camada, em, p.vao + 2, giro, telhaDaTorre, c.visao)])
      }
      continue
    }
    // As duas do portão têm a mesma altura; as janelas é que mudam.
    const altura = 72
    torre(a, 18, altura, desce(p) ? p.semente * 24 : p.semente * 8)
    torre(b, 18, altura, desce(p) ? p.semente * 24 + 3 : p.semente * 8 + 3)
    if (desce(p)) {
      const [norte, sul] = a.y < b.y ? [a, b] : [b, a]
      sombraDoMuro(g, norte, sul, c.visao)
      fila.push([norte.y + 31, () => folhasNoPano(camada, saiDaTorre(norte, sul, 18, c.visao), sul, c.visao)])
      continue
    }
    // De cima, a porta vai por baixo dos dois telhados, também no pano que desce o mapa.
    fila.push([vez, () => folhasDoPortao(camada, a, b, mao, c.visao === 'cima', c.visao === 'cima' ? 0 : 17)])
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

/** O número que decide a cara de uma torre: sai do lugar dela, então recarregar ou editar o mapa não a muda. */
const sementeDa = (p: Ponto) => ((Math.round(p.x / 4) * 73856093) ^ (Math.round(p.y / 4) * 19349663)) >>> 3

const FRENTE = Math.PI / 2
/** Onde ficam as janelas, sempre acima do caminho da muralha: nenhuma, uma no meio ou de um lado, ou duas. */
const JANELAS: [number, number][][] = [
  [],
  [[FRENTE, 0.66]],
  [[FRENTE + 0.62, 0.68]],
  [[FRENTE - 0.62, 0.62]],
  [
    [FRENTE + 0.62, 0.68],
    [FRENTE - 0.62, 0.6],
  ],
  [
    [FRENTE - 0.66, 0.66],
    [FRENTE + 0.66, 0.66],
  ],
]
const janelasDaTorre = (s: number) => ({ janelas: JANELAS[s % JANELAS.length]!, semBandeira: s % 3 === 0 })
const variaDeAltura = (s: number) => [-7, 0, 0, 9][(s >> 3) % 4]!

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
export function folhasDoPortao(g: Ctx, a: Ponto, b: Ponto, mao: boolean, cima: boolean, raioDaTorre = 0) {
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
  // Uma porta de pedra inteira, mais alta que o muro: o topo com ameias e o lado sem luz dão a espessura, o vão
  // em arco é fundo e as folhas ficam recuadas lá dentro. Nada dela se confunde com as torres ao lado.
  const meiaL = Math.abs(b.x - a.x) / 2 - raioDaTorre + 1
  const pedra = mao ? '#d3c298' : '#b4afa0'
  const clara = mao ? '#e6d8b0' : '#d2cdbd'
  const escura = mao ? '#8f7a52' : '#5f5c55'
  // O portão acompanha o pano inclinado.
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2 + 6)
  if (b.x !== a.x) g.transform(1, (b.y - a.y) / (b.x - a.x), 0, 1, 0, 0)
  g.lineJoin = 'round'
  const forma = (pontos: XY[], fundo: string, contorno = true) => {
    caminho(g, pontos)
    g.closePath()
    g.fillStyle = fundo
    g.fill()
    if (!contorno) return
    g.strokeStyle = tinta
    g.lineWidth = 1.4
    g.stroke()
  }
  const arco = (meia: number, ombro: number, topo: number): XY[] => [
    [-meia, 0],
    ...Array.from({ length: 13 }, (_, i): XY => {
      const r = Math.PI * (1 - i / 12)
      return [Math.cos(r) * meia, -ombro - Math.sin(r) * (topo - ombro)]
    }),
    [meia, 0],
  ]
  const alto = 44
  const fundo = 11
  // O alto da porta, que se vê de cima, e as ameias da beira de trás e da frente.
  const ameia = (x: number, y: number) => {
    forma(
      [
        [x - 3, y],
        [x + 3, y],
        [x + 3, y - 6],
        [x - 3, y - 6],
      ],
      clara,
    )
  }
  for (let x = -meiaL + 5; x <= meiaL - 4; x += 11) ameia(x, -alto - fundo)
  forma(
    [
      [-meiaL, -alto],
      [-meiaL, -alto - fundo],
      [meiaL, -alto - fundo],
      [meiaL, -alto],
    ],
    clara,
  )
  forma(
    [
      [-meiaL, 0],
      [-meiaL, -alto],
      [meiaL, -alto],
      [meiaL, 0],
    ],
    pedra,
  )
  for (let x = -meiaL + 5; x <= meiaL - 4; x += 11) ameia(x, -alto)
  for (const z of [9, 18, 27, 36])
    riscar(
      g,
      [
        [-meiaL, -z],
        [meiaL, -z],
      ],
      'rgba(50,36,20,.3)',
      1,
    )
  const vao = meiaL - 7
  // As aduelas, o escuro da passagem e as folhas recuadas: a sombra fica entre elas e a pedra.
  forma(arco(vao + 4, 22, 39), clara)
  for (let i = 1; i < 8; i++) {
    const r = (Math.PI * i) / 8
    riscar(
      g,
      [
        [Math.cos(r) * vao, -22 - Math.sin(r) * 13],
        [Math.cos(r) * (vao + 4), -22 - Math.sin(r) * 17],
      ],
      tinta,
      1,
    )
  }
  forma(arco(vao, 22, 35), '#17100b')
  forma(
    arco(vao, 22, 35).map(([x, y]): XY => [x * 0.86 + 1, y * 0.88]),
    madeira,
  )
  for (let x = -vao * 0.6; x < vao * 0.7; x += 7)
    riscar(
      g,
      [
        [x + 1, -1],
        [x + 1, -24],
      ],
      'rgba(30,18,8,.45)',
      1,
    )
  riscar(
    g,
    [
      [1, 0],
      [1, -30],
    ],
    tinta,
    2,
  )
  for (const z of [7, 20])
    riscar(
      g,
      [
        [-vao * 0.86 + 2, -z],
        [vao * 0.86, -z],
      ],
      '#3a3630',
      2.6,
    )
  // Onde encosta nas torres, a sombra que separa uma peça da outra.
  for (const [x, larga, cor] of [
    [-meiaL, 4, 'rgba(20,14,8,.45)'],
    [meiaL - 6, 6, escura],
  ] as const)
    forma(
      [
        [x, 0],
        [x + larga, 0],
        [x + larga, -alto],
        [x, -alto],
      ],
      cor,
      false,
    )
  g.restore()
}
