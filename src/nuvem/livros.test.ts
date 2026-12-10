import { describe, expect, it } from 'vitest'
import { lerCopiaDoLivro } from './livros'

const guarda = (valor: string | null) => ({ getItem: () => valor })

describe('cópia do livro no aparelho', () => {
  it('lê a cópia guardada', () => {
    expect(lerCopiaDoLivro('xge', guarda('{"versao":2,"dados":{"a":1}}'))).toEqual({ versao: 2, dados: { a: 1 } })
  })
  it('devolve nulo sem cópia, com texto estragado ou sem versão válida', () => {
    expect(lerCopiaDoLivro('xge', guarda(null))).toBeNull()
    expect(lerCopiaDoLivro('xge', guarda('{estragado'))).toBeNull()
    expect(lerCopiaDoLivro('xge', guarda('{"versao":0,"dados":{}}'))).toBeNull()
    expect(lerCopiaDoLivro('xge', guarda('{"dados":{}}'))).toBeNull()
  })
})
