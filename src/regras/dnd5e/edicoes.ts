/**
 * Edições das regras (2014 e 2024). A ficha guarda a sua (`edicao`, ausente = 2014);
 * a campanha diz quais edições aceita, em `campanhas.opcoes` (ausente = aceita as duas).
 * Ficha de edição não aceita é só avisada: nada é removido sozinho.
 */
import { LIVROS, fonteDe, type LivroId } from './livros'

export type Edicao = '2014' | '2024'

export const EDICAO_PADRAO: Edicao = '2014'
export const EDICOES: Edicao[] = ['2014', '2024']
const TODAS = EDICOES

/** Chave da opção da campanha: `false` bloqueia a edição, ausente aceita. */
export const chaveDaEdicao = (e: Edicao): string => `edicao-${e}`

export const edicaoDaFicha = (f: { edicao?: Edicao }): Edicao => f.edicao ?? EDICAO_PADRAO

export function edicoesAceitas(opcoes: Record<string, boolean> | undefined): Edicao[] {
  const aceitas = TODAS.filter((e) => opcoes?.[chaveDaEdicao(e)] !== false)
  return aceitas.length > 0 ? aceitas : [...TODAS]
}

export const edicaoAceita = (f: { edicao?: Edicao }, opcoes: Record<string, boolean> | undefined): boolean =>
  edicoesAceitas(opcoes).includes(edicaoDaFicha(f))

export function avisoDeEdicao(f: { edicao?: Edicao }, opcoes: Record<string, boolean> | undefined): string | null {
  if (edicaoAceita(f, opcoes)) return null
  return `Esta ficha usa as regras de ${edicaoDaFicha(f)}, que a campanha não aceita. Ela fica na campanha até o mestre mudar a opção.`
}

/** Edição das regras de um item, pelo livro de onde veio. */
export const edicaoDoItem = (item: { fonte?: LivroId }): Edicao => LIVROS.find((l) => l.id === fonteDe(item))?.edicao ?? EDICAO_PADRAO
