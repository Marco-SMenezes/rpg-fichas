import { describe, expect, it } from 'vitest'
import { adicionarFavorita, MAX_FAVORITAS, normalizarFavoritas, removerFavorita } from './favoritas'

let n = 0
const id = () => `f${++n}`

describe('rolagens favoritas', () => {
  it('guarda nome e expressão, sem espaços sobrando', () => {
    const r = adicionarFavorita([], '  Ataque da espada ', ' 1d20 + 5 ', id)
    expect(r.erro).toBe('')
    expect(r.lista).toHaveLength(1)
    expect(r.lista[0]).toMatchObject({ nome: 'Ataque da espada', expressao: '1d20 + 5' })
  })
  it('recusa nome vazio, expressão inválida, nome repetido e passar do limite', () => {
    expect(adicionarFavorita([], '', '1d20', id).erro).toMatch(/nome/i)
    expect(adicionarFavorita([], 'X', 'banana', id).erro).toMatch(/expressão/i)
    const um = adicionarFavorita([], 'Dano', '1d8+3', id).lista
    expect(adicionarFavorita(um, 'dano', '2d6', id).erro).toMatch(/já existe/i)
    const cheia = Array.from({ length: MAX_FAVORITAS }, (_, i) => ({ id: `x${i}`, nome: `N${i}`, expressao: '1d4' }))
    expect(adicionarFavorita(cheia, 'Mais uma', '1d4', id).erro).toMatch(/limite/i)
  })
  it('remove pelo id', () => {
    const l = [
      { id: 'a', nome: 'A', expressao: '1d4' },
      { id: 'b', nome: 'B', expressao: '1d6' },
    ]
    expect(removerFavorita(l, 'a')).toEqual([l[1]])
  })
  it('lixo no armazenamento é descartado', () => {
    expect(normalizarFavoritas('x')).toEqual([])
    expect(normalizarFavoritas([null, { id: 1 }, { id: 'a', nome: 'Boa', expressao: '2d6+1' }, { id: 'b', nome: 'Ruim', expressao: 'zzz' }, { id: 'c', nome: ' ', expressao: '1d4' }])).toEqual([
      { id: 'a', nome: 'Boa', expressao: '2d6+1' },
    ])
  })
})
