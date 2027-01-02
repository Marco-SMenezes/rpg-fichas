/**
 * Mapa de cidade: regras puras. O gerador escreve os mesmos dados que o mestre edita, então tudo o que sai
 * dele pode ser mudado. As medidas são as do desenho (1000 × 1300).
 */
import { ehDeCima, type Visao } from './visao'
import { apagarMata, MAX_ARVORES_DA_MATA } from './floresta'
import { normalizarMapa, vistaDaMesa, type Mapa } from './mapa'
import { distancia, distanciaAoTraco, pelosQuadrados, simplificar, type Ponto } from './regiao'

import { ALTURAS, LARGURAS, TAMANHO_DE_SEMPRE, esticar, prender, recortar, type LadoX, type LadoY, type Quadrados } from './tamanho'

export const LARGURA_DA_CIDADE = 1000
export const ALTURA_DA_CIDADE = 1300
/** As medidas desta cidade: sem os campos, o tamanho de sempre. */
export interface Medidas {
  largura?: number
  altura?: number
}
export const larguraDa = (c: Medidas) => c.largura ?? LARGURA_DA_CIDADE
export const alturaDa = (c: Medidas) => c.altura ?? ALTURA_DA_CIDADE

export const TIPOS_DE_PECA = [
  { tipo: 'casa', nome: 'Casa' },
  { tipo: 'mansao', nome: 'Mansão' },
  { tipo: 'taverna', nome: 'Taverna' },
  { tipo: 'loja', nome: 'Loja' },
  { tipo: 'ferraria', nome: 'Ferraria' },
  { tipo: 'templo', nome: 'Templo' },
  { tipo: 'moinho', nome: 'Moinho' },
  { tipo: 'torre', nome: 'Torre' },
  { tipo: 'banca', nome: 'Banca' },
  { tipo: 'poco', nome: 'Poço' },
  { tipo: 'arvore', nome: 'Árvore' },
  { tipo: 'horta', nome: 'Horta' },
  { tipo: 'praca', nome: 'Praça' },
  { tipo: 'poste', nome: 'Poste de luz' },
] as const
export type TipoDePeca = (typeof TIPOS_DE_PECA)[number]['tipo']

/** Os tipos em que dá para escolher cor, formato e nome. */
export const CONSTRUCOES: readonly TipoDePeca[] = ['casa', 'mansao', 'taverna', 'loja', 'ferraria', 'templo', 'moinho', 'torre']

/** Cada tipo só tem os formatos que mudam mesmo o desenho dele. */
const COMUNS = [
  { tipo: 'simples', nome: 'Simples' },
  { tipo: 'puxado', nome: 'Com anexo' },
  { tipo: 'sobrado', nome: 'Sobrado' },
  { tipo: 'redonda', nome: 'Redonda' },
] as const
const DO_MOINHO = [
  { tipo: 'simples', nome: 'De vento' },
  { tipo: 'madeira', nome: 'De madeira' },
  { tipo: 'agua', nome: 'De água' },
] as const
/** O templo simples é a capela; novos modelos de templo entram aqui. */
const DO_TEMPLO = [{ tipo: 'simples', nome: 'Capela' }, ...COMUNS.slice(1)] as const
const DA_TORRE = [
  { tipo: 'simples', nome: 'Redonda' },
  { tipo: 'quadrada', nome: 'Quadrada' },
  { tipo: 'ameias', nome: 'Com ameias' },
  { tipo: 'vigia', nome: 'De vigia' },
] as const
/** `simples` mistura folhosas e pinheiros, cada árvore de um jeito. */
export const DA_ARVORE = [
  { tipo: 'simples', nome: 'Misturadas' },
  { tipo: 'carvalho', nome: 'Carvalho' },
  { tipo: 'pinheiro', nome: 'Pinheiro' },
  { tipo: 'outono', nome: 'Outono' },
  { tipo: 'florida', nome: 'Florida' },
  { tipo: 'palmeira', nome: 'Palmeira' },
  { tipo: 'seca', nome: 'Seca' },
] as const
export type ModeloDeArvore = (typeof DA_ARVORE)[number]['tipo']
/** Uma árvore da floresta: o pé e, se não for misturada, o modelo. */
export type ArvoreDaMata = Ponto & { m?: ModeloDeArvore }
/** O que cada banca vende. */
const DA_BANCA = [
  { tipo: 'simples', nome: 'Frutas' },
  { tipo: 'paes', nome: 'Pães' },
  { tipo: 'peixes', nome: 'Peixes' },
  { tipo: 'tecidos', nome: 'Tecidos' },
  { tipo: 'pocoes', nome: 'Poções' },
  { tipo: 'armas', nome: 'Armas' },
] as const
/** O que se planta na horta. */
const DA_HORTA = [
  { tipo: 'simples', nome: 'Variada' },
  { tipo: 'trigo', nome: 'Trigo' },
  { tipo: 'aboboras', nome: 'Abóboras' },
  { tipo: 'repolhos', nome: 'Repolhos' },
  { tipo: 'ervas', nome: 'Ervas' },
] as const
export type Formato = (typeof COMUNS | typeof DO_MOINHO | typeof DA_TORRE | typeof DA_BANCA | typeof DA_ARVORE | typeof DA_HORTA)[number]['tipo']
export function formatosDe(tipo: TipoDePeca): readonly { tipo: Formato; nome: string }[] {
  if (tipo === 'banca') return DA_BANCA
  if (tipo === 'arvore') return DA_ARVORE
  if (tipo === 'horta') return DA_HORTA
  if (!CONSTRUCOES.includes(tipo)) return []
  return tipo === 'moinho' ? DO_MOINHO : tipo === 'torre' ? DA_TORRE : tipo === 'templo' ? DO_TEMPLO : COMUNS
}

export const TAMANHOS = [
  { tipo: 'p', nome: 'Pequena', vezes: 0.78 },
  { tipo: 'm', nome: 'Média', vezes: 1 },
  { tipo: 'g', nome: 'Grande', vezes: 1.32 },
] as const
export type Tamanho = (typeof TAMANHOS)[number]['tipo']

export const TELHADOS = [
  { cor: '#b4503a', nome: 'Vermelho' },
  { cor: '#a8643a', nome: 'Terracota' },
  { cor: '#c59a48', nome: 'Palha' },
  { cor: '#66707c', nome: 'Ardósia' },
  { cor: '#46688a', nome: 'Azul' },
  { cor: '#6f7f4a', nome: 'Verde' },
  { cor: '#7a5a86', nome: 'Roxo' },
  { cor: '#5a4232', nome: 'Madeira escura' },
  // As novas entram sempre no fim: a cidade salva guarda a posição.
  { cor: '#7c2e2a', nome: 'Vinho' },
  { cor: '#c96b2c', nome: 'Laranja' },
  { cor: '#d9b13b', nome: 'Ouro' },
  { cor: '#3f6b45', nome: 'Musgo' },
  { cor: '#2f7a78', nome: 'Turquesa' },
  { cor: '#2f3f6b', nome: 'Azul noite' },
  { cor: '#a85a78', nome: 'Ameixa' },
  { cor: '#33353a', nome: 'Carvão' },
  { cor: '#d8d2c4', nome: 'Branco' },
] as const
export const PAREDES = [
  { cor: '#efdcb4', nome: 'Creme' },
  { cor: '#f3ead2', nome: 'Cal' },
  { cor: '#e2a98a', nome: 'Rosada' },
  { cor: '#cdd0b8', nome: 'Esverdeada' },
  { cor: '#c9a06a', nome: 'Madeira' },
  { cor: '#a39c8e', nome: 'Pedra' },
  { cor: '#c2654a', nome: 'Tijolo' },
  { cor: '#e3c46a', nome: 'Amarela' },
  { cor: '#9db7c9', nome: 'Azul claro' },
  { cor: '#8fa876', nome: 'Verde' },
  { cor: '#c4a3bd', nome: 'Lilás' },
  { cor: '#7d5a3c', nome: 'Madeira escura' },
  { cor: '#6c6a66', nome: 'Pedra escura' },
  { cor: '#46444a', nome: 'Carvão' },
] as const
/** A posição de "Pedra": a parede com as fiadas desenhadas. */
export const PAREDE_DE_PEDRA = 5

/** A cor de uma peça: uma da lista (pela posição) ou a que a pessoa montou ("#rrggbb"). */
export type CorDaPeca = number | `#${string}`
export const hexDaPeca = (lista: readonly { cor: string }[], v: CorDaPeca | undefined) =>
  v === undefined ? undefined : typeof v === 'string' ? v : lista[v]?.cor

export const VISOES = [
  { tipo: 'mao', nome: 'À mão' },
  { tipo: 'pintado', nome: 'Normal' },
  { tipo: 'escuro', nome: 'Realista' },
] as const
export type VisaoDaCidade = (typeof VISOES)[number]['tipo']
/** De onde se olha, em qualquer um dos visuais (`deCima` na cidade). */
export const VISTAS = [
  { tipo: 'frente', nome: 'Com fachada' },
  { tipo: 'cima', nome: 'De cima' },
] as const
/** Como as peças são desenhadas, juntando o visual e a vista. O realista usa o desenho do normal. */
export function anguloDa(c: { visao: VisaoDaCidade; deCima?: boolean }): Visao {
  if (c.visao === 'mao') return c.deCima ? 'mao-cima' : 'mao'
  return c.deCima ? 'cima' : 'pintado'
}

export const TAMANHOS_DE_CIDADE = [
  { tipo: 'aldeia', nome: 'Aldeia' },
  { tipo: 'vila', nome: 'Vila' },
  { tipo: 'cidade', nome: 'Cidade' },
] as const
export type TamanhoDeCidade = (typeof TAMANHOS_DE_CIDADE)[number]['tipo']

export interface Peca extends Ponto {
  tipo: TipoDePeca
  /** Em graus. */
  giro: number
  formato: Formato
  tamanho: Tamanho
  /** Sem eles a cor sai do sorteio. */
  telhado?: CorDaPeca
  parede?: CorDaPeca
  nome: string
  /** O nome fica guardado, mas não vai escrito no mapa. */
  semNome?: boolean
  descricao?: string
  /** Só o poste: luz desligada, de dia e de noite. Sem isto, fica acesa. */
  apagado?: boolean
  /** O sorteio do desenho: cada uma única. */
  semente: number
  /** Os jogadores só recebem o nome e a descrição do que foi revelado. */
  revelado?: boolean
  /** O mapa de combate do interior (a linha em `mapas`). Sem ele, a construção não tem interior. */
  interior?: string
  /** Sem o teto, o interior aparece no mapa da cidade. */
  semTeto?: boolean
}
/** Ponto de um traço. A grossura vai em cada ponto, para o pedaço cortado continuar igual; sem ela, é a média. */
export type PontoDoTraco = Ponto & { l?: number }
export type Traco = 'ruas' | 'rios' | 'muralhas'

