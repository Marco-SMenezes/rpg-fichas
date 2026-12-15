import { filtrarPorLivros, type LivroId } from '../regras/dnd5e/livros'
import type { EscolhaDeClasse, Habilidade } from '../regras/dnd5e/tipos'
import { filtrarPorLivroEscolhido } from './ordem'

export interface GrupoDeEscolhas {
  rotulo: string
  opcoes: Habilidade[]
}

/** "Invocação Mística 3" e "Instrumento musical 2 de 3" viram o nome da lista, sem o número da vez. */
const semNumero = (rotulo: string) => rotulo.replace(/\s+\d+(\s+de\s+\d+)?$/, '')

/**
 * As listas de opções que a classe (ou subclasse) deixa escolher: estilos de luta, invocações, manobras, metamagias…
 * Escolhas em série (várias invocações) repetem a mesma lista e entram uma vez só; só valem as opções dos livros ligados
 * e dos livros marcados no filtro.
 */
export function gruposDeEscolhas(escolhas: EscolhaDeClasse[] | undefined, ativos: LivroId[], livros: LivroId[]): GrupoDeEscolhas[] {
  const vistas = new Set<string>()
  const grupos: GrupoDeEscolhas[] = []
  for (const e of escolhas ?? []) {
    // Em série, cada vez tem a sua cópia da lista: a lista é a mesma quando o nome sem número e as opções coincidem.
    const chave = `${semNumero(e.rotulo)}|${e.opcoes.length}|${e.opcoes[0]?.id}|${e.opcoes.at(-1)?.id}`
    if (e.idioma || vistas.has(chave)) continue
    vistas.add(chave)
    const opcoes = filtrarPorLivroEscolhido(filtrarPorLivros(e.opcoes, ativos), livros)
    if (opcoes.length < 2) continue
    grupos.push({
      rotulo: semNumero(e.rotulo),
      opcoes: opcoes.map((o) => ({ id: o.id, nome: o.nome, resumo: o.resumo, pagina: e.pagina, ...(o.fonte ? { fonte: o.fonte } : {}) })),
    })
  }
  return grupos
}
