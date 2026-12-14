import { describe, expect, it } from 'vitest'
import { filtrarPorEtiqueta, nomeDaEtiqueta } from './etiquetas'

describe('etiquetas', () => {
  const notas = [{ etiqueta: 'npc' as const }, { etiqueta: null }, { etiqueta: 'item' as const }]
  it('filtra pela etiqueta, ou devolve tudo sem filtro', () => {
    expect(filtrarPorEtiqueta(notas, 'npc')).toHaveLength(1)
    expect(filtrarPorEtiqueta(notas, null)).toHaveLength(3)
  })
  it('dá o nome de cada etiqueta', () => {
    expect(nomeDaEtiqueta('missao')).toBe('Missão')
    expect(nomeDaEtiqueta(null)).toBe('')
  })
})
