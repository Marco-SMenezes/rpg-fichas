/**
 * Sorteio de tesouro por nível de desafio (ND): monta moedas, gemas, objetos de arte e itens mágicos a partir de
 * tabelas que vêm da nuvem (livro privado, nunca do repositório). Aqui só há o formato das tabelas e a conta.
 * Puro, sem rede. Desenho em docs/superpowers/specs/2026-12-16-tesouro-e-butim-design.md.
 */
import { rolarDado, type Aleatorio } from '../../../rolagem/rolagem'
import type { Raridade } from '../tipos'
import { novoId } from './criacao'
import { SEM_MOEDAS, type ItemDoButim, type Moedas } from './tesouro'

export const NIVEIS_DE_DESAFIO = ['0-4', '5-10', '11-16', '17+'] as const
export type NivelDeDesafio = (typeof NIVEIS_DE_DESAFIO)[number]

export const ROTULO_DO_ND: Record<NivelDeDesafio, string> = { '0-4': '0–4', '5-10': '5–10', '11-16': '11–16', '17+': '17+' }

/** "4d6" vezes `x` (padrão 1). */
export interface Dados {
  d: string
  x?: number
}

type MoedasSorteadas = Partial<Record<keyof Moedas, Dados>>

export interface LinhaIndividual {
  de: number
  ate: number
  moedas: MoedasSorteadas
}

export interface LinhaDePilha {
  de: number
  ate: number
  pedras?: { d: string; tipo: 'gema' | 'arte'; valor: number }
  magicos?: { tabela: string; vezes: string }[]
}

export interface LinhaMagica {
  de: number
  ate: number
  nome: string
  /** Raridade deste item, quando não é a da tabela onde caiu. */
  raridade?: Raridade
  /** Quando a linha manda rolar de novo (ex.: "role um d8"): cada opção já traz o nome final do item. */
  sub?: { d: string; nome: string }[]
}

export interface LinhaDeRaridade {
  de: number
  ate: number
  raridade: Raridade
}

export interface TabelasDeTesouro {
  edicao: string
  individual: { nd: string; linhas: LinhaIndividual[] }[]
  /** `itens` ("1d4-1", "1d6"): quantos itens mágicos o covil traz (edição 2024; o tipo de cada um vem de `temas` e `raridades`). */
  pilha: { nd: string; moedas: MoedasSorteadas; itens?: string; linhas: LinhaDePilha[] }[]
  magicos: Record<string, { raridade: Raridade; linhas: LinhaMagica[] }>
  /** Edição 2024: temas do tesouro; as tabelas de itens se chamam `<tema>-<raridade>`. */
  temas?: string[]
  /** Edição 2024: raridade sorteada por nível de desafio. */
  raridades?: { nd: string; linhas: LinhaDeRaridade[] }[]
  /** Nomes de gemas por valor em PO ("50": [...]). */
  gemas?: Record<string, string[]>
}

export interface TesouroSorteado {
  moedas: Moedas
  itens: ItemDoButim[]
}

const RARIDADES: Raridade[] = ['comum', 'incomum', 'raro', 'muitoRaro', 'lendario', 'artefato']
const MAX_DADOS = 100
const MAX_FATOR = 1_000_000

const objeto = (x: unknown): Record<string, unknown> | null =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null
const inteiroEm = (x: unknown, min: number, max: number) => (typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max ? x : null)

const eDados = (x: unknown): x is string => typeof x === 'string' && /^[1-9]\d?d(?:3|4|6|8|10|12|20|100)$/.test(x)

function lerDados(x: unknown): Dados | null {
  const o = objeto(x)
  if (!o || !eDados(o.d)) return null
  const f = o.x === undefined ? 1 : inteiroEm(o.x, 1, MAX_FATOR)
  return f == null ? null : { d: o.d, x: f }
}