export const GROSSURAS = {
  ruas: [
    { nome: 'Fina', largura: 22 },
    { nome: 'Média', largura: 35 },
    { nome: 'Larga', largura: 52 },
  ],
  rios: [
    { nome: 'Fino', largura: 44 },
    { nome: 'Médio', largura: 70 },
    { nome: 'Largo', largura: 108 },
  ],
} as const
const PADRAO = { ruas: 35, rios: 70, muralhas: 12 }
export const larguraDoTraco = (qual: Traco, l: PontoDoTraco[]) => l[0]?.l ?? PADRAO[qual]

/** `casa`: o portão coberto, com telhado; sem ela, o de torres. */
export type PortaoGuardado = Ponto & { casa?: true }

/** De que lado do mapa fica o mar. */
export const LADOS_DO_MAR = [
  { tipo: 'cima', nome: 'Em cima' },
  { tipo: 'baixo', nome: 'Embaixo' },
  { tipo: 'esquerda', nome: 'Esquerda' },
  { tipo: 'direita', nome: 'Direita' },
] as const
export type LadoDoMar = (typeof LADOS_DO_MAR)[number]['tipo']
const lerLado = (v: unknown) => LADOS_DO_MAR.find((l) => l.tipo === v)?.tipo

/** Até onde o mar entra no mapa, numa posição ao longo da costa: enseadas e pontas sempre iguais. */
const fundoDoMar = (t: number) => 215 + 34 * Math.sin(t / 137 + 1.3) + 17 * Math.sin(t / 53) + 6 * Math.sin(t / 19 + 2)

/** Se o ponto está no mar; a folga alarga o mar terra adentro (negativa: só mais para dentro da água). */
export function noMar(c: { mar?: LadoDoMar } & Medidas, p: Ponto, folga = 0): boolean {
  if (!c.mar) return false
  const deitado = c.mar === 'cima' || c.mar === 'baixo'
  const daBorda = c.mar === 'cima' ? p.y : c.mar === 'baixo' ? alturaDa(c) - p.y : c.mar === 'esquerda' ? p.x : larguraDa(c) - p.x
  return daBorda < fundoDoMar(deitado ? p.x : p.y) + folga
}

/** A linha da costa, de uma ponta à outra; `adentro` a leva para dentro do mar. */
export function costaDoMar(lado: LadoDoMar, adentro = 0, m: Medidas = {}): Ponto[] {
  const deitado = lado === 'cima' || lado === 'baixo'
  const comprido = deitado ? larguraDa(m) : alturaDa(m)
  const pontos: Ponto[] = []
  // Passa um pouco das bordas, para a margem não acabar à vista.
  for (let t = -20; t <= comprido + 20; t += 10) {
    const f = fundoDoMar(t) - adentro
    pontos.push(
      lado === 'cima'
        ? { x: t, y: f }
        : lado === 'baixo'
          ? { x: t, y: alturaDa(m) - f }
          : lado === 'esquerda'
            ? { x: f, y: t }
            : { x: larguraDa(m) - f, y: t },
    )
  }
  return pontos
}

export interface Cidade {
  /** Tamanho em unidades do desenho, quando não é o de sempre. */
  largura?: number
  altura?: number
  /** Só na cidade que os jogadores recebem: os interiores das casas sem teto. */
  interiores?: Record<string, Mapa>
  cidade: 1
  visao: VisaoDaCidade
  /** Ligada a um lugar de uma região: o rio que vem de lá esconde o que estiver no caminho. */
  ligada?: true
  /** Só na vista escura: olhar de cima em vez de frente. */
  deCima?: boolean
  ruas: PontoDoTraco[][]
  rios: PontoDoTraco[][]
  muralhas: Ponto[][]
  /** Cada um em cima de um pano de muralha. */
  portoes?: PortaoGuardado[]
  /** Torres que a pessoa pôs no muro e torres automáticas que ela tirou. */
  torresPostas?: Ponto[]
  torresTiradas?: Ponto[]
  pecas: Peca[]
  /** A floresta: o pé de cada árvore. Ver floresta.ts. */
  mata?: ArvoreDaMata[]
  /** Cidade costeira. O que ficar debaixo do mar não aparece, e volta se ele sair. */
  mar?: LadoDoMar
  /** O que o gerador usou, para o "Gerar de novo". */
  gerada?: { tamanho: TamanhoDeCidade; muralha: boolean; rio: boolean; mar?: LadoDoMar; quantas?: Partial<Quantidades> }
  /** Os jogadores podem ver este mapa. */
  jogadores?: boolean
  /** Como os nomes vão no mapa; sem o campo, escritos e arrumados. */
  nomes?: 'numeros' | 'zoom' | 'ocultos'
  /** Eles recebem todos os nomes, revelados ou não. */
  mapaTodo?: boolean
  /** Construção no quadriculado: o que se põe, move ou traça fica preso nos quadrados. Sem ele, é livre. */
  grade?: boolean
}

const MAX_PECAS = 400
const MAX_TRACOS = 60
const MAX_PONTOS = 80

const lerTorres = (campo: 'torresPostas' | 'torresTiradas', t: unknown, aqui: (p: unknown) => boolean) => {
  const boas = (Array.isArray(t) ? t : []).filter(aqui).slice(0, MAX_PECAS)
  return boas.length ? { [campo]: boas.map(({ x, y }: Ponto) => ({ x, y })) } : {}
}

export const cidadeVazia = (visao: VisaoDaCidade): Cidade => ({ cidade: 1, visao, ruas: [], rios: [], muralhas: [], pecas: [] })
export const ehCidade = (dados: unknown): boolean => !!dados && (dados as { cidade?: unknown }).cidade === 1

const RAIOS: Record<TipoDePeca, number> = {
  casa: 34,
  mansao: 50,
  taverna: 48,
  loja: 34,
  ferraria: 36,
  templo: 62,
  moinho: 40,
  torre: 28,
  banca: 20,
  poco: 18,
  arvore: 20,
  horta: 34,
  praca: 110,
  poste: 10,
}
/**
 * A escala de cada desenho no mapa, para as peças combinarem entre si: as construções encolhem para as ruas
 * aparecerem; o poço é bem menor que uma casa; a árvore tem quase a altura dela.
 */
// O poste na mesma escala das construções: assim fica da altura do primeiro andar.
const PORTES: Partial<Record<TipoDePeca, number>> = { poste: 0.7, banca: 0.75, poco: 0.6, horta: 0.85, arvore: 1.2 }
export const porteDaPeca = (tipo: TipoDePeca) => PORTES[tipo] ?? (CONSTRUCOES.includes(tipo) ? 0.7 : 1)
/** Poste não cresce como casa: de um tamanho para o outro muda pouco. */
const VEZES_DO_POSTE: Record<Tamanho, number> = { p: 0.9, m: 1, g: 1.12 }
export const vezesDa = (p: Pick<Peca, 'tipo' | 'tamanho'>) =>
  p.tipo === 'poste' ? VEZES_DO_POSTE[p.tamanho] : TAMANHOS.find((t) => t.tipo === p.tamanho)!.vezes
export const raioDaPeca = (p: Pick<Peca, 'tipo' | 'tamanho'>) => RAIOS[p.tipo] * porteDaPeca(p.tipo) * vezesDa(p)

const dentro = (p: unknown, m: Medidas): p is Ponto => {
  const q = p as Ponto
  return !!q && Number.isFinite(q.x) && Number.isFinite(q.y) && q.x >= 0 && q.y >= 0 && q.x <= larguraDa(m) && q.y <= alturaDa(m)
}
const lerCor = (v: unknown, n: number): CorDaPeca | undefined =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v)
    ? (v as `#${string}`)
    : Number.isInteger(v) && (v as number) >= 0 && (v as number) < n
      ? (v as number)
      : undefined

function lerPeca(x: Partial<Peca>): Peca {
  const telhado = lerCor(x.telhado, TELHADOS.length)
  const parede = lerCor(x.parede, PAREDES.length)
  const descricao = typeof x.descricao === 'string' && x.descricao ? x.descricao.slice(0, 300) : undefined
  return {
    x: Math.round(x.x!),
    y: Math.round(x.y!),
    tipo: x.tipo!,
    giro: Number.isFinite(x.giro) ? Math.round(x.giro!) % 360 : 0,
    formato: formatosDe(x.tipo!).find((f) => f.tipo === x.formato)?.tipo ?? 'simples',
    tamanho: TAMANHOS.find((t) => t.tipo === x.tamanho)?.tipo ?? 'm',
    ...(telhado !== undefined && { telhado }),
    ...(parede !== undefined && { parede }),
    nome: typeof x.nome === 'string' ? x.nome.slice(0, 40) : '',
    ...(x.semNome === true && { semNome: true }),
    ...(descricao && { descricao }),
    ...(x.revelado === true && { revelado: true }),
    ...(typeof x.interior === 'string' && CONSTRUCOES.includes(x.tipo!) && { interior: x.interior.slice(0, 40) }),
    ...(x.semTeto === true && { semTeto: true }),
    ...(x.apagado === true && x.tipo === 'poste' && { apagado: true }),
    semente: Number.isFinite(x.semente) ? Math.abs(Math.round(x.semente!)) % 1000000 : 1,
  }
}

