/**
 * Livros que esta pessoa liga neste aparelho (valem na criação e nas fichas fora de campanha).
 * Fichas em campanha também respeitam os livros que o mestre ligou na campanha.
 */
import { LIVROS, chaveDoLivro, type LivroId } from '../regras/dnd5e/livros'

const CHAVE = 'tomo:meus-livros'
const ouvintes = new Set<() => void>()

function ler(): Record<string, boolean> {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as unknown
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x === true))
  } catch {
    return {}
  }
}

let cache = ler()

export const meusLivros = (): Record<string, boolean> => cache
export const assinarMeusLivros = (f: () => void) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}

export function ligarLivro(id: LivroId, ligado: boolean): void {
  const chave = chaveDoLivro(id)
  const novo = { ...cache }
  if (ligado) novo[chave] = true
  else delete novo[chave]
  cache = novo
  try {
    localStorage.setItem(CHAVE, JSON.stringify(novo))
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
  ouvintes.forEach((f) => f())
}

/** Livros com conteúdo no site, além do base e dos de `padrao`: os que podem ser ligados. */
export const livrosLigaveis = () => LIVROS.filter((l) => !l.base && l.conteudo && !l.padrao)
