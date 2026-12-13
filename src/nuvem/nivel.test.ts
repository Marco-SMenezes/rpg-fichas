import { beforeEach, describe, expect, it, vi } from 'vitest'

// Cliente falso: cada consulta guarda o que foi pedido e devolve o que o teste pôs em `respostas`.
const pedidos: { tabela?: string; passos: unknown[][] }[] = []
let respostas: { data: unknown; error: unknown }[] = []
let canais: { evento: unknown; chamar: () => void; removido: boolean }[] = []

function consulta(tabela?: string) {
  const pedido = { tabela, passos: [] as unknown[][] }
  pedidos.push(pedido)
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'insert', 'eq', 'in', 'order']) q[m] = (...a: unknown[]) => (pedido.passos.push([m, ...a]), q)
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
  channel: () => {
    const c = { evento: null as unknown, chamar: () => {}, removido: false }
    canais.push(c)
    const ch = {
      on: (_t: string, evento: unknown, f: () => void) => ((c.evento = evento), (c.chamar = f), ch),
      subscribe: () => ch,
      __c: c,
    }
    return ch
  },
  removeChannel: (ch: { __c: { removido: boolean } }) => void (ch.__c.removido = true),
}

vi.mock('./nuvem', () => ({
  obterCliente: async () => cliente,
  usuarioAtual: () => 'eu',
  depoisDeSincronizar: () => {},
}))

import {
  confirmarLiberacaoDoMestre,
  confirmarRecadoDeNivel,
  enviarLiberacao,
  enviarLiberacaoDoMestre,
  enviarXp,
  meusRecadosDeNivel,
  perguntarRegrasDaCampanha,
  ouvirMeusRecadosDeNivel,
  recadosPendentesDaCampanha,
} from './nivel'
import { erroLegivel } from './campanhas'

beforeEach(() => {
  pedidos.length = 0
  respostas = []
  canais = []
})

describe('recados de nível', () => {
  it('enviarXp grava só o XP; enviarLiberacao só a liberação', async () => {
    await enviarXp('c1', 'u1', 'f1', 250)
    await enviarLiberacao('c1', 'u1', 'f1')
    expect(pedidos[0]).toEqual({
      tabela: 'ajustes_de_nivel',
      passos: [['insert', { campanha_id: 'c1', usuario: 'u1', personagem_id: 'f1', xp: 250 }]],
    })
    expect(pedidos[1]!.passos).toEqual([['insert', { campanha_id: 'c1', usuario: 'u1', personagem_id: 'f1', liberar: true }]])
  })

  it('enviarLiberacaoDoMestre grava só a chave', async () => {
    await enviarLiberacaoDoMestre('c1', 'u1', 'f1', 'editar-magias')
    expect(pedidos[0]!.passos).toEqual([['insert', { campanha_id: 'c1', usuario: 'u1', personagem_id: 'f1', liberacao: 'editar-magias' }]])
  })

  it('meusRecadosDeNivel pede os não aplicados, meus, por id', async () => {
    const linhas = [{ id: 1, campanha_id: 'c1', usuario: 'eu', personagem_id: 'f1', xp: 5, liberar: null }]
    respostas = [{ data: linhas, error: null }]
    expect(await meusRecadosDeNivel()).toEqual(linhas)
    expect(pedidos[0]!.passos).toEqual([
      ['select', 'id, campanha_id, usuario, personagem_id, xp, liberar, liberacao'],
      ['eq', 'usuario', 'eu'],
      ['eq', 'aplicado', false],
      ['order', 'id'],
    ])
  })

  it('recadosPendentesDaCampanha pede os não aplicados da campanha', async () => {
    await recadosPendentesDaCampanha('c9')
    expect(pedidos[0]!.passos).toEqual([
      ['select', 'id, campanha_id, usuario, personagem_id, xp, liberar, liberacao'],
      ['eq', 'campanha_id', 'c9'],
      ['eq', 'aplicado', false],
      ['order', 'id'],
    ])
  })

  it('confirmarRecadoDeNivel chama a rpc com o id', async () => {
    await confirmarRecadoDeNivel(7)
    expect(pedidos[0]!.passos).toEqual([['rpc', 'confirmar_ajuste_de_nivel', { a: 7 }]])
  })

  it('a liberação se confirma por uma rpc própria, que a versão antiga do app não chama', async () => {
    await confirmarLiberacaoDoMestre(7)
    expect(pedidos[0]!.passos).toEqual([['rpc', 'confirmar_liberacao_do_mestre', { a: 7 }]])
  })

  it('erro do banco vira mensagem legível', async () => {
    respostas = [{ data: null, error: { message: 'TypeError: fetch failed' } }]
    await expect(enviarXp('c1', 'u1', 'f1', 1)).rejects.toThrow('Sem conexão com a nuvem. Verifique a internet.')
  })

  it('ouvirMeusRecadosDeNivel ouve INSERT e para de ouvir', async () => {
    const aoChegar = vi.fn()
    const parar = ouvirMeusRecadosDeNivel(aoChegar)
    await Promise.resolve()
    await Promise.resolve()
    expect(canais[0]!.evento).toMatchObject({ event: 'INSERT', table: 'ajustes_de_nivel' })
    canais[0]!.chamar()
    expect(aoChegar).toHaveBeenCalledOnce()
    parar()
    expect(canais[0]!.removido).toBe(true)
  })
})

