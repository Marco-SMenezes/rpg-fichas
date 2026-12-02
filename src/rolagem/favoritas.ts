/** Rolagens favoritas da aba Dados: um nome e uma expressão (ex.: "Ataque da espada", 1d20+5). Ficam neste aparelho. */
import { interpretar } from './rolagem'

export interface RolagemFavorita {
  id: string
  nome: string
  expressao: string
}

export const MAX_FAVORITAS = 20
const CHAVE = 'tomo:dados-favoritas'

/** Lixo no armazenamento vira lista vazia; entradas sem nome ou com expressão inválida são descartadas. */
export function normalizarFavoritas(x: unknown): RolagemFavorita[] {
  if (!Array.isArray(x)) return []
  return x
    .filter((f): f is Record<string, unknown> => !!f && typeof f === 'object')
    .filter((f) => typeof f.id === 'string' && typeof f.nome === 'string' && f.nome.trim() && typeof f.expressao === 'string' && interpretar(f.expressao))
    .map((f) => ({ id: f.id as string, nome: (f.nome as string).trim(), expressao: (f.expressao as string).trim() }))
    .slice(0, MAX_FAVORITAS)
}

export function adicionarFavorita(lista: RolagemFavorita[], nome: string, expressao: string, novoId: () => string): { lista: RolagemFavorita[]; erro: string } {
  const n = nome.trim()
  const e = expressao.trim()
  if (!n) return { lista, erro: 'Dê um nome à rolagem.' }
  if (!interpretar(e)) return { lista, erro: 'Use uma expressão como 1d20+5, 2d6+3 ou 4d6kh3.' }
  if (lista.length >= MAX_FAVORITAS) return { lista, erro: `O limite é ${MAX_FAVORITAS} rolagens favoritas.` }
  if (lista.some((f) => f.nome.toLowerCase() === n.toLowerCase())) return { lista, erro: 'Já existe uma rolagem com esse nome.' }
  return { lista: [...lista, { id: novoId(), nome: n, expressao: e }], erro: '' }
}

export function removerFavorita(lista: RolagemFavorita[], id: string): RolagemFavorita[] {
  return lista.filter((f) => f.id !== id)
}

export function lerFavoritas(): RolagemFavorita[] {
  try {
    return normalizarFavoritas(JSON.parse(localStorage.getItem(CHAVE) ?? '[]'))
  } catch {
    return []
  }
}

export function gravarFavoritas(lista: RolagemFavorita[]) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista))
  } catch {
    // Sem armazenamento: vale só até recarregar.
  }
}
