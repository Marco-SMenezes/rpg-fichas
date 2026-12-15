import { describe, expect, it } from 'vitest'
import { pesoDasMoedas, pesoTotal } from './ficha'

describe('peso das moedas', () => {
  it('cinquenta moedas pesam meio quilo', () => {
    expect(pesoDasMoedas({ pc: 10, pp: 10, pe: 10, po: 10, pl: 10 })).toBeCloseTo(0.5)
  })
  it('entra na carga total', () => {
    expect(pesoTotal([], { pc: 0, pp: 0, pe: 0, po: 100, pl: 0 })).toBe(1)
  })
})
