/**
 * Favoritos do Guia: magias, regras e monstros que a pessoa quer ter à mão. Ficam neste aparelho (localStorage),
 * como lista de chaves "seção:id". Aparecem primeiro nas listas e dá para ver só eles.
 */
import { useSyncExternalStore } from 'react'

const CHAVE = 'tomo:guia-favoritos'

export function alternarFavorito(lista: string[], id: string): string[] {
  return lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]
}

/** Favoritos primeiro, cada grupo na ordem em que estava. */
export function comFavoritosPrimeiro<T>(itens: T[], favoritos: Set<string>, chaveDe: (x: T) => string): T[] {
  if (!favoritos.size) return itens
  return [...itens.filter((x) => favoritos.has(chaveDe(x))), ...itens.filter((x) => !favoritos.has(chaveDe(x)))]
}

function ler(): string[] {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]')
    return Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

let atual: string[] | null = null
const ouvintes = new Set<() => void>()
const instantaneo = () => (atual ??= ler())

function gravar(lista: string[]) {
  atual = lista
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista))
  } catch {
    // Sem armazenamento: vale só até recarregar.
  }
  ouvintes.forEach((f) => f())
}

export function useFavoritos(): { favoritos: Set<string>; alternar: (id: string) => void } {
  const lista = useSyncExternalStore(
    (f) => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    instantaneo,
    () => [],
  )
  return { favoritos: new Set(lista), alternar: (id) => gravar(alternarFavorito(instantaneo(), id)) }
}