export function normalizarCidade(dados: unknown): Cidade {
  const d = (dados ?? {}) as Partial<Cidade>
  const largura = prender((d.largura ?? NaN) / QUADRADO, LARGURAS, TAMANHO_DE_SEMPRE.l) * QUADRADO
  const altura = prender((d.altura ?? NaN) / QUADRADO, ALTURAS, TAMANHO_DE_SEMPRE.a) * QUADRADO
  const m = { ...(largura !== LARGURA_DA_CIDADE && { largura }), ...(altura !== ALTURA_DA_CIDADE && { altura }) }
  const aqui = (p: unknown) => dentro(p, m)
  const tracos = (t: unknown): PontoDoTraco[][] =>
    (Array.isArray(t) ? t : [])
      .filter((l): l is PontoDoTraco[] => Array.isArray(l))
      .map((l) => l.filter(aqui).slice(0, MAX_PONTOS))
      .filter((l) => l.length > 1)
      .slice(0, MAX_TRACOS)
  const g = d.gerada
  return {
    ...m,
    cidade: 1,
    visao: VISOES.find((v) => v.tipo === d.visao)?.tipo ?? 'pintado',
    ...((d.deCima === true || (d.visao as string) === 'cima') && { deCima: true }),
    ...(d.ligada === true && { ligada: true as const }),
    ruas: tracos(d.ruas),
    rios: tracos(d.rios),
    muralhas: tracos(d.muralhas),
    ...(Array.isArray(d.portoes) && d.portoes.some(aqui) && { portoes: d.portoes.filter(aqui).slice(0, MAX_TRACOS) }),
    ...lerTorres('torresPostas', d.torresPostas, aqui),
    ...lerTorres('torresTiradas', d.torresTiradas, aqui),
    pecas: (Array.isArray(d.pecas) ? d.pecas : [])
      .filter((p) => aqui(p) && TIPOS_DE_PECA.some((t) => t.tipo === p.tipo))
      .slice(0, MAX_PECAS)
      .map(lerPeca)
      .map((p) => (d.grade === true ? tirarDaQuina(p, m) : p)),
    ...(lerLado(d.mar) && { mar: lerLado(d.mar) }),
    ...(Array.isArray(d.mata) &&
      d.mata.some(aqui) && {
        mata: d.mata
          .filter(aqui)
          .slice(0, MAX_ARVORES_DA_MATA)
          .map((a: ArvoreDaMata) => {
            const m = DA_ARVORE.find((t) => t.tipo === a.m && t.tipo !== 'simples')?.tipo
            return { x: Math.round(a.x), y: Math.round(a.y), ...(m && { m }) }
          }),
      }),
    ...(g &&
      TAMANHOS_DE_CIDADE.some((t) => t.tipo === g.tamanho) && {
        gerada: {
          tamanho: g.tamanho,
          muralha: !!g.muralha,
          rio: !!g.rio,
          ...(lerLado(g.mar) && { mar: lerLado(g.mar) }),
          ...(lerQuantidades(g.quantas) && { quantas: lerQuantidades(g.quantas) }),
        },
      }),
    ...(d.jogadores === true && { jogadores: true }),
    ...(d.interiores && {
      interiores: Object.fromEntries(Object.entries(d.interiores).map(([id, m]) => [id, normalizarMapa(m)])),
    }),
    ...(d.mapaTodo === true && { mapaTodo: true }),
    ...((d.nomes === 'numeros' || d.nomes === 'zoom' || d.nomes === 'ocultos') && { nomes: d.nomes }),
    ...(d.grade === true && { grade: true }),
  }
}

/**
 * O que sai do aparelho do mestre para os jogadores: a cidade desenhada inteira, mas nome e descrição só do
 * que foi revelado (ou de tudo, com o mapa todo). O nome que não foi revelado não sai daqui.
 */
export function vistaDosJogadoresDaCidade(c: Cidade, interiores: Record<string, Mapa> = {}): Cidade {
  const { visao, deCima, ruas, rios, muralhas, portoes, torresPostas, torresTiradas, pecas, mata, mar, mapaTodo, nomes } = c
  return {
    ...(c.largura && { largura: c.largura }),
    ...(c.altura && { altura: c.altura }),
    cidade: 1,
    visao,
    ...(deCima && { deCima }),
    ruas,
    rios,
    muralhas,
    ...(portoes && { portoes }),
    ...(mata && { mata }),
    ...(torresPostas && { torresPostas }),
    ...(torresTiradas && { torresTiradas }),
    ...(mar && { mar }),
    ...(nomes && { nomes }),
    // Do interior, só o das casas sem teto, e sem o que é segredo (armadilha, porta secreta).
    ...(pecas.some((p) => p.semTeto && interiores[p.interior!]) && {
      interiores: Object.fromEntries(
        pecas
          .filter((p) => p.semTeto && interiores[p.interior!])
          .map((p) => {
            const v = vistaDaMesa(interiores[p.interior!]!, null)
            return [p.interior!, { ...v, objetos: v.objetos.filter((o) => o.tipo !== 'armadilha') }]
          }),
      ),
    }),
    pecas: pecas.map(({ nome, semNome, descricao, revelado, interior, semTeto, ...p }) => {
      const dentro = semTeto && interior && interiores[interior] ? { interior, semTeto } : {}
      return mapaTodo || revelado ? { ...p, ...dentro, nome: semNome ? '' : nome, ...(descricao && { descricao }) } : { ...p, ...dentro, nome: '' }
    }),
  }
}

// ---- quadriculado ----
/** Meia largura, meia fundura e altura das paredes de cada construção, em unidades do desenho. */
export const PLANTAS: Partial<Record<TipoDePeca, [number, number, number]>> = {
  casa: [31, 22, 40],
  mansao: [50, 30, 55],
  taverna: [50, 29, 54],
  loja: [29, 29, 40],
  ferraria: [35, 25, 30],
  templo: [48, 48, 46],
  moinho: [27, 27, 66],
  torre: [27, 27, 80],
}

/** Meia largura e meia fundura do chão que a construção ocupa no mapa, já na escala e no giro dela. */
export function baseDaPeca(p: Pick<Peca, 'tipo' | 'tamanho'> & { giro?: number }): [number, number] | null {
  const medidas = PLANTAS[p.tipo]
  if (!medidas) return null
  const k = porteDaPeca(p.tipo) * vezesDa(p)
  const [l, d] = [medidas[0] * k, medidas[1] * k]
  return Math.abs(Math.sin(((p.giro ?? 0) * Math.PI) / 180)) > 0.7 ? [d, l] : [l, d]
}

/** O poste é fino: no quadriculado anda de meio em meio quadrado, para ficar perto de outro e rente às casas. */
export const PASSO_DO_POSTE = 25

/** O lado de um quadrado: o mapa tem 20 × 26. */
export const QUADRADO = 50

/** Quantos quadrados de lado a peça ocupa. A árvore é sempre um: a copa da grande passa um pouco da borda. */
export const quadradosDaPeca = (p: Pick<Peca, 'tipo' | 'tamanho'>) =>
  p.tipo === 'arvore' ? 1 : Math.max(1, Math.ceil((2 * raioDaPeca(p) - 8) / QUADRADO))

/** A árvore grande guardada na quina, de quando ocupava quatro quadrados, vai para o meio de um deles. */
const tirarDaQuina = (p: Peca, m: Medidas): Peca =>
  p.tipo === 'arvore' && p.tamanho === 'g' && p.x % QUADRADO === 0 && p.y % QUADRADO === 0 ? { ...p, ...encaixar(p, p, m) } : p

/** Onde fica o centro de uma peça presa: no meio do quadrado, ou na quina quando ocupa um número par deles. */
export function encaixar(p: Ponto, peca: Pick<Peca, 'tipo' | 'tamanho'>, m: Medidas = {}): Ponto {
  if (peca.tipo === 'poste') {
    const perto = (v: number, fim: number) => Math.max(0, Math.min(fim, Math.round(v / PASSO_DO_POSTE) * PASSO_DO_POSTE))
    return { x: perto(p.x, larguraDa(m)), y: perto(p.y, alturaDa(m)) }
  }
  const n = quadradosDaPeca(peca)
  const eixo = (v: number, fim: number) => {
    const canto = Math.max(0, Math.min(fim / QUADRADO - n, Math.round(v / QUADRADO - n / 2)))
    return (canto + n / 2) * QUADRADO
  }
  return { x: eixo(p.x, larguraDa(m)), y: eixo(p.y, alturaDa(m)) }
}

/** Se uma peça está no lugar da outra. A praça é chão: se constrói em cima. */
function disputam(q: Peca, nova: Peca): boolean {
  if ((q.tipo === 'praca') !== (nova.tipo === 'praca')) return false
  const [dx, dy] = [Math.abs(q.x - nova.x), Math.abs(q.y - nova.y)]
  if (q.tipo === 'poste' || nova.tipo === 'poste') {
    const outra = q.tipo === 'poste' ? nova : q
    if (outra.tipo === 'poste') return Math.hypot(dx, dy) < 20
    // Vale o chão que a outra ocupa, e não os quadrados inteiros: o poste encosta na parede.
    const [l, d] = baseDaPeca(outra) ?? [raioDaPeca(outra), raioDaPeca(outra)]
    return dx < l + 3 && dy < d + 3
  }
  // A folga deixa construir rente a uma peça posta no modo livre, um pouco fora do quadrado.
  const juntas = ((quadradosDaPeca(q) + quadradosDaPeca(nova)) * QUADRADO) / 2 - 8
  return dx < juntas && dy < juntas
}

/** Se outra peça já ocupa o lugar desta. */
export const ocupado = (c: Cidade, nova: Peca, fora?: Peca): boolean => c.pecas.some((q) => q !== fora && disputam(q, nova))

/**
 * Se a peça, saindo de onde está, passa a disputar lugar com outra. Quem já estava junto (cidade sorteada, peça posta
 * no modo livre) não prende: senão nem um passo curto seria aceito.
 */
export const ocupadoAoMover = (c: Cidade, nova: Peca, antes: Peca): boolean =>
  c.pecas.some((q) => q !== antes && disputam(q, nova) && !disputam(q, antes))

/** O traço do dedo virado em quadrados do mapa de cidade. */
export const tracoNaGrade = (caminho: Ponto[], m: Medidas = {}): Ponto[] => pelosQuadrados(caminho, QUADRADO, larguraDa(m), alturaDa(m))

// ---- pontes ----
/**
 * Os trechos de uma rua (já curvada, com os pontos juntos) que precisam de ponte: onde o meio dela está na água,
 * e um pouco de cada margem. Debaixo da praça não há água à mostra, então não há ponte.
 */
export function trechosSobreAgua(
  rua: Ponto[],
  rios: Ponto[][],
  pracas: Pick<Peca, 'tipo' | 'tamanho' | 'x' | 'y'>[],
  mar?: LadoDoMar,
  m: Medidas = {},
): Ponto[][] {
  const coberto = (p: Ponto) => pracas.some((q) => ((p.x - q.x) / raioDaPeca(q)) ** 2 + ((p.y - q.y) / (raioDaPeca(q) * 0.8)) ** 2 <= 1)
  // As folgas são as do rio médio: acompanham a grossura de cada um.
  // No mar a ponte vira trapiche, e começa na beira.
  const aAgua = (p: Ponto, folga: number) =>
    !coberto(p) && (noMar({ ...m, mar }, p, folga - 36) || rios.some((r) => distanciaAoTraco(p, r) < (folga * larguraDoTraco('rios', r)) / 70))
  const trechos: [number, number][] = []
  for (let i = 0; i < rua.length; i++) {
    if (!aAgua(rua[i]!, 36)) continue
    let [de, ate] = [i, i]
    while (de > 0 && aAgua(rua[de - 1]!, 50)) de--
    while (ate < rua.length - 1 && aAgua(rua[ate + 1]!, 50)) ate++
    const antes = trechos[trechos.length - 1]
    if (antes && de <= antes[1]) antes[1] = Math.max(antes[1], ate)
    else trechos.push([de, ate])
    i = ate
  }
  return trechos.filter(([de, ate]) => ate > de).map(([de, ate]) => rua.slice(de, ate + 1))
}

