import { describe, expect, it } from 'vitest'
import { mortoNaLinha } from './morte'

describe('mortoNaLinha (a linha do jogador no combate)', () => {
  it('três falhas com 0 PV é morto neste combate', () => {
    expect(mortoNaLinha({ tipo: 'jogador', pv: 0, morte_falhas: 3 })).toBe(true)
  })
  it('duas falhas ainda está morrendo', () => {
    expect(mortoNaLinha({ tipo: 'jogador', pv: 0, morte_falhas: 2 })).toBe(false)
  })
  it('monstro nunca conta', () => {
    expect(mortoNaLinha({ tipo: 'monstro', pv: 0, morte_falhas: 3 })).toBe(false)
  })
  it('com PV de volta deixa de ser morto, mesmo que as falhas ainda não tenham zerado na linha', () => {
    expect(mortoNaLinha({ tipo: 'jogador', pv: 1, morte_falhas: 3 })).toBe(false)
  })
  it('linha sem os dados (null) não é morta', () => {
    expect(mortoNaLinha({ tipo: 'jogador', pv: null, morte_falhas: null })).toBe(false)
  })
})
