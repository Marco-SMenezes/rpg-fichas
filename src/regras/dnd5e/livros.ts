/**
 * Livros de onde vêm as regras. Cada item de dados pode dizer de qual livro veio (`fonte`);
 * sem `fonte`, vale o SRD 5.1 (o único conteúdo que mora no código aberto). Todo o resto, inclusive o
 * Livro do Jogador 2014 além do SRD, vem da nuvem (tabela `livros_dados`) e a campanha liga pelas opções.
 * Aqui ficam só nomes e siglas.
 */
import type { Pagina } from './tipos'

export type LivroId = 'srd' | 'phb14' | 'xge' | 'tce' | 'phb24' | 'vgm' | 'ggr' | 'mm24'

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
  /** Vale ligado quando a campanha (ou a pessoa) não disse nada; só uma opção explícita desliga. */
  padrao?: boolean
}

export const LIVROS: Livro[] = [
  // O SRD guarda páginas do Livro do Jogador, por isso a sigla é a mesma.
  { id: 'srd', nome: 'Regras básicas (SRD 5.1)', sigla: 'LdJ', edicao: '2014', base: true, conteudo: true },
  { id: 'phb14', nome: 'Livro do Jogador (2014)', sigla: 'LdJ', edicao: '2014', base: false, conteudo: true, padrao: true },
  { id: 'xge', nome: 'Guia de Xanathar para Todas as Coisas', sigla: 'GXT', edicao: '2014', base: false, conteudo: true },
  { id: 'tce', nome: 'Caldeirão de Tasha para Tudo', sigla: 'CTT', edicao: '2014', base: false, conteudo: true },
  { id: 'phb24', nome: 'Livro do Jogador (2024)', sigla: 'LdJ24', edicao: '2024', base: false, conteudo: true },
  { id: 'vgm', nome: 'Guia de Volo e Monstros do Multiverso', sigla: 'GVM', edicao: '2014', base: false, conteudo: true },
  { id: 'ggr', nome: 'Guia de Ravnica para Mestres de Guilda', sigla: 'GRMG', edicao: '2014', base: false, conteudo: true },
  // Só monstros (Bestiário): não traz opção de ficha, por isso não aparece para ligar (`conteudo` falso).
  { id: 'mm24', nome: 'Livro dos Monstros (2024)', sigla: 'LdM24', edicao: '2024', base: false, conteudo: false },
]

export const LIVRO_BASE: LivroId = 'srd'

/** Chave da opção da campanha que liga o livro (guardada em `campanhas.opcoes`). */
export const chaveDoLivro = (id: LivroId): string => `livro-${id}`

export const fonteDe = (item: { fonte?: LivroId }): LivroId => item.fonte ?? LIVRO_BASE

/** Livros ativos: o base sempre, mais os de `padrao` (salvo se desligados) e os que a campanha ligou. Chave desconhecida é ignorada. */
export function livrosAtivos(opcoes: Record<string, boolean> | undefined): LivroId[] {
  const valor = (l: Livro) => opcoes?.[chaveDoLivro(l.id)]
  const ligados = LIVROS.filter((l) => l.id !== LIVRO_BASE && (l.padrao ? valor(l) !== false : valor(l) === true)).map((l) => l.id)
  return [LIVRO_BASE, ...ligados]
}

/**
 * Os livros de uma ficha já criada: os ligados mais o Livro do Jogador 2024 quando ela é de 2024. Sem ele (aparelho novo,
 * onde ninguém ligou o livro) a ficha ficava sem subclasse para escolher e sem magias, e não dava para subir de nível.
 */
export const comLivroDaEdicao = (ativos: LivroId[], edicao: '2014' | '2024'): LivroId[] =>
  edicao === '2024' && !ativos.includes('phb24') ? [...ativos, 'phb24'] : ativos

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