// ---- edição ----
export function porPeca(c: Cidade, nova: Ponto & { tipo: TipoDePeca } & Partial<Peca>): Cidade {
  if (c.pecas.length >= MAX_PECAS || !dentro(nova, c)) return c
  const onde = c.grade ? encaixar(nova, { tipo: nova.tipo, tamanho: nova.tamanho ?? 'm' }, c) : nova
  const semente = nova.semente ?? (Math.round(onde.x) * 7919 + Math.round(onde.y) * 1291 + c.pecas.length * 53) % 1000000
  const peca = lerPeca({ ...nova, ...onde, semente })
  if (sobreAMuralha(c, peca) || dentroDoMar(c, peca) || sobreConstrucao(c, peca) || (c.grade && ocupado(c, peca))) return c
  return { ...c, pecas: [...c.pecas, peca] }
}

/** O chão de uma construção, virada ou não: virada de lado, cobre também a largura no lugar da fundura. */
export function plantaDaPeca(p: Pick<Peca, 'tipo' | 'tamanho' | 'x' | 'y'> & Partial<Pick<Peca, 'formato' | 'giro'>>): Chao {
  const r = chaoDaPeca(p)
  if (!((p.giro ?? 0) % 180)) return r
  const [x, y, l, a] = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, (r.x1 - r.x0) / 2, (r.y1 - r.y0) / 2]
  return { x0: x - Math.max(l, a), x1: x + Math.max(l, a), y0: y - Math.max(l, a), y1: y + Math.max(l, a) }
}

/**
 * Se a árvore ficaria por cima desta construção: pé dentro da planta, ou logo à frente, com a copa tapando.
 * Atrás dela pode: a construção passa na frente.
 */
export function cobreAConstrucao(planta: Chao, a: Ponto & { tamanho?: Tamanho }): boolean {
  const v = TAMANHOS.find((t) => t.tipo === (a.tamanho ?? 'm'))!.vezes
  return a.y >= planta.y0 - 4 && cruzam({ x0: a.x - 10 * v, x1: a.x + 10 * v, y0: a.y - 30 * v, y1: a.y + 4 * v }, planta)
}

export const sobreConstrucao = (c: Pick<Cidade, 'pecas'>, p: Pick<Peca, 'tipo' | 'tamanho' | 'x' | 'y'>) =>
  p.tipo === 'arvore' && c.pecas.some((q) => CONSTRUCOES.includes(q.tipo) && cobreAConstrucao(plantaDaPeca(q), p))

/** O próximo ângulo, em graus, que é múltiplo do passo: assim a frente (0) sempre volta, venha de onde vier. */
export function girarPeca(giro: number, sentido: 1 | -1, passo: number): number {
  const proximo = sentido > 0 ? (Math.floor(giro / passo) + 1) * passo : (Math.ceil(giro / passo) - 1) * passo
  return ((proximo % 360) + 360) % 360
}

/** Se a peça ficaria em cima de uma muralha: construção pelo pé, árvore também pela copa. */
export function sobreAMuralha(c: Cidade, p: Peca): boolean {
  return naMuralha(c, p) || (CONSTRUCOES.includes(p.tipo) && (naMuralhaMaisPerto(c.muralhas, p)?.d ?? Infinity) < raioDaPeca(p) * 0.8 + 6)
}

/** Se o pé da peça fica na água do mar. */
export const dentroDoMar = (c: Pick<Cidade, 'mar' | 'largura' | 'altura'>, p: Pick<Peca, 'tipo' | 'tamanho' | 'x' | 'y'>) =>
  noMar(c, p, raioDaPeca(p) * 0.6)

/** As construções que ganham número no modo "Números", na ordem da lista: de cima para baixo. */
export const numeradasDa = (c: Cidade): Peca[] =>
  c.pecas.filter((p) => CONSTRUCOES.includes(p.tipo) && p.nome && !p.semNome && !escondida(c, p)).sort((a, b) => a.y - b.y || a.x - b.x)

/** O que continua guardado mas não é desenhado nem tocado. */
export const escondida = (c: Pick<Cidade, 'muralhas' | 'mar' | 'rios' | 'ligada'>, p: Pick<Peca, 'tipo' | 'tamanho' | 'x' | 'y'>) =>
  naMuralha(c, p) ||
  dentroDoMar(c, p) ||
  (!!c.ligada && p.tipo !== 'praca' && c.rios.some((l) => distanciaAoTraco(p, l) < larguraDoTraco('rios', l) / 2 + 10))

/**
 * A árvore que atravessaria a muralha, no pé ou pela copa: não é desenhada nem tocada. Continua guardada e volta
 * se a muralha sair.
 */
export function naMuralha(c: Pick<Cidade, 'muralhas'>, p: Pick<Peca, 'tipo' | 'tamanho' | 'x' | 'y'>): boolean {
  if (p.tipo !== 'arvore') return false
  const raio = raioDaPeca(p)
  // Do pé até o alto da copa.
  return [0, 1, 1.8].some((k) => c.muralhas.some((l) => distanciaAoTraco({ x: p.x, y: p.y - raio * k }, l) < raio + 9))
}

/** A peça tocada: a de baixo da tela (a da frente) ganha. A praça só se não houver outra. */
export function pecaEm(c: Cidade, p: Ponto, rente = false): Peca | null {
  // O desenho sobe a partir do pé: tocar no telhado também pega a construção.
  const tocadas = c.pecas.filter((q) => {
    if (escondida(c, q)) return false
    const r = raioDaPeca(q)
    // Pondo um poste, só conta o que está mesmo no lugar: o pé da construção, e não o telhado ou a folga do dedo.
    if (rente) {
      const base = CONSTRUCOES.includes(q.tipo) ? baseDaPeca(q) : null
      if (base) return Math.abs(q.x - p.x) <= base[0] && Math.abs(q.y - p.y) <= base[1]
      return Math.hypot(q.x - p.x, q.y - p.y) <= (q.tipo === 'poste' ? 9 : r)
    }
    const acima = CONSTRUCOES.includes(q.tipo) ? r * 0.4 : 0
    return Math.hypot(q.x - p.x, q.y - acima - p.y) <= Math.max(26, r + acima)
  })
  const perto = tocadas.filter((q) => q.tipo !== 'praca').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
  return perto[0] ?? tocadas[0] ?? null
}

const comprimentoDe = (l: Ponto[]) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - l[i]!.x, p.y - l[i]!.y), 0)

/** O trecho repetido mais curto que conta: menos que isso é só o encontro de duas ruas. */
const REPETIDO = 30

/**
 * O que a rua nova tem de novo: sai o que correria por cima de outra (ou dela mesma, numa volta). Cruzar continua
 * valendo, porque só conta o que vai no mesmo rumo. Cada pedaço que sobra termina em cima da rua em que encosta.
 */
function semRepetir(nova: PontoDoTraco[], ruas: PontoDoTraco[][]): PontoDoTraco[][] {
  const largura = larguraDoTraco('ruas', nova)
  const feitos = ruas.flatMap((l) => l.slice(1).map((b, i) => ({ a: l[i]!, b, largura: larguraDoTraco('ruas', l), s: -Infinity })))
  // A rua nova, ponto a ponto, com a distância andada até ali.
  const passos: { x: number; y: number; s: number; sobre?: Ponto }[] = []
  let andado = 0
  for (let i = 1; i < nova.length; i++) {
    const [a, b] = [nova[i - 1]!, nova[i]!]
    const n = Math.hypot(b.x - a.x, b.y - a.y)
    if (!n) continue
    const [dx, dy] = [(b.x - a.x) / n, (b.y - a.y) / n]
    const quantos = Math.ceil(n / 4)
    for (let k = passos.length ? 1 : 0; k <= quantos; k++) {
      const p = { x: a.x + (dx * n * k) / quantos, y: a.y + (dy * n * k) / quantos, s: andado + (n * k) / quantos }
      let sobre: Ponto | undefined
      let menor = Infinity
      for (const t of feitos) {
        // Dela mesma, só o que ficou bem para trás.
        if (t.s > p.s - 2 * largura) continue
        const [vx, vy] = [t.b.x - t.a.x, t.b.y - t.a.y]
        const m = Math.hypot(vx, vy)
        if (!m || Math.abs(vx * dx + vy * dy) / m < 0.82) continue
        const u = Math.max(0, Math.min(1, ((p.x - t.a.x) * vx + (p.y - t.a.y) * vy) / (m * m)))
        const q = { x: t.a.x + vx * u, y: t.a.y + vy * u }
        const d = Math.hypot(p.x - q.x, p.y - q.y)
        if (d < menor && d <= Math.max(12, (largura + t.largura) / 4)) [sobre, menor] = [q, d]
      }
      passos.push({ ...p, ...(sobre && { sobre }) })
    }
    feitos.push({ a, b, largura, s: (andado += n) })
  }
  const repetidos: [number, number][] = []
  for (let i = 0; i < passos.length; i++) {
    if (!passos[i]!.sobre) continue
    let j = i
    while (passos[j + 1]?.sobre) j++
    if (passos[j]!.s - passos[i]!.s >= REPETIDO) repetidos.push([i, j])
    i = j
  }
  if (!repetidos.length) return [nova]
  const inicios = [0, ...repetidos.map(([, j]) => j)]
  const fins = [...repetidos.map(([i]) => i), passos.length - 1]
  return inicios.flatMap((de, k) => {
    const [a, b] = [passos[de]!, passos[fins[k]!]!]
    if (b.s - a.s < 12) return []
    let s = 0
    const meio = nova.filter((p, i) => {
      s += i ? Math.hypot(p.x - nova[i - 1]!.x, p.y - nova[i - 1]!.y) : 0
      return s > a.s + 1 && s < b.s - 1
    })
    const ponta = (p: (typeof passos)[number]) => {
      const q = p.sobre ?? p
      return { x: Math.round(q.x), y: Math.round(q.y), ...(nova[0]!.l && { l: nova[0]!.l }) }
    }
    const pedaco = [ponta(a), ...meio, ponta(b)]
    return comprimentoDe(pedaco) < REPETIDO ? [] : [pedaco]
  })
}

