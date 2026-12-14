import { describe, expect, it } from 'vitest'
import { mover, ordenar } from './ordem'

describe('ordem das anotações', () => {
  it('ordena pelo número e mantém a ordem de criação nos empates', () => {
    const l = [{ id: 'a', ordem: 0 }, { id: 'b', ordem: 0 }, { id: 'c', ordem: -1 }, { id: 'd' }]
    expect(ordenar(l).map((x) => x.id)).toEqual(['c', 'a', 'b', 'd'])
  })
  it('sobe e desce trocando com a vizinha', () => {
    const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const sim = () => true
    expect(mover(l, 'b', -1, sim)).toEqual(['b', 'a', 'c'])
    expect(mover(l, 'b', 1, sim)).toEqual(['a', 'c', 'b'])
  })
  it('não passa do começo nem do fim', () => {
    const l = [{ id: 'a' }, { id: 'b' }]
    expect(mover(l, 'a', -1, () => true)).toBeNull()
    expect(mover(l, 'b', 1, () => true)).toBeNull()
  })
  it('pula anotações de outras pessoas', () => {
    const l = [{ id: 'a' }, { id: 'x' }, { id: 'b' }]
    expect(mover(l, 'b', -1, (n) => n.id !== 'x')).toEqual(['b', 'x', 'a'])
  })
})
