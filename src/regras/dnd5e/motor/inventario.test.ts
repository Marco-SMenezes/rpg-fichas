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

describe('recipientes e carga variante', () => {
  const item = (uid: string, peso: number, extra = {}) => ({ uid, itemId: null, nome: uid, quantidade: 1, peso, equipado: false, notas: '', ...extra })
  it('conteúdo de recipiente sem peso não conta, o recipiente sim', () => {
    const inv = [item('bolsa', 7.5, { recipiente: { capacidade: 250, semPeso: true } }), item('ouro', 100, { dentroDe: 'bolsa' }), item('espada', 1.5)]
    expect(pesoTotal(inv)).toBe(9)
  })
  it('recipiente comum não tira peso', () => {
    const inv = [item('mochila', 2.5, { recipiente: { capacidade: 15, semPeso: false } }), item('corda', 5, { dentroDe: 'mochila' })]
    expect(pesoTotal(inv)).toBe(7.5)
  })
})
