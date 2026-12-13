import { useSyncExternalStore } from 'react'
import { assinarMeusLivros, meusLivros } from '../armazenamento/meusLivros'
import { aoMudarOsLivros, versaoDosLivros } from '../nuvem/livros'
import { livrosAtivos, type LivroId } from '../regras/dnd5e/livros'

/**
 * Livros ligados para esta tela: os da campanha (quando a ficha está em uma), mais os que a pessoa ligou neste aparelho.
 * Também redesenha a tela quando um livro termina de baixar.
 */
export function useLivrosAtivos(opcoesDaCampanha?: Record<string, boolean>): LivroId[] {
  const meus = useSyncExternalStore(assinarMeusLivros, meusLivros)
  useSyncExternalStore(aoMudarOsLivros, versaoDosLivros)
  return livrosAtivos({ ...meus, ...opcoesDaCampanha, ...Object.fromEntries(Object.entries(meus).filter(([, v]) => v)) })
}
