import { buscarItem } from '../dados/equipamento'
import { emMoedas } from '../loja'
import type { ItemInventario, Personagem } from '../tipos'

type Moedas = Personagem['moedas']

const EM_PC: Moedas = { pc: 1, pp: 10, pe: 50, po: 100, pl: 1000 }
const TIPOS = Object.keys(EM_PC) as (keyof Moedas)[]

/** As moedas atuais, sem as da criação antiga e com as da nova. O que foi gasto continua gasto. */
function trocarMoedas(atuais: Moedas, antigas: Moedas, novas: Moedas): Moedas {
  const soma = { ...atuais }
  for (const t of TIPOS) soma[t] = atuais[t] + novas[t] - antigas[t]
  if (TIPOS.every((t) => soma[t] >= 0)) return soma
  // Faltou um tipo (gastou o ouro e guardou prata): acerta pelo total, sem ficar negativo.
  const total = Math.max(
    0,
    TIPOS.reduce((n, t) => n + soma[t] * EM_PC[t], 0),
  )
  return { pe: 0, pl: 0, ...emMoedas(total) }
}

/** Armadura e escudo ocupam lugares diferentes no corpo. */
function lugar(i: ItemInventario): string | null {
  const c = i.itemId ? buscarItem(i.itemId) : undefined
  return c?.tipo === 'armadura' ? (c.categoria === 'escudo' ? 'escudo' : 'armadura') : null
}

/**
 * Troca o equipamento da criação pelo da ficha refeita. Com o registro `daCriacao`, sai só o que veio de lá (o que foi
 * somado depois na mesma linha fica); ficha antiga não tem o registro e troca inventário e moedas inteiros.
 */
export function refazerEquipamento(original: Personagem, refeita: Personagem): Pick<Personagem, 'inventario' | 'moedas' | 'daCriacao'> {
  const antes = original.daCriacao
  if (!antes) return { inventario: refeita.inventario, moedas: refeita.moedas, daCriacao: refeita.daCriacao }
  const mantidos = original.inventario.flatMap((i) => {
    const inicial = antes.itens[i.uid]
    if (inicial === undefined) return [i]
    return i.quantidade > inicial ? [{ ...i, quantidade: i.quantidade - inicial, equipado: false }] : []
  })
  const ficam = new Set(mantidos.map((i) => i.uid))
  const vestidos = new Set(mantidos.filter((i) => i.equipado).map(lugar))
  return {
    inventario: [
      ...mantidos.map((i) => (i.dentroDe && !ficam.has(i.dentroDe) ? { ...i, dentroDe: undefined } : i)),
      ...refeita.inventario.map((i) => (i.equipado && lugar(i) && vestidos.has(lugar(i)) ? { ...i, equipado: false } : i)),
    ],
    moedas: trocarMoedas(original.moedas, antes.moedas, refeita.moedas),
    daCriacao: refeita.daCriacao,
  }
}
