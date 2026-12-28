import { useSyncExternalStore } from 'react'
import { assinarMeusLivros, meusLivros } from '../armazenamento/meusLivros'
import { aoMudarOsLivros, versaoDosLivros } from '../nuvem/livros'
import { monstrosDosLivros } from '../regras/dnd5e/dados/monstros/dosLivros'
import { comLivroDaEdicao, livrosAtivos, type LivroId } from '../regras/dnd5e/livros'
import { edicaoDaFicha } from '../regras/dnd5e/edicoes'
import type { Personagem } from '../regras/dnd5e/tipos'

/**
 * Livros ligados para esta tela: os da campanha (quando a ficha está em uma), mais os que a pessoa ligou neste aparelho.
 * Também redesenha a tela quando um livro termina de baixar.
 */
export function useLivrosAtivos(opcoesDaCampanha?: Record<string, boolean>): LivroId[] {
  const meus = useSyncExternalStore(assinarMeusLivros, meusLivros)
  useSyncExternalStore(aoMudarOsLivros, versaoDosLivros)
  return livrosAtivos({ ...meus, ...opcoesDaCampanha, ...Object.fromEntries(Object.entries(meus).filter(([, v]) => v)) })
}

/** Os livros ligados para as telas de uma ficha: os do aparelho e da campanha, mais o da edição dela. */
export function useLivrosDaFicha(p: Personagem, opcoesDaCampanha?: Record<string, boolean>): LivroId[] {
  return comLivroDaEdicao(useLivrosAtivos(opcoesDaCampanha), edicaoDaFicha(p))
}

/** Os monstros de livro que este aparelho já tem (mudam quando o download da nuvem chega). */
export const useMonstrosDeLivro = () => useSyncExternalStore(aoMudarOsLivros, monstrosDosLivros)