export function tracarNaCidade(c: Cidade, qual: Traco, caminho: Ponto[], largura?: number): Cidade {
  // No quadriculado os pontos ficam um por quadrado: afinar o traço faria a curva do desenho sair deles.
  const limpo = (
    c.grade
      ? tracoNaGrade(
          caminho.filter((p) => dentro(p, c)),
          c,
        )
      : simplificar(
          caminho.filter((p) => dentro(p, c)),
          8,
        )
  )
    .slice(0, MAX_PONTOS)
    .map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), ...(largura && largura !== PADRAO[qual] && { l: largura }) }))
  if (comprimentoDe(limpo) < 30) return c
  const pedacos = qual === 'ruas' ? semRepetir(limpo, c.ruas) : [limpo]
  if (!pedacos.length || c[qual].length + pedacos.length > MAX_TRACOS) return c
  return { ...c, [qual]: [...c[qual], ...pedacos] }
}

/** Muralha em retângulo, de um canto ao canto oposto: ganha uma torre em cada um dos quatro. */
export function retanguloDeMuralha(c: Cidade, a: Ponto, b: Ponto): Cidade {
  const preso = (p: Ponto) => {
    if (!c.grade) return { x: Math.round(p.x), y: Math.round(p.y) }
    const eixo = (v: number, fim: number) => (Math.max(0, Math.min(fim / QUADRADO - 1, Math.floor(v / QUADRADO))) + 0.5) * QUADRADO
    return { x: eixo(p.x, larguraDa(c)), y: eixo(p.y, alturaDa(c)) }
  }
  const [p, q] = [preso(a), preso(b)]
  if (Math.abs(p.x - q.x) < 60 || Math.abs(p.y - q.y) < 60 || c.muralhas.length >= MAX_TRACOS) return c
  const [x0, x1] = [Math.min(p.x, q.x), Math.max(p.x, q.x)]
  const [y0, y1] = [Math.min(p.y, q.y), Math.max(p.y, q.y)]
  const volta = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
    { x: x0, y: y0 },
  ]
  return { ...c, muralhas: [...c.muralhas, volta] }
}

/** O quanto a muralha precisa virar num ponto para ele ser um canto, em radianos (35 graus). */
const CANTO = 0.61
/** De quanto em quanto há uma torre num pano comprido sem cantos. */
const ENTRE_TORRES = 450

/** Onde ficam as torres: nas pontas, em todo canto e, nos panos compridos, a espaços iguais. */
export function torresDaMuralha(l: Ponto[]): Ponto[] {
  if (l.length < 2) return []
  const rumo = (a: Ponto, b: Ponto) => Math.atan2(b.y - a.y, b.x - a.x)
  const vira = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))
  const cantos = [0]
  for (let i = 1; i < l.length - 1; i++) if (vira(rumo(l[i - 1]!, l[i]!), rumo(l[i]!, l[i + 1]!)) >= CANTO) cantos.push(i)
  cantos.push(l.length - 1)
  const torres: Ponto[] = [l[0]!]
  for (let k = 1; k < cantos.length; k++) {
    const trecho = l.slice(cantos[k - 1], cantos[k]! + 1)
    const total = trecho.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - trecho[i]!.x, p.y - trecho[i]!.y), 0)
    const partes = Math.max(1, Math.round(total / ENTRE_TORRES))
    let andado = 0
    let proxima = 1
    for (let i = 1; i < trecho.length && proxima < partes; i++) {
      const [a, b] = [trecho[i - 1]!, trecho[i]!]
      const d = Math.hypot(b.x - a.x, b.y - a.y)
      while (proxima < partes && andado + d >= (total * proxima) / partes) {
        const t = ((total * proxima) / partes - andado) / d
        torres.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
        proxima++
      }
      andado += d
    }
    torres.push(trecho[trecho.length - 1]!)
  }
  // A muralha fechada começa e acaba no mesmo ponto: uma torre só.
  const fim = torres[torres.length - 1]!
  if (torres.length > 1 && Math.hypot(fim.x - torres[0]!.x, fim.y - torres[0]!.y) < 8) torres.pop()
  return torres
}

/** Menos que isso entre duas torres é uma colada na outra: um quadrado, ou pouco mais. */
const TORRES_COLADAS = 60
/** O quanto um toque pode errar o lugar guardado de uma torre. */
const MESMA_TORRE = 20

type ComTorres = Pick<Cidade, 'muralhas' | 'torresPostas' | 'torresTiradas'>

/**
 * As torres que a cidade tem: as automáticas, menos as tiradas, mais as postas. Entre automáticas coladas fica
 * a da ponta de fora, a mais longe do meio das muralhas.
 */
export function torresDa(c: ComTorres): Ponto[] {
  const pontos = c.muralhas.flat()
  const meio = (eixo: 'x' | 'y') => (Math.min(...pontos.map((p) => p[eixo])) + Math.max(...pontos.map((p) => p[eixo]))) / 2
  const [mx, my] = [meio('x'), meio('y')]
  const longe = (p: Ponto) => Math.hypot(p.x - mx, p.y - my)
  const perto = (lista: Ponto[], p: Ponto, raio: number) => lista.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < raio)
  const automaticas: Ponto[] = []
  for (const t of c.muralhas.flatMap(torresDaMuralha).sort((a, b) => longe(b) - longe(a)))
    if (!perto(automaticas, t, TORRES_COLADAS)) automaticas.push(t)
  const postas = c.torresPostas ?? []
  return [...automaticas.filter((t) => !perto(c.torresTiradas ?? [], t, MESMA_TORRE) && !perto(postas, t, MESMA_TORRE)), ...postas]
}

/** A torre sob o dedo. Ela sobe a partir do pé, então tocar no telhado também vale; a da frente ganha. */
export function torreEm(c: ComTorres & Pick<Cidade, 'visao' | 'deCima'>, p: Ponto): Ponto | null {
  const deCima = ehDeCima(anguloDa(c))
  const acima = deCima ? 30 : 80
  const abaixo = deCima ? 30 : 24
  return (
    torresDa(c)
      .filter((t) => Math.abs(p.x - t.x) <= 30 && p.y >= t.y - acima && p.y <= t.y + abaixo)
      .sort((a, b) => b.y - a.y)[0] ?? null
  )
}

function comTorres(c: Cidade, postas: Ponto[], tiradas: Ponto[]): Cidade {
  const nova = { ...c, torresPostas: postas, torresTiradas: tiradas }
  if (!postas.length) delete (nova as Partial<Cidade>).torresPostas
  if (!tiradas.length) delete (nova as Partial<Cidade>).torresTiradas
  return nova
}

function tirarTorre(c: Cidade, torre: Ponto): Cidade {
  const postas = c.torresPostas ?? []
  const sem = comTorres(
    c,
    postas.filter((q) => q !== torre),
    c.torresTiradas ?? [],
  )
  // Se sem a posta ainda há uma automática ali, ela também sai.
  if (!torresDa(sem).some((q) => Math.hypot(q.x - torre.x, q.y - torre.y) < MESMA_TORRE)) return sem
  return comTorres(sem, sem.torresPostas ?? [], [...(sem.torresTiradas ?? []), { x: torre.x, y: torre.y }].slice(-MAX_PECAS))
}

/** Põe uma torre no muro tocado; tocar numa torre tira. Longe da muralha, ou num portão, nada muda. */
export function porTorre(c: Cidade, p: Ponto): Cidade {
  const tocada = torreEm(c, p)
  if (tocada) return tirarTorre(c, tocada)
  const no = naMuralhaMaisPerto(c.muralhas, p)
  const postas = c.torresPostas ?? []
  if (!no || no.d > 30 || postas.length >= MAX_TRACOS || portoesDa(c).some((q) => Math.hypot(q.x - no.x, q.y - no.y) < q.vao + 20)) return c
  const nova = { x: Math.round(no.x), y: Math.round(no.y) }
  return comTorres(
    c,
    [...postas, nova],
    (c.torresTiradas ?? []).filter((q) => Math.hypot(q.x - nova.x, q.y - nova.y) >= MESMA_TORRE),
  )
}

/** O ponto da muralha mais perto de `p` e o rumo do pano ali. */
export function naMuralhaMaisPerto(muralhas: Ponto[][], p: Ponto): (Ponto & { dx: number; dy: number; d: number }) | null {
  let melhor: (Ponto & { dx: number; dy: number; d: number }) | null = null
  for (const l of muralhas)
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1]!, l[i]!]
      const n = Math.hypot(b.x - a.x, b.y - a.y)
      if (!n) continue
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (n * n)))
      const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      const d = Math.hypot(p.x - q.x, p.y - q.y)
      if (!melhor || d < melhor.d) melhor = { ...q, dx: (b.x - a.x) / n, dy: (b.y - a.y) / n, d }
    }
  return melhor
}

/** Metade do vão de um portão. */
export const VAO_DO_PORTAO = 34

/** Até onde o portão anda para se alinhar com uma rua. */
const PUXA_O_PORTAO = 55

export interface Portao extends Ponto {
  /** O rumo do pano ali. */
  dx: number
  dy: number
  /** Metade do vão: a rua larga pede um maior. */
  vao: number
  /** Sai do lugar guardado, e não de onde aparece: a cara das torres não muda quando a rua muda. */
  semente: number
  casa: boolean
}

/** Onde dois segmentos se cruzam. */
function cruzamento(a: Ponto, b: Ponto, c: Ponto, d: Ponto): Ponto | null {
  const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x)
  if (!den) return null
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den
  return t < 0 || t > 1 || u < 0 || u > 1 ? null : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

/**
 * Onde cada portão aparece. Havendo rua por perto, no ponto em que ela chega à muralha; no quadriculado sem rua,
 * no meio de um quadrado, por onde a rua passaria. Vale também para as muralhas já feitas: o que foi guardado
 * não muda.
 */
