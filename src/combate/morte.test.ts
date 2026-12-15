import { describe, expect, it } from 'vitest'
import { marcarNaLinha, monstroMorto, mortoNaLinha, testeNaLinha } from './morte'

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

describe('testeNaLinha (aliado sem ficha)', () => {
  const zero = { sucessos: 0, falhas: 0 }
  it('10 ou mais é sucesso; menos de 10 é falha', () => {
    expect(testeNaLinha(zero, 10).marcas).toEqual({ sucessos: 1, falhas: 0 })
    expect(testeNaLinha(zero, 9).marcas).toEqual({ sucessos: 0, falhas: 1 })
  })
  it('1 natural conta duas falhas, sem passar de três', () => {
    expect(testeNaLinha(zero, 1).marcas).toEqual({ sucessos: 0, falhas: 2 })
    expect(testeNaLinha({ sucessos: 1, falhas: 2 }, 1).marcas).toEqual({ sucessos: 1, falhas: 3 })
  })
  it('20 natural devolve 1 PV e zera as marcas', () => {
    expect(testeNaLinha({ sucessos: 1, falhas: 2 }, 20)).toEqual({ marcas: zero, pv: 1 })
  })
  it('o terceiro sucesso devolve 1 PV e zera as marcas', () => {
    expect(testeNaLinha({ sucessos: 2, falhas: 1 }, 15)).toEqual({ marcas: zero, pv: 1 })
  })
  it('quem já tem três falhas não rola mais', () => {
    expect(testeNaLinha({ sucessos: 0, falhas: 3 }, 20)).toEqual({ marcas: { sucessos: 0, falhas: 3 } })
  })
})

describe('marcarNaLinha', () => {
  it('limita de 0 a 3 e desmarcar volta uma casa', () => {
    expect(marcarNaLinha({ sucessos: 0, falhas: 1 }, 'falhas', 5).marcas.falhas).toBe(3)
    expect(marcarNaLinha({ sucessos: 2, falhas: 0 }, 'sucessos', 1).marcas.sucessos).toBe(1)
  })
  it('três sucessos devolvem 1 PV', () => {
    expect(marcarNaLinha({ sucessos: 2, falhas: 0 }, 'sucessos', 3)).toEqual({ marcas: { sucessos: 0, falhas: 0 }, pv: 1 })
  })
})
