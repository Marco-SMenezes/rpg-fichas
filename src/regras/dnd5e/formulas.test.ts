import { describe, expect, it } from 'vitest'
import { avaliar, preencher, problemaNaFormula, valorDe } from './formulas'

const v = { nivel: 7, prof: 3, for: 2, des: 3, con: 1, int: 4, sab: 0, car: -1 }

describe('contas de livro', () => {
  it('soma, multiplica e respeita parênteses e sinal', () => {
    expect(avaliar('8+prof+int', v)).toBe(15)
    expect(avaliar('-2*(3+1)', v)).toBe(-8)
    expect(avaliar('5*nivel+con', v)).toBe(36)
  })
  it('funções: min, max, floor, ceil e degrau pelo nível', () => {
    expect(avaliar('max(1,car)', v)).toBe(1)
    expect(avaliar('floor(nivel/2)', v)).toBe(3)
    expect(avaliar('ceil(nivel/2)', v)).toBe(4)
    expect(avaliar('degrau(3,2,5,3,10,5)', v)).toBe(3)
    expect(avaliar('degrau(9,2)', v)).toBe(0)
  })
  it('divisão por zero dá zero', () => expect(avaliar('nivel/0', v)).toBe(0))
  it('preenche o texto só onde há chaves', () => {
    expect(preencher('{degrau(3,2,5,3,10,5)}d6', v)).toBe('3d6')
    expect(preencher('1d6 + {floor(nivel/2)}', v)).toBe('1d6 + 3')
    expect(preencher('sem conta', v)).toBe('sem conta')
  })
  it('valor pode ser número ou conta', () => {
    expect(valorDe(4, v)).toBe(4)
    expect(valorDe('prof*2', v)).toBe(6)
  })
  it('acusa nomes e textos que não são conta, sem executar nada', () => {
    expect(() => avaliar('foo+1', v)).toThrow('nome desconhecido')
    expect(problemaNaFormula('alert(1)')).toBeTruthy()
    expect(problemaNaFormula('1+')).toBeTruthy()
    expect(problemaNaFormula('{prof}d6', true)).toBeNull()
    expect(problemaNaFormula('8+prof+int')).toBeNull()
  })
})
