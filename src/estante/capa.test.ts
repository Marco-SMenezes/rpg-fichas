import { describe, expect, it } from 'vitest'
import { capaDaCampanha, CAPA_PADRAO, matizDaCapa, matizDoNome, normalizarCapa } from './capa'

describe('capa do livro', () => {
  it('sem escolha, a cor vem do nome e é sempre a mesma', () => {
    expect(matizDoNome('A Mina Perdida')).toBe(matizDoNome('A Mina Perdida'))
    expect(matizDaCapa(CAPA_PADRAO, 'A Mina Perdida')).toBe(matizDoNome('A Mina Perdida'))
  })
  it('a cor escolhida vence a do nome', () => {
    expect(matizDaCapa({ estilo: 'pano', matiz: 200 }, 'Qualquer')).toBe(200)
    expect(matizDaCapa({ estilo: 'couro', matiz: 0 }, 'Qualquer')).toBe(0)
  })
  it('lixo vira capa padrão e o matiz é mantido entre 0 e 359', () => {
    expect(normalizarCapa(null)).toEqual(CAPA_PADRAO)
    expect(normalizarCapa({ estilo: 'x', matiz: 'azul' })).toEqual(CAPA_PADRAO)
    expect(normalizarCapa({ estilo: 'couro', matiz: 400 })).toEqual({ estilo: 'couro', matiz: 40 })
    expect(normalizarCapa({ estilo: 'couro', matiz: -20 })).toEqual({ estilo: 'couro', matiz: 340 })
  })
  it('lê a capa que está guardada na campanha', () => {
    expect(capaDaCampanha({ capa_estilo: 'couro', capa_matiz: 190 })).toEqual({ estilo: 'couro', matiz: 190 })
    expect(capaDaCampanha({ capa_estilo: null, capa_matiz: null })).toEqual(CAPA_PADRAO)
    expect(capaDaCampanha({})).toEqual(CAPA_PADRAO)
  })
})
