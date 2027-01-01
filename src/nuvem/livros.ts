/**
 * Dados dos livros guardados na nuvem (tabela `livros_dados`, migração 0027), lidos só por contas aprovadas.
 * Cada livro é baixado uma vez por versão e guardado no aparelho; sem internet vale a cópia guardada.
 */
import { LIVROS, type LivroId } from '../regras/dnd5e/livros'
import { registrarLivro, type DadosDoLivro } from '../regras/dnd5e/registroDeLivros'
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

/**
 * Põe junto das regras, na hora e sem rede, os livros que já estão guardados neste aparelho.
 * Chamar antes de desenhar a primeira tela: uma ficha de livro não pode abrir antes de o livro estar registrado.
 */
export function registrarCopiasGuardadas(armazenamento: Pick<Storage, 'getItem'> = localStorage): void {
  for (const l of LIVROS.filter((x) => !x.base)) {
    const copia = lerCopiaDoLivro(l.id, armazenamento)
    if (!copia || typeof copia.dados !== 'object' || copia.dados === null) continue
    try {
      registrarLivro(l.id, copia.dados as DadosDoLivro)
      versao++
    } catch {
      /* cópia estragada: o download seguinte refaz */
    }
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

/* ---------- Do banco para as regras ---------- */

/** Nomes que os livros escrevem de dois jeitos: o site usa um só. Ids não mudam (há escolhas salvas neles). */
const comNomesPadronizados = (dados: unknown): unknown =>
  JSON.parse(JSON.stringify(dados), (chave, v: unknown) =>
    chave !== 'id' && typeof v === 'string' ? v.replace(/\bContundente\b/g, 'Concussão').replace(/\bcontundente\b/g, 'concussão').replace(/Lidar com Animais/g, 'Adestrar Animais') : v,
  )

let versao = 0
const ouvintes = new Set<() => void>()
export const versaoDosLivros = () => versao
export const aoMudarOsLivros = (f: () => void) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}

/**
 * Baixa os livros que não são o base e os põe junto das regras. Chamar com a conta conectada.
 * Quem não tem o livro na nuvem (ou está sem internet e sem cópia) continua só com o Livro do Jogador.
 */
export async function carregarLivrosDaNuvem(): Promise<void> {
  let mudou = false
  for (const l of LIVROS.filter((x) => !x.base)) {
    const baixado = await carregarLivro(l.id)
    if (!baixado || typeof baixado.dados !== 'object' || baixado.dados === null) continue
    registrarLivro(l.id, comNomesPadronizados(baixado.dados) as DadosDoLivro)
    mudou = true
  }
  if (mudou) {
    versao++
    ouvintes.forEach((f) => f())
  }
}