function lerMoedas(x: unknown): MoedasSorteadas | null {
  const o = objeto(x)
  if (!o) return null
  const r: MoedasSorteadas = {}
  for (const t of ['pc', 'pp', 'pe', 'po', 'pl'] as const) {
    if (o[t] === undefined) continue
    const d = lerDados(o[t])
    if (!d) return null
    r[t] = d
  }
  return r
}

function faixa(o: Record<string, unknown>): { de: number; ate: number } | null {
  const de = inteiroEm(o.de, 1, 100)
  const ate = inteiroEm(o.ate, 1, 100)
  return de != null && ate != null && de <= ate ? { de, ate } : null
}

/** Quantidade de itens do covil: "1d4", "1d4-1" ou "2". */
const eContagem = (x: unknown): x is string => typeof x === 'string' && /^(?:[1-9]\d?|[1-9]\d?d(?:3|4|6|8|10|12|20|100)(?:-[1-9])?)$/.test(x)

/** "1d4" ou "1" (uma vez). */
const lerVezes = (x: unknown) => (typeof x === 'string' && (x === '1' || eDados(x)) ? x : null)

/**
 * Lê as tabelas como vieram do banco. Qualquer coisa fora do formato derruba a leitura inteira (devolve nulo):
 * melhor sem o sorteio do que um sorteio com linha faltando.
 */
export function lerTabelasDeTesouro(bruto: unknown): TabelasDeTesouro | null {
  const o = objeto(bruto)
  if (!o || typeof o.edicao !== 'string' || !Array.isArray(o.individual) || !Array.isArray(o.pilha) || !objeto(o.magicos)) return null

  const individual: TabelasDeTesouro['individual'] = []
  for (const t of o.individual) {
    const to = objeto(t)
    if (!to || typeof to.nd !== 'string' || !Array.isArray(to.linhas)) return null
    const linhas: LinhaIndividual[] = []
    for (const l of to.linhas) {
      const lo = objeto(l)
      const f = lo && faixa(lo)
      const moedas = lo && lerMoedas(lo.moedas)
      if (!lo || !f || !moedas) return null
      linhas.push({ ...f, moedas })
    }
    individual.push({ nd: to.nd, linhas })
  }

  const pilha: TabelasDeTesouro['pilha'] = []
  for (const t of o.pilha) {
    const to = objeto(t)
    const moedas = to && lerMoedas(to.moedas)
    if (!to || typeof to.nd !== 'string' || !moedas || !Array.isArray(to.linhas)) return null
    if (to.itens !== undefined && !eContagem(to.itens)) return null
    const linhas: LinhaDePilha[] = []
    for (const l of to.linhas) {
      const lo = objeto(l)
      const f = lo && faixa(lo)
      if (!lo || !f) return null
      const linha: LinhaDePilha = { ...f }
      if (lo.pedras !== undefined) {
        const p = objeto(lo.pedras)
        const valor = p && inteiroEm(p.valor, 1, 1_000_000)
        if (!p || !eDados(p.d) || (p.tipo !== 'gema' && p.tipo !== 'arte') || valor == null) return null
        linha.pedras = { d: p.d, tipo: p.tipo, valor }
      }
      if (lo.magicos !== undefined) {
        if (!Array.isArray(lo.magicos)) return null
        linha.magicos = []
        for (const m of lo.magicos) {
          const mo = objeto(m)
          const vezes = mo && lerVezes(mo.vezes)
          if (!mo || typeof mo.tabela !== 'string' || !vezes) return null
          linha.magicos.push({ tabela: mo.tabela, vezes })
        }
      }
      linhas.push(linha)
    }
    pilha.push({ nd: to.nd, moedas, ...(typeof to.itens === 'string' ? { itens: to.itens } : {}), linhas })
  }

  const magicos: TabelasDeTesouro['magicos'] = {}
  for (const [letra, t] of Object.entries(objeto(o.magicos)!)) {
    const to = objeto(t)
    if (!to || !RARIDADES.includes(to.raridade as Raridade) || !Array.isArray(to.linhas)) return null
    const linhas: LinhaMagica[] = []
    for (const l of to.linhas) {
      const lo = objeto(l)
      const f = lo && faixa(lo)
      if (!lo || !f || typeof lo.nome !== 'string' || !lo.nome.trim() || lo.nome.length > 200) return null
      const linha: LinhaMagica = { ...f, nome: lo.nome }
      if (lo.raridade !== undefined) {
        if (!RARIDADES.includes(lo.raridade as Raridade)) return null
        linha.raridade = lo.raridade as Raridade
      }
      if (lo.sub !== undefined) {
        if (!Array.isArray(lo.sub) || lo.sub.length === 0) return null
        linha.sub = []
        for (const s of lo.sub) {
          const so = objeto(s)
          if (!so || typeof so.d !== 'string' || typeof so.nome !== 'string' || !so.nome.trim() || so.nome.length > 120) return null
          linha.sub.push({ d: so.d, nome: so.nome })
        }
      }
      linhas.push(linha)
    }
    magicos[letra] = { raridade: to.raridade as Raridade, linhas }
  }

  let gemas: Record<string, string[]> | undefined
  if (o.gemas !== undefined) {
    const g = objeto(o.gemas)
    if (!g) return null
    gemas = {}
    for (const [valor, nomes] of Object.entries(g)) {
      if (!Array.isArray(nomes) || !nomes.every((n) => typeof n === 'string' && n.length <= 80)) return null
      gemas[valor] = nomes as string[]
    }
  }

  let temas: string[] | undefined
  if (o.temas !== undefined) {
    if (!Array.isArray(o.temas) || !o.temas.every((t) => typeof t === 'string' && /^[a-z]{1,20}$/.test(t))) return null
    temas = o.temas as string[]
  }

  let raridades: TabelasDeTesouro['raridades']
  if (o.raridades !== undefined) {
    if (!Array.isArray(o.raridades)) return null
    raridades = []
    for (const t of o.raridades) {
      const to = objeto(t)
      if (!to || typeof to.nd !== 'string' || !Array.isArray(to.linhas)) return null
      const linhas: LinhaDeRaridade[] = []
      for (const l of to.linhas) {
        const lo = objeto(l)
        const f = lo && faixa(lo)
        if (!lo || !f || !RARIDADES.includes(lo.raridade as Raridade)) return null
        linhas.push({ ...f, raridade: lo.raridade as Raridade })
      }
      raridades.push({ nd: to.nd, linhas })
    }
  }

  return { edicao: o.edicao, individual, pilha, magicos, gemas, temas, raridades }
}

