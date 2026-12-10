/**
 * Livros de onde vêm as regras. Cada item de dados pode dizer de qual livro veio (`fonte`);
 * sem `fonte`, vale o Livro do Jogador 2014. A campanha liga os outros livros pelas opções.
 * Aqui ficam só nomes e siglas; o conteúdo de cada livro entra nas etapas seguintes.
 */
import type { Pagina } from './tipos'

export type LivroId = 'phb14' | 'xge' | 'tce' | 'phb24'

export interface Livro {
  id: LivroId
  nome: string
  /** Aparece junto da página ("GXT p. 12"). */
  sigla: string
  edicao: '2014' | '2024'
  /** Livro de regras principal da edição (os outros são suplementos). */
  base: boolean
  /** Já tem conteúdo no site. Só estes aparecem como opção na campanha. */
  conteudo: boolean
}

export const LIVROS: Livro[] = [
  { id: 'phb14', nome: 'Livro do Jogador (2014)', sigla: 'LdJ', edicao: '2014', base: true, conteudo: true },
  { id: 'xge', nome: 'Guia de Xanathar para Todas as Coisas', sigla: 'GXT', edicao: '2014', base: false, conteudo: false },
  { id: 'tce', nome: 'Caldeirão de Tasha para Tudo', sigla: 'CTT', edicao: '2014', base: false, conteudo: false },
  { id: 'phb24', nome: 'Livro do Jogador (2024)', sigla: 'LdJ24', edicao: '2024', base: false, conteudo: false },
]

export const LIVRO_BASE: LivroId = 'phb14'

/** Chave da opção da campanha que liga o livro (guardada em `campanhas.opcoes`). */
export const chaveDoLivro = (id: LivroId): string => `livro-${id}`

export const fonteDe = (item: { fonte?: LivroId }): LivroId => item.fonte ?? LIVRO_BASE

/** Livros ativos: o base sempre, mais os que a campanha ligou. Chave desconhecida é ignorada. */
export function livrosAtivos(opcoes: Record<string, boolean> | undefined): LivroId[] {
  const ligados = LIVROS.filter((l) => l.id !== LIVRO_BASE && opcoes?.[chaveDoLivro(l.id)] === true).map((l) => l.id)
  return [LIVRO_BASE, ...ligados]
}

/**
 * Esconde o que é de livro desligado. `jaTem` mantém visível o que o personagem já escolheu:
 * desligar um livro nunca tira nada de quem já usa.
 */
export function filtrarPorLivros<T extends { fonte?: LivroId }>(lista: T[], ativos: LivroId[], jaTem?: (item: T) => boolean): T[] {
  return lista.filter((x) => ativos.includes(fonteDe(x)) || jaTem?.(x) === true)
}

export function siglaDaPagina(item: { fonte?: LivroId; pagina: Pagina }): string {
  const sigla = LIVROS.find((l) => l.id === fonteDe(item))?.sigla ?? ''
  return item.pagina == null ? sigla : `${sigla} p. ${item.pagina}`
}