export function portoesDa(c: Pick<Cidade, 'portoes' | 'muralhas' | 'ruas' | 'grade'>): Portao[] {
  return (c.portoes ?? []).flatMap((p) => {
    const no = naMuralhaMaisPerto(c.muralhas, p)
    if (!no) return []
    const semente = (p.x * 31 + p.y) >>> 0
    const casa = p.casa === true
    let melhor: (Ponto & { dx: number; dy: number; largura: number; d: number }) | null = null
    const tentar = (q: Ponto, largura: number) => {
      const d = Math.hypot(q.x - no.x, q.y - no.y)
      const na = d <= PUXA_O_PORTAO && naMuralhaMaisPerto(c.muralhas, q)
      if (na && (!melhor || d < melhor.d)) melhor = { x: na.x, y: na.y, dx: na.dx, dy: na.dy, largura, d }
    }
    for (const rua of c.ruas) {
      const largura = larguraDoTraco('ruas', rua)
      for (let i = 1; i < rua.length; i++)
        for (const muro of c.muralhas)
          for (let k = 1; k < muro.length; k++) {
            const x = cruzamento(rua[i - 1]!, rua[i]!, muro[k - 1]!, muro[k]!)
            if (x) tentar(x, largura)
          }
      // A rua que para pouco antes da muralha também puxa o portão.
      for (const ponta of [rua[0]!, rua[rua.length - 1]!]) if ((naMuralhaMaisPerto(c.muralhas, ponta)?.d ?? 99) <= 40) tentar(ponta, largura)
    }
    const achado = melhor as (Ponto & { dx: number; dy: number; largura: number }) | null
    if (achado)
      return [{ x: achado.x, y: achado.y, dx: achado.dx, dy: achado.dy, vao: Math.max(VAO_DO_PORTAO, achado.largura / 2 + 16), semente, casa }]
    const meio = (v: number) => (Math.floor(v / QUADRADO) + 0.5) * QUADRADO
    const deitado = Math.abs(no.dx) >= Math.abs(no.dy)
    const na = c.grade ? naMuralhaMaisPerto(c.muralhas, deitado ? { x: meio(no.x), y: no.y } : { x: no.x, y: meio(no.y) }) : null
    const q = na ?? no
    return [{ x: q.x, y: q.y, dx: q.dx, dy: q.dy, vao: VAO_DO_PORTAO, semente, casa }]
  })
}

/** Põe um portão na muralha tocada; tocar num portão tira. Longe da muralha, nada muda. */
export function porPortao(c: Cidade, p: Ponto, casa = false): Cidade {
  const portoes = c.portoes ?? []
  // Vale o toque onde o portão aparece, que pode não ser onde foi guardado.
  const vistos = portoesDa(c)
  const i = vistos.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.vao)
  const tocado = i >= 0 ? portoes[i] : portoes.find((q) => Math.hypot(q.x - p.x, q.y - p.y) <= VAO_DO_PORTAO)
  if (tocado)
    return comPortoes(
      c,
      portoes.filter((q) => q !== tocado),
    )
  const perto = naMuralhaMaisPerto(c.muralhas, p)
  if (!perto || perto.d > 30 || portoes.length >= MAX_TRACOS) return c
  return comPortoes(c, [...portoes, { x: Math.round(perto.x), y: Math.round(perto.y), ...(casa && { casa }) }])
}

function comPortoes(c: Cidade, portoes: PortaoGuardado[]): Cidade {
  const nova = { ...c, portoes }
  if (!portoes.length) delete (nova as Partial<Cidade>).portoes
  return nova
}

/** O que sobra do traço depois de tirar o que está a menos de `raio` de `p`: nenhum, um ou mais pedaços. */
export function cortarTraco<T extends Ponto>(l: T[], p: Ponto, raio: number): T[][] {
  const pedacos: T[][] = []
  let atual: T[] = []
  const fechar = () => {
    const comprimento = atual.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - atual[i]!.x, q.y - atual[i]!.y), 0)
    if (comprimento >= 20) pedacos.push(atual)
    atual = []
  }
  let tocou = false
  for (let i = 0; i < l.length; i++) {
    const a = l[i]!
    const fora = Math.hypot(a.x - p.x, a.y - p.y) >= raio
    if (fora) atual.push(a)
    else tocou = true
    const b = l[i + 1]
    if (!b) break
    // Onde o segmento cruza a beira do círculo.
    const [vx, vy, wx, wy] = [b.x - a.x, b.y - a.y, a.x - p.x, a.y - p.y]
    const A = vx * vx + vy * vy
    const B = 2 * (vx * wx + vy * wy)
    const delta = B * B - 4 * A * (wx * wx + wy * wy - raio * raio)
    if (!A || delta <= 0) continue
    for (const t of [(-B - Math.sqrt(delta)) / (2 * A), (-B + Math.sqrt(delta)) / (2 * A)]) {
      if (t <= 0 || t >= 1) continue
      tocou = true
      const corte = { ...a, x: Math.round(a.x + vx * t), y: Math.round(a.y + vy * t) }
      const entrando = (wx + vx * t) * vx + (wy + vy * t) * vy < 0
      if (entrando) {
        atual.push(corte)
        fechar()
      } else atual = [corte]
    }
  }
  if (!tocou) return [l]
  fechar()
  return pedacos
}

const TRACOS = ['muralhas', 'ruas', 'rios'] as const

/** O raio da borracha num traço: um pouco mais que meia largura. */
const alcanceNo = (qual: Traco, l: PontoDoTraco[]) => larguraDoTraco(qual, l) / 2 + 9

/** Tira um pedaço (ou o traço inteiro) do primeiro traço sob o ponto. */
function apagarTraco(c: Cidade, p: Ponto, inteiro: boolean): Cidade {
  for (const qual of TRACOS) {
    const traco = c[qual].find((l) => distanciaAoTraco(p, l) <= Math.max(20, alcanceNo(qual, l)))
    if (!traco) continue
    const sobra = inteiro ? [] : cortarTraco(traco, p, Math.max(28, alcanceNo(qual, traco)))
    const lista = c[qual].flatMap((l) => (l === traco ? sobra : [l]))
    if (lista.length > MAX_TRACOS) return c
    let nova = { ...c, [qual]: lista }
    // Torre guardada sem muralha por baixo também.
    if (qual === 'muralhas') {
      const sobre = (l?: Ponto[]) => (l ?? []).filter((q) => (naMuralhaMaisPerto(lista, q)?.d ?? 99) < MESMA_TORRE)
      nova = comTorres(nova, sobre(nova.torresPostas), sobre(nova.torresTiradas))
    }
    // Portão sem muralha por baixo vai junto.
    return nova.portoes
      ? comPortoes(
          nova,
          nova.portoes.filter((q) => (naMuralhaMaisPerto(nova.muralhas, q)?.d ?? 99) < 20),
        )
      : nova
  }
  return c
}

/** As peças que o dedo atravessa ao riscar: a praça é chão e fica. */
function apagarPecas(c: Cidade, p: Ponto): Cidade {
  const sobra = c.pecas.filter((q) => {
    if (q.tipo === 'praca' || escondida(c, q)) return true
    // O poste não tem chão medido: vale a distância.
    if (!CHAO[q.tipo]) return Math.hypot(q.x - p.x, q.y - p.y) > Math.max(16, raioDaPeca(q))
    const r = plantaDaPeca(q)
    return p.x < r.x0 || p.x > r.x1 || p.y < r.y0 || p.y > r.y1
  })
  return sobra.length === c.pecas.length ? c : { ...c, pecas: sobra }
}

/** A borracha por traço: tira tudo por onde o dedo passa. */
export function apagarCaminho(c: Cidade, caminho: Ponto[]): Cidade {
  let nova = c
  for (let i = 1; i < caminho.length; i++) {
    const [a, b] = [caminho[i - 1]!, caminho[i]!]
    const passos = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 14))
    for (let k = 0; k <= passos; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / passos, y: a.y + ((b.y - a.y) * k) / passos }
      nova = apagarPecas(nova, p)
      if (portoesDa(nova).some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.vao)) nova = porPortao(nova, p)
      const torre = torreEm(nova, p)
      if (torre) nova = tirarTorre(nova, torre)
      nova = apagarMata(apagarTraco(nova, p, false), p, false)
    }
  }
  return nova
}

export function apagarNaCidade(c: Cidade, p: Ponto, inteiro = false): Cidade {
  const peca = pecaEm(c, p)
  const semPeca = () => ({ ...c, pecas: c.pecas.filter((q) => q !== peca) })
  if (peca && peca.tipo !== 'praca') return semPeca()
  if (portoesDa(c).some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.vao)) return porPortao(c, p)
  const torre = torreEm(c, p)
  if (torre) return tirarTorre(c, torre)
  const sem = apagarTraco(c, p, inteiro)
  if (sem !== c) return sem
  const semMata = apagarMata(c, p, inteiro)
  if (semMata !== c) return semMata
  return peca ? semPeca() : c
}

// ---- gerador ----
const TAVERNAS = [
  'O Javali Caolho',
  'A Caneca Furada',
  'O Cervo Dourado',
  'A Lanterna Torta',
  'O Barril Cantante',
  'A Sereia Seca',
  'O Corvo Manso',
  'O Caldeirão da Avó',
  'O Ganso Bravo',
  'A Roda Partida',
  'O Gato no Telhado',
  'O Último Gole',
]
const LOJAS = [
  'Empório do Vale',
  'Armazém da Ponte',
  'Ervas e Raízes',
  'Tecidos Malva',
  'Secos e Molhados',
  'O Baú Usado',
  'Couros do Norte',
  'Velas e Ceras',
  'Padaria do Forno Alto',
  'Mapas e Tintas',
  'A Balança Justa',
  'Cordas e Anzóis',
]
const FORJAS = ['Forja Brasa Funda', 'Bigorna Velha', 'Ferraria do Lobo', 'Forja dos Irmãos', 'Martelo e Fole']
const TEMPLOS = ['Capela da Aurora', 'Templo da Colheita', 'Santuário das Marés', 'Capela do Vigia', 'Templo da Chama', 'Casa dos Viajantes']

/** O que o mestre pode pedir na cidade nova, com o máximo de cada um. */
export const DA_CIDADE_NOVA = [
  { tipo: 'casa', nome: 'Casas', max: 120 },
  { tipo: 'taverna', nome: 'Tavernas', max: 12 },
  { tipo: 'loja', nome: 'Lojas', max: 12 },
  { tipo: 'ferraria', nome: 'Ferrarias', max: 5 },
  { tipo: 'templo', nome: 'Templos', max: 6 },
  { tipo: 'mansao', nome: 'Mansões', max: 8 },
  { tipo: 'torre', nome: 'Torres', max: 8 },
  { tipo: 'moinho', nome: 'Moinhos', max: 5 },
  { tipo: 'banca', nome: 'Bancas', max: 12 },
  { tipo: 'poco', nome: 'Poços', max: 3 },
  { tipo: 'horta', nome: 'Hortas', max: 20 },
  { tipo: 'arvore', nome: 'Árvores', max: 150 },
] as const
export type TipoDaCidadeNova = (typeof DA_CIDADE_NOVA)[number]['tipo']
export type Quantidades = Record<TipoDaCidadeNova, number>

