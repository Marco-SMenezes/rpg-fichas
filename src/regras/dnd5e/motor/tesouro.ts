/**
 * Tesouro e butim: divisão de moedas, repartição de itens e aplicação de uma entrega na ficha.
 * Puro, sem rede. Desenho em docs/superpowers/specs/2026-12-16-tesouro-e-butim-design.md.
 */
import type { ItemInventario, ItemMagico, Personagem } from '../tipos'
import { novoId } from './criacao'

export type Moedas = Personagem['moedas']

export const SEM_MOEDAS: Moedas = { pc: 0, pp: 0, pe: 0, po: 0, pl: 0 }

const TIPOS_DE_MOEDA = ['pc', 'pp', 'pe', 'po', 'pl'] as const

/** Item do butim. Gema ou arte é um item com `valorPo` (e peso 0). */
export interface ItemDoButim {
  uid: string
  nome: string
  quantidade: number
  /** Peso unitário em kg. */
  peso: number
  /** Valor unitário em PO (gemas, arte, itens de valor conhecido). */
  valorPo?: number
  /** Id no catálogo de equipamento, quando vem de lá. */
  itemId?: string | null
  magico?: ItemMagico
  cargas?: { atual: number; maximo: number }
  notas?: string
}

/** O que uma ficha recebe: é o conteúdo de um recado de entrega. */
export interface Entrega {
  moedas: Moedas
  itens: ItemDoButim[]
}

const inteiro = (n: number) => Math.max(0, Math.floor(Number.isFinite(n) ? n : 0))

export function somarMoedas(a: Moedas, b: Moedas): Moedas {
  return { pc: a.pc + b.pc, pp: a.pp + b.pp, pe: a.pe + b.pe, po: a.po + b.po, pl: a.pl + b.pl }
}

/** Cada tipo de moeda é dividido em separado; a sobra de cada tipo fica no butim. */
export function dividirMoedas(moedas: Moedas, pessoas: number): { porPessoa: Moedas; sobra: Moedas } {
  const n = Math.max(1, Math.floor(pessoas))
  const porPessoa = { ...SEM_MOEDAS }
  const sobra = { ...SEM_MOEDAS }
  for (const t of TIPOS_DE_MOEDA) {
    const total = inteiro(moedas[t])
    porPessoa[t] = Math.floor(total / n)
    sobra[t] = total - porPessoa[t] * n
  }
  return { porPessoa, sobra }
}

/** Reparte uma quantidade entre n pessoas; quem vem primeiro leva o resto. A soma sempre fecha. */
export function repartirQuantidade(quantidade: number, pessoas: number): number[] {
  const n = Math.max(1, Math.floor(pessoas))
  const q = inteiro(quantidade)
  const base = Math.floor(q / n)
  const resto = q - base * n
  return Array.from({ length: n }, (_, i) => base + (i < resto ? 1 : 0))
}

/** Valor total em PO de moedas e itens com valor (PC 1/100, PP 1/10, PE 1/2, PL 10). */
export function valorEmPo(moedas: Moedas, itens: ItemDoButim[]): number {
  const dasMoedas = moedas.pc / 100 + moedas.pp / 10 + moedas.pe / 2 + moedas.po + moedas.pl * 10
  const dosItens = itens.reduce((n, i) => n + (i.valorPo ?? 0) * i.quantidade, 0)
  return Math.round((dasMoedas + dosItens) * 100) / 100
}

/** Os itens que cada pessoa leva e o que sobra no butim, dada a atribuição `uid do item → quantidades por pessoa`. */
export function aplicarAtribuicao(
  itens: ItemDoButim[],
  atribuicao: Record<string, Record<string, number>>,
): { entregas: Record<string, ItemDoButim[]>; restantes: ItemDoButim[] } {
  const entregas: Record<string, ItemDoButim[]> = {}
  const restantes: ItemDoButim[] = []
  for (const item of itens) {
    const porPessoa = atribuicao[item.uid] ?? {}
    let dado = 0
    for (const [pessoa, q] of Object.entries(porPessoa)) {
      const quantidade = Math.min(inteiro(q), item.quantidade - dado)
      if (quantidade <= 0) continue
      dado += quantidade
      ;(entregas[pessoa] ??= []).push({ ...item, quantidade })
    }
    if (dado < item.quantidade) restantes.push({ ...item, quantidade: item.quantidade - dado })
  }
  return { entregas, restantes }
}

function paraInventario(i: ItemDoButim): ItemInventario {
  return {
    uid: novoId('item'),
    itemId: i.itemId ?? null,
    nome: i.nome,
    quantidade: i.quantidade,
    peso: i.peso,
    equipado: false,
    guardado: true,
    ...(i.magico ? { magico: { ...i.magico, sintonizado: false } } : {}),
    ...(i.cargas ? { cargas: { ...i.cargas } } : {}),
    notas: i.notas ?? '',
  }
}

/** Itens iguais (mesmo nome e id, sem magia, cargas ou notas) somam a quantidade em vez de criar outra linha. */
function empilha(i: ItemInventario): boolean {
  return !i.magico && !i.cargas && !i.notas && !i.recipiente
}

/** Soma as moedas e põe os itens no inventário. Não mexe no que a ficha já tinha. */
export function receberEntrega(p: Personagem, entrega: Entrega): Personagem {
  const inventario = p.inventario.map((i) => ({ ...i }))
  for (const item of entrega.itens) {
    const novo = paraInventario(item)
    const igual = empilha(novo)
      ? inventario.find((x) => empilha(x) && !x.equipado && !x.dentroDe && x.nome === novo.nome && x.itemId === novo.itemId && x.peso === novo.peso)
      : undefined
    if (igual) igual.quantidade += novo.quantidade
    else inventario.push(novo)
  }
  return { ...p, inventario, moedas: somarMoedas(p.moedas, entrega.moedas) }
}

/**
 * Aplica uma entrega do mestre uma vez só: o id fica anotado na ficha, então salvar e confirmar de novo (ou outro aparelho
 * da mesma conta) não soma duas vezes.
 */
export function aplicarEntregaDeTesouro(p: Personagem, e: Entrega & { id: number }): { ficha: Personagem; mudou: boolean } {
  const aplicadas = p.entregasDeTesouroAplicadas ?? []
  if (aplicadas.includes(e.id)) return { ficha: p, mudou: false }
  const ficha = receberEntrega(p, e)
  ficha.entregasDeTesouroAplicadas = [...aplicadas, e.id].slice(-50)
  return { ficha, mudou: true }
}