describe('perguntarRegrasDaCampanha', () => {
  it('junta XP e opções das campanhas em que a ficha está vinculada a mim', async () => {
    respostas = [
      { data: [{ campanha_id: 'c1' }, { campanha_id: 'c2' }], error: null },
      {
        data: [
          { id: 'c1', xp_automatico: false, opcoes: { 'troca-de-truques': true } },
          { id: 'c2', xp_automatico: true, opcoes: { 'troca-de-truques': false } },
        ],
        error: null,
      },
    ]
    expect(await perguntarRegrasDaCampanha('f1')).toEqual({ sobXp: true, opcoes: { 'troca-de-truques': true } })
    expect(pedidos[0]!.passos).toEqual([
      ['select', 'campanha_id'],
      ['eq', 'usuario', 'eu'],
      ['eq', 'personagem_id', 'f1'],
    ])
    expect(pedidos[1]!.passos).toEqual([
      ['select', 'id, xp_automatico, opcoes'],
      ['in', 'id', ['c1', 'c2']],
    ])
  })
  it('leva à ficha a edição que a campanha bloqueia; com duas campanhas, vale a que aceita', async () => {
    respostas = [
      { data: [{ campanha_id: 'c1' }], error: null },
      { data: [{ id: 'c1', xp_automatico: false, opcoes: { 'edicao-2024': false } }], error: null },
    ]
    expect(await perguntarRegrasDaCampanha('f1')).toEqual({ sobXp: false, opcoes: { 'edicao-2024': false } })
    respostas = [
      { data: [{ campanha_id: 'c1' }, { campanha_id: 'c2' }], error: null },
      {
        data: [
          { id: 'c1', xp_automatico: false, opcoes: { 'edicao-2024': false } },
          { id: 'c2', xp_automatico: false, opcoes: {} },
        ],
        error: null,
      },
    ]
    expect(await perguntarRegrasDaCampanha('f1')).toEqual({ sobXp: false, opcoes: {} })
  })

  it('sem vínculo, nada vale (e nem consulta as campanhas)', async () => {
    respostas = [{ data: [], error: null }]
    expect(await perguntarRegrasDaCampanha('f1')).toEqual({ sobXp: false, opcoes: {} })
    expect(pedidos).toHaveLength(1)
  })
  it('devolve nulo (não sei) quando a nuvem falha', async () => {
    respostas = [{ data: null, error: { message: 'fetch failed' } }]
    expect(await perguntarRegrasDaCampanha('f1')).toBeNull()
    respostas = [
      { data: [{ campanha_id: 'c1' }], error: null },
      { data: null, error: { message: 'JWT expired' } },
    ]
    expect(await perguntarRegrasDaCampanha('f1')).toBeNull()
  })
  it('devolve nulo quando a nuvem não responde no prazo (não fica conferindo para sempre)', async () => {
    respostas = [new Promise(() => {}) as unknown as { data: unknown; error: unknown }]
    expect(await perguntarRegrasDaCampanha('f1', 20)).toBeNull()
  })
})

describe('erroLegivel do XP', () => {
  it('explica que o XP automático não desliga', () => {
    expect(erroLegivel({ message: 'o XP automático não desliga' }).message).toBe('O XP automático não desliga.')
  })
})
