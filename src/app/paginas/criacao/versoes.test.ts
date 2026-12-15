import { describe, expect, it } from 'vitest'
import { CLASSES } from '../../../regras/dnd5e/dados'
import { agruparPorVersao, diferencasDaClasse } from './versoes'

describe('agrupar por versão', () => {
  it('junta item e item-24 e deixa o resto sozinho', () => {
    const lista = [
      { id: 'ladino' },
      { id: 'guerreiro' },
      { id: 'ladino-24', fonte: 'phb24' as const },
      { id: 'artifice', fonte: 'tce' as const },
    ]
    const g = agruparPorVersao(lista)
    expect(g.map((x) => x.versoes.map((v) => v.id))).toEqual([['ladino', 'ladino-24'], ['guerreiro'], ['artifice']])
  })
  it('E5 antes de E5.5 mesmo se o 2024 vier primeiro', () => {
    const g = agruparPorVersao([{ id: 'x-24', fonte: 'phb24' as const }, { id: 'x' }])
    expect(g[0]!.versoes.map((v) => v.id)).toEqual(['x', 'x-24'])
  })
  it('diferenças de classe saem dos dados', () => {
    const c = CLASSES[0]!
    expect(diferencasDaClasse(c, { ...c, dadoDeVida: c.dadoDeVida + 2 }).e5[0]).toContain('Dado de vida')
  })
})
