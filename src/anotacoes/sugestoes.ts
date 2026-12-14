import { normalizar } from './busca'
import type { Alvos } from './formatacao'

export interface Sugestao {
  rotulo: string
  /** O que entra no texto no lugar do que foi digitado. */
  inserir: string
}

export interface Sugestoes {
  /** Trecho do texto que será trocado: [de, ate). */
  de: number
  ate: number
  itens: Sugestao[]
}

const MAXIMO = 6

/** Se o cursor está logo depois de `@algo` ou `[[algo`, devolve as opções que combinam. */
export function sugerir(texto: string, cursor: number, alvos: Alvos): Sugestoes | null {
  const antes = texto.slice(0, cursor)
  const nota = /\[\[([^\]\n[]*)$/.exec(antes)
  if (nota) {
    const q = normalizar(nota[1] ?? '').trim()
    const itens = alvos.notas
      .filter((n) => n.titulo.trim() && normalizar(n.titulo).includes(q))
      .slice(0, MAXIMO)
      .map((n) => ({ rotulo: n.titulo, inserir: `[[${n.titulo.trim()}]]` }))
    return itens.length ? { de: cursor - nota[0].length, ate: cursor, itens } : null
  }
  const pessoa = /(?:^|[\s([{"'“-])@([^\s@[\]]*)$/.exec(antes)
  if (pessoa) {
    const q = normalizar(pessoa[1] ?? '')
    const inicio = cursor - (pessoa[1] ?? '').length - 1
    const itens = alvos.personagens
      .filter((p) => p.nome.trim() && normalizar(p.nome).includes(q))
      .sort((a, b) => Number(normalizar(b.nome).startsWith(q)) - Number(normalizar(a.nome).startsWith(q)))
      .slice(0, MAXIMO)
      .map((p) => ({ rotulo: p.nome, inserir: `@${p.nome.trim()} ` }))
    return itens.length ? { de: inicio, ate: cursor, itens } : null
  }
  return null
}

export function aplicarSugestao(texto: string, s: Sugestoes, item: Sugestao): { texto: string; cursor: number } {
  return { texto: texto.slice(0, s.de) + item.inserir + texto.slice(s.ate), cursor: s.de + item.inserir.length }
}
