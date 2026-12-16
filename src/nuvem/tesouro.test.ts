import { beforeEach, describe, expect, it, vi } from 'vitest'

const pedidos: { tabela?: string; passos: unknown[][] }[] = []
let respostas: { data: unknown; error: unknown }[] = []

function consulta(tabela?: string) {
  const pedido = { tabela, passos: [] as unknown[][] }
  pedidos.push(pedido)
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'insert', 'upsert', 'eq', 'order', 'limit']) q[m] = (...a: unknown[]) => (pedido.passos.push([m, ...a]), q)
  q.then = (ok: (r: unknown) => unknown, nok: (e: unknown) => unknown) =>
    Promise.resolve(respostas.shift() ?? { data: [], error: null }).then(ok, nok)
  return q
}
const cliente = {
  from: (t: string) => consulta(t),
  rpc: (nome: string, args: unknown) => {
    const q = consulta()
    pedidos[pedidos.length - 1]!.passos.push(['rpc', nome, args])
    return q
  },
}
vi.mock('./nuvem', () => ({ obterCliente: async () => cliente, usuarioAtual: () => 'eu', depoisDeSincronizar: () => {} }))

import {
  confirmarEntrega,
  enviarEntrega,
  entregasDaCampanha,
  lerButim,
  lerItens,
  lerMoedas,
  minhasEntregasPendentes,
  obterButim,
  salvarButim,
} from './tesouro'

beforeEach(() => {
  pedidos.length = 0
  respostas = []
})

describe('leitura defensiva', () => {
  it('moedas: faltou vira zero, lixo vira zero, decimal vira inteiro', () => {
    expect(lerMoedas({ po: 10.9, pp: -3, pc: 'x' })).toEqual({ pc: 0, pp: 0, pe: 0, po: 10, pl: 0 })
    expect(lerMoedas(null)).toEqual({ pc: 0, pp: 0, pe: 0, po: 0, pl: 0 })
    expect(lerMoedas({ po: 1e12 }).po).toBe(100_000_000)
  })
  it('itens: descarta o que não tem nome, uid ou quantidade, e limpa o resto', () => {
    const itens = lerItens([
      { uid: 'a', nome: ' Poção ', quantidade: 2.7, peso: -1 },
      { uid: 'b', nome: '', quantidade: 1 },
      { nome: 'sem uid', quantidade: 1 },
      { uid: 'c', nome: 'Zero', quantidade: 0 },
      'x',
      { uid: 'd', nome: 'Anel', quantidade: 1, magico: { raridade: 'xyz', sintonia: true, sintonizado: true, bonus: 9 } },
    ])
    expect(itens.map((i) => [i.nome, i.quantidade, i.peso])).toEqual([
      ['Poção', 2, 0],
      ['Anel', 1, 0],
    ])
    expect(itens[1]!.magico).toEqual({ raridade: 'incomum', sintonia: true, sintonizado: false, bonus: 3 })
  })
  it('arma: valida o dano e as propriedades, e completa o resto', () => {
    const [ok, ruim, lixo] = lerItens([
      {
        uid: 'a',
        nome: 'Lâmina',
        quantidade: 1,
        arma: {
          dano: '1d8+1d6',
          tipoDano: 'concussao',
          alcance: 'distancia',
          categoria: 'simples',
          propriedades: ['leve', 'voa'],
          distancia: [10, 30],
        },
      },
      { uid: 'b', nome: 'Falsa', quantidade: 1, arma: { dano: '1d8+99', tipoDano: 'cortante' } },
      { uid: 'c', nome: 'Torta', quantidade: 1, arma: { dano: '2d6', tipoDano: 'fogo', propriedades: 'leve', distancia: [0, 5] } },
    ])
    expect(ok!.arma).toEqual({
      categoria: 'simples',
      alcance: 'distancia',
      dano: '1d8+1d6',
      tipoDano: 'concussao',
      propriedades: ['leve'],
      distancia: [10, 30],
    })
    expect(ruim!.arma).toBeUndefined()
    expect(lixo!.arma).toEqual({ categoria: 'marcial', alcance: 'corpo', dano: '2d6', tipoDano: 'cortante', propriedades: [] })
  })
  it('lerItens aceita qualquer coisa', () => {
    expect(lerItens(undefined)).toEqual([])
    expect(lerItens({})).toEqual([])
  })
})

