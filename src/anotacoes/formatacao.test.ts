import { describe, expect, it } from 'vitest'
import { alternarCaixa, aplicarFormato, lerBlocos, lerTrechos, marcaDeImagem, tirarImagem } from './formatacao'

describe('lerTrechos', () => {
  it('lê negrito, itálico e os dois juntos', () => {
    expect(lerTrechos('a **b** *c* d')).toEqual([
      { t: 'texto', v: 'a ' },
      { t: 'negrito', filhos: [{ t: 'texto', v: 'b' }] },
      { t: 'texto', v: ' ' },
      { t: 'italico', filhos: [{ t: 'texto', v: 'c' }] },
      { t: 'texto', v: ' d' },
    ])
    expect(lerTrechos('**a *b* c**')).toEqual([
      {
        t: 'negrito',
        filhos: [
          { t: 'texto', v: 'a ' },
          { t: 'italico', filhos: [{ t: 'texto', v: 'b' }] },
          { t: 'texto', v: ' c' },
        ],
      },
    ])
  })
  it('deixa asteriscos soltos como texto', () => {
    expect(lerTrechos('2 * 3 * 4')).toEqual([{ t: 'texto', v: '2 * 3 * 4' }])
  })
})

describe('lerBlocos', () => {
  it('separa títulos, parágrafos e listas', () => {
    const b = lerBlocos('# Sessão\nlinha 1\nlinha 2\n\n- um\n- [ ] dois\n- [x] três\n\n1. a\n2. b')
    expect(b.map((x) => x.t)).toEqual(['titulo', 'paragrafo', 'lista', 'lista'])
    const lista = b[2]!
    expect(lista.t === 'lista' && lista.itens.map((i) => i.marcado)).toEqual([undefined, false, true])
    expect(lista.t === 'lista' && lista.itens.map((i) => i.linha)).toEqual([4, 5, 6])
    const ultima = b[3]
    expect(ultima?.t === 'lista' && ultima.ordenada).toBe(true)
  })
  it('#### e # sem espaço seguem como parágrafo', () => {
    expect(lerBlocos('#sem espaço').map((x) => x.t)).toEqual(['paragrafo'])
  })
})

describe('alternarCaixa', () => {
  it('marca e desmarca só a linha pedida', () => {
    const t = '- [ ] a\n- [ ] b'
    expect(alternarCaixa(t, 1)).toBe('- [ ] a\n- [x] b')
    expect(alternarCaixa(alternarCaixa(t, 1), 1)).toBe(t)
  })
})

describe('aplicarFormato', () => {
  it('cerca a seleção de negrito e desfaz', () => {
    const r = aplicarFormato('um dois', 3, 7, 'negrito')
    expect(r.texto).toBe('um **dois**')
    expect(aplicarFormato(r.texto, r.ini, r.fim, 'negrito').texto).toBe('um dois')
  })
  it('vira lista, título e caixa pela linha, trocando o formato anterior', () => {
    expect(aplicarFormato('a\nb', 0, 3, 'lista').texto).toBe('- a\n- b')
    expect(aplicarFormato('- a', 0, 0, 'caixa').texto).toBe('- [ ] a')
    expect(aplicarFormato('abc', 1, 1, 'titulo').texto).toBe('## abc')
  })
})

describe('menções', () => {
  const alvos = {
    personagens: [
      { nome: 'Thorin', href: '#/p/1' },
      { nome: 'Thorin Escudo', href: '#/p/2' },
    ],
    notas: [{ titulo: 'Taverna do Javali', href: '#/anotacoes/n9' }],
  }
  it('liga @Nome ao maior nome que bater, sem ligar a meio de palavra', () => {
    expect(lerTrechos('fala com @Thorin Escudo hoje', alvos)).toEqual([
      { t: 'texto', v: 'fala com ' },
      { t: 'link', v: '@Thorin Escudo', href: '#/p/2' },
      { t: 'texto', v: ' hoje' },
    ])
    expect(lerTrechos('@thorin, olá', alvos)[0]).toEqual({ t: 'link', v: '@thorin', href: '#/p/1' })
    expect(lerTrechos('x@Thorin e @Thorinson', alvos)).toEqual([{ t: 'texto', v: 'x@Thorin e @Thorinson' }])
  })
  it('liga [[Título]] a outra anotação e marca o que não existe', () => {
    expect(lerTrechos('ver [[taverna do javali]] e [[Nada]]', alvos)).toEqual([
      { t: 'texto', v: 'ver ' },
      { t: 'link', v: 'taverna do javali', href: '#/anotacoes/n9' },
      { t: 'texto', v: ' e ' },
      { t: 'link', v: 'Nada', href: null },
    ])
  })
})

describe('imagens', () => {
  it('lê a linha de imagem como bloco e tira ao apagar', () => {
    const texto = `antes\n${marcaDeImagem('abc-1', 'Mapa da [mina]')}\ndepois`
    expect(lerBlocos(texto).map((b) => b.t)).toEqual(['paragrafo', 'imagem', 'paragrafo'])
    expect(lerBlocos(texto)[1]).toEqual({ t: 'imagem', id: 'abc-1', legenda: 'Mapa da mina' })
    expect(tirarImagem(texto, 'abc-1')).toBe('antes\ndepois')
  })
})
