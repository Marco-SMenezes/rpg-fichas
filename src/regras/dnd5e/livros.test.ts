import { describe, expect, it } from 'vitest'
import { CLASSES, RACAS } from './dados'
import { MAGIAS } from './dados/magias'
import { TALENTOS } from './dados/talentos'
import { LIVRO_BASE, LIVROS, chaveDoLivro, filtrarPorLivros, fonteDe, livrosAtivos, siglaDaPagina } from './livros'

describe('livros', () => {
  it('tem ids únicos e o livro-base é o Livro do Jogador 2014', () => {
    const ids = LIVROS.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(LIVRO_BASE).toBe('phb14')
    expect(LIVROS.find((l) => l.id === LIVRO_BASE)?.edicao).toBe('2014')
  })

  it('item sem fonte vale como livro-base', () => {
    expect(fonteDe({})).toBe('phb14')
    expect(fonteDe({ fonte: 'xge' })).toBe('xge')
  })

  it('o livro-base está sempre ativo, mesmo sem opções', () => {
    expect(livrosAtivos(undefined)).toEqual(['phb14'])
    expect(livrosAtivos({})).toEqual(['phb14'])
  })

  it('liga um livro pela opção da campanha e ignora chave desconhecida', () => {
    expect(livrosAtivos({ [chaveDoLivro('xge')]: true })).toEqual(['phb14', 'xge'])
    expect(livrosAtivos({ [chaveDoLivro('tce')]: false })).toEqual(['phb14'])
    expect(livrosAtivos({ 'livro-inexistente': true })).toEqual(['phb14'])
  })

  it('filtra por livros ativos, mas mantém o que o personagem já tem', () => {
    const lista = [{ id: 'a' }, { id: 'b', fonte: 'xge' as const }, { id: 'c', fonte: 'tce' as const }]
    expect(filtrarPorLivros(lista, ['phb14']).map((x) => x.id)).toEqual(['a'])
    expect(filtrarPorLivros(lista, ['phb14', 'xge']).map((x) => x.id)).toEqual(['a', 'b'])
    expect(filtrarPorLivros(lista, ['phb14'], (x) => x.id === 'c').map((x) => x.id)).toEqual(['a', 'c'])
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
