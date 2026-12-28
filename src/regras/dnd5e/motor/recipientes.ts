import { buscarItem, capacidadeDoCatalogo } from '../dados/equipamento'
import type { ItemInventario } from '../tipos'

type Edicao = '2014' | '2024'
export type Recipiente = NonNullable<ItemInventario['recipiente']>

/**
 * Como o item guarda outros, ou nada. O que foi marcado à mão vale mais que o catálogo (`null` = desmarcado).
 * Bolsa guardada dentro de outra não guarda nada enquanto está lá: só há um nível.
 */
export function recipienteDe(inventario: ItemInventario[], item: ItemInventario, edicao: Edicao): Recipiente | undefined {
  if (item.dentroDe && inventario.some((x) => x.uid === item.dentroDe && x.recipiente !== null)) return undefined
  if (item.recipiente !== undefined) return item.recipiente ?? undefined
  const capacidade = item.itemId ? capacidadeDoCatalogo(item.itemId, edicao) : undefined
  return capacidade ? { capacidade: capacidade * Math.max(1, item.quantidade), semPeso: false } : undefined
}

export function pesoDentro(inventario: ItemInventario[], uid: string): number {
  return Math.round(inventario.filter((x) => x.dentroDe === uid).reduce((n, x) => n + x.peso * x.quantidade, 0) * 100) / 100
}

/** O que dá para pôr neste recipiente: fica de fora o que está vestido, o que já está lá e outra bolsa com coisas dentro. */
export function podeGuardarEm(inventario: ItemInventario[], recipiente: ItemInventario, edicao: Edicao): ItemInventario[] {
  return inventario.filter(
    (i) =>
      i.uid !== recipiente.uid &&
      i.dentroDe !== recipiente.uid &&
      !(i.equipado && i.itemId && buscarItem(i.itemId)?.tipo === 'armadura') &&
      !(recipienteDe(inventario, i, edicao) && inventario.some((x) => x.dentroDe === i.uid)),
  )
}

/** Põe os itens no recipiente (ou de volta "comigo", sem `dentroDe`). Arma guardada sai dos ataques. */
export function guardarItens(inventario: ItemInventario[], uids: string[], dentroDe: string | undefined): ItemInventario[] {
  return inventario.map((i) => {
    if (!uids.includes(i.uid)) return i
    const eArma = !!i.arma || (!!i.itemId && buscarItem(i.itemId)?.tipo === 'arma')
    return { ...i, dentroDe, ...(dentroDe && eArma ? { guardado: true } : {}) }
  })
}

/** Marca ou desmarca "Vestindo". Vestir uma armadura tira a outra; o mesmo com o escudo. */
export function vestir(inventario: ItemInventario[], uid: string, equipado: boolean): ItemInventario[] {
  const tipoDe = (i: ItemInventario) => {
    const def = i.itemId ? buscarItem(i.itemId) : undefined
    return def?.tipo === 'armadura' ? (def.categoria === 'escudo' ? 'escudo' : 'corpo') : null
  }
  const alvo = inventario.find((i) => i.uid === uid)
  const tipo = alvo && equipado ? tipoDe(alvo) : null
  return inventario.map((i) => (i.uid === uid ? { ...i, equipado } : tipo && i.equipado && tipoDe(i) === tipo ? { ...i, equipado: false } : i))
}
