/**
 * Mapa de região (reinos, estradas, cidades): regras puras. O terreno é uma grade fina, uma letra por célula;
 * rios, estradas e lugares usam as mesmas unidades (célula), com casas decimais.
 */
import { ALTURAS, LARGURAS, esticar, prender, recortar, type LadoX, type LadoY, type Quadrados } from './tamanho'

export const COLUNAS = 40
export const LINHAS = 52
/** As medidas deste mapa em células: sem os campos, o tamanho de sempre. */
export const colunasDe = (r: { colunas?: number }) => r.colunas ?? COLUNAS
export const linhasDe = (r: { linhas?: number }) => r.linhas ?? LINHAS

export const TERRENOS = [
  { letra: 'c', nome: 'Campo' },
  { letra: 'm', nome: 'Mata' },
  { letra: 'h', nome: 'Colinas' },
  { letra: 's', nome: 'Montanhas' },
  { letra: 'b', nome: 'Brejo' },
  { letra: 'a', nome: 'Mar' },
] as const
export type Terreno = (typeof TERRENOS)[number]['letra']

export const ESTILOS_DE_REGIAO = [
  { tipo: 'pergaminho', nome: 'Pergaminho' },
  { tipo: 'pintado', nome: 'Pintado' },
  { tipo: 'hexagonos', nome: 'Hexágonos' },
] as const
export type EstiloDeRegiao = (typeof ESTILOS_DE_REGIAO)[number]['tipo']

/** `nome` é só um letreiro (mata, serra, mar), sem desenho. */
export const TIPOS_DE_LUGAR = [
  { tipo: 'cidade', nome: 'Cidade murada' },
  { tipo: 'vila', nome: 'Vila' },
  { tipo: 'aldeia', nome: 'Aldeia de pedra' },
  { tipo: 'palafitas', nome: 'Palafitas' },
  { tipo: 'forte', nome: 'Forte' },
  { tipo: 'ruina', nome: 'Ruína' },
  { tipo: 'navio', nome: 'Navio' },
  { tipo: 'nome', nome: 'Só o nome' },
] as const
export type TipoDeLugar = (typeof TIPOS_DE_LUGAR)[number]['tipo']

export interface Ponto {
  x: number
  y: number
}
export interface Lugar extends Ponto {
  tipo: TipoDeLugar
  nome: string
  /** O nome fica guardado, mas não vai escrito no mapa. */
  semNome?: boolean
  descricao?: string
  /** Anotação da campanha ligada ao lugar. */
  anotacaoId?: string
  /** Mapa de batalha ligado ao lugar. */
  mapaId?: string
  /** Mapa de cidade do lugar. */
  cidadeId?: string
  /** Os jogadores veem este lugar. */
  revelado?: boolean
}
export interface Regiao {
  regiao: 1
  estilo: EstiloDeRegiao
  terreno: string
  rios: Ponto[][]
  estradas: Ponto[][]
  lugares: Lugar[]
  /** As casas vistas de cima, em vez de com fachada (o pergaminho é sempre desenhado à mão). */
  casas?: 'cima'
  /**
   * O que o mestre pôs por cima de qualquer terreno, um caractere por casa: '0' mais a soma dos `bit` de
   * POR_CIMA. Sem o campo, não há nada.
   */
  porCima?: string
  /** No estilo pintado, montanhas desenhadas uma a uma em vez do chão em relevo. */
  montanhas?: 'desenhadas'
  /**
   * Quadriculado no editor: o lugar fica no meio de um quadrado, o rio e a estrada riscados andam de quadrado
   * em quadrado e o pincel pinta quadrados inteiros. Não vale nos hexágonos.
   */
  grade?: boolean
  /** Números no mapa e lista embaixo, ou só os grandes de longe. Sem o campo, os nomes se arrumam sozinhos. */
  nomes?: 'numeros' | 'zoom'
  /** Os jogadores veem este mapa. */
  jogadores?: boolean
  /** Todos os lugares, não só os revelados. */
  mapaTodo?: boolean
  /** Tamanho em células, quando não é o de sempre. */
  colunas?: number
  linhas?: number
}

