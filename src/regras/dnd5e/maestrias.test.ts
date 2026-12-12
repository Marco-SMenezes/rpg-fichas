import { afterEach, describe, expect, it } from 'vitest'
import { ARMAS } from './dados/equipamento'
import { MAESTRIAS, PROPRIEDADES_DE_MAESTRIA, maestriaDaArma, maestriaEscolhida } from './maestrias'
import { descarregarLivro, registrarLivro } from './registroDeLivros'

afterEach(() => descarregarLivro('phb24'))

describe('Maestria em arma', () => {
  it('conhece as oito propriedades, cada uma com nome e resumo', () => {
    expect(PROPRIEDADES_DE_MAESTRIA.map((p) => p.id).sort()).toEqual([
      'afligir',
      'agil',
      'derrubar',
      'drenar',
      'empurrar',
      'garantido',
      'lentidao',
      'trespassar',
    ])
    for (const p of PROPRIEDADES_DE_MAESTRIA) {
      expect(p.nome.length).toBeGreaterThan(2)
      expect(p.resumo.length).toBeGreaterThan(10)
    }
  })

  it('sem livro 2024 nenhuma arma tem maestria', () => {
    expect(maestriaDaArma('adaga')).toBeNull()
    expect(Object.keys(MAESTRIAS)).toHaveLength(0)
  })

  it('o livro dá a maestria de cada arma; descarregar tira tudo', () => {
    const r = registrarLivro('phb24', { maestrias: { adaga: 'agil', espadaLonga: 'drenar' } })
    expect(r.maestrias).toBe(2)
    expect(maestriaDaArma('adaga')?.nome).toBe('Ágil')
    expect(maestriaDaArma('espadaLonga')?.id).toBe('drenar')
    descarregarLivro('phb24')
    expect(maestriaDaArma('adaga')).toBeNull()
  })

  it('recusa arma que não existe e propriedade desconhecida, sem derrubar o resto', () => {
    const r = registrarLivro('phb24', { maestrias: { adaga: 'agil', espadaDeLuz: 'drenar', machadinha: 'voar' } })
    expect(r.maestrias).toBe(1)
    expect(r.ignorados).toHaveLength(2)
  })

  it('a maestria só vale para a arma que o personagem escolheu', () => {
    registrarLivro('phb24', { maestrias: { adaga: 'agil', espadaLonga: 'drenar' } })
    expect(maestriaEscolhida('adaga', { maestriasEscolhidas: ['adaga'] })?.id).toBe('agil')
    expect(maestriaEscolhida('espadaLonga', { maestriasEscolhidas: ['adaga'] })).toBeNull()
    expect(maestriaEscolhida('adaga', {})).toBeNull()
  })

  it('arma conhecida existe no catálogo', () => {
    expect(ARMAS.some((a) => a.id === 'adaga')).toBe(true)
  })
})
