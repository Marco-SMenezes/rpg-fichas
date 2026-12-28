import { describe, expect, it } from 'vitest'
import {
  ALTURA_DA_CIDADE,
  LARGURA_DA_CIDADE,
  apagarNaCidade,
  cidadeVazia,
  ehCidade,
  gerarCidade,
  vistaDosJogadoresDaCidade,
  normalizarCidade,
  pecaEm,
  porPeca,
  raioDaPeca,
  tracarNaCidade,
} from './cidade'

const opcoes = { tamanho: 'vila', muralha: false, rio: false, visao: 'pintado' } as const
const predios = (c: ReturnType<typeof gerarCidade>) => c.pecas.filter((p) => !['arvore', 'praca', 'horta', 'banca', 'poco'].includes(p.tipo))

describe('mapa de cidade', () => {
  it('a mesma semente dá a mesma cidade, e outra semente dá outra', () => {
    expect(gerarCidade(opcoes, 7)).toEqual(gerarCidade(opcoes, 7))
    expect(gerarCidade(opcoes, 7).pecas).not.toEqual(gerarCidade(opcoes, 8).pecas)
  })

  it('cresce com o tamanho e tem templo, taverna e loja com nome', () => {
    for (const semente of [1, 2, 3, 40, 500]) {
      const n = (['aldeia', 'vila', 'cidade'] as const).map((tamanho) => predios(gerarCidade({ ...opcoes, tamanho }, semente)).length)
      expect(n[0]).toBeGreaterThanOrEqual(8)
      expect(n[1]).toBeGreaterThan(n[0]!)
      expect(n[2]).toBeGreaterThan(n[1]!)
      const c = gerarCidade(opcoes, semente)
      for (const tipo of ['templo', 'taverna', 'loja']) expect(c.pecas.find((p) => p.tipo === tipo)?.nome).toBeTruthy()
    }
  })

  it('as construções não se atropelam nem saem do mapa', () => {
    const c = gerarCidade({ ...opcoes, tamanho: 'cidade', rio: true, muralha: true }, 12)
    const p = predios(c)
    for (const [i, a] of p.entries()) {
      expect(a.x).toBeGreaterThan(0)
      expect(a.x).toBeLessThan(LARGURA_DA_CIDADE)
      expect(a.y).toBeGreaterThan(0)
      expect(a.y).toBeLessThan(ALTURA_DA_CIDADE)
      for (const b of p.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((raioDaPeca(a) + raioDaPeca(b)) * 0.8)
    }
  })

  it('muralha e rio só quando pedidos', () => {
    expect(gerarCidade(opcoes, 3).muralhas).toEqual([])
    expect(gerarCidade(opcoes, 3).rios).toEqual([])
    const c = gerarCidade({ ...opcoes, muralha: true, rio: true }, 3)
    expect(c.muralhas.length).toBeGreaterThan(1)
    expect(c.rios.length).toBe(1)
  })

  it('normaliza o que vem do banco', () => {
    const c = gerarCidade(opcoes, 5)
    expect(normalizarCidade(JSON.parse(JSON.stringify(c)))).toEqual(c)
    const torto = normalizarCidade({
      cidade: 1,
      visao: 'x',
      pecas: [
        { tipo: 'nave', x: 1, y: 1 },
        { tipo: 'casa', x: 10, y: 10, telhado: 99 },
      ],
    })
    expect(torto.visao).toBe('pintado')
    expect(torto.pecas).toHaveLength(1)
    expect(torto.pecas[0]!.telhado).toBeUndefined()
    expect(ehCidade(c)).toBe(true)
    expect(ehCidade({ regiao: 1 })).toBe(false)
  })

  it('põe, acha e apaga', () => {
    const c = porPeca(cidadeVazia('cima'), { x: 500, y: 600, tipo: 'casa' })
    expect(pecaEm(c, { x: 510, y: 605 })).toBe(c.pecas[0])
    expect(apagarNaCidade(c, { x: 500, y: 600 }).pecas).toEqual([])
    const comRua = tracarNaCidade(c, 'ruas', [
      { x: 0, y: 100 },
      { x: 300, y: 100 },
    ])
    expect(comRua.ruas).toHaveLength(1)
    expect(apagarNaCidade(comRua, { x: 150, y: 104 }).ruas).toEqual([])
  })
})

describe('o que os jogadores recebem', () => {
  const cidade = normalizarCidade({
    cidade: 1,
    jogadores: true,
    pecas: [
      { x: 100, y: 100, tipo: 'taverna', nome: 'Secreta', descricao: 'porão' },
      { x: 200, y: 200, tipo: 'loja', nome: 'Aberta', revelado: true },
    ],
  })

  it('nome e descrição só do que foi revelado, com as construções todas no lugar', () => {
    const vista = vistaDosJogadoresDaCidade(cidade)
    expect(vista.pecas.map((p) => p.nome)).toEqual(['', 'Aberta'])
    expect(JSON.stringify(vista)).not.toContain('porão')
    expect(vista.jogadores).toBeUndefined()
  })

  it('com o mapa todo, vão todos os nomes', () => {
    expect(vistaDosJogadoresDaCidade({ ...cidade, mapaTodo: true }).pecas.map((p) => p.nome)).toEqual(['Secreta', 'Aberta'])
  })
})