const MAX_TRACOS = 60
const MAX_PONTOS = 80
const MAX_LUGARES = 80

export const regiaoVazia = (): Regiao => ({
  regiao: 1,
  estilo: 'pintado',
  terreno: 'c'.repeat(COLUNAS * LINHAS),
  rios: [],
  estradas: [],
  lugares: [],
})

export const ehRegiao = (dados: unknown): boolean => !!dados && (dados as { regiao?: unknown }).regiao === 1

const dentroDoMapa = (p: unknown, m: Pick<Regiao, 'colunas' | 'linhas'>): p is Ponto => {
  const q = p as Ponto
  return !!q && Number.isFinite(q.x) && Number.isFinite(q.y) && q.x >= 0 && q.y >= 0 && q.x <= colunasDe(m) && q.y <= linhasDe(m)
}
const casas = (n: number) => Math.round(n * 10) / 10
const arredondar = (p: Ponto): Ponto => ({ x: casas(p.x), y: casas(p.y) })

export function normalizarRegiao(x: unknown): Regiao {
  const d = (x ?? {}) as Partial<Regiao>
  const colunas = prender(
    d.colunas,
    LARGURAS.map((n) => n * QUADRADO),
    COLUNAS,
  )
  const linhas = prender(
    d.linhas,
    ALTURAS.map((n) => n * QUADRADO),
    LINHAS,
  )
  const m = { ...(colunas !== COLUNAS && { colunas }), ...(linhas !== LINHAS && { linhas }) }
  const terreno = String(d.terreno ?? '')
    .replace(/[^cmhsba]/g, 'c')
    .padEnd(colunas * linhas, 'c')
    .slice(0, colunas * linhas)
  const tracos = (t: unknown): Ponto[][] =>
    (Array.isArray(t) ? t : [])
      .filter((l): l is Ponto[] => Array.isArray(l))
      .map((l) => l.filter((p) => dentroDoMapa(p, m)))
      .filter((l) => l.length > 1)
      .slice(0, MAX_TRACOS)
  const texto = (v: unknown, max: number) => (typeof v === 'string' && v ? v.slice(0, max) : undefined)
  const lugares = (Array.isArray(d.lugares) ? d.lugares : [])
    .filter((l) => dentroDoMapa(l, m) && TIPOS_DE_LUGAR.some((t) => t.tipo === l.tipo))
    .slice(0, MAX_LUGARES)
    .map((l) => {
      const descricao = texto(l.descricao, 300)
      const anotacaoId = texto(l.anotacaoId, 40)
      const mapaId = texto(l.mapaId, 40)
      const cidadeId = texto(l.cidadeId, 40)
      return {
        x: l.x,
        y: l.y,
        tipo: l.tipo,
        nome: texto(l.nome, 40) ?? '',
        ...(l.semNome === true && { semNome: true }),
        ...(descricao && { descricao }),
        ...(anotacaoId && { anotacaoId }),
        ...(mapaId && { mapaId }),
        ...(cidadeId && { cidadeId }),
        ...(l.revelado === true && { revelado: true }),
      }
    })
  const porCima = String(d.porCima ?? '')
    .replace(/[^0-o]/g, '0')
    .padEnd(colunas * linhas, '0')
    .slice(0, colunas * linhas)
  return {
    ...m,
    regiao: 1,
    estilo: ESTILOS_DE_REGIAO.find((e) => e.tipo === d.estilo)?.tipo ?? 'pintado',
    terreno,
    rios: tracos(d.rios),
    estradas: tracos(d.estradas),
    lugares,
    ...(/[^0]/.test(porCima) && { porCima }),
    ...(d.casas === 'cima' && { casas: 'cima' as const }),
    ...(d.montanhas === 'desenhadas' && { montanhas: 'desenhadas' as const }),
    ...(d.grade === true && { grade: true }),
    ...((d.nomes === 'numeros' || d.nomes === 'zoom') && { nomes: d.nomes }),
    ...(d.jogadores === true && { jogadores: true }),
    ...(d.mapaTodo === true && { mapaTodo: true }),
  }
}