/** Rola "NdM" e soma, multiplicando por `x`. */
export function rolarDados({ d, x = 1 }: Dados, aleatorio: Aleatorio): number {
  const m = /^(\d+)d(\d+)$/.exec(d)
  if (!m) return 0
  const qtd = Math.min(MAX_DADOS, Number(m[1]))
  const lados = Number(m[2])
  let soma = 0
  for (let i = 0; i < qtd; i++) soma += rolarDado(lados, aleatorio)
  return soma * x
}

const rolarTexto = (d: string, aleatorio: Aleatorio) => rolarDados({ d }, aleatorio)

function moedasDe(m: MoedasSorteadas, aleatorio: Aleatorio, vezes = 1): Moedas {
  const r = { ...SEM_MOEDAS }
  for (const t of ['pc', 'pp', 'pe', 'po', 'pl'] as const) {
    const d = m[t]
    if (d) r[t] = rolarDados(d, aleatorio) * vezes
  }
  return r
}

const acha = <T extends { de: number; ate: number }>(linhas: T[], d100: number): T | undefined => linhas.find((l) => d100 >= l.de && d100 <= l.ate)

const d100 = (aleatorio: Aleatorio) => rolarDado(100, aleatorio)

const formatarValor = (n: number) => n.toLocaleString('pt-BR')

/** Consumíveis mágicos iguais viram uma linha só; os outros itens mágicos ficam um por linha. */
const CONSUMIVEL = /^(Poção|Pergaminho|Óleo|Elixir|Munição|Flecha|Pó) /