describe('butim', () => {
  it('obterButim lê a linha da campanha, ou vazio', async () => {
    respostas = [{ data: [{ dados: { moedas: { po: 5 }, itens: [{ uid: 'a', nome: 'Ágata', quantidade: 3, valorPo: 10 }] } }], error: null }]
    const b = await obterButim('c1')
    expect(b.moedas.po).toBe(5)
    expect(b.itens[0]).toMatchObject({ nome: 'Ágata', quantidade: 3, valorPo: 10 })
    expect(pedidos[0]).toMatchObject({ tabela: 'butim_da_campanha' })
    expect(lerButim(undefined)).toEqual({ moedas: { pc: 0, pp: 0, pe: 0, po: 0, pl: 0 }, itens: [] })
  })
  it('salvarButim faz upsert por campanha', async () => {
    await salvarButim('c1', { moedas: { pc: 0, pp: 0, pe: 0, po: 1, pl: 0 }, itens: [] })
    const [m, linha, opcoes] = pedidos[0]!.passos[0]! as [string, { campanha_id: string; dados: unknown }, { onConflict: string }]
    expect(opcoes).toEqual({ onConflict: 'campanha_id' })
    expect(m).toBe('upsert')
    expect(linha.campanha_id).toBe('c1')
    expect(linha.dados).toEqual({ moedas: { pc: 0, pp: 0, pe: 0, po: 1, pl: 0 }, itens: [] })
  })
})

describe('entregas', () => {
  it('enviarEntrega grava para o membro e a ficha', async () => {
    await enviarEntrega('c1', 'u1', 'pj1', { moedas: { pc: 0, pp: 0, pe: 0, po: 105, pl: 0 }, itens: [] })
    expect(pedidos[0]).toMatchObject({ tabela: 'entregas_de_tesouro' })
    expect(pedidos[0]!.passos[0]![1]).toMatchObject({ campanha_id: 'c1', usuario: 'u1', personagem_id: 'pj1', moedas: { po: 105 } })
  })
  it('minhasEntregasPendentes pede só as minhas, não aplicadas, e limpa o conteúdo', async () => {
    respostas = [
      { data: [{ id: 7, campanha_id: 'c1', usuario: 'eu', personagem_id: 'pj1', aplicado: false, moedas: { po: 3 }, itens: 'lixo' }], error: null },
    ]
    const e = await minhasEntregasPendentes()
    expect(e).toEqual([
      { id: 7, campanha_id: 'c1', usuario: 'eu', personagem_id: 'pj1', aplicado: false, moedas: { pc: 0, pp: 0, pe: 0, po: 3, pl: 0 }, itens: [] },
    ])
    expect(pedidos[0]!.passos).toEqual(
      expect.arrayContaining([
        ['eq', 'usuario', 'eu'],
        ['eq', 'aplicado', false],
      ]),
    )
  })
  it('entregasDaCampanha filtra pela campanha', async () => {
    await entregasDaCampanha('c9')
    expect(pedidos[0]!.passos).toEqual(expect.arrayContaining([['eq', 'campanha_id', 'c9']]))
  })
  it('confirmarEntrega chama a função do banco', async () => {
    await confirmarEntrega(7)
    expect(pedidos[0]!.passos).toEqual([['rpc', 'confirmar_entrega_de_tesouro', { a: 7 }]])
  })
  it('um erro do banco vira erro legível', async () => {
    respostas = [{ data: null, error: { message: 'boom' } }]
    await expect(confirmarEntrega(1)).rejects.toBeInstanceOf(Error)
  })
})