/**
 * O que sai do aparelho do mestre para os jogadores: o terreno, os caminhos e os lugares revelados
 * (ou todos, com o mapa todo). Anotação e mapa de batalha ligados ficam com o mestre.
 */
export function vistaDosJogadores({
  estilo,
  terreno,
  rios,
  estradas,
  lugares,
  porCima,
  casas,
  montanhas,
  mapaTodo,
  nomes,
  colunas,
  linhas,
}: Regiao): Regiao {
  return {
    ...(colunas && { colunas }),
    ...(linhas && { linhas }),
    regiao: 1,
    estilo,
    terreno,
    rios,
    estradas,
    ...(porCima && { porCima }),
    ...(casas && { casas }),
    ...(montanhas && { montanhas }),
    ...(nomes && { nomes }),
    lugares: lugares
      .filter((l) => mapaTodo || l.revelado)
      .map(({ x, y, tipo, nome, semNome, descricao }) => ({ x, y, tipo, nome: semNome ? '' : nome, ...(descricao && { descricao }) })),
  }
}

// ---- quadriculado ----
/** O lado de um quadrado, em células: o mapa tem 20 × 26, como o de cidade. */
export const QUADRADO = 2

export const temQuadriculado = (r: Pick<Regiao, 'grade' | 'estilo'>) => !!r.grade && r.estilo !== 'hexagonos'

/** Onde o lugar fica: no meio do quadrado, se o quadriculado estiver ligado. O letreiro é sempre livre. */
export function encaixarLugar(r: Pick<Regiao, 'grade' | 'estilo' | 'colunas' | 'linhas'>, p: Ponto, tipo: TipoDeLugar): Ponto {
  if (!temQuadriculado(r) || tipo === 'nome') return arredondar(p)
  const meio = (v: number, fim: number) => (Math.max(0, Math.min(fim / QUADRADO - 1, Math.floor(v / QUADRADO))) + 0.5) * QUADRADO
  return { x: meio(p.x, colunasDe(r)), y: meio(p.y, linhasDe(r)) }
}

/**
 * O traço do dedo virado em quadrados: um ponto no meio de cada um, andando só para os lados e para cima ou
 * para baixo. Um quadrado só entra quando o dedo passa perto do meio dele, para o tremor não fazer dente.
 */
export function pelosQuadrados(caminho: Ponto[], quadrado: number, largura: number, altura: number): Ponto[] {
  const meio = (v: number, fim: number) => (Math.max(0, Math.min(fim / quadrado - 1, Math.floor(v / quadrado))) + 0.5) * quadrado
  const centro = (p: Ponto) => ({ x: meio(p.x, largura), y: meio(p.y, altura) })
  if (!caminho.length) return []
  const feito = [centro(caminho[0]!)]
  const ir = (alvo: Ponto) => {
    let u = feito[feito.length - 1]!
    while (u.x !== alvo.x || u.y !== alvo.y) {
      u =
        Math.abs(alvo.x - u.x) >= Math.abs(alvo.y - u.y)
          ? { x: u.x + Math.sign(alvo.x - u.x) * quadrado, y: u.y }
          : { x: u.x, y: u.y + Math.sign(alvo.y - u.y) * quadrado }
      // Voltar por onde veio desfaz o passo.
      const antes = feito[feito.length - 2]
      if (antes && antes.x === u.x && antes.y === u.y) feito.pop()
      else feito.push(u)
    }
  }
  const perto = quadrado * 0.36
  for (let i = 1; i < caminho.length; i++) {
    const a = caminho[i - 1]!
    const b = caminho[i]!
    const passos = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (quadrado / 10))
    for (let k = 1; k <= passos; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / passos, y: a.y + ((b.y - a.y) * k) / passos }
      const q = centro(p)
      if (Math.abs(p.x - q.x) <= perto && Math.abs(p.y - q.y) <= perto) ir(q)
    }
  }
  ir(centro(caminho[caminho.length - 1]!))
  return feito
}

