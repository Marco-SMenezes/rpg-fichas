import { describe, expect, it } from 'vitest'
import { monstroMorto, mortoNaLinha } from './morte'

describe('mortoNaLinha (a linha do jogador no combate)', () => {
  it('três falhas com 0 PV é morto neste combate', () => {
    expect(mortoNaLinha({ tipo: 'jogador', pv: 0, morte_falhas: 3 })).toBe(true)
  })
  it('duas falhas ainda está morrendo', () => {
    expect(mortoNaLinha({ tipo: 'jogador', pv: 0, morte_falhas: 2 })).toBe(false)
  })
  it('monstro não conta pelos testes, só pela marca da linha', () => {
    expect(mortoNaLinha({ tipo: 'monstro', pv: 0, morte_falhas: 3 })).toBe(false)
    expect(mortoNaLinha({ tipo: 'monstro', morto: true })).toBe(true)
  })
  it('com PV de volta deixa de ser morto, mesmo que as falhas ainda não tenham zerado na linha', () => {
    expect(mortoNaLinha({ tipo: 'jogador', pv: 1, morte_falhas: 3 })).toBe(false)
  })
  it('linha sem os dados (null) não é morta', () => {
    expect(mortoNaLinha({ tipo: 'jogador', pv: null, morte_falhas: null })).toBe(false)
  })
})

describe('monstroMorto', () => {
  it('quem vê a vida decide por ela, na hora', () => {
    expect(monstroMorto({ tipo: 'monstro', morto: false }, { pv: 0, pv_temp: 0 })).toBe(true)
    expect(monstroMorto({ tipo: 'monstro', morto: true }, { pv: 1, pv_temp: 0 })).toBe(false)
  })
  it('PV temporário segura o monstro vivo', () => {
    expect(monstroMorto({ tipo: 'monstro' }, { pv: 0, pv_temp: 3 })).toBe(false)
  })
  it('sem a vida (a mesa), vale a marca da linha', () => {
    expect(monstroMorto({ tipo: 'monstro', morto: true }, null)).toBe(true)
    expect(monstroMorto({ tipo: 'monstro', morto: false }, null)).toBe(false)
  })
  it('jogador nunca é monstro morto', () => {
    expect(monstroMorto({ tipo: 'jogador' }, { pv: 0, pv_temp: 0 })).toBe(false)
  })
})