const DE_SEMPRE = {
  aldeia: { casa: 18, taverna: 1, loja: 1, ferraria: 1, templo: 1, mansao: 0, torre: 0, moinho: 1, banca: 2, poco: 1, horta: 7 },
  vila: { casa: 37, taverna: 2, loja: 2, ferraria: 1, templo: 1, mansao: 1, torre: 0, moinho: 1, banca: 5, poco: 1, horta: 7 },
  cidade: { casa: 69, taverna: 2, loja: 4, ferraria: 1, templo: 1, mansao: 2, torre: 1, moinho: 1, banca: 5, poco: 1, horta: 5 },
}
/** O que vem marcado para cada tamanho. Com muralha há menos árvores. */
export const quantidadesDe = (tamanho: TamanhoDeCidade, muralha: boolean): Quantidades => ({
  ...DE_SEMPRE[tamanho],
  arvore: muralha ? 50 : 70,
})
const lerQuantidades = (x: unknown): Partial<Quantidades> | undefined => {
  if (!x || typeof x !== 'object') return undefined
  const lidas = DA_CIDADE_NOVA.flatMap(({ tipo, max }) => {
    const n = (x as Record<string, unknown>)[tipo]
    return Number.isFinite(n) ? [[tipo, Math.max(0, Math.min(max, Math.round(n as number)))]] : []
  })
  return lidas.length ? (Object.fromEntries(lidas) as Partial<Quantidades>) : undefined
}

/**
 * O que cada desenho ocupa em volta do pé, no tamanho médio: esquerda, direita, cima e baixo. Medido nos
 * desenhos; o alto do telhado fica de fora, porque pode passar na frente do chão de quem está atrás.
 */
const CHAO: Partial<Record<TipoDePeca, [number, number, number, number]>> = {
  casa: [31, 31, 27, 19],
  mansao: [52, 55, 36, 28],
  taverna: [48, 50, 40, 27],
  loja: [31, 28, 29, 19],
  ferraria: [84, 31, 30, 30],
  templo: [49, 48, 46, 26],
  moinho: [45, 44, 56, 23],
  torre: [22, 22, 56, 12],
  horta: [33, 33, 28, 28],
  arvore: [16, 16, 30, 4],
  banca: [21, 25, 28, 12],
  poco: [14, 14, 18, 10],
}
export interface Chao {
  x0: number
  x1: number
  y0: number
  y1: number
}
export function chaoDaPeca(p: Pick<Peca, 'tipo' | 'tamanho' | 'x' | 'y'> & { formato?: Formato }): Chao {
  const [e, d, c, b] = CHAO[p.tipo] ?? [0, 0, 0, 0]
  const v = TAMANHOS.find((t) => t.tipo === p.tamanho)!.vezes
  // O sobrado é um andar mais alto.
  const alto = p.formato === 'sobrado' ? 12 : 0
  return { x0: p.x - e * v, x1: p.x + d * v, y0: p.y - (c + alto) * v, y1: p.y + b * v }
}
const cruzam = (a: Chao, b: Chao) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
/** Pontos espalhados pelo retângulo, beiras incluídas, para medir a distância dele a um traço. */
function pontosDoChao(r: Chao): Ponto[] {
  const nx = Math.ceil((r.x1 - r.x0) / 14)
  const ny = Math.ceil((r.y1 - r.y0) / 14)
  const l: Ponto[] = []
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) l.push({ x: r.x0 + ((r.x1 - r.x0) * i) / nx, y: r.y0 + ((r.y1 - r.y0) * j) / ny })
  return l
}
/** A torre da muralha, em volta do ponto dela. */
const chaoDaTorre = (t: Ponto): Chao => ({ x0: t.x - 30, x1: t.x + 30, y0: t.y - 78, y1: t.y + 20 })