/**
 * Rio ou estrada riscado com o dedo. No quadriculado anda pelos quadrados; a ponta que estava presa a um dos
 * `lugares` continua nele, mesmo que ele tenha sido posto fora do meio de um quadrado.
 */
export function riscar(r: Regiao, qual: 'rios' | 'estradas', caminho: Ponto[], lugares: Ponto[] = []): Regiao {
  if (!temQuadriculado(r)) return tracar(r, qual, caminho)
  const l = pelosQuadrados(
    caminho.filter((p) => dentroDoMapa(p, r)),
    QUADRADO,
    colunasDe(r),
    linhasDe(r),
  )
  if (l.length < 2 || r[qual].length >= MAX_TRACOS) return r
  // Na reta comprida sobram as quinas e o quadrado de cada lado delas: a curva do desenho não estufa.
  const quina = (i: number) => i > 0 && i < l.length - 1 && l[i - 1]!.x !== l[i + 1]!.x && l[i - 1]!.y !== l[i + 1]!.y
  const limpo = l.filter((_, i) => i === 0 || i === l.length - 1 || quina(i - 1) || quina(i) || quina(i + 1))
  for (const [ponta, i] of [
    [caminho[0]!, 0],
    [caminho[caminho.length - 1]!, limpo.length - 1],
  ] as const)
    if (lugares.some((q) => q.x === ponta.x && q.y === ponta.y)) limpo[i] = arredondar(ponta)
  return { ...r, [qual]: [...r[qual], limpo] }
}

/** As casas do pincel. No quadriculado, quadrados inteiros: os que o dedo alcança e os de onde sai e chega. */
function casasDoPincel(r: Regiao, caminho: Ponto[], raio: number): number[] {
  if (!temQuadriculado(r)) return casasDoRisco(r, caminho, raio)
  const risco = caminho.length > 1 ? caminho : [caminho[0]!, caminho[0]!]
  const [largura, altura] = [colunasDe(r) / QUADRADO, linhasDe(r) / QUADRADO]
  const quadradoDe = (p: Ponto) => Math.min(altura - 1, Math.floor(p.y / QUADRADO)) * largura + Math.min(largura - 1, Math.floor(p.x / QUADRADO))
  const pontas = [quadradoDe(risco[0]!), quadradoDe(risco[risco.length - 1]!)]
  return Array.from({ length: largura * altura }, (_, i) => ({ i, x: i % largura, y: Math.floor(i / largura) }))
    .filter(({ i, x, y }) => pontas.includes(i) || distanciaAoTraco({ x: (x + 0.5) * QUADRADO, y: (y + 0.5) * QUADRADO }, risco) <= raio)
    .flatMap(({ x, y }) =>
      Array.from({ length: QUADRADO * QUADRADO }, (_, k) => (y * QUADRADO + Math.floor(k / QUADRADO)) * colunasDe(r) + x * QUADRADO + (k % QUADRADO)),
    )
}

/** Os lugares que ganham número no mapa, na ordem da lista: de cima para baixo. */
export const numerados = (r: Pick<Regiao, 'lugares'>): Lugar[] =>
  r.lugares.filter((l) => l.tipo !== 'nome' && l.nome && !l.semNome).sort((a, b) => a.y - b.y || a.x - b.x)

/** Distância de um ponto ao trecho entre `a` e `b`. */
export function distancia(p: Ponto, a: Ponto, b: Ponto): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
export const distanciaAoTraco = (p: Ponto, l: Ponto[]) => l.slice(1).reduce((m, b, i) => Math.min(m, distancia(p, l[i]!, b)), Infinity)

/**
 * Os trechos de um caminho que passam sobre água e viram ponte, já com um pedaço de cada margem.
 * `passo` é a distância entre os pontos conferidos, e `margem`, quantos deles sobram de cada lado.
 */
