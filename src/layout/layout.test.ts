import { describe, expect, it } from 'vitest'
import {
  alternarOculto,
  colunasDaSecao,
  definirTodosOcultos,
  layoutPadrao,
  moverAntesDe,
  moverPara,
  moverParaColuna,
  moverParaSecao,
  moverUmPasso,
  mudarLargura,
  normalizarLayout,
  normalizarPersonalizada,
  type DefinicaoBloco,
  type Layout,
} from './layout'

// Larga: coluna 0 com ⅔ (pv, perícias) e coluna 1 com ⅓ (ca). Estreita: tudo numa coluna.
const blocos: DefinicaoBloco[] = [
  { id: 'pv', largura: { estreita: 6, larga: 8 }, secao: 'geral' },
  { id: 'ca', largura: { estreita: 6, larga: 4 }, secao: 'geral', coluna: { larga: 1 } },
  { id: 'pericias', largura: { estreita: 6, larga: 8 }, secao: 'geral' },
  { id: 'notas', largura: { estreita: 6, larga: 12 }, secao: 'historia' },
]
const ids = (l: { id: string }[]) => l.map((x) => x.id)
const colunas = (l: Layout, secao = 'geral') => colunasDaSecao(l, secao).map((c) => ({ largura: c.largura, ids: ids(c.itens) }))

describe('layout em colunas', () => {
  it('padrão: cada bloco na coluna dele, com a largura da coluna', () => {
    expect(colunas(layoutPadrao(blocos, 'larga'))).toEqual([
      { largura: 8, ids: ['pv', 'pericias'] },
      { largura: 4, ids: ['ca'] },
    ])
    expect(colunas(layoutPadrao(blocos, 'estreita'))).toEqual([{ largura: 6, ids: ['pv', 'ca', 'pericias'] }])
  })

  it('arrastar para cima de um bloco de outra coluna leva para aquela coluna, na posição dele', () => {
    const l = moverPara(layoutPadrao(blocos, 'larga'), 'pericias', 'ca')
    expect(colunas(l)).toEqual([
      { largura: 8, ids: ['pv'] },
      { largura: 4, ids: ['pericias', 'ca'] },
    ])
  })

  it('soltar sobre um bloco põe o arrastado logo acima dele, de onde quer que venha', () => {
    const l = layoutPadrao(blocos, 'larga')
    // Descendo na mesma coluna: fica acima do alvo (não depois).
    expect(colunas(moverAntesDe(l, 'pv', 'pericias'))[0]!.ids).toEqual(['pv', 'pericias'])
    expect(colunas(moverAntesDe(moverAntesDe(l, 'pericias', 'pv'), 'pv', 'pericias'))[0]!.ids).toEqual(['pv', 'pericias'])
    // Vindo de outra coluna.
    expect(colunas(moverAntesDe(l, 'ca', 'pericias'))).toEqual([{ largura: 8, ids: ['pv', 'ca', 'pericias'] }])
  })

  it('mover para outra coluna põe no fim dela; uma coluna a mais cria uma nova, até o máximo da tela', () => {
    let l = moverParaColuna(layoutPadrao(blocos, 'larga'), 'pv', 1, 'larga')
    expect(colunas(l)).toEqual([
      { largura: 8, ids: ['pericias'] },
      { largura: 4, ids: ['ca', 'pv'] },
    ])
    l = moverParaColuna(l, 'pv', 2, 'larga')
    expect(colunas(l).map((c) => c.ids)).toEqual([['pericias'], ['ca'], ['pv']])
    // Celular: no máximo duas colunas.
    let e = moverParaColuna(layoutPadrao(blocos, 'estreita'), 'ca', 1, 'estreita')
    expect(colunas(e).map((c) => c.ids)).toEqual([['pv', 'pericias'], ['ca']])
    e = moverParaColuna(e, 'pv', 2, 'estreita')
    expect(colunas(e).map((c) => c.ids)).toEqual([['pericias'], ['ca', 'pv']])
  })

  it('a coluna que fica vazia some e as outras se renumeram', () => {
    const l = moverParaColuna(layoutPadrao(blocos, 'larga'), 'ca', 0, 'larga')
    expect(colunas(l)).toEqual([{ largura: 8, ids: ['pv', 'pericias', 'ca'] }])
    expect(l.find((x) => x.id === 'ca')!.coluna).toBe(0)
  })

  it('a largura é da coluna: mudar num bloco muda a coluna toda, só com as opções da tela', () => {
    let l = moverParaColuna(layoutPadrao(blocos, 'larga'), 'pericias', 1, 'larga')
    l = mudarLargura(l, 'ca', 6, 'larga')
    expect(colunas(l)).toEqual([
      { largura: 8, ids: ['pv'] },
      { largura: 6, ids: ['ca', 'pericias'] },
    ])
    expect(colunas(mudarLargura(l, 'pv', 5, 'larga'))[0]!.largura).toBe(4)
  })

  it('mover um passo fica na mesma coluna e pula os ocultos', () => {
    let l = layoutPadrao(blocos, 'larga')
    l = moverUmPasso(l, 'pericias', -1)
    expect(colunas(l)[0]!.ids).toEqual(['pericias', 'pv'])
    expect(moverUmPasso(l, 'pericias', -1)).toBe(l)
    // ca é a única da coluna 1: não anda.
    expect(moverUmPasso(l, 'ca', -1)).toBe(l)
    l = alternarOculto(l, 'pv')
    expect(colunas(l)[0]!.ids).toEqual(['pericias'])
  })

  it('layout salvo antes das colunas: os blocos estreitos (até ⅓) vão para a coluna da direita, sem perder a ordem', () => {
    const antigo = [
      { id: 'pv', largura: 4, oculto: false, secao: 'geral' },
      { id: 'ca', largura: 2, oculto: false, secao: 'geral' },
      { id: 'pericias', largura: 6, oculto: false, secao: 'geral' },
      { id: 'notas', largura: 12, oculto: false, secao: 'historia' },
    ]
    expect(colunas(normalizarLayout(antigo, blocos, 'larga'))).toEqual([
      { largura: 8, ids: ['pericias'] },
      { largura: 4, ids: ['pv', 'ca'] },
    ])
    expect(colunas(normalizarLayout(antigo, blocos, 'estreita'))).toEqual([{ largura: 6, ids: ['pv', 'ca', 'pericias'] }])
  })

  it('normalizar descarta blocos que sumiram, encaixa os novos e aguenta lixo', () => {
    const salvo = [
      { id: 'pericias', largura: 4, oculto: true, secao: 'geral', coluna: 1 },
      { id: 'antigo', largura: 6, oculto: false, coluna: 0 },
      { id: 'pv', largura: 8, oculto: false, secao: 'geral', coluna: 0 },
    ]
    const l = normalizarLayout(salvo, blocos, 'larga')
    expect(ids(l)).toEqual(['pericias', 'notas', 'pv', 'ca'])
    expect(l.find((x) => x.id === 'ca')!.coluna).toBe(1)
    expect(ids(normalizarLayout('x', blocos, 'larga'))).toEqual(['pv', 'ca', 'pericias', 'notas'])
    expect(normalizarLayout([{ id: 'ca' }, { id: 'ca' }, null], blocos, 'larga').filter((x) => x.id === 'ca')).toHaveLength(1)
  })

  it('colunas a mais que o máximo da tela se juntam na última', () => {
    const salvo = ['pv', 'ca', 'pericias'].map((id, i) => ({ id, largura: 6, oculto: false, secao: 'geral', coluna: i }))
    expect(colunas(normalizarLayout(salvo, blocos, 'estreita')).map((c) => c.ids)).toEqual([['pv'], ['ca', 'pericias']])
  })
})

