/**
 * Dados dos livros guardados na nuvem (tabela `livros_dados`, migração 0027), lidos só por contas aprovadas.
 * Cada livro é baixado uma vez por versão e guardado no aparelho; sem internet vale a cópia guardada.
 */
import type { LivroId } from '../regras/dnd5e/livros'
import { chamar } from './campanhas'

const CHAVE = (livro: LivroId) => `tomo:livro:${livro}`

export interface LivroBaixado {
  versao: number
  dados: unknown
}

/** Lê a cópia guardada no aparelho; devolve nulo se não houver ou se estiver estragada. */
export function lerCopiaDoLivro(livro: LivroId, armazenamento: Pick<Storage, 'getItem'> = localStorage): LivroBaixado | null {
  try {
    const bruto = armazenamento.getItem(CHAVE(livro))
    if (!bruto) return null
    const v = JSON.parse(bruto) as Partial<LivroBaixado>
    return typeof v.versao === 'number' && v.versao > 0 && 'dados' in v ? { versao: v.versao, dados: v.dados } : null
  } catch {
    return null
  }
}

/** Baixa a versão mais nova do livro. Se a nuvem não responde, devolve a cópia do aparelho (ou nulo). */
export async function carregarLivro(
  livro: LivroId,
  armazenamento: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): Promise<LivroBaixado | null> {
  const copia = lerCopiaDoLivro(livro, armazenamento)
  try {
    const linhas = (await chamar((c) =>
      c.from('livros_dados').select('versao, dados').eq('livro', livro).order('versao', { ascending: false }).limit(1),
    )) as LivroBaixado[]
    const nova = linhas[0]
    if (!nova) return copia
    if (!copia || nova.versao > copia.versao) {
      try {
        armazenamento.setItem(CHAVE(livro), JSON.stringify(nova))
      } catch {
        /* aparelho sem espaço: segue sem guardar */
      }
      return nova
    }
    return copia
  } catch {
    return copia
  }
}