export function sobreAgua(caminho: Ponto[], molhado: (p: Ponto) => boolean, passo: number, margem = 2): Ponto[][] {
  const pontos: Ponto[] = caminho.slice(0, 1)
  for (let i = 1; i < caminho.length; i++) {
    const a = caminho[i - 1]!
    const b = caminho[i]!
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / passo))
    for (let j = 1; j <= n; j++) pontos.push({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n })
  }
  const trechos: [number, number][] = []
  pontos.forEach((p, i) => {
    if (!molhado(p)) return
    const [de, ate] = [Math.max(0, i - margem), Math.min(pontos.length - 1, i + margem)]
    const ultimo = trechos[trechos.length - 1]
    // Duas travessias coladas são uma ponte só.
    if (ultimo && de <= ultimo[1] + 1) ultimo[1] = ate
    else trechos.push([de, ate])
  })
  return trechos.map(([de, ate]) => pontos.slice(de, ate + 1))
}

/** As casas que o pincel alcança ao longo do risco. */
function casasDoRisco(r: Regiao, caminho: Ponto[], raio: number): number[] {
  const [colunas, linhas] = [colunasDe(r), linhasDe(r)]
  const trechos = caminho.length > 1 ? caminho : [caminho[0]!, caminho[0]!]
  const achadas = new Set<number>()
  for (let i = 1; i < trechos.length; i++) {
    const a = trechos[i - 1]!
    const b = trechos[i]!
    for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y) - raio)); y <= Math.min(linhas - 1, Math.ceil(Math.max(a.y, b.y) + raio)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x) - raio)); x <= Math.min(colunas - 1, Math.ceil(Math.max(a.x, b.x) + raio)); x++)
        if (distancia({ x: x + 0.5, y: y + 0.5 }, a, b) <= raio) achadas.add(y * colunas + x)
  }
  return [...achadas]
}

/** Passa o pincel pelo caminho do dedo. */
export function pintar(r: Regiao, caminho: Ponto[], terreno: Terreno, raio: number): Regiao {
  const t = r.terreno.split('')
  let mudou = false
  for (const i of casasDoPincel(r, caminho, raio))
    if (t[i] !== terreno) {
      t[i] = terreno
      mudou = true
    }
  return mudou ? { ...r, terreno: t.join('') } : r
}

export const POR_CIMA = [
  { tipo: 'arvores', nome: 'Árvores', bit: 1 },
  { tipo: 'secas', nome: 'Árvores secas', bit: 2 },
  { tipo: 'juncos', nome: 'Juncos', bit: 4 },
  { tipo: 'pedras', nome: 'Pedras', bit: 8 },
  { tipo: 'morros', nome: 'Morros', bit: 16 },
  { tipo: 'picos', nome: 'Picos', bit: 32 },
  { tipo: 'limpar', nome: 'Tirar de cima', bit: 0 },
] as const
export type PorCima = (typeof POR_CIMA)[number]['tipo']
export const ehPorCima = (v: string): v is PorCima => POR_CIMA.some((p) => p.tipo === v)
/** Os enfeites da casa, como número. */
export const porCimaEm = (porCima: string, i: number) => porCima.charCodeAt(i) - 48 || 0

/** Põe enfeites sobre o que já está pintado, sem trocar o terreno. Vários podem ficar juntos. */
export function porPorCima(r: Regiao, caminho: Ponto[], oQue: PorCima, raio: number): Regiao {
  const vazio = '0'.repeat(colunasDe(r) * linhasDe(r))
  const antes = r.porCima ?? vazio
  const t = antes.split('')
  const bit = POR_CIMA.find((p) => p.tipo === oQue)!.bit
  for (const i of casasDoPincel(r, caminho, raio)) t[i] = String.fromCharCode(48 + (bit ? porCimaEm(antes, i) | bit : 0))
  const depois = t.join('')
  return depois === antes ? r : { ...r, porCima: depois === vazio ? undefined : depois }
}

