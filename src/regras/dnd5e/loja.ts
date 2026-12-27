/**
 * Compra do equipamento inicial com ouro. Em 2024 todas as moedas da classe e do antecedente podem ser gastas na hora,
 * com ou sem o equipamento; em 2014 o ouro é rolado e
 * substitui o equipamento da classe e do antecedente (LdJ, cap. 5). A tabela de riqueza inicial de 2014 não é SRD:
 * vem do livro (`riquezaInicial` em `DadosDoLivro`), então sem o Livro do Jogador não há compra em 2014.
 */
import { obterAntecedente, obterClasse } from './dados'
import { edicaoDoItem, type Edicao } from './edicoes'
import { ARMADURAS, ARMAS, existeNaEdicao, itemDaEdicao, ITENS, pacotesDaEdicao } from './dados/equipamento'
import { rolarDado, type Aleatorio } from '../../rolagem/rolagem'

export interface RiquezaInicial {
  dados: number
  faces: number
  vezes: number
}

/** Id da classe → ouro inicial rolado, preenchido pelos livros. */
export const RIQUEZA_INICIAL: Record<string, RiquezaInicial> = {}

export function rolarRiqueza(r: RiquezaInicial, aleatorio: Aleatorio = Math.random): number {
  let soma = 0
  for (let i = 0; i < r.dados; i++) soma += rolarDado(r.faces, aleatorio)
  return soma * r.vezes
}

/** Munição é comprada em lotes. */
const LOTES: Record<string, number> = { flechas: 20, virotes: 20 }

export interface ItemDaLoja {
  id: string
  nome: string
  tipo: 'arma' | 'armadura' | 'item'
  /** Unidades que vêm em cada compra. */
  lote: number
  /** Preço do lote, em peças de cobre. */
  precoPc: number
}

const naLoja = (id: string, nome: string, tipo: ItemDaLoja['tipo'], precoPo: number): ItemDaLoja => {
  const lote = LOTES[id] ?? 1
  return { id, nome, tipo, lote, precoPc: Math.round(precoPo * 100 * lote) }
}

const lojaDe = (edicao: Edicao): ItemDaLoja[] =>
  [
    ...[...ARMAS, ...ARMADURAS, ...ITENS]
      .filter((i) => existeNaEdicao('so' in i ? i : {}, edicao))
      .map((i) => itemDaEdicao(i, edicao))
      .map((i) => naLoja(i.id, i.nome, i.tipo, i.precoPo)),
    ...Object.entries(pacotesDaEdicao(edicao)).map(([id, p]) => naLoja(id, p.nome, 'item', p.precoPo)),
  ].filter((i) => i.precoPc > 0)

const LOJAS = { '2014': lojaDe('2014'), '2024': lojaDe('2024') }
/** Tudo o que tem preço na edição. Os pacotes entram como equipamento. */
export const lojaDaEdicao = (edicao: Edicao): ItemDaLoja[] => LOJAS[edicao]
const POR_ID = { '2014': new Map(LOJAS['2014'].map((i) => [i.id, i])), '2024': new Map(LOJAS['2024'].map((i) => [i.id, i])) }

/** Compras: id → quantos lotes. */
export type Compras = Record<string, number>

const validas = (compras: Compras | undefined, edicao: Edicao): [ItemDaLoja, number][] =>
  Object.entries(compras ?? {}).flatMap(([id, n]) => {
    const item = POR_ID[edicao].get(id)
    return item && Number.isInteger(n) && n > 0 ? [[item, n] as [ItemDaLoja, number]] : []
  })

export const custoDasCompras = (compras: Compras | undefined, edicao: Edicao = '2014'): number => validas(compras, edicao).reduce((soma, [i, n]) => soma + i.precoPc * n, 0)

export interface EscolhasDaCompra {
  classeId: string
  antecedenteId: string
  equipamento: Record<string, number>
  comprarComOuro?: boolean
  ouroRolado?: number
  compras?: Compras
}

/** Quanto ouro há para gastar nestas escolhas, ou null se o equipamento não é comprado. */
export function compraDisponivel(e: EscolhasDaCompra): { ouro: number; substituiTudo: boolean } | null {
  const classe = obterClasse(e.classeId)
  const opcoes = classe.equipamentoEscolhas.map((x) => x.opcoes[e.equipamento[x.id] ?? 0])
  if (edicaoDoItem(classe) === '2024') {
    const daClasse = opcoes.reduce((soma, o) => soma + (o?.moedasPo ?? 0), 0)
    const ouro = obterAntecedente(e.antecedenteId).moedasPo + daClasse
    return ouro > 0 ? { ouro, substituiTudo: false } : null
  }
  if (e.comprarComOuro && e.ouroRolado && RIQUEZA_INICIAL[e.classeId]) return { ouro: e.ouroRolado, substituiTudo: true }
  return null
}

/** As compras que valem (cabem no ouro) já em unidades, e o troco em peças de cobre. */
export function resultadoDaCompra(e: EscolhasDaCompra) {
  const compra = compraDisponivel(e)
  if (!compra) return null
  const edicao = edicaoDoItem(obterClasse(e.classeId))
  const custo = custoDasCompras(e.compras, edicao)
  const cabe = custo <= compra.ouro * 100
  const itens = cabe ? validas(e.compras, edicao).map(([i, n]) => ({ itemId: i.id, quantidade: n * i.lote })) : []
  const trocoPc = compra.ouro * 100 - (cabe ? custo : 0)
  return { ...compra, itens, trocoPc }
}

export const emMoedas = (pc: number) => ({ po: Math.floor(pc / 100), pp: Math.floor((pc % 100) / 10), pc: pc % 10 })