export function gerarCidade(
  o: {
    tamanho: TamanhoDeCidade
    muralha: boolean
    rio: boolean
    mar?: LadoDoMar
    visao: VisaoDaCidade
    deCima?: boolean
    quantas?: Partial<Quantidades>
    /** O que a região tem em volta do lugar: o rio, o mar e as estradas vêm de lá. */
    da?: { rios: Ponto[][]; estradas: Ponto[][]; mar?: LadoDoMar }
  },
  semente: number,
): Cidade {
  let estado = (Math.abs(Math.round(semente)) % 2147483645) + 1
  const rnd = () => (estado = (estado * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 5; i++) rnd()
  const R = (a: number, b: number) => a + rnd() * (b - a)
  const um = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)]!
  const tirar = (l: string[]) => l.splice(Math.floor(rnd() * l.length), 1)[0] ?? ''

  const c: Cidade = { ...cidadeVazia(o.visao), ...(o.deCima && { deCima: true }) }
  c.gerada = { tamanho: o.tamanho, muralha: o.muralha, rio: o.rio, ...(o.mar && { mar: o.mar }), ...(o.quantas && { quantas: o.quantas }) }
  const quantas = { ...quantidadesDe(o.tamanho, o.muralha), ...o.quantas }
  const mar = o.da ? o.da.mar : o.mar
  if (mar) c.mar = mar
  if (o.da) c.ligada = true
  const meio = o.da ? { x: 500, y: 650 } : { x: 500 + R(-40, 40), y: (o.rio && !o.mar ? 590 : 650) + R(-40, 40) }
  // Na costa, a cidade se afasta um pouco da água.
  if (!o.da && o.mar === 'cima') meio.y += 70
  if (!o.da && o.mar === 'baixo') meio.y -= 70
  if (!o.da && o.mar === 'esquerda') meio.x += 70
  if (!o.da && o.mar === 'direita') meio.x -= 70
  const alcance = { aldeia: { x: 330, y: 360 }, vila: { x: 400, y: 450 }, cidade: { x: 440, y: 540 } }[o.tamanho]

  const preso = (p: Ponto): Ponto => ({
    x: Math.round(Math.max(0, Math.min(LARGURA_DA_CIDADE, p.x))),
    y: Math.round(Math.max(0, Math.min(ALTURA_DA_CIDADE, p.y))),
  })
  if (o.da) c.rios = o.da.rios
  else if (o.rio && o.mar) {
    // O rio desce da terra e deságua no mar, passando ao lado do centro.
    const deitado = o.mar === 'cima' || o.mar === 'baixo'
    const aoLongo = deitado ? meio.x : meio.y
    const desvio = (rnd() < 0.5 ? -1 : 1) * (deitado ? alcance.x * 0.8 : alcance.y * 0.7)
    const comprido = deitado ? ALTURA_DA_CIDADE : LARGURA_DA_CIDADE
    c.rios = [
      [0, 0.25, 0.5, 0.75, 0.93].map((t) => {
        const lado = aoLongo + desvio + R(-35, 35)
        const fundo = o.mar === 'cima' || o.mar === 'esquerda' ? (1 - t) * comprido : t * comprido
        return preso(deitado ? { x: lado, y: fundo } : { x: fundo, y: lado })
      }),
    ]
  } else if (o.rio) {
    const y = Math.min(1190, meio.y + alcance.y * (o.muralha ? 1.04 : 0.82) + 40)
    const sobe = R(-50, 50)
    c.rios = [[0, 0.25, 0.5, 0.75, 1].map((t) => preso({ x: t * LARGURA_DA_CIDADE, y: y + sobe * (t - 0.5) * 2 + R(-35, 35) }))]
  }
  const noRio = (p: Ponto, folga: number) => c.rios.some((l) => distanciaAoTraco(p, l) < folga)
  const naAgua = (p: Ponto, folga: number) => noRio(p, folga) || noMar(c, p, folga - 40)
  /** Do mesmo lado do rio que a praça. */
  const mesmaMargem = (p: Ponto) => c.rios.every((l) => l.every((b, i) => i === 0 || !cruzamento(meio, p, l[i - 1]!, b)))
  /** Os pedaços seguidos da linha em que todos os pontos servem. */
  const trechos = (linha: Ponto[], serve: (p: Ponto) => boolean): Ponto[][] => {
    const l: Ponto[][] = [[]]
    for (const p of linha) {
      if (serve(p)) l[l.length - 1]!.push(p)
      else l.push([])
    }
    return l.filter((t) => t.length > 1)
  }

  // Ruas que saem da praça até a beira, com curvas; na vila e na cidade, voltas ligando umas às outras.
  const saidas = o.tamanho === 'aldeia' ? 3 : 4
  const giro = R(0, Math.PI * 2)
  // As estradas que chegam pela região tomam o lugar das ruas sorteadas.
  const prontas = o.da?.estradas ?? []
  c.ruas.push(...prontas)
  for (let i = 0; i < (prontas.length ? 0 : saidas); i++) {
    const a = giro + (i / saidas) * Math.PI * 2 + R(-0.3, 0.3)
    const rua = [preso(meio)]
    for (let k = 1; k <= 5; k++) {
      const d = (k / 5) * 760
      const p = { x: meio.x + Math.cos(a) * d + R(-45, 45), y: meio.y + Math.sin(a) * d + R(-45, 45) }
      // A rua acaba na costa.
      if (noMar(c, p, 20)) break
      rua.push(preso(p))
      if (p.x < 0 || p.y < 0 || p.x > LARGURA_DA_CIDADE || p.y > ALTURA_DA_CIDADE) break
    }
    // A rua só para na costa ou na beira do mapa, nunca no meio do mato.
    const ultimo = rua[rua.length - 1]!
    if (!noMar(c, ultimo, 20) && ultimo.x > 0 && ultimo.y > 0 && ultimo.x < LARGURA_DA_CIDADE && ultimo.y < ALTURA_DA_CIDADE) {
      for (let d = 820; d < 2000; d += 60) {
        const p = { x: meio.x + Math.cos(a) * d, y: meio.y + Math.sin(a) * d }
        if (noMar(c, p, 20)) break
        rua.push(preso(p))
        if (p.x < 0 || p.y < 0 || p.x > LARGURA_DA_CIDADE || p.y > ALTURA_DA_CIDADE) break
      }
    }
    if (rua.length > 1) c.ruas.push(rua)
  }
  if (c.mar) {
    // Uma rua desce até o mar e entra nele: o trapiche.
    const ate = costaDoMar(c.mar, 110)
    const fim = ate.reduce((a, b) => (distancia(a, meio, meio) < distancia(b, meio, meio) ? a : b))
    c.ruas.push([preso(meio), preso({ x: (meio.x + fim.x) / 2, y: (meio.y + fim.y) / 2 }), preso(fim)])
  }
  const voltas = { aldeia: [], vila: [0.62], cidade: [0.45, 0.76] }[o.tamanho]
  for (const v of voltas) {
    const n = 12
    const anel = Array.from({ length: n }, (_, i) => {
      const a = giro + (i / n) * Math.PI * 2
      return preso({ x: meio.x + Math.cos(a) * alcance.x * v * R(0.9, 1.1), y: meio.y + Math.sin(a) * alcance.y * v * R(0.9, 1.1) })
    })
    // A volta para antes da água e não passa para a outra margem.
    c.ruas.push(...trechos([...anel, anel[0]!], (p) => !naAgua(p, 70) && mesmaMargem(p)))
  }

  if (o.muralha) {
    const n = 28
    const muro = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2
      return preso({ x: meio.x + Math.cos(a) * alcance.x * 1.04, y: meio.y + Math.sin(a) * alcance.y * 1.04 })
    })
    // A muralha se abre onde uma rua passa, e acaba na água: não continua na outra margem.
    c.muralhas.push(...trechos(muro, (p) => !c.ruas.some((l) => distanciaAoTraco(p, l) < 55) && !naAgua(p, 45) && mesmaMargem(p)))
  }
  const torres = torresDa(c).map(chaoDaTorre)

  const peca = (tipo: TipoDePeca, p: Ponto, mais: Partial<Peca> = {}): Peca =>
    lerPeca({ ...p, tipo, giro: 0, formato: 'simples', tamanho: 'm', nome: '', semente: Math.floor(rnd() * 999999), ...mais })
  c.pecas.push(peca('praca', meio))

  const naElipse = (p: Ponto, k: number) => ((p.x - meio.x) / (alcance.x * k)) ** 2 + ((p.y - meio.y) / (alcance.y * k)) ** 2 <= 1
  /** Se cabe ali sem entrar em outra peça, na rua, na água, na praça ou na muralha. */
  const livre = (p: Ponto, tipo: TipoDePeca, tamanho: Tamanho, formato?: Formato) => {
    const r = chaoDaPeca({ ...p, tipo, tamanho, formato })
    if (r.x0 < 6 || r.y0 < 6 || r.x1 > LARGURA_DA_CIDADE - 6 || r.y1 > ALTURA_DA_CIDADE - 6) return false
    if (torres.some((t) => cruzam(r, t)) || dentroDoMar(c, { ...p, tipo, tamanho })) return false
    if (c.pecas.some((q) => q.tipo !== 'praca' && cruzam(r, chaoDaPeca(q)))) return false
    const pontos = pontosDoChao(r)
    return pontos.every(
      (q) =>
        !naAgua(q, 40) &&
        distancia(q, meio, meio) >= 88 &&
        c.ruas.every((l) => distanciaAoTraco(q, l) >= PADRAO.ruas / 2) &&
        c.muralhas.every((l) => distanciaAoTraco(q, l) >= 20),
    )
  }

  // Os lotes na beira das ruas, do meio para fora.
  const lotes: (Ponto & { giro: number })[] = []
  for (const rua of c.ruas)
    for (let i = 0; i < rua.length - 1; i++) {
      const a = rua[i]!
      const b = rua[i + 1]!
      const d = Math.hypot(b.x - a.x, b.y - a.y)
      if (!d) continue
      let angulo = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
      // A fachada fica virada para quem olha o mapa, acompanhando a rua.
      if (angulo > 90) angulo -= 180
      if (angulo < -90) angulo += 180
      for (let t = 10; t < d; t += 12)
        for (const lado of [-1, 1])
          for (const afasta of [40, 50, 60, 74, 92, 112, 136]) {
            const k = t / d
            lotes.push({
              x: Math.round(a.x + (b.x - a.x) * k - ((b.y - a.y) / d) * afasta * lado),
              y: Math.round(a.y + (b.y - a.y) * k + ((b.x - a.x) / d) * afasta * lado),
              giro: Math.abs(angulo) > 60 ? Math.sign(angulo) * (Math.abs(angulo) - 90) : angulo,
            })
          }
    }
  lotes.sort((a, b) => Math.hypot(a.x - meio.x, (a.y - meio.y) * 0.85) - Math.hypot(b.x - meio.x, (b.y - meio.y) * 0.85) + R(-30, 30))

  const nomes = { tavernas: [...TAVERNAS], lojas: [...LOJAS], forjas: [...FORJAS], templos: [...TEMPLOS] }
  const grande = o.tamanho === 'cidade'
  // As construções com nome vêm primeiro, uma de cada por vez, para ficarem no meio.
  const mais: Record<string, (i: number) => Partial<Peca>> = {
    templo: (i) => ({ nome: tirar(nomes.templos), formato: 'simples', tamanho: grande && !i ? 'g' : 'm' }),
    taverna: (i) => ({ nome: tirar(nomes.tavernas), formato: i % 2 ? 'sobrado' : 'puxado' }),
    loja: () => ({ nome: tirar(nomes.lojas) }),
    ferraria: () => ({ nome: tirar(nomes.forjas) }),
    mansao: () => ({}),
    torre: () => ({}),
  }
  const especiais: [TipoDePeca, Partial<Peca>][] = []
  for (let i = 0; i < 12; i++)
    for (const tipo of ['templo', 'taverna', 'loja', 'ferraria', 'mansao', 'torre'] as const)
      if (i < quantas[tipo]) especiais.push([tipo, mais[tipo]!(i)])

  let casas = 0
  for (const lote of lotes) {
    const especial = especiais[0]
    if (!especial && casas >= quantas.casa) break
    if (!naElipse(lote, o.muralha ? 0.9 : 1)) continue
    const tipo = especial?.[0] ?? 'casa'
    const tamanho = especial?.[1].tamanho ?? (rnd() < 0.18 ? 'p' : rnd() < 0.12 ? 'g' : 'm')
    const formato = especial?.[1].formato ?? um(['simples', 'simples', 'puxado', 'sobrado'] as const)
    if (!livre(lote, tipo, tamanho, formato)) continue
    c.pecas.push(peca(tipo, lote, { giro: Math.round(lote.giro + R(-8, 8)) || 0, formato, tamanho, ...especial?.[1] }))
    if (especial) especiais.shift()
    else casas++
  }

  // Na praça: poços e bancas. Passando de seis bancas, a roda de fora.
  for (let i = 0; i < quantas.poco; i++) c.pecas.push(peca('poco', { x: meio.x + [0, -34, 34][i]!, y: meio.y + [0, 20, 20][i]! }))
  const primeira = Math.floor(rnd() * DA_BANCA.length)
  for (let i = 0; i < quantas.banca; i++) {
    const fora = i >= 6
    const a = fora ? ((i - 6 + 0.5) / (quantas.banca - 6)) * Math.PI * 2 : (i / Math.min(6, quantas.banca)) * Math.PI * 2 + R(0, 0.5)
    const formato = DA_BANCA[(primeira + i) % DA_BANCA.length]!.tipo
    c.pecas.push(peca('banca', { x: meio.x + Math.cos(a) * (fora ? 104 : 70), y: meio.y + Math.sin(a) * (fora ? 88 : 58) }, { formato }))
  }

  // Um moinho na beira, hortas e árvores no que sobrou.
  const espalhar = (tipo: TipoDePeca, quantas: number, serve: (p: Ponto) => boolean, mais: Partial<Peca> = {}) => {
    for (let k = 0, postas = 0; k < quantas * 40 && postas < quantas; k++) {
      const p = { x: Math.round(R(30, LARGURA_DA_CIDADE - 30)), y: Math.round(R(30, ALTURA_DA_CIDADE - 30)) }
      if (!serve(p) || !livre(p, tipo, 'm')) continue
      c.pecas.push(peca(tipo, p, mais))
      postas++
    }
  }
  const fora = (p: Ponto) => !naElipse(p, 1.12)
  espalhar('moinho', quantas.moinho, (p) => fora(p) || !naElipse(p, 0.8))
  // Cada horta da cidade planta uma coisa, em rodízio.
  for (let i = 0; i < quantas.horta; i++) espalhar('horta', 1, (p) => !naElipse(p, 0.7), { formato: DA_HORTA[i % DA_HORTA.length]!.tipo })
  espalhar('arvore', quantas.arvore, (p) => !naElipse(p, 0.75))
  return c
}

// ---- tamanho ----
export const tamanhoDaCidade = (c: Medidas): Quadrados => ({ l: larguraDa(c) / QUADRADO, a: alturaDa(c) / QUADRADO })

/**
 * Muda o tamanho pelo lado escolhido. O que já está construído fica onde está em relação ao outro lado; o que
 * cai fora sai, e `perdeu` avisa se saiu algo. O mar acompanha a beira.
 */
export function redimensionarCidade(c: Cidade, para: Quadrados, ladoX: LadoX, ladoY: LadoY): { cidade: Cidade; perdeu: boolean } {
  const antes = tamanhoDaCidade(c)
  const l = prender(para.l, LARGURAS, antes.l)
  const a = prender(para.a, ALTURAS, antes.a)
  if (l === antes.l && a === antes.a) return { cidade: c, perdeu: false }
  const [largura, altura] = [l * QUADRADO, a * QUADRADO]
  const dx = ladoX === 'esquerda' ? largura - larguraDa(c) : 0
  const dy = ladoY === 'cima' ? altura - alturaDa(c) : 0
  const fica = (p: Ponto) => p.x + dx >= 0 && p.y + dy >= 0 && p.x + dx <= largura && p.y + dy <= altura
  const andar = <T extends Ponto>(p: T): T => ({ ...p, x: p.x + dx, y: p.y + dy })
  let perdeu = false
  const soltos = <T extends Ponto>(lista: T[]): T[] => {
    const ficam = lista.filter(fica)
    if (ficam.length !== lista.length) perdeu = true
    return ficam.map(andar)
  }
  const velho = { x0: dx, y0: dy, x1: dx + larguraDa(c), y1: dy + alturaDa(c) }
  // Rua e rio que iam até a beira continuam; a muralha fica como estava.
  const tracos = <T extends Ponto>(lista: T[][], continua = false): T[][] =>
    lista.flatMap((t) => {
      if (t.every(fica)) return [continua ? esticar(t.map(andar), velho, largura, altura, 25) : t.map(andar)]
      perdeu = true
      return recortar(t.map(andar), largura, altura).map((q) => q.map((p) => ({ ...p, x: Math.round(p.x), y: Math.round(p.y) })))
    })
  const { largura: _l, altura: _a, portoes, torresPostas, torresTiradas, mata, ...resto } = c
  return {
    cidade: {
      ...resto,
      ruas: tracos(c.ruas, true),
      rios: tracos(c.rios, true),
      muralhas: tracos(c.muralhas),
      pecas: soltos(c.pecas),
      ...(portoes && { portoes: soltos(portoes) }),
      ...(torresPostas && { torresPostas: soltos(torresPostas) }),
      ...(torresTiradas && { torresTiradas: soltos(torresTiradas) }),
      ...(mata && { mata: soltos(mata) }),
      ...(largura !== LARGURA_DA_CIDADE && { largura }),
      ...(altura !== ALTURA_DA_CIDADE && { altura }),
    },
    perdeu,
  }
}
