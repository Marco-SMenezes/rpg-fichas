/**
 * A muralha inteira em pé: panos, torres e portões, postos na fila do que se desenha de trás para a frente. É a
 * mesma no mapa de cidade e nos povoados do mapa de região.
 */
import { ehMao, ehDeCima } from './visao'
import type { pincel, Visao } from './casas'
import { cortarTraco, torresDa, type Cidade, type Portao } from './cidade'
import {
  altoDoCanto,
  ameiasDoLado,
  inicioDaBeira,
  NO_CANTO,
  type Ameia,
  cantoDoMuro,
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
import type { Ponto } from './regiao'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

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

/** A ponta que encontra outra em dobra avança meia largura, para a quina ficar inteira. */
function emendar(l: XY[], todos: XY[][], meia: number): XY[] {
  const esticar = (ponta: XY, de: XY): XY => {
    const n = Math.hypot(ponta[0] - de[0], ponta[1] - de[1]) || 1
    const [ux, uy] = [(ponta[0] - de[0]) / n, (ponta[1] - de[1]) / n]
    const dobra = todos.some((t) =>
      [
        [t[0]!, t[1]!],
        [t[t.length - 1]!, t[t.length - 2]!],
      ].some(([p, q]) => {
        if (Math.hypot(p![0] - ponta[0], p![1] - ponta[1]) > 1) return false
        const m = Math.hypot(p![0] - q![0], p![1] - q![1]) || 1
        return Math.abs(((p![0] - q![0]) / m) * ux + ((p![1] - q![1]) / m) * uy) < 0.85
      }),
    )
    return dobra ? [ponta[0] + ux * meia, ponta[1] + uy * meia] : ponta
  }
  return [esticar(l[0]!, l[1]!), ...l.slice(1, -1), esticar(l[l.length - 1]!, l[l.length - 2]!)]
}

/**
 * Os panos vistos de cima, todos juntos: a tinta de todos, depois a pedra de todos, para um entrar no outro sem
 * costura. A ameia que cairia no caminho de outro pano não vai, e a quina de fora ganha a sua.
 */
function muroDeCima(g: Ctx, panos: Ponto[][], cantos: Map<string, { rumos: number[] }>, torres: (Ponto & { raio: number })[]) {
  g.save()
  g.lineCap = 'butt'
  g.lineJoin = 'miter'
  const linhas = panos.map((t) => t.map((p): XY => [p.x, p.y]))
  const lados = linhas.map((l) => l.map(([x, y]): XY => [x + 5, y + 3]))
  for (const [tracos, cor, largura] of [
    [lados, '#241810', 24],
    [lados, '#69665e', 21],
    [linhas, '#241810', 24],
    [linhas, '#a7a294', 21],
    [linhas, '#cbc6b6', 11],
  ] as const)
    for (const l of tracos) riscar(g, emendar(l, tracos, largura / 2), cor, largura)

  const trechos = panos.flatMap((t) =>
    t.slice(1).map((b, i) => {
      const a = t[i]!
      const d = Math.hypot(b.x - a.x, b.y - a.y)
      return { a, b, d, ux: (b.x - a.x) / (d || 1), uy: (b.y - a.y) / (d || 1) }
    }),
  )
  type Trecho = (typeof trechos)[number]
  const ameia = (x: number, y: number, rumo: number) => {
    g.save()
    g.translate(x, y)
    g.rotate(rumo)
    g.fillStyle = '#c3beaf'
    g.fillRect(-3.5, -3, 7, 6)
    g.strokeStyle = '#241810'
    g.lineWidth = 1
    g.strokeRect(-3.5, -3, 7, 6)
    g.restore()
  }
  /** Se o ponto está no caminho de um pano que cruza o de `meu`. */
  const noOutro = (x: number, y: number, meu: Trecho) =>
    trechos.some((t) => {
      if (Math.abs(t.ux * meu.ux + t.uy * meu.uy) > 0.85) return false
      const ao = Math.max(0, Math.min(t.d, (x - t.a.x) * t.ux + (y - t.a.y) * t.uy))
      return Math.hypot(x - t.a.x - t.ux * ao, y - t.a.y - t.uy * ao) < 10
    })
  // Onde há dobra sem torre, as ameias se repartem como na visão de frente: a passos iguais de ponta a ponta.
  const postas: XY[] = []
  const por = (x: number, y: number, rumo: number) => {
    if (postas.some(([px, py]) => Math.hypot(px - x, py - y) < 6)) return
    postas.push([x, y])
    ameia(x, y, rumo)
  }
  let falta = 6
  let antes: Ponto | undefined
  for (const t of trechos) {
    // Cada pano começa o seu passo.
    if (antes !== t.a) falta = 6
    antes = t.b
    const dobraNo = [cantos.get(`${t.a.x} ${t.a.y}`), cantos.get(`${t.b.x} ${t.b.y}`)]
    if (dobraNo[0] || dobraNo[1]) {
      for (const lado of [-1, 1]) {
        const doFim = !dobraNo[0]
        const [daqui, dali] = doFim ? [t.b, t.a] : [t.a, t.b]
        const [aqui, ali] = doFim ? [dobraNo[1]!, dobraNo[0]] : [dobraNo[0]!, dobraNo[1]]
        const r = Math.atan2(dali.y - daqui.y, dali.x - daqui.x)
        const s = doFim ? -lado : lado
        const comeco = inicioDaBeira(daqui, r, s, aqui.rumos, 'cima')
        // Na outra ponta: outro canto, a beira da torre ou o fim do pano.
        const torre = torres.find((q) => Math.hypot(q.x - dali.x, q.y - dali.y) < 3)
        const fim = ali ? t.d - inicioDaBeira(dali, r + Math.PI, -s, ali.rumos, 'cima') : t.d - (torre ? torre.raio : 7)
        for (const m of ameiasDoLado(daqui, r, s, comeco, fim, 'cima')) por(m.x, m.y, Math.atan2(t.uy, t.ux))
      }
      continue
    }
    for (; falta < t.d; falta += 13)
      for (const s of [-1, 1]) {
        const [x, y] = [t.a.x + t.ux * falta - t.uy * s * 8, t.a.y + t.uy * falta + t.ux * s * 8]
        if (!noOutro(x, y, t)) por(x, y, Math.atan2(t.uy, t.ux))
      }
    falta -= t.d
  }
  g.restore()
}

/**
 * `g` recebe as sombras, no chão; `camada`, o que fica em pé, pelo `pincelDaTorre`. `outrosVaos` são as
 * construções em que o muro para nas laterais.
 */
export function muralhaEmPe(
  g: Ctx,
  camada: Ctx,
  pincelDaTorre: ReturnType<typeof pincel>['torre'],
  fila: [number, () => void][],
  c: Pick<Cidade, 'muralhas' | 'torresPostas' | 'torresTiradas'> & { visao: Visao },
  portoes: Portao[],
  outrosVaos: (Ponto & { raio: number })[] = [],
  /** Onde ficam as torres; sem isso, as da cidade (`torresDa`). */
  torresEm?: (l: Ponto[]) => Ponto[],
) {
  const mao = ehMao(c.visao)
  const telhaDaTorre = mao ? '#8d8a7c' : '#66707c'
  // O portão abre um vão no muro, com uma torre de cada lado; o muro também para nas laterais de uma construção.
  // No pano que desce, o portão fica de lado para quem olha.
  const desce = (p: { dx: number; dy: number }) => !ehDeCima(c.visao) && Math.abs(p.dy) > Math.abs(p.dx)
  // O de torres leva também elas; de lado, o vão é comprido para a de baixo não tapar a rua.
  const vaoDe = (p: Portao) => {
    if (ehDeCima(c.visao)) return p.vao
    if (p.casa) return p.vao + 2
    return desce(p) ? p.vao + 66 : p.vao + 9
  }
  /** Meio comprimento do portão coberto no chão do mapa, onde o sul e o norte aparecem achatados. */
  const fundoDaCasa = (p: Portao) => Math.round((p.vao + 2) * 0.6)
  const vaos = [
    // No coberto de lado, o vão é o comprimento da casa no chão: o muro encosta nas duas paredes dela.
    ...portoes.map((p) => (p.casa && desce(p) ? { x: p.x, y: p.y, raio: fundoDaCasa(p) } : { x: p.x, y: p.y, raio: vaoDe(p) })),
    ...outrosVaos,
  ]
  // Onde há porta para o caminho, não há janela: as duas se atropelavam.
  const comPorta = new Set<string>()
  const chaveDa = (p: Ponto) => `${p.x} ${p.y}`
  // A torre vem depois dos panos que encostam nela. Nada de capim em volta: ele comia o começo do pano.
  const torre = (p: Ponto, raio: number, altura: number, semente: number) => {
    const alto = altura + variaDeAltura(semente)
    const pe = ehDeCima(c.visao) ? p : { x: p.x, y: p.y + PE_DA_TORRE }
    sombraDaTorre(g, pe, raio, alto, c.visao)
    fila.push([
      p.y + 30,
      () => {
        pincelDaTorre(pe.x, pe.y, raio, alto, telhaDaTorre, 8, undefined, {
          ...janelasDaTorre(semente),
          ...(comPorta.has(chaveDa(p)) && { janelas: [] }),
          semSombra: true,
        })
        contornoDaTorre(camada, pe, raio, alto, c.visao)
      },
    ])
  }
  const emPe = (torresEm ? c.muralhas.flatMap(torresEm) : torresDa(c)).filter(
    (p) => !vaos.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < v.raio + 20),
  )
  const pontasDoPortao = (p: Portao) => {
    const vao = vaoDe(p)
    return [
      { x: p.x - p.dx * vao, y: p.y - p.dy * vao },
      { x: p.x + p.dx * vao, y: p.y + p.dy * vao },
    ] as const
  }
  const torresTodas = [
    ...emPe.map((p) => ({ ...p, raio: 28 })),
    ...portoes.filter((p) => !p.casa).flatMap((p) => pontasDoPortao(p).map((q) => ({ ...q, raio: 18 }))),
  ]
  const torreEm = (p: Ponto) => (ehDeCima(c.visao) ? undefined : torresTodas.find((t) => Math.hypot(t.x - p.x, t.y - p.y) < 3))
  /** Os rumos dos panos que saem de cada ponto, para achar as dobras. */
  const dobras = new Map<string, { em: Ponto; rumos: number[] }>()
  const anotar = (em: Ponto, para: Ponto) => {
    const d = dobras.get(chaveDa(em)) ?? { em, rumos: [] }
    d.rumos.push(Math.atan2(para.y - em.y, para.x - em.x))
    dobras.set(chaveDa(em), d)
  }
  const panosDa = c.muralhas.map((l) => {
    let panos = [l]
    for (const v of vaos) panos = panos.flatMap((t) => cortarTraco(t, v, v.raio))
    return panos
  })
  for (const t of panosDa.flat())
    for (let i = 0; i < t.length - 1; i++) {
      anotar(t[i]!, t[i + 1]!)
      anotar(t[i + 1]!, t[i]!)
    }
  // Dobra sem torre: a parede e o caminho do canto são uma peça à parte.
  const emLinha = (a: number, b: number) => Math.cos(a - b) < -0.82
  const cantos = [...dobras.values()].filter(
    ({ em, rumos }) =>
      rumos.length > 1 && !(rumos.length === 2 && emLinha(rumos[0]!, rumos[1]!)) && !torresTodas.some((t) => Math.hypot(t.x - em.x, t.y - em.y) < 20),
  )
  const cantoEm = new Map(cantos.map((d) => [chaveDa(d.em), d]))
  /** As ameias de cada canto, juntadas pelos panos que chegam nele. */
  const ameiasDoCanto = new Map<string, Ameia[]>()
  // De cima o muro é um traço só, sem peça de canto.
  for (const { em, rumos } of ehDeCima(c.visao) ? [] : cantos) {
    fila.push([em.y + 0.5, () => cantoDoMuro(camada, em, rumos, c.visao)])
    // Depois do primeiro pedaço que desce do canto, que entra na fila pela metade dele (até 28 abaixo).
    const prontas: Ameia[] = []
    ameiasDoCanto.set(chaveDa(em), prontas)
    fila.push([em.y + 32, () => altoDoCanto(camada, em, rumos, prontas, c.visao)])
  }
  for (const panos of panosDa) {
    for (const t of panos) {
      for (let i = 0; i < t.length - 1; i++) sombraDoMuro(g, t[i]!, t[i + 1]!, c.visao)
      // De cima, os panos vão todos juntos, depois.
      if (ehDeCima(c.visao)) continue
      let desde = 0
      for (let i = 0; i < t.length - 1; i++) {
        let [a, b] = encaixeNoCanto(t[i]!, t[i + 1]!, c.muralhas, c.visao)
        // Saindo de uma torre para baixo, o pano vem na frente dela.
        let naFrenteDe = -Infinity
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
        // Chegando num canto sem torre, as ameias se repartem por igual de uma ponta à outra do pano.
        const [de0, ate0] = [t[i]!, t[i + 1]!]
        const dobraNo = [cantoEm.get(chaveDa(de0)), cantoEm.get(chaveDa(ate0))]
        const inteiro = Math.hypot(ate0.x - de0.x, ate0.y - de0.y) || 1
        /** Quanto do pano, a partir do começo, vai até `p`. */
        const andou = (p: Ponto) => ((p.x - de0.x) * (ate0.x - de0.x) + (p.y - de0.y) * (ate0.y - de0.y)) / inteiro
        const prontas: (Ameia & { d: number })[] = []
        if (dobraNo[0] || dobraNo[1])
          for (const lado of [-1, 1]) {
            // Visto da outra ponta, o lado se inverte: parte-se sempre de um canto.
            const doFim = !dobraNo[0]
            const [daqui, dali] = doFim ? [ate0, de0] : [de0, ate0]
            const [aqui, ali] = doFim ? [dobraNo[1]!, dobraNo[0]] : [dobraNo[0]!, dobraNo[1]]
            const r = Math.atan2(dali.y - daqui.y, dali.x - daqui.x)
            const s = doFim ? -lado : lado
            const comeco = inicioDaBeira(daqui, r, s, aqui.rumos, c.visao)
            // Na outra ponta: outro canto, a porta da torre ou o fim do pano.
            const fim = ali
              ? inteiro - inicioDaBeira(dali, r + Math.PI, -s, ali.rumos, c.visao)
              : porta
                ? Math.abs(doFim ? inteiro - andou(porta.pe) : andou(porta.pe)) - 6
                : inteiro - 7
            for (const m of ameiasDoLado(daqui, r, s, comeco, fim, c.visao)) {
              const perto = m.d < NO_CANTO + 4 ? aqui : ali && m.d > inteiro - NO_CANTO - 4 ? ali : null
              if (perto) ameiasDoCanto.get(chaveDa(perto.em))!.push(m)
              else prontas.push({ ...m, d: doFim ? inteiro - m.d : m.d })
            }
          }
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
          const vez = Math.max((de.y + ate.y) / 2, naTorre ? naFrenteDe : -Infinity)
          // Cada pedaço leva as ameias do seu trecho.
          const [aqui, adiante] = [andou(em(k)), andou(em(k + 1))]
          const doPedaco =
            dobraNo[0] || dobraNo[1] ? prontas.filter((m) => (k === 0 || m.d >= aqui) && (k === partes - 1 || m.d < adiante)) : undefined
          fila.push([vez, () => pedacoDoMuro(camada, de, ate, c.visao, pontas, passo, porta?.pe, doPedaco)])
          const chegada = porta
          if (chegada && naTorre) fila.push([vez + 0.1, () => portaDaTorre(camada, chegada, c.visao)])
        }
        desde += comprimento
      }
    }
  }
  for (const p of emPe) torre(p, 28, 86, sementeDa(p))
  const todos = panosDa.flat()
  if (ehDeCima(c.visao) && todos.length)
    fila.push([Math.min(...todos.flat().map((p) => p.y)) - 1, () => muroDeCima(camada, todos, cantoEm, torresTodas)])
  for (const p of portoes) {
    const [a, b] = pontasDoPortao(p)
    const vez = ehDeCima(c.visao) ? Math.min(a.y, b.y) + 29 : p.y + 29
    if (p.casa) {
      if (ehDeCima(c.visao)) fila.push([vez, () => cobertoDeCima(camada, a, b, telhaDaTorre, c.visao)])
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
    fila.push([vez, () => folhasDoPortao(camada, a, b, mao, ehDeCima(c.visao), ehDeCima(c.visao) ? 0 : 17)])
  }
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