describe('abas da ficha', () => {
  it('layout antigo, sem seção, vai para a aba padrão de cada bloco', () => {
    const l = normalizarLayout([{ id: 'notas', largura: 6, oculto: false }, { id: 'pv', largura: 6, oculto: false }], blocos, 'larga', ['geral', 'historia'])
    expect(l.find((x) => x.id === 'notas')?.secao).toBe('historia')
    expect(l.find((x) => x.id === 'pv')?.secao).toBe('geral')
  })

  it('mover para outra aba leva o bloco para o fim da primeira coluna dela', () => {
    const l = moverParaSecao(layoutPadrao(blocos, 'larga'), 'ca', 'historia')
    expect(colunas(l, 'historia')).toEqual([{ largura: 12, ids: ['notas', 'ca'] }])
    expect(colunas(l, 'geral')).toEqual([{ largura: 8, ids: ['pv', 'pericias'] }])
  })
})

describe('aba Personalizada', () => {
  it('sem nada salvo, mostra só os blocos padrão, nas colunas padrão', () => {
    const l = normalizarPersonalizada(undefined, blocos, 'larga', ['pv', 'ca'])
    expect(colunas(l, 'personalizada')).toEqual([
      { largura: 8, ids: ['pv'] },
      { largura: 4, ids: ['ca'] },
    ])
  })

  it('respeita o que foi escolhido e esconde blocos novos', () => {
    const salvo = [
      { id: 'ca', largura: 4, oculto: false, coluna: 0 },
      { id: 'pv', largura: 4, oculto: true, coluna: 0 },
    ]
    const l = normalizarPersonalizada(salvo, blocos, 'larga', ['pv'])
    expect(l.filter((x) => !x.oculto).map((x) => x.id)).toEqual(['ca'])
    expect(l.find((x) => x.id === 'notas')?.oculto).toBe(true)
  })

  it('mostrar ou esconder tudo', () => {
    const l = normalizarPersonalizada(undefined, blocos, 'larga', [])
    expect(definirTodosOcultos(l, false).every((x) => !x.oculto)).toBe(true)
  })
})
