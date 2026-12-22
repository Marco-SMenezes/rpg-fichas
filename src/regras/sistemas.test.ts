import { describe, expect, it } from 'vitest'
import { regrasDeCampanha } from './sistemas'

describe('opções e liberações por sistema', () => {
  it('sistema sem lista não tem opção nem liberação', () => {
    expect(regrasDeCampanha('personalizada')).toEqual({ opcoes: [], liberacoes: [] })
    expect(regrasDeCampanha('outro')).toEqual({ opcoes: [], liberacoes: [] })
  })
  it('D&D 5e: troca de truques, editar magias e cópia só para mago', () => {
    const r = regrasDeCampanha('dnd5e')
    expect(r.opcoes.map((o) => o.chave)).toEqual(['troca-de-truques', 'edicao-2014', 'edicao-2024', 'livro-phb14', 'livro-xge', 'livro-tce', 'livro-phb24', 'livro-vgm', 'livro-ggr'])
    const para = (classe: string) => r.liberacoes.filter((l) => l.valePara({ classe })).map((l) => l.chave)
    expect(para('mago')).toEqual(['editar-magias', 'copiar-magia'])
    expect(para('bardo')).toEqual(['editar-magias'])
  })
})
