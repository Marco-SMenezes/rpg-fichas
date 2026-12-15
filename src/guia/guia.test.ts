import { describe, expect, it } from 'vitest'
import { cartoesDeEquipamento, cartoesDeRegras } from './cartoes'
import { precoEmMoedas } from './equipamento'
import { alternarFavorito, comFavoritosPrimeiro } from './favoritos'
import { filtrarPorLivroEscolhido, ordenarGuia } from './ordem'
import { mecanicasDeRaca } from './mecanicasDeRaca'
import { CLASSES, RACAS } from '../regras/dnd5e/dados'
import { mecanicasDeClasse } from './mecanicasDeClasse'
import { gruposDeEscolhas } from './escolhasDeClasse'
import { MAESTRIAS } from '../regras/dnd5e/maestrias'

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
    expect(por('guia-aventura')).toMatch(/^Mochila \| 2 po \| 2,5 kg$/m)
    expect(por('guia-aventura')).toMatch(/^Corda de cânhamo \(15 m\) \| 1 po \| 5 kg$/m)
    expect(por('guia-armas')).toMatch(/^Adaga \| Simples, corpo a corpo \| 1d4 perfurante \| 2 po \| 0,5 kg \|/m)
    expect(por('guia-armas')).toMatch(/^Rede \|/m)
    expect(por('guia-armaduras')).toMatch(/^Placas \| Pesada \| 18 \| For 15 \| desvantagem \| 1.500 po \|/m)
    expect(por('guia-ferramentas')).toMatch(/^Ferramentas de ladrão \| 25 po \| 0,5 kg$/m)
    expect(por('guia-montarias')).toMatch(/^Cavalo de guerra \| 400 po \| 18 m \| 270 kg$/m)
  })
  it('o preço volta para a moeda do livro', () => {
    expect(precoEmMoedas(0.5)).toBe('5 pp')
    expect(precoEmMoedas(0.05)).toBe('5 pc')
    expect(precoEmMoedas(25)).toBe('25 po')
    expect(precoEmMoedas(1500)).toBe('1.500 po')
    expect(precoEmMoedas(0)).toBe('—')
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
  it('os itens de aventura saem em ordem alfabética e têm preço e peso', () => {
    const aventura = todas.find((c) => c.id === 'guia-aventura')!.texto.split('\n')
    const uso = aventura.slice(aventura.indexOf('Uso geral') + 2, aventura.indexOf('Munição')).map((l) => l.split(' | ')[0]!)
    expect(uso).toEqual([...uso].sort((a, b) => a.localeCompare(b, 'pt-BR')))
    expect(aventura.join('\n')).toMatch(/^Píton \| 5 pc \| 0,125 kg$/m)
    expect(aventura.join('\n')).toMatch(/^Poção de cura \| 50 po \| 0,25 kg$/m)
  })
})

describe('filtro de livro e ordem do Guia', () => {
  const l = [
    { nome: 'Árvore', fonte: 'xge' as const, n: 2, e: 'Evocação' },
    { nome: 'Zelo', n: 0, e: 'Abjuração' },
    { nome: 'Ásia', fonte: 'phb24' as const, n: 1, e: 'Evocação' },
    { nome: 'Bola', n: 1, e: 'Adivinhação' },
  ]
  it('sem livro marcado mostra tudo; com livros, só deles', () => {
    expect(filtrarPorLivroEscolhido(l, [])).toBe(l)
    expect(filtrarPorLivroEscolhido(l, ['xge', 'srd']).map((x) => x.nome)).toEqual(['Árvore', 'Zelo', 'Bola'])
  })
  it('ordena de A a Z ignorando acento e de Z a A', () => {
    expect(ordenarGuia(l, 'az').map((x) => x.nome)).toEqual(['Árvore', 'Ásia', 'Bola', 'Zelo'])
    expect(ordenarGuia(l, 'za').map((x) => x.nome)).toEqual(['Zelo', 'Bola', 'Ásia', 'Árvore'])
  })
  it('padrão mantém a ordem; livro agrupa na ordem dos livros, A a Z dentro', () => {
    expect(ordenarGuia(l, 'padrao')).toBe(l)
    expect(ordenarGuia(l, 'livro').map((x) => x.nome)).toEqual(['Bola', 'Zelo', 'Árvore', 'Ásia'])
  })
  it('nível e escola desempatam por nome', () => {
    expect(ordenarGuia(l, 'nivel', { nivel: (x) => x.n }).map((x) => x.nome)).toEqual(['Zelo', 'Ásia', 'Bola', 'Árvore'])
    expect(ordenarGuia(l, 'escola', { escola: (x) => x.e }).map((x) => x.nome)).toEqual(['Zelo', 'Bola', 'Árvore', 'Ásia'])
  })
})

