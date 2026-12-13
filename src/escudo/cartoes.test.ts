import { describe, expect, it } from 'vitest'
import { acrescentarNovosPadroes, blocosDoCartao, blocosFiltrados, cartoesPadrao, moverCartao, normalizarCartoes, novoCartao } from './cartoes'

describe('cartões padrão', () => {
  it('D&D 5e tem os dez cartões, nesta ordem', () => {
    expect(cartoesPadrao('dnd5e').map((c) => c.id)).toEqual([
      'padrao-cds',
      'padrao-pericias',
      'padrao-armas',
      'padrao-armaduras',
      'padrao-condicoes',
      'padrao-acoes',
      'padrao-cobertura',
      'padrao-luz',
      'padrao-descanso',
      'padrao-viagem',
    ])
    expect(cartoesPadrao('personalizada')).toEqual([])
  })
  it('armas saem dos dados do Tomo', () => {
    const armas = cartoesPadrao('dnd5e').find((c) => c.id === 'padrao-armas')!
    expect(armas.texto.split('\n')[0]).toBe('Arma | Dano | Propriedades')
    expect(armas.texto).toMatch(/^Adaga \| 1d4 perfurante \| /m)
  })
  it('perícias dizem o atributo e para que servem', () => {
    const p = cartoesPadrao('dnd5e').find((c) => c.id === 'padrao-pericias')!
    expect(p.texto).toMatch(/^Furtividade \| Des \| .+/m)
    expect(p.texto.split('\n').filter((l) => l.includes(' | '))).toHaveLength(19)
  })
})

describe('normalizar', () => {
  it('nunca salvo → padrões; apagou tudo → vazio; lixo → padrões', () => {
    expect(normalizarCartoes(null, 'dnd5e')).toHaveLength(10)
    expect(normalizarCartoes([], 'dnd5e')).toEqual([])
    expect(normalizarCartoes('x', 'dnd5e')).toHaveLength(10)
    expect(normalizarCartoes([{ id: 'a', titulo: 'T' }, { lixo: 1 }], 'dnd5e')).toEqual([{ id: 'a', titulo: 'T', texto: '', oculto: false }])
  })
})

describe('blocos do cartão', () => {
  it('linhas com " | " viram tabela; completa células que faltam', () => {
    expect(blocosDoCartao('a | b\nc | d | e\n\ntexto')).toEqual([
      { tipo: 'tabela', cabecalho: ['a', 'b', ''], linhas: [['c', 'd', 'e']] },
      { tipo: 'paragrafo', texto: 'texto' },
    ])
    expect(blocosDoCartao('')).toEqual([])
    expect(blocosDoCartao(' | ')).toEqual([{ tipo: 'tabela', cabecalho: ['', ''], linhas: [] }])
  })
})

describe('ordem', () => {
  it('sobe e desce sem sair das pontas', () => {
    const l = [novoCartao(), novoCartao(), novoCartao()].map((c, i) => ({ ...c, id: String(i) }))
    expect(moverCartao(l, '1', -1).map((c) => c.id)).toEqual(['1', '0', '2'])
    expect(moverCartao(l, '1', 1).map((c) => c.id)).toEqual(['0', '2', '1'])
    expect(moverCartao(l, '0', -1).map((c) => c.id)).toEqual(['0', '1', '2'])
    expect(moverCartao(l, '2', 1).map((c) => c.id)).toEqual(['0', '1', '2'])
  })
})

describe('busca nos cartões', () => {
  const condicoes = cartoesPadrao('dnd5e').find((c) => c.id === 'padrao-condicoes')!
  it('sem busca ou com o título, mostra tudo', () => {
    expect(blocosFiltrados(condicoes, '')).toEqual(blocosDoCartao(condicoes.texto))
    expect(blocosFiltrados(condicoes, 'condições')).toEqual(blocosDoCartao(condicoes.texto))
  })
  it('acha a linha, sem acento nem maiúsculas', () => {
    const r = blocosFiltrados(condicoes, 'AGARRADO')
    expect(r).toHaveLength(1)
    expect(r![0]).toMatchObject({ tipo: 'tabela' })
    const linhas = (r![0] as { linhas: string[][] }).linhas
    expect(linhas.length).toBeGreaterThan(0)
    expect(linhas.every((l) => l.join(' ').toLowerCase().includes('agarrado'))).toBe(true)
  })
  it('nada que bata devolve null', () => {
    expect(blocosFiltrados(condicoes, 'zzzz-nada')).toBeNull()
  })
  it('acha em parágrafo', () => {
    const c = { titulo: 'Notas', texto: 'Descanso longo: 8 horas.\nOutra coisa.' }
    expect(blocosFiltrados(c, 'descanso')).toEqual([{ tipo: 'paragrafo', texto: 'Descanso longo: 8 horas.' }])
    expect(blocosFiltrados(c, 'outra')).toEqual([{ tipo: 'paragrafo', texto: 'Outra coisa.' }])
  })
})

describe('cartões novos para quem já tinha lista salva', () => {
  const antigos = cartoesPadrao('dnd5e').filter((c) => !['padrao-acoes', 'padrao-luz', 'padrao-viagem'].includes(c.id))
  it('os novos entram no fim, uma vez só', () => {
    const r = acrescentarNovosPadroes(antigos, 'dnd5e', [])
    expect(r.mudou).toBe(true)
    expect(r.cartoes.slice(-3).map((c) => c.id)).toEqual(['padrao-acoes', 'padrao-luz', 'padrao-viagem'])
    expect(r.oferecidos).toEqual(['padrao-acoes', 'padrao-luz', 'padrao-viagem'])
    // Depois de oferecidos, apagar um não o traz de volta.
    const sem = r.cartoes.filter((c) => c.id !== 'padrao-luz')
    expect(acrescentarNovosPadroes(sem, 'dnd5e', r.oferecidos)).toMatchObject({ mudou: false, cartoes: sem })
  })
  it('lista que já tem todos, ou outro sistema, não muda', () => {
    const todos = cartoesPadrao('dnd5e')
    expect(acrescentarNovosPadroes(todos, 'dnd5e', []).mudou).toBe(false)
    expect(acrescentarNovosPadroes([], 'personalizada', [])).toMatchObject({ mudou: false, cartoes: [] })
  })
  it('a lista vazia do mestre que apagou tudo ganha os novos uma vez', () => {
    expect(acrescentarNovosPadroes([], 'dnd5e', []).cartoes).toHaveLength(3)
    expect(acrescentarNovosPadroes([], 'dnd5e', ['padrao-acoes', 'padrao-luz', 'padrao-viagem']).cartoes).toHaveLength(0)
  })
})
