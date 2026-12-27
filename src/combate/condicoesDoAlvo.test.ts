import { describe, expect, it } from 'vitest'
import { avisoDoAlvo, efeitoDasCondicoesDoAlvo } from './condicoesDoAlvo'
import { efeitoDoDano } from './dano'

describe('condições do alvo', () => {
  it('caído: vantagem de perto e desvantagem de longe', () => {
    expect(efeitoDasCondicoesDoAlvo(['Caído'], true).vantagem).toEqual(['alvo caído'])
    expect(efeitoDasCondicoesDoAlvo(['Caído'], false).desvantagem).toEqual(['alvo caído'])
    expect(efeitoDasCondicoesDoAlvo(['Caído'], null)).toEqual({ vantagem: [], desvantagem: [], acertoCritico: false })
  })
  it('atordoado dá vantagem, invisível dá desvantagem, envenenado não muda', () => {
    expect(efeitoDasCondicoesDoAlvo(['Atordoado', 'Invisível', 'Envenenado'], true)).toEqual({
      vantagem: ['alvo atordoado'],
      desvantagem: ['alvo invisível'],
      acertoCritico: false,
    })
  })
  it('paralisado de perto é crítico', () => {
    expect(efeitoDasCondicoesDoAlvo(['Paralisado'], true).acertoCritico).toBe(true)
    expect(efeitoDasCondicoesDoAlvo(['Paralisado'], false).acertoCritico).toBe(false)
    expect(avisoDoAlvo(['Envenenado'])).toBe('')
  })
  it('a resistência com o nome de 2024 vale para o tipo do ataque', () => {
    const d = { resistencias: 'ígneo; gélido; trovão', imunidades: 'venenoso', vulnerabilidades: '' }
    expect(efeitoDoDano(d, 'fogo')).toBe('resistencia')
    expect(efeitoDoDano(d, 'frio')).toBe('resistencia')
    expect(efeitoDoDano(d, 'trovejante')).toBe('resistencia')
    expect(efeitoDoDano(d, 'veneno')).toBe('imunidade')
  })
})
