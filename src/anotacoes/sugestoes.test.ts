import { describe, expect, it } from 'vitest'
import { aplicarSugestao, sugerir } from './sugestoes'

const alvos = {
  personagens: [
    { nome: 'Thorin', href: '#a' },
    { nome: 'Aragorn', href: '#b' },
  ],
  notas: [{ titulo: 'Taverna do Javali', href: '#c' }],
}

describe('sugerir', () => {
  it('sugere personagens depois do @ e troca o trecho digitado', () => {
    const texto = 'oi @th'
    const s = sugerir(texto, texto.length, alvos)!
    expect(s.itens.map((i) => i.rotulo)).toEqual(['Thorin'])
    expect(aplicarSugestao(texto, s, s.itens[0]!).texto).toBe('oi @Thorin ')
  })
  it('sugere anotações depois de [[', () => {
    const texto = 'ver [[jav'
    const s = sugerir(texto, texto.length, alvos)!
    expect(aplicarSugestao(texto, s, s.itens[0]!).texto).toBe('ver [[Taverna do Javali]]')
  })
  it('não sugere fora de uma menção', () => {
    expect(sugerir('a@b', 3, alvos)).toBeNull()
    expect(sugerir('texto comum', 5, alvos)).toBeNull()
  })
})
