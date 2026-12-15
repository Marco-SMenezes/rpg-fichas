import { describe, expect, it } from 'vitest'
import { lerVisual, VISUAL_PADRAO } from './visual'

describe('visual das anotações', () => {
  it('sem nada guardado, usa o padrão', () => {
    expect(lerVisual(null)).toEqual(VISUAL_PADRAO)
  })
  it('lê o que foi guardado e ignora valores inválidos', () => {
    expect(lerVisual(JSON.stringify({ fundo: 'pautado', letra: 'enorme', largura: 'estreita' }))).toEqual({ fundo: 'pautado', letra: 'media', largura: 'estreita', mostrarData: true })
  })
  it('guarda a data desligada', () => {
    expect(lerVisual(JSON.stringify({ mostrarData: false })).mostrarData).toBe(false)
  })
  it('texto quebrado volta ao padrão', () => {
    expect(lerVisual('{nao')).toEqual(VISUAL_PADRAO)
  })
})