/** Tira os pontos que quase não mudam o desenho (Ramer-Douglas-Peucker). */
export function simplificar(l: Ponto[], folga = 0.35): Ponto[] {
  if (l.length < 3) return l
  const a = l[0]!
  const b = l[l.length - 1]!
  let longe = 0
  let i = 0
  for (let k = 1; k < l.length - 1; k++) {
    const d = distancia(l[k]!, a, b)
    if (d > longe) [longe, i] = [d, k]
  }
  return longe <= folga ? [a, b] : [...simplificar(l.slice(0, i + 1), folga).slice(0, -1), ...simplificar(l.slice(i), folga)]
}

export function tracar(r: Regiao, qual: 'rios' | 'estradas', caminho: Ponto[], folga?: number): Regiao {
  const limpo = simplificar(
    caminho.filter((p) => dentroDoMapa(p, r)),
    folga,
  )
    .slice(0, MAX_PONTOS)
    .map(arredondar)
  const comprimento = limpo.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - limpo[i]!.x, p.y - limpo[i]!.y), 0)
  if (comprimento < 1 || r[qual].length >= MAX_TRACOS) return r
  return { ...r, [qual]: [...r[qual], limpo] }
}

export function porLugar(r: Regiao, lugar: Lugar): Regiao {
  if (r.lugares.length >= MAX_LUGARES || !dentroDoMapa(lugar, r)) return r
  return { ...r, lugares: [...r.lugares, { ...lugar, ...arredondar(lugar) }] }
}

/** O lugar tocado, se houver; o mais perto ganha. */
export function lugarEm(r: Regiao, p: Ponto): Lugar | null {
  const perto = r.lugares
    .map((l) => ({ l, d: Math.hypot(l.x - p.x, l.y - p.y) }))
    .filter(({ d }) => d <= 2.6)
    .sort((a, b) => a.d - b.d)[0]
  return perto?.l ?? null
}

/** O risco da borracha em pontos juntos, para nada escapar entre um e outro. */
function miudo(l: Ponto[], passo: number): Ponto[] {
  const pontos = l.slice(0, 1)
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1]!
    const b = l[i]!
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / passo))
    for (let j = 1; j <= n; j++) pontos.push({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n })
  }
  return pontos
}

/** O que sobra de um caminho fora do risco: ele mesmo, se não foi tocado, ou os pedaços. */
function cortar(l: Ponto[], tocado: (p: Ponto) => boolean): Ponto[][] {
  const pedacos: Ponto[][] = [[]]
  let mexeu = false
  for (const p of miudo(l, 0.25))
    if (tocado(p)) {
      mexeu = true
      if (pedacos[pedacos.length - 1]!.length) pedacos.push([])
    } else pedacos[pedacos.length - 1]!.push(p)
  if (!mexeu) return [l]
  // Toco de menos de uma casa some junto.
  return pedacos.filter((q) => q.length > 4).map((q) => simplificar(q, 0.1).slice(0, MAX_PONTOS).map(arredondar))
}

/**
 * A borracha, passada pelo caminho do dedo (um toque é um caminho de um ponto). Corta rios e estradas só onde
 * passa e tira os lugares tocados. Sem nada disso embaixo, limpa o que está por cima do terreno; sem isso
 * também, volta o terreno para campo. `naTela` e `lugarNaTela` dizem onde cada coisa aparece desenhada.
 */
export function apagarCaminho(
  r: Regiao,
  risco: Ponto[],
  raio: number,
  naTela: (p: Ponto) => Ponto = (p) => p,
  lugarNaTela: (l: Lugar) => Ponto = (l) => l,
): Regiao {
  const trechos = risco.length > 1 ? risco : [risco[0]!, risco[0]!]
  const ate = (p: Ponto) => distanciaAoTraco(p, trechos)
  const lugares = r.lugares.filter((l) => ate(lugarNaTela(l)) > Math.max(raio, 2))
  let mudou = lugares.length !== r.lugares.length
  const cortados = (lista: Ponto[][]) => {
    const nova = lista.flatMap((l) => {
      const sobra = cortar(l, (p) => ate(naTela(p)) <= raio)
      if (sobra.length !== 1 || sobra[0] !== l) mudou = true
      return sobra
    })
    return nova.length > MAX_TRACOS ? lista : nova
  }
  const rios = cortados(r.rios)
  const estradas = cortados(r.estradas)
  if (mudou) return { ...r, lugares, rios, estradas }
  const semEnfeite = porPorCima(r, risco, 'limpar', raio)
  return semEnfeite !== r ? semEnfeite : pintar(r, risco, 'c', raio)
}

