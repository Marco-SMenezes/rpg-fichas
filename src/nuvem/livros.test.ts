import { afterEach, describe, expect, it } from 'vitest'
import { lerCopiaDoLivro, registrarCopiasGuardadas } from './livros'
import { obterAntecedente } from '../regras/dnd5e/dados'
import { descarregarLivro } from '../regras/dnd5e/registroDeLivros'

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

describe('livros guardados no aparelho valem antes da rede', () => {
  const origem = {
    id: 'origem-guardada',
    nome: 'Origem Guardada',
    pagina: 1,
    atributos: ['for', 'con', 'sab'],
    talento: 'alerta',
    pericias: ['atletismo', 'intuicao'],
    ferramentas: [],
    idiomasExtras: 0,
    equipamento: [],
    moedasPo: 50,
    caracteristica: { id: 'og-a', nome: 'Origem', resumo: 'Nada.', pagina: 1 },
  }
  afterEach(() => descarregarLivro('phb24'))

  it('registra a cópia local de imediato, sem esperar a nuvem', () => {
    expect(() => obterAntecedente('origem-guardada')).toThrow()
    const guardado = JSON.stringify({ versao: 3, dados: { antecedentes: [origem] } })
    registrarCopiasGuardadas({ getItem: (k: string) => (k === 'tomo:livro:phb24' ? guardado : null) })
    expect(obterAntecedente('origem-guardada').nome).toBe('Origem Guardada')
  })

  it('cópia estragada ou vazia não derruba a abertura', () => {
    expect(() => registrarCopiasGuardadas({ getItem: () => '{lixo' })).not.toThrow()
    expect(() => registrarCopiasGuardadas({ getItem: () => null })).not.toThrow()
  })
})
