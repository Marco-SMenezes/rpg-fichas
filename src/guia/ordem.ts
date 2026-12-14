import { LIVROS, fonteDe, type LivroId } from '../regras/dnd5e/livros'

export type OrdemDoGuia = 'padrao' | 'az' | 'za' | 'livro' | 'nivel' | 'escola'

export const NOMES_DA_ORDEM: Record<OrdemDoGuia, string> = {
  padrao: 'Padrão',
  az: 'A a Z',
  za: 'Z a A',
  livro: 'Por livro',
  nivel: 'Por nível',
  escola: 'Por escola',
}

/** Sem livro marcado vale tudo; com livros marcados, só o que vem deles. */
export function filtrarPorLivroEscolhido<T extends { fonte?: LivroId }>(lista: T[], escolhidos: LivroId[]): T[] {
  return escolhidos.length === 0 ? lista : lista.filter((x) => escolhidos.includes(fonteDe(x)))
}

const comparar = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
const posicaoDoLivro = (x: { fonte?: LivroId }) => LIVROS.findIndex((l) => l.id === fonteDe(x))

interface Chaves<T> {
  /** Valor numérico do critério "Por nível". */
  nivel?: (x: T) => number
  /** Texto do critério "Por escola". */
  escola?: (x: T) => string
  /** Livro do item, quando não é `fonte` (a classe vale pelo livro de suas subclasses, por exemplo). */
  livro?: (x: T) => { fonte?: LivroId }
}

/** Devolve uma cópia ordenada. "Padrão" mantém a ordem de entrada; os empates seguem de A a Z. */
export function ordenarGuia<T extends { nome: string; fonte?: LivroId }>(lista: T[], ordem: OrdemDoGuia, chaves: Chaves<T> = {}): T[] {
  if (ordem === 'padrao') return lista
  const porNome = (a: T, b: T) => comparar(a.nome, b.nome)
  const por = (criterio: (a: T, b: T) => number) => [...lista].sort((a, b) => criterio(a, b) || porNome(a, b))
  switch (ordem) {
    case 'az':
      return por(() => 0)
    case 'za':
      return por(() => 0).reverse()
    case 'livro': {
      const livroDe = chaves.livro ?? ((x: T) => x)
      return por((a, b) => posicaoDoLivro(livroDe(a)) - posicaoDoLivro(livroDe(b)))
    }
    case 'nivel':
      return chaves.nivel ? por((a, b) => chaves.nivel!(a) - chaves.nivel!(b)) : lista
    case 'escola':
      return chaves.escola ? por((a, b) => comparar(chaves.escola!(a), chaves.escola!(b))) : lista
  }
}
