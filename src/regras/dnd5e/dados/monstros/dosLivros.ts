/**
 * Monstros que vêm de livros guardados na nuvem (tabela `livros_dados`): o conteúdo não mora no código.
 * O registro dos livros põe e tira daqui; o bestiário lê.
 */
import type { LivroId } from '../../livros'
import type { Monstro } from './tipos'

const porLivro = new Map<LivroId, Monstro[]>()
let todos: Monstro[] = []

export function definirMonstrosDoLivro(livro: LivroId, lista: Monstro[]): void {
  if (lista.length) porLivro.set(livro, lista)
  else if (!porLivro.delete(livro)) return
  todos = [...porLivro.values()].flat()
}

/** A mesma lista enquanto nada muda (serve de retrato para o React). */
export const monstrosDosLivros = (): Monstro[] => todos
