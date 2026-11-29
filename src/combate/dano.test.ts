import { describe, expect, it } from 'vitest'
import { cdDeConcentracao, danoComEfeito, danoDaSalvaguarda, efeitoDoDano } from './dano'

const esqueleto = {
  vulnerabilidades: 'concussão',
  resistencias: '',
  imunidades: 'veneno',
}
const gargula = {
  vulnerabilidades: '',
  resistencias: 'concussão, perfurante e cortante de ataques não mágicos que não sejam de armas de adamante',
  imunidades: 'veneno',
}

describe('efeitoDoDano', () => {
  it('lê vulnerabilidade, resistência e imunidade', () => {
    expect(efeitoDoDano(esqueleto, 'contundente')).toBe('vulnerabilidade')
    expect(efeitoDoDano(esqueleto, 'veneno')).toBe('imunidade')
    expect(efeitoDoDano({ vulnerabilidades: '', resistencias: 'frio, fogo e elétrico', imunidades: '' }, 'Elétrico')).toBe('resistencia')
  })
  it('contundente e concussão são o mesmo tipo', () => {
    expect(efeitoDoDano({ vulnerabilidades: '', resistencias: 'concussão', imunidades: '' }, 'contundente')).toBe('resistencia')
  })
  it('resistência a ataques não mágicos só vale para ataque comum', () => {
    expect(efeitoDoDano(gargula, 'cortante')).toBe('resistencia')
    expect(efeitoDoDano(gargula, 'cortante', true)).toBeNull()
    expect(efeitoDoDano(gargula, 'fogo')).toBeNull()
  })
  it('resistência e vulnerabilidade juntas se anulam; imunidade vence', () => {
    expect(efeitoDoDano({ vulnerabilidades: 'fogo', resistencias: 'fogo', imunidades: '' }, 'fogo')).toBeNull()
    expect(efeitoDoDano({ vulnerabilidades: 'fogo', resistencias: '', imunidades: 'fogo' }, 'fogo')).toBe('imunidade')
  })
  it('tipo vazio ou desconhecido não muda nada', () => {
    expect(efeitoDoDano(esqueleto, '')).toBeNull()
    expect(efeitoDoDano(esqueleto, 'psíquico')).toBeNull()
  })
})

describe('danoComEfeito', () => {
  it('metade arredondada para baixo, dobro e zero', () => {
    expect(danoComEfeito(7, 'resistencia')).toBe(3)
    expect(danoComEfeito(7, 'vulnerabilidade')).toBe(14)
    expect(danoComEfeito(7, 'imunidade')).toBe(0)
    expect(danoComEfeito(7, null)).toBe(7)
  })
})

describe('salvaguarda e concentração', () => {
  it('quem passa toma metade', () => {
    expect(danoDaSalvaguarda(9, true)).toBe(4)
    expect(danoDaSalvaguarda(9, false)).toBe(9)
  })
  it('CD é 10 ou metade do dano', () => {
    expect(cdDeConcentracao(8)).toBe(10)
    expect(cdDeConcentracao(30)).toBe(15)
    expect(cdDeConcentracao(31)).toBe(15)
  })
})
