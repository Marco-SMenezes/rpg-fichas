import { describe, expect, it } from 'vitest'
import { buscar } from './busca'

const notas = [
  { titulo: 'Taverna', texto: 'O **taverneiro** sabe do Dragão.' },
  { titulo: 'Dragão Vermelho', texto: 'Mora na montanha.' },
  { titulo: 'Outra', texto: 'nada' },
]

describe('buscar', () => {
  it('ignora acento e maiúsculas, e põe quem bate no título primeiro', () => {
    const r = buscar(notas, 'DRAGAO')
    expect(r.map((x) => x.nota.titulo)).toEqual(['Dragão Vermelho', 'Taverna'])
    expect(r[1]?.trecho).toContain('Dragão')
  })
  it('exige todas as palavras e tira a marcação do trecho', () => {
    expect(buscar(notas, 'taverneiro dragao').map((x) => x.nota.titulo)).toEqual(['Taverna'])
    expect(buscar(notas, 'taverneiro')[0]?.trecho).not.toContain('*')
    expect(buscar(notas, '   ')).toEqual([])
  })
})
