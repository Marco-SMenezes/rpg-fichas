import { describe, expect, it } from 'vitest'
import { alternarConcentracao, definirDuracao, esquecer, fimDoTurno, NOTAS_VAZIAS } from './notas'

describe('duração das condições', () => {
  it('perde uma rodada no fim do turno de quem tem a condição e acaba em zero', () => {
    let n = definirDuracao(NOTAS_VAZIAS, 'a', 'Amedrontado', 2)
    n = definirDuracao(n, 'a', 'Caído', 1)
    const r1 = fimDoTurno(n, 'a')
    expect(r1.acabaram).toEqual(['Caído'])
    expect(r1.notas.duracoes.a).toEqual({ Amedrontado: 1 })
    const r2 = fimDoTurno(r1.notas, 'a')
    expect(r2.acabaram).toEqual(['Amedrontado'])
    expect(r2.notas.duracoes).toEqual({})
  })
  it('o turno de outra pessoa não conta', () => {
    const n = definirDuracao(NOTAS_VAZIAS, 'a', 'Amedrontado', 2)
    expect(fimDoTurno(n, 'b').notas).toBe(n)
    expect(fimDoTurno(n, null).acabaram).toEqual([])
  })
  it('sem número, a duração é apagada', () => {
    const n = definirDuracao(definirDuracao(NOTAS_VAZIAS, 'a', 'Cego', 3), 'a', 'Cego', null)
    expect(n.duracoes).toEqual({})
  })
})

describe('concentração e saída', () => {
  it('liga, desliga e esquece quem sai', () => {
    let n = alternarConcentracao(NOTAS_VAZIAS, 'a', true)
    n = alternarConcentracao(n, 'a', true)
    expect(n.concentrando).toEqual(['a'])
    n = definirDuracao(n, 'a', 'Cego', 2)
    expect(esquecer(n, 'a')).toEqual(NOTAS_VAZIAS)
    expect(alternarConcentracao(n, 'a', false).concentrando).toEqual([])
  })
})