/** Une itens iguais (mesmo nome e valor) somando as quantidades. */
function juntar(itens: ItemDoButim[]): ItemDoButim[] {
  const resultado: ItemDoButim[] = []
  for (const i of itens) {
    const igual = resultado.find((r) => r.nome === i.nome && r.valorPo === i.valorPo && ((!r.magico && !i.magico) || CONSUMIVEL.test(i.nome)))
    if (igual) igual.quantidade += i.quantidade
    else resultado.push({ ...i })
  }
  return resultado
}

const ARMADURAS = /^(Cota de malha|Camisão de malha|Peitoral|Brunea|Meia-armadura|Armadura( de [\wçãé ]+)?|Couro batido|Cota de talas) \+[1-3]$/
const COM_BONUS = /^(Arma|Munição|Escudo|Bastão guardião de pactos|Varinha do arcano de guerra) \+[1-3]$/

/** Armadura +N e arma/escudo/munição +N têm a raridade do bônus, não a da tabela onde caíram. */
function raridadeDoItem(nome: string, daTabela: Raridade): Raridade {
  const n = /\+([1-3])$/.exec(nome)
  if (!n) return daTabela
  const bonus = Number(n[1])
  if (ARMADURAS.test(nome)) return (['raro', 'muitoRaro', 'lendario'] as const)[bonus - 1]!
  if (COM_BONUS.test(nome)) return (['incomum', 'raro', 'muitoRaro'] as const)[bonus - 1]!
  return daTabela
}

function itemMagico(nome: string, daTabela: Raridade): ItemDoButim {
  const bonus = /\+([1-3])\b/.exec(nome)
  const semTipo = /^(Arma|Armadura) \+\d$/.test(nome)
  return {
    uid: novoId('butim'),
    nome,
    quantidade: 1,
    peso: 0,
    magico: { raridade: raridadeDoItem(nome, daTabela), sintonia: false, sintonizado: false, bonus: bonus ? Number(bonus[1]) : 0 },
    ...(semTipo ? { notas: 'Tipo a escolher.' } : {}),
  }
}

function sortearMagico(t: TabelasDeTesouro, letra: string, aleatorio: Aleatorio): ItemDoButim | null {
  const tabela = t.magicos[letra]
  const linha = tabela && acha(tabela.linhas, d100(aleatorio))
  if (!tabela || !linha) return null
  if (linha.sub) {
    // A sub-rolagem usa o dado da própria sub-tabela: o maior número que ela cobre.
    const lados = Math.max(...linha.sub.flatMap((s) => s.d.match(/\d+/g)!.map(Number)))
    const r = rolarDado(lados, aleatorio)
    const escolhida =
      linha.sub.find((s) => {
        const [a, b = a] = s.d.match(/\d+/g)!.map(Number)
        return r >= a! && r <= b!
      }) ?? linha.sub[0]!
    return itemMagico(escolhida.nome, linha.raridade ?? tabela.raridade)
  }
  return itemMagico(linha.nome, linha.raridade ?? tabela.raridade)
}

function sortearPedras(t: TabelasDeTesouro, p: NonNullable<LinhaDePilha['pedras']>, aleatorio: Aleatorio): ItemDoButim[] {
  const quantidade = rolarTexto(p.d, aleatorio)
  if (p.tipo === 'arte') {
    return [{ uid: novoId('butim'), nome: `Objeto de arte de ${formatarValor(p.valor)} PO`, quantidade, peso: 0, valorPo: p.valor }]
  }
  const nomes = t.gemas?.[String(p.valor)] ?? []
  const itens: ItemDoButim[] = []
  for (let i = 0; i < quantidade; i++) {
    const nome = nomes.length ? `${nomes[Math.floor(aleatorio() * nomes.length)]} (gema)` : `Gema de ${formatarValor(p.valor)} PO`
    itens.push({ uid: novoId('butim'), nome, quantidade: 1, peso: 0, valorPo: p.valor })
  }
  return juntar(itens)
}

