import { describe, expect, it } from 'vitest'
import { EDICAO_PADRAO, avisoDeEdicao, edicaoAceita, edicaoDaFicha, edicaoDoItem, edicoesAceitas } from './edicoes'

describe('edições aceitas pela campanha', () => {
  it('sem opções, aceita as duas (padrão)', () => {
    expect(edicoesAceitas(undefined)).toEqual(['2014', '2024'])
    expect(edicoesAceitas({})).toEqual(['2014', '2024'])
  })

  it('"só 2014" e "só 2024" bloqueiam a outra edição', () => {
    expect(edicoesAceitas({ 'edicao-2024': false })).toEqual(['2014'])
    expect(edicoesAceitas({ 'edicao-2014': false })).toEqual(['2024'])
  })

  it('nunca fica sem edição: se as duas forem bloqueadas, volta ao padrão', () => {
    expect(edicoesAceitas({ 'edicao-2014': false, 'edicao-2024': false })).toEqual(['2014', '2024'])
  })

  it('ficha sem edição vale 2014', () => {
    expect(EDICAO_PADRAO).toBe('2014')
    expect(edicaoDaFicha({})).toBe('2014')
    expect(edicaoDaFicha({ edicao: '2024' })).toBe('2024')
  })

  it('avisa a ficha de edição não aceita, sem mandar remover', () => {
    const so2014 = { 'edicao-2024': false }
    expect(edicaoAceita({ edicao: '2024' }, so2014)).toBe(false)
    expect(edicaoAceita({}, so2014)).toBe(true)
    expect(avisoDeEdicao({ edicao: '2024' }, so2014)).toMatch(/2024/)
    expect(avisoDeEdicao({}, so2014)).toBeNull()
  })

  it('a edição de um item vem do livro de onde ele veio; sem fonte vale 2014', () => {
    expect(edicaoDoItem({})).toBe('2014')
    expect(edicaoDoItem({ fonte: 'xge' })).toBe('2014')
    expect(edicaoDoItem({ fonte: 'tce' })).toBe('2014')
    expect(edicaoDoItem({ fonte: 'phb24' })).toBe('2024')
  })
})
