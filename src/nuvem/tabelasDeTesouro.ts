/**
 * Tabelas de tesouro dos Livros do Mestre, guardadas na nuvem (tabela `livros_dados`, só contas aprovadas leem) e
 * nunca no repositório. Cada livro é baixado uma vez por versão e guardado no aparelho; sem internet vale a cópia.
 */
import { lerTabelasDeTesouro, type TabelasDeTesouro } from '../regras/dnd5e/motor/sorteioDeTesouro'
import { chamar } from './campanhas'

/** Livros com tabelas de tesouro, na ordem em que aparecem. O id é o de `livros_dados.livro`. */
export const LIVROS_DE_TESOURO = [
  { id: 'dmg14', edicao: '2014', nome: 'Guia do Mestre (2014)' },
  { id: 'dmg24', edicao: '2024', nome: 'Livro do Mestre (2024)' },
] as const

export interface TabelasDoLivro {
  id: string
  edicao: string
  nome: string
  tabelas: TabelasDeTesouro
}

interface Baixado {
  versao: number
  dados: unknown
}

const CHAVE = (id: string) => `tomo:tesouro:${id}`

function lerCopia(id: string, armazenamento: Pick<Storage, 'getItem'>): Baixado | null {
  try {
    const bruto = armazenamento.getItem(CHAVE(id))
    if (!bruto) return null
    const v = JSON.parse(bruto) as Partial<Baixado>
    return typeof v.versao === 'number' && v.versao > 0 && 'dados' in v ? { versao: v.versao, dados: v.dados } : null
  } catch {
    return null
  }
}

async function baixar(id: string, armazenamento: Pick<Storage, 'getItem' | 'setItem'>): Promise<Baixado | null> {
  const copia = lerCopia(id, armazenamento)
  try {
    const linhas = (await chamar((c) =>
      c.from('livros_dados').select('versao, dados').eq('livro', id).order('versao', { ascending: false }).limit(1),
    )) as Baixado[]
    const nova = linhas[0]
    if (!nova) return copia
    if (!copia || nova.versao > copia.versao) {
      try {
        armazenamento.setItem(CHAVE(id), JSON.stringify(nova))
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

/** As tabelas de cada livro que existe na nuvem (ou no aparelho). Livro ausente ou estragado fica de fora. */
export async function carregarTabelasDeTesouro(armazenamento: Pick<Storage, 'getItem' | 'setItem'> = localStorage): Promise<TabelasDoLivro[]> {
  const resultado: TabelasDoLivro[] = []
  for (const l of LIVROS_DE_TESOURO) {
    const b = await baixar(l.id, armazenamento)
    const tabelas = b && lerTabelasDeTesouro(b.dados)
    if (tabelas) resultado.push({ id: l.id, edicao: l.edicao, nome: l.nome, tabelas })
  }
  return resultado
}
