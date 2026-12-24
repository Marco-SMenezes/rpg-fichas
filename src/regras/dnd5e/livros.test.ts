import { describe, expect, it } from 'vitest'
import { CLASSES, RACAS } from './dados'
import { MAGIAS } from './dados/magias'
import { TALENTOS } from './dados/talentos'
import { LIVRO_BASE, LIVROS, chaveDoLivro, comLivroDaEdicao, filtrarPorLivros, fonteDe, livrosAtivos, siglaDaPagina } from './livros'

describe('livros', () => {
  it('tem ids únicos e o livro-base é o Livro do Jogador 2014', () => {
    const ids = LIVROS.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(LIVRO_BASE).toBe('srd')
    expect(LIVROS.find((l) => l.id === LIVRO_BASE)?.edicao).toBe('2014')
  })

  it('item sem fonte vale como livro-base', () => {
    expect(fonteDe({})).toBe('srd')
    expect(fonteDe({ fonte: 'xge' })).toBe('xge')
  })

  it('o livro-base está sempre ativo, e o Livro do Jogador vale ligado sem opções', () => {
    expect(livrosAtivos(undefined)).toEqual(['srd', 'phb14'])
    expect(livrosAtivos({})).toEqual(['srd', 'phb14'])
  })

  it('só uma opção explícita desliga o Livro do Jogador; o base nunca sai', () => {
    expect(livrosAtivos({ [chaveDoLivro('phb14')]: false })).toEqual(['srd'])
    expect(livrosAtivos({ [chaveDoLivro('srd')]: false })).toEqual(['srd', 'phb14'])
  })

  it('liga um livro pela opção da campanha e ignora chave desconhecida', () => {
    expect(livrosAtivos({ [chaveDoLivro('xge')]: true })).toEqual(['srd', 'phb14', 'xge'])
    expect(livrosAtivos({ [chaveDoLivro('tce')]: false })).toEqual(['srd', 'phb14'])
    expect(livrosAtivos({ 'livro-inexistente': true })).toEqual(['srd', 'phb14'])
  })

  it('filtra por livros ativos, mas mantém o que o personagem já tem', () => {
    const lista = [{ id: 'a' }, { id: 'b', fonte: 'xge' as const }, { id: 'c', fonte: 'tce' as const }]
    expect(filtrarPorLivros(lista, ['srd']).map((x) => x.id)).toEqual(['a'])
    expect(filtrarPorLivros(lista, ['srd', 'xge']).map((x) => x.id)).toEqual(['a', 'b'])
    expect(filtrarPorLivros(lista, ['srd'], (x) => x.id === 'c').map((x) => x.id)).toEqual(['a', 'c'])
  })

  it('mostra a sigla do livro junto da página', () => {
    expect(siglaDaPagina({ pagina: 91 })).toBe('LdJ p. 91')
    expect(siglaDaPagina({ pagina: null })).toBe('LdJ')
    expect(siglaDaPagina({ fonte: 'xge', pagina: 12 })).toBe('GXT p. 12')
  })

  it('os dados atuais continuam todos visíveis só com o livro-base', () => {
    const ativos = livrosAtivos({})
    expect(filtrarPorLivros(CLASSES, ativos)).toHaveLength(CLASSES.length)
    expect(filtrarPorLivros(RACAS, ativos)).toHaveLength(RACAS.length)
    expect(filtrarPorLivros(MAGIAS, ativos)).toHaveLength(MAGIAS.length)
    expect(filtrarPorLivros(TALENTOS, ativos)).toHaveLength(TALENTOS.length)
  })
})

describe('livros de uma ficha', () => {
  it('ficha de 2024 usa o Livro do Jogador 2024 mesmo sem ele ligado no aparelho', () => {
    expect(comLivroDaEdicao(['srd', 'phb14'], '2024')).toEqual(['srd', 'phb14', 'phb24'])
    expect(comLivroDaEdicao(['srd', 'phb24'], '2024')).toEqual(['srd', 'phb24'])
    expect(comLivroDaEdicao(['srd', 'phb14'], '2014')).toEqual(['srd', 'phb14'])
  })
})
