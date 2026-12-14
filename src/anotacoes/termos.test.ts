import { describe, expect, it } from 'vitest'
import { marcarTermos, montarIndice } from './termos'

const indice = montarIndice([
  { tipo: 'magia', id: 'bola-de-fogo', nome: 'Bola de Fogo' },
  { tipo: 'magia', id: 'fogo', nome: 'Fogo Fátuo' },
  { tipo: 'condicao', id: 'cego', nome: 'Cego' },
  { tipo: 'monstro', id: 'orc', nome: 'Orc' },
])

describe('marcarTermos', () => {
  it('acha termos por palavra inteira, ignorando acento e maiúsculas', () => {
    const r = marcarTermos('Soltou BOLA DE FOGO e o fogo fatuo; ficou cego.', indice)
    expect(r.filter((p) => 'termo' in p).map((p) => 'termo' in p && p.termo.id)).toEqual(['bola-de-fogo', 'fogo', 'cego'])
    expect(r.map((p) => p.v).join('')).toBe('Soltou BOLA DE FOGO e o fogo fatuo; ficou cego.')
  })
  it('não liga no meio de palavra nem nomes curtos demais', () => {
    expect(marcarTermos('cegonha e Orc', indice).some((p) => 'termo' in p)).toBe(false)
  })
})
