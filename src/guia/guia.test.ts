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
  it('equipamento traz o capítulo todo: moedas, armas, armaduras, aventura, ferramentas, montarias, mercadorias, serviços e pacotes', () => {
    const c = cartoesDeEquipamento()
    expect(c.map((x) => x.id)).toEqual([
      'guia-moedas',
      'guia-armas',
      'guia-armaduras',
      'guia-aventura',
      'guia-ferramentas',
      'guia-montarias',
      'guia-mercadorias',
      'guia-servicos',
      'guia-pacotes',
    ])
    const por = (id: string) => c.find((x) => x.id === id)!.texto
    expect(por('guia-aventura')).toMatch(/^Mochila \| 2,5 kg$/m)
    expect(por('guia-aventura')).toMatch(/^Corda de cânhamo \(15 m\) \| 5 kg$/m)
    expect(por('guia-armas')).toMatch(/^Adaga \| Simples, corpo a corpo \| 1d4 perfurante \| 0,5 kg \|/m)
    expect(por('guia-armas')).toMatch(/^Rede \|/m)
    expect(por('guia-armaduras')).toMatch(/^Placas \| Pesada \| 18 \| For 15 \| desvantagem \| 32,5 kg$/m)
    expect(por('guia-ferramentas')).toMatch(/^Ferramentas de ladrão \| 0,5 kg$/m)
    expect(por('guia-montarias')).toMatch(/^Cavalo de guerra \| 18 m \| 270 kg$/m)
  })
})

describe('dados do equipamento do livro', () => {
  const todas = cartoesDeEquipamento()
  it('toda linha de tabela tem o mesmo número de colunas que o cabeçalho', () => {
    for (const c of todas) {
      let cabecalho = 0
      for (const linha of c.texto.split('\n')) {
        if (!linha.includes(' | ')) {
          cabecalho = 0
          continue
        }
        const colunas = linha.split(' | ').length
        if (!cabecalho) cabecalho = colunas
        expect(colunas, `${c.titulo}: ${linha}`).toBe(cabecalho)
      }
    }
  })
  it('os itens de aventura saem em ordem alfabética e têm peso', () => {
    const aventura = todas.find((c) => c.id === 'guia-aventura')!.texto.split('\n')
    const uso = aventura.slice(aventura.indexOf('Uso geral') + 2, aventura.indexOf('Munição')).map((l) => l.split(' | ')[0]!)
    expect(uso).toEqual([...uso].sort((a, b) => a.localeCompare(b, 'pt-BR')))
    expect(aventura.join('\n')).toMatch(/^Píton \| 0,125 kg$/m)
    expect(aventura.join('\n')).toMatch(/^Poção de cura \| 0,25 kg$/m)
  })
})
