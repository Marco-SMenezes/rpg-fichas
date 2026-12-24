import { describe, expect, it } from 'vitest'
import { fraseDeReacao, lembretesDeReacao } from './lembretes'

describe('lembretes de reação', () => {
  it('pega a frase que começa com Reação e tira o prefixo', () => {
    expect(fraseDeReacao('Fica feliz. Reação: ao sofrer dano de criatura a até 1,5 m, faz um ataque corpo a corpo contra ela.')).toBe(
      'Ao sofrer dano de criatura a até 1,5 m, faz um ataque corpo a corpo contra ela.',
    )
    expect(fraseDeReacao('Reação ao ser atingido a 1,5 m: 2d8 no atacante.')).toBe('Reação ao ser atingido a 1,5 m: 2d8 no atacante.')
    expect(fraseDeReacao('Reação e 2 pontos: soma 1d4 à jogada.')).toBe('Reação e 2 pontos: soma 1d4 à jogada.')
  })

  it('ignora quem só cita reação no meio da frase e repetidos', () => {
    expect(fraseDeReacao('Usa a sua reação para algo.')).toBeNull()
    expect(fraseDeReacao('Nada aqui.')).toBeNull()
    const l = lembretesDeReacao([
      { nome: 'A', origem: 'X', resumo: 'Reação: faz algo.' },
      { nome: 'A', origem: 'Y', resumo: 'Reação: faz algo.' },
      { nome: 'B', origem: 'X', resumo: 'Passivo.' },
    ])
    expect(l).toEqual([{ nome: 'A', origem: 'X', texto: 'Faz algo.' }])
  })

  it('corta frase muito longa', () => {
    expect(fraseDeReacao(`Reação: ${'a'.repeat(300)}.`)!.length).toBeLessThanOrEqual(130)
  })
})
