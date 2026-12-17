import { beforeEach, describe, expect, it, vi } from 'vitest'

let respostas: { data: unknown; error: unknown }[] = []
const pedidos: unknown[][] = []

function consulta() {
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'order', 'limit']) q[m] = (...a: unknown[]) => (pedidos.push([m, ...a]), q)
  q.then = (ok: (r: unknown) => unknown, nok: (e: unknown) => unknown) =>
    Promise.resolve(respostas.shift() ?? { data: [], error: null }).then(ok, nok)
  return q
}
vi.mock('./nuvem', () => ({ obterCliente: async () => ({ from: () => consulta() }), usuarioAtual: () => 'eu', depoisDeSincronizar: () => {} }))

import { carregarTabelasDeTesouro } from './tabelasDeTesouro'

// Tabelas inventadas: o conteúdo de verdade mora só na nuvem.
const dados = {
  edicao: '2014',
  individual: [{ nd: '0-4', linhas: [{ de: 1, ate: 100, moedas: { po: { d: '1d6' } } }] }],
  pilha: [],
  magicos: {},
}

function armazenamento(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe('carregarTabelasDeTesouro', () => {
  beforeEach(() => {
    respostas = []
    pedidos.length = 0
  })

  it('baixa a versão mais nova, guarda no aparelho e devolve as tabelas', async () => {
    respostas = [{ data: [{ versao: 2, dados }], error: null }]
    const guardado = armazenamento()
    const r = await carregarTabelasDeTesouro(guardado)
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ id: 'dmg14', edicao: '2014' })
    expect(JSON.parse(guardado.getItem('tomo:tesouro:dmg14')!).versao).toBe(2)
    expect(pedidos).toContainEqual(['eq', 'livro', 'dmg14'])
  })

  it('sem rede, vale a cópia guardada no aparelho', async () => {
    respostas = [{ data: null, error: { message: 'sem rede' } }]
    const guardado = armazenamento({ 'tomo:tesouro:dmg14': JSON.stringify({ versao: 1, dados }) })
    expect(await carregarTabelasDeTesouro(guardado)).toHaveLength(1)
  })

  it('livro que não existe na nuvem, ou com dados estragados, fica de fora', async () => {
    respostas = [{ data: [], error: null }]
    expect(await carregarTabelasDeTesouro(armazenamento())).toEqual([])
    respostas = [{ data: [{ versao: 1, dados: { lixo: true } }], error: null }]
    expect(await carregarTabelasDeTesouro(armazenamento())).toEqual([])
  })
})