/** Tesouro de uma criatura (ou de um grupo de `criaturas` iguais: rola uma vez e multiplica, como manda o livro). */
export function sortearIndividual(t: TabelasDeTesouro, nd: string, criaturas: number, aleatorio: Aleatorio): TesouroSorteado | null {
  const tabela = t.individual.find((x) => x.nd === nd)
  const linha = tabela && acha(tabela.linhas, d100(aleatorio))
  if (!linha) return null
  const n = Math.min(1000, Math.max(1, Math.floor(criaturas) || 1))
  return { moedas: moedasDe(linha.moedas, aleatorio, n), itens: [] }
}

/** Pilha de tesouro: moedas fixas da tabela, mais gemas ou arte e itens mágicos da linha sorteada. */
export function sortearPilha(t: TabelasDeTesouro, nd: string, aleatorio: Aleatorio): TesouroSorteado | null {
  const tabela = t.pilha.find((x) => x.nd === nd)
  const linha = tabela && acha(tabela.linhas, d100(aleatorio))
  if (!tabela || !linha) return null
  const moedas = moedasDe(tabela.moedas, aleatorio)
  const itens: ItemDoButim[] = []
  if (linha.pedras) itens.push(...sortearPedras(t, linha.pedras, aleatorio))
  for (const m of linha.magicos ?? []) {
    const vezes = m.vezes === '1' ? 1 : rolarTexto(m.vezes, aleatorio)
    for (let i = 0; i < vezes; i++) {
      const item = sortearMagico(t, m.tabela, aleatorio)
      if (item) itens.push(item)
    }
  }
  return { moedas, itens: juntar(itens) }
}

/** Rola "1d4-1", "1d6" ou "2" (nunca menos que zero). */
function rolarContagem(texto: string, aleatorio: Aleatorio): number {
  const m = /^(?:(\d+)|(\d+d\d+)(?:-(\d+))?)$/.exec(texto)
  if (!m) return 0
  if (m[1]) return Number(m[1])
  return Math.max(0, rolarTexto(m[2]!, aleatorio) - Number(m[3] ?? 0))
}

/** O livro traz covil com itens por tema e raridade (edição 2024). */
export const temCovil = (t: TabelasDeTesouro) => !!t.temas?.length && !!t.raridades?.length && t.pilha.some((p) => p.itens !== undefined)

/**
 * Tesouro de covil (2024): moedas fixas e alguns itens mágicos. A raridade de cada item sai do nível de desafio
 * e o tema é o escolhido (nulo: um d4 por item, como manda o livro para itens sem tema).
 */
export function sortearCovil(t: TabelasDeTesouro, nd: string, tema: string | null, aleatorio: Aleatorio): TesouroSorteado | null {
  const tabela = t.pilha.find((x) => x.nd === nd)
  const raridades = t.raridades?.find((x) => x.nd === nd)
  const temas = t.temas
  if (!tabela || tabela.itens === undefined || !raridades || !temas?.length) return null
  const moedas = moedasDe(tabela.moedas, aleatorio)
  const itens: ItemDoButim[] = []
  const quantidade = rolarContagem(tabela.itens, aleatorio)
  for (let i = 0; i < quantidade; i++) {
    const raridade = acha(raridades.linhas, d100(aleatorio))?.raridade
    const doTema = tema && temas.includes(tema) ? tema : temas[Math.floor(aleatorio() * temas.length)]
    const item = raridade && sortearMagico(t, `${doTema}-${raridade}`, aleatorio)
    if (item) itens.push(item)
  }
  return { moedas, itens: juntar(itens) }
}

export const temNiveis = (t: TabelasDeTesouro, tipo: 'individual' | 'pilha') =>
  NIVEIS_DE_DESAFIO.filter((nd) => (tipo === 'individual' ? t.individual : t.pilha).some((x) => x.nd === nd))
