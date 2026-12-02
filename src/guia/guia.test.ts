import { describe, expect, it } from 'vitest'
import { cartoesDeEquipamento, cartoesDeRegras } from './cartoes'
import { alternarFavorito, comFavoritosPrimeiro } from './favoritos'

describe('favoritos', () => {
  it('liga e desliga uma chave', () => {
    expect(alternarFavorito([], 'magias:bencao')).toEqual(['magias:bencao'])
    expect(alternarFavorito(['magias:bencao', 'x'], 'magias:bencao')).toEqual(['x'])
  })
  it('favoritos primeiro, o resto na ordem de antes', () => {
    const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
    expect(comFavoritosPrimeiro(l, new Set(['c', 'b']), (x) => x.id).map((x) => x.id)).toEqual(['b', 'c', 'a', 'd'])
    expect(comFavoritosPrimeiro(l, new Set(), (x) => x.id)).toBe(l)
  })
})

describe('cartões do Guia', () => {
  it('as regras rápidas vêm dos cartões padrão e incluem as ações em combate', () => {
    const ids = cartoesDeRegras().map((c) => c.id)
    expect(ids).toContain('padrao-acoes')
    expect(ids).toContain('padrao-viagem')
    expect(ids).not.toContain('padrao-armas')
  })
  it('equipamento tem armas, armaduras e os itens comuns com peso e preço', () => {
    const c = cartoesDeEquipamento()
    expect(c.map((x) => x.id)).toEqual(['padrao-armas', 'padrao-armaduras', 'guia-itens'])
    expect(c[2]!.texto).toMatch(/^Item \| Peso \| Preço$/m)
    expect(c[2]!.texto).toMatch(/^Mochila \| 2,5 kg \| 2 po$/m)
  })
})