describe('mecânicas de raça no Guia', () => {
  it('o anão mostra visão no escuro, resistência e proficiências com nome', () => {
    const anao = RACAS.find((r) => r.id === 'anao')!
    const l = Object.fromEntries(mecanicasDeRaca({ ...anao, idiomas: undefined }))
    expect(l['Visão no escuro']).toBe('18 m')
    expect(l['Resistências']).toContain('veneno')
    expect(l['Proficiências']).toContain('Machado de batalha')
  })
  it('o meio-elfo mostra os atributos e perícias à escolha', () => {
    const l = Object.fromEntries(mecanicasDeRaca(RACAS.find((r) => r.id === 'meio-elfo')!))
    expect(l['Atributos à escolha']).toContain('exceto Carisma')
    expect(l['Perícias à escolha']).toBe('2')
  })
})

describe('mecânicas de classe no Guia', () => {
  it('o mago mostra proficiências, perícias, conjuração e equipamento', () => {
    const l = Object.fromEntries(mecanicasDeClasse(CLASSES.find((c) => c.id === 'mago')!))
    expect(l['Proficiências']).toContain('Adaga')
    expect(l['Perícias']).toMatch(/^2 entre/)
    expect(l['Conjuração']).toContain('conjurador completo, atributo Inteligência')
    expect(l['Equipamento inicial']).toBeTruthy()
  })
  it('o bárbaro não tem conjuração', () => {
    const l = Object.fromEntries(mecanicasDeClasse(CLASSES.find((c) => c.id === 'barbaro')!))
    expect(l['Conjuração']).toBeUndefined()
    expect(l['Proficiências']).toContain('escudos')
  })
})

describe('maestrias de arma no Guia', () => {
  it('sem livro de 2024 não há cartão; com maestrias carregadas, ele traz as propriedades e as armas', () => {
    expect(cartoesDeEquipamento().map((c) => c.id)).not.toContain('guia-maestrias')
    MAESTRIAS.espadaLonga = 'afligir'
    try {
      const c = cartoesDeEquipamento().find((x) => x.id === 'guia-maestrias')!
      expect(c.texto).toContain('Afligir |')
      expect(c.texto).toContain('Espada longa | Afligir')
    } finally {
      delete MAESTRIAS.espadaLonga
    }
  })
})

describe('opções de escolha da classe no Guia', () => {
  it('as invocações do bruxo entram uma vez só, com o nome da lista sem número', () => {
    const bruxo = CLASSES.find((c) => c.id === 'bruxo')!
    const g = gruposDeEscolhas(bruxo.escolhas, ['srd'], [])
    const invocacoes = g.filter((x) => x.rotulo === 'Invocação Mística')
    expect(invocacoes).toHaveLength(1)
    expect(invocacoes[0]!.opcoes.length).toBeGreaterThan(20)
  })
  it('o guerreiro tem os estilos de luta; livro marcado sem opções some', () => {
    const guerreiro = CLASSES.find((c) => c.id === 'guerreiro')!
    expect(gruposDeEscolhas(guerreiro.escolhas, ['srd'], []).some((x) => /estilo/i.test(x.rotulo))).toBe(true)
    expect(gruposDeEscolhas(guerreiro.escolhas, ['srd', 'xge'], ['xge'])).toEqual([])
  })
})
