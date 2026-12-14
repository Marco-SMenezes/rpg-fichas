import { describe, expect, it } from 'vitest'
import { ordenar } from './ordem'

describe('ordem das anotações', () => {
  it('ordena pelo número e mantém a ordem de criação nos empates', () => {
    const l = [{ id: 'a', ordem: 0 }, { id: 'b', ordem: 0 }, { id: 'c', ordem: -1 }, { id: 'd' }]
    expect(ordenar(l).map((x) => x.id)).toEqual(['c', 'a', 'b', 'd'])
  })
})
