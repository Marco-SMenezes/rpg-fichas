import { describe, expect, it } from 'vitest'
import { avaliarEncontro, limiaresDoGrupo, multiplicadorDeQuantidade } from './dificuldade'

describe('dificuldade do encontro (LdM 2014)', () => {
  it('soma os limiares dos presentes', () => {
    expect(limiaresDoGrupo([3, 3, 3, 3])).toEqual({ facil: 300, medio: 600, dificil: 900, mortal: 1600 })
    expect(limiaresDoGrupo([1, 5])).toEqual({ facil: 275, medio: 550, dificil: 825, mortal: 1200 })
  })

  it('multiplica pela quantidade e ajusta pelo tamanho do grupo', () => {
    expect(multiplicadorDeQuantidade(1, 4)).toBe(1)
    expect(multiplicadorDeQuantidade(2, 4)).toBe(1.5)
    expect(multiplicadorDeQuantidade(4, 4)).toBe(2)
    expect(multiplicadorDeQuantidade(8, 4)).toBe(2.5)
    expect(multiplicadorDeQuantidade(15, 4)).toBe(4)
    expect(multiplicadorDeQuantidade(1, 2)).toBe(1.5)
    expect(multiplicadorDeQuantidade(1, 6)).toBe(0.5)
    expect(multiplicadorDeQuantidade(15, 2)).toBe(4)
  })

  it('3 goblins e 1 bugbear contra 4 jogadores de nível 3: médio, 700 XP ajustado', () => {
    const r = avaliarEncontro([3, 3, 3, 3], [{ xp: 50, quantidade: 3 }, { xp: 200, quantidade: 1 }])
    expect(r).toMatchObject({ dificuldade: 'medio', xpBase: 350, multiplicador: 2, xpAjustado: 700, xpPorJogador: 87 })
  })

  it('classifica nas fronteiras', () => {
    const g = [3, 3, 3, 3]
    const d = (xp: number) => avaliarEncontro(g, [{ xp, quantidade: 1 }]).dificuldade
    expect([d(299), d(300), d(600), d(900), d(1600)]).toEqual(['trivial', 'facil', 'medio', 'dificil', 'mortal'])
  })

  it('sem jogadores ou sem monstros é trivial e não quebra', () => {
    expect(avaliarEncontro([], [{ xp: 100, quantidade: 1 }]).dificuldade).toBe('trivial')
    expect(avaliarEncontro([3], [])).toMatchObject({ dificuldade: 'trivial', xpBase: 0, xpAjustado: 0 })
  })
})