// ---- tamanho ----
export const tamanhoDaRegiao = (r: Pick<Regiao, 'colunas' | 'linhas'>): Quadrados => ({ l: colunasDe(r) / QUADRADO, a: linhasDe(r) / QUADRADO })

/**
 * Muda o tamanho pelo lado escolhido. O que já está desenhado fica onde está em relação ao outro lado; o que
 * cai fora sai, e `perdeu` avisa se saiu algo desenhado.
 */
export function redimensionarRegiao(r: Regiao, para: Quadrados, ladoX: LadoX, ladoY: LadoY): { regiao: Regiao; perdeu: boolean } {
  const [antesL, antesA] = [colunasDe(r), linhasDe(r)]
  const colunas = prender(para.l, LARGURAS, antesL / QUADRADO) * QUADRADO
  const linhas = prender(para.a, ALTURAS, antesA / QUADRADO) * QUADRADO
  if (colunas === antesL && linhas === antesA) return { regiao: r, perdeu: false }
  const dx = ladoX === 'esquerda' ? colunas - antesL : 0
  const dy = ladoY === 'cima' ? linhas - antesA : 0
  const fica = (p: Ponto) => p.x + dx >= 0 && p.y + dy >= 0 && p.x + dx <= colunas && p.y + dy <= linhas
  const andar = <T extends Ponto>(p: T): T => ({ ...p, x: casas(p.x + dx), y: casas(p.y + dy) })
  let perdeu = false
  const grade = (t: string, vazio: string) => {
    for (let i = 0; i < t.length; i++)
      if (
        t[i] !== vazio &&
        !((i % antesL) + dx >= 0 && (i % antesL) + dx < colunas && Math.floor(i / antesL) + dy >= 0 && Math.floor(i / antesL) + dy < linhas)
      )
        perdeu = true
    return Array.from({ length: colunas * linhas }, (_, i) => {
      const x = (i % colunas) - dx
      const y = Math.floor(i / colunas) - dy
      if (x >= 0 && y >= 0 && x < antesL && y < antesA) return t[y * antesL + x]!
      // O mar que encostava na beira continua pela área nova.
      const beira = t[Math.max(0, Math.min(antesA - 1, y)) * antesL + Math.max(0, Math.min(antesL - 1, x))]
      return vazio === 'c' && beira === 'a' ? 'a' : vazio
    }).join('')
  }
  const velho = { x0: dx, y0: dy, x1: dx + antesL, y1: dy + antesA }
  const tracos = (lista: Ponto[][]) =>
    lista.flatMap((l) => {
      if (l.every(fica)) return [esticar(l.map(andar), velho, colunas, linhas, 1)]
      perdeu = true
      return recortar(l.map(andar), colunas, linhas)
    })
  const lugares = r.lugares.filter(fica)
  if (lugares.length !== r.lugares.length) perdeu = true
  const terreno = grade(r.terreno, 'c')
  const porCima = r.porCima && grade(r.porCima, '0')
  const { colunas: _c, linhas: _l, porCima: _p, ...resto } = r
  const regiao: Regiao = {
    ...resto,
    terreno,
    rios: tracos(r.rios),
    estradas: tracos(r.estradas),
    lugares: lugares.map(andar),
    ...(porCima && /[^0]/.test(porCima) && { porCima }),
    ...(colunas !== COLUNAS && { colunas }),
    ...(linhas !== LINHAS && { linhas }),
  }
  // `perdeu` é lido por último: os caminhos só dizem o que perderam depois de recortados.
  return { regiao, perdeu }
}
