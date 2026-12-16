import { beforeEach, describe, expect, it, vi } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from '../regras/dnd5e/motor/criacao'
import { calcularFicha } from '../regras/dnd5e/motor/ficha'
import { ajustarPV } from '../regras/dnd5e/motor/progressao'
import type { Personagem } from '../regras/dnd5e/tipos'

const nuvemCombate = vi.hoisted(() => ({
  meusParticipantes: vi.fn(),
  atualizarMeuParticipante: vi.fn(),
  meusAjustesPendentes: vi.fn(),
  pegarAjuste: vi.fn(),
  alterarParticipante: vi.fn(),
  alterarSegredo: vi.fn(),
}))
vi.mock('../nuvem/combate', () => nuvemCombate)
const nuvemNivel = vi.hoisted(() => ({
  meusRecadosDeNivel: vi.fn(),
  confirmarRecadoDeNivel: vi.fn(),
  ouvirMeusRecadosDeNivel: vi.fn(),
}))
vi.mock('../nuvem/nivel', () => nuvemNivel)
const nuvemTesouro = vi.hoisted(() => ({
  minhasEntregasPendentes: vi.fn(),
  confirmarEntrega: vi.fn(),
  ouvirMinhasEntregas: vi.fn(),
}))
vi.mock('../nuvem/tesouro', () => nuvemTesouro)
vi.mock('../nuvem/nuvem', () => ({ nuvem: { ler: () => ({ status: 'logado', aprovado: true }) } }))

import {
  aoRolarIniciativa,
  aoSalvarFicha,
  aplicarAjustesPendentes,
  aplicarRecadosDeNivel,
  configurarPonte,
  reenviarPendentes,
  vidaParaEnviar,
} from './ponte'

const escolhas: EscolhasDeCriacao = {
  nome: 'T',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId: 'guerreiro',
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 15, des: 13, con: 14, int: 10, sab: 12, car: 8 },
  periciasEscolhidas: ['atletismo', 'percepcao'],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
  escolhasDeClasse: { estiloDeLuta: 'defesa' },
}

let fichas: Personagem[]
const salvar = vi.fn((p: Personagem) => {
  fichas = fichas.map((x) => (x.id === p.id ? p : x))
  return p
})

beforeEach(() => {
  vi.clearAllMocks()
  fichas = [{ ...criarPersonagem(escolhas), id: 'pj-1' }]
  configurarPonte({
    listarPersonagens: () => fichas,
    salvarPersonagem: salvar,
    listarFichasLivres: () => [],
    salvarFichaLivre: (f) => f,
    listarModelos: () => [],
  })
  nuvemTesouro.minhasEntregasPendentes.mockResolvedValue([])
  nuvemCombate.meusParticipantes.mockResolvedValue([{ id: 'part-1', personagem_id: 'pj-1', tipo: 'jogador' }])
})

describe('ponte ficha ↔ combate', () => {
  it('manda vida atual, máxima e temporária', () => {
    const g = fichas[0]!
    const max = calcularFicha(g).pvMaximo
    const ferido = { ...ajustarPV(g, -(max - 8)) }
    const comTemp = { ...ferido, estado: { ...ferido.estado, pvTemporario: 3 } }
    expect(vidaParaEnviar(comTemp)).toEqual({
      pv: 8,
      pv_max: max,
      pv_temp: 3,
      morte_sucessos: 0,
      morte_falhas: 0,
      condicoes: [],
      ca: calcularFicha(comTemp).ca.valor,
    })
  })

  it('ajuste pego por outro aparelho não é aplicado de novo', async () => {
    const max = calcularFicha(fichas[0]!).pvMaximo
    nuvemCombate.meusAjustesPendentes.mockResolvedValue([
      { id: 1, participante_id: 'part-1', delta: -2, condicao: null, ligar: null },
      { id: 2, participante_id: 'part-1', delta: -3, condicao: null, ligar: null },
    ])
    nuvemCombate.pegarAjuste.mockResolvedValueOnce({ delta: -2, condicao: null, ligar: null }).mockResolvedValueOnce(null)
    expect(await aplicarAjustesPendentes()).toBe(1)
    expect(fichas[0]!.estado.pvAtual).toBe(max - 2)
  })

  it('condição marcada pelo mestre vai para a ficha', async () => {
    nuvemCombate.meusAjustesPendentes.mockResolvedValue([{ id: 3, participante_id: 'part-1', delta: null, condicao: 'Envenenado', ligar: true }])
    nuvemCombate.pegarAjuste.mockResolvedValueOnce({ delta: null, condicao: 'Envenenado', ligar: true })
    expect(await aplicarAjustesPendentes()).toBe(1)
    expect(fichas[0]!.estado.condicoes).toEqual(['envenenado'])
  })

  it('testes contra a morte marcados pela mesa vão para a ficha caída', async () => {
    fichas[0] = { ...fichas[0]!, estado: { ...fichas[0]!.estado, pvAtual: 0, morte: { sucessos: 0, falhas: 0 } } }
    const marcas = { delta: null, condicao: null, ligar: null, morte_sucessos: 1, morte_falhas: 2 }
    nuvemCombate.meusAjustesPendentes.mockResolvedValue([{ id: 4, participante_id: 'part-1', ...marcas }])
    nuvemCombate.pegarAjuste.mockResolvedValueOnce(marcas)
    expect(await aplicarAjustesPendentes()).toBe(1)
    expect(fichas[0]!.estado.morte).toEqual({ sucessos: 1, falhas: 2 })
  })

  it('iniciativa rolada na ficha vai para o combate', async () => {
    await aoRolarIniciativa('pj-1', 17)
    expect(nuvemCombate.atualizarMeuParticipante).toHaveBeenCalledWith('part-1', { iniciativa: 17 })
  })

  it('ajuste que chega durante outra aplicação não espera a próxima sincronização', async () => {
    let soltar: (v: unknown[]) => void = () => {}
    nuvemCombate.meusAjustesPendentes.mockImplementationOnce(() => new Promise((r) => (soltar = r))).mockResolvedValue([])
    const primeira = aplicarAjustesPendentes()
    const segunda = aplicarAjustesPendentes()
    soltar([])
    await Promise.all([primeira, segunda])
    await new Promise((r) => setTimeout(r, 0))
    expect(nuvemCombate.meusAjustesPendentes).toHaveBeenCalledTimes(2)
  })

  it('vida que não foi enviada (sem internet) é reenviada depois', async () => {
    vi.useFakeTimers()
    nuvemCombate.atualizarMeuParticipante.mockRejectedValueOnce(new Error('sem internet')).mockResolvedValue(undefined)
    aoSalvarFicha(fichas[0]!)
    await vi.advanceTimersByTimeAsync(500)
    expect(nuvemCombate.atualizarMeuParticipante).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
    await reenviarPendentes()
    expect(nuvemCombate.atualizarMeuParticipante).toHaveBeenCalledTimes(2)
    await reenviarPendentes()
    expect(nuvemCombate.atualizarMeuParticipante).toHaveBeenCalledTimes(2)
  })

  it('ficha escondida do mestre: vida vai para o segredo e iniciativa direto na linha', async () => {
    nuvemCombate.meusParticipantes.mockResolvedValue([{ id: 'esc-1', personagem_id: 'pj-1', tipo: 'monstro' }])
    await aoRolarIniciativa('pj-1', 12)
    expect(nuvemCombate.alterarParticipante).toHaveBeenCalledWith('esc-1', { iniciativa: 12 })
    expect(nuvemCombate.atualizarMeuParticipante).not.toHaveBeenCalled()
    vi.useFakeTimers()
    aoSalvarFicha(fichas[0]!)
    await vi.advanceTimersByTimeAsync(500)
    vi.useRealTimers()
    const { pv, pv_max, pv_temp, condicoes, ca } = vidaParaEnviar(fichas[0]!)
    // Na ficha escondida as marcas de morte não vão (o segredo não tem essas colunas).
    expect(nuvemCombate.alterarSegredo).toHaveBeenCalledWith('esc-1', { pv, pv_max, pv_temp, condicoes, ca })
  })
})

describe('entregas de tesouro do mestre', () => {
  const entrega = {
    id: 21,
    personagem_id: 'pj-1',
    moedas: { pc: 0, pp: 0, pe: 0, po: 25, pl: 0 },
    itens: [{ uid: 'a', nome: 'Poção de cura', quantidade: 2, peso: 0.25 }],
  }
  beforeEach(() => {
    nuvemNivel.meusRecadosDeNivel.mockResolvedValue([])
    nuvemTesouro.confirmarEntrega.mockResolvedValue(undefined)
  })

  it('põe moedas e itens na ficha, salva e só depois confirma', async () => {
    const po = fichas[0]!.moedas.po
    nuvemTesouro.minhasEntregasPendentes.mockResolvedValue([entrega])
    expect(await aplicarRecadosDeNivel()).toBe(1)
    expect(fichas[0]!.moedas.po).toBe(po + 25)
    expect(fichas[0]!.inventario.find((i) => i.nome === 'Poção de cura')?.quantidade).toBe(2)
    expect(nuvemTesouro.confirmarEntrega).toHaveBeenCalledWith(21)
    expect(salvar.mock.invocationCallOrder[0]!).toBeLessThan(nuvemTesouro.confirmarEntrega.mock.invocationCallOrder[0]!)
  })

  it('app morreu depois de salvar: não soma de novo e confirma', async () => {
    fichas = [{ ...fichas[0]!, entregasDeTesouroAplicadas: [21] }]
    const po = fichas[0]!.moedas.po
    nuvemTesouro.minhasEntregasPendentes.mockResolvedValue([entrega])
    expect(await aplicarRecadosDeNivel()).toBe(0)
    expect(fichas[0]!.moedas.po).toBe(po)
    expect(salvar).not.toHaveBeenCalled()
    expect(nuvemTesouro.confirmarEntrega).toHaveBeenCalledWith(21)
  })

  it('entrega de ficha de outro aparelho fica pendente', async () => {
    nuvemTesouro.minhasEntregasPendentes.mockResolvedValue([{ ...entrega, personagem_id: 'outra' }])
    expect(await aplicarRecadosDeNivel()).toBe(0)
    expect(nuvemTesouro.confirmarEntrega).not.toHaveBeenCalled()
  })

  it('falha dos recados de nível não impede as entregas', async () => {
    nuvemNivel.meusRecadosDeNivel.mockRejectedValue(new Error('sem rede'))
    nuvemTesouro.minhasEntregasPendentes.mockResolvedValue([entrega])
    expect(await aplicarRecadosDeNivel()).toBe(1)
  })
})

describe('recados de nível do mestre', () => {
  beforeEach(() => nuvemNivel.confirmarRecadoDeNivel.mockResolvedValue(undefined))

  it('soma o XP, salva e só depois confirma', async () => {
    const antes = fichas[0]!.xp ?? 0
    nuvemNivel.meusRecadosDeNivel.mockResolvedValue([{ id: 7, personagem_id: 'pj-1', xp: 300, liberar: null }])
    expect(await aplicarRecadosDeNivel()).toBe(1)
    expect(fichas[0]!.xp).toBe(antes + 300)
    expect(fichas[0]!.ajustesDeNivelAplicados).toEqual([7])
    expect(nuvemNivel.confirmarRecadoDeNivel).toHaveBeenCalledWith(7)
    expect(salvar.mock.invocationCallOrder[0]!).toBeLessThan(nuvemNivel.confirmarRecadoDeNivel.mock.invocationCallOrder[0]!)
  })

  it('recado de ficha de outro aparelho fica pendente', async () => {
    nuvemNivel.meusRecadosDeNivel.mockResolvedValue([{ id: 8, personagem_id: 'outra', xp: 100, liberar: null }])
    expect(await aplicarRecadosDeNivel()).toBe(0)
    expect(nuvemNivel.confirmarRecadoDeNivel).not.toHaveBeenCalled()
    expect(salvar).not.toHaveBeenCalled()
  })

  it('app morreu depois de salvar: não soma de novo e confirma', async () => {
    fichas = [{ ...fichas[0]!, xp: 900, ajustesDeNivelAplicados: [9] }]
    nuvemNivel.meusRecadosDeNivel.mockResolvedValue([{ id: 9, personagem_id: 'pj-1', xp: 300, liberar: null }])
    await aplicarRecadosDeNivel()
    expect(fichas[0]!.xp).toBe(900)
    expect(salvar).not.toHaveBeenCalled()
    expect(nuvemNivel.confirmarRecadoDeNivel).toHaveBeenCalledWith(9)
  })

  it('liberação marca subidaLiberada', async () => {
    nuvemNivel.meusRecadosDeNivel.mockResolvedValue([{ id: 10, personagem_id: 'pj-1', xp: null, liberar: true }])
    expect(await aplicarRecadosDeNivel()).toBe(1)
    expect(fichas[0]!.subidaLiberada).toBe(true)
    expect(nuvemNivel.confirmarRecadoDeNivel).toHaveBeenCalledWith(10)
  })

  it('falha da nuvem não estoura', async () => {
    nuvemNivel.meusRecadosDeNivel.mockRejectedValue(new Error('sem rede'))
    expect(await aplicarRecadosDeNivel()).toBe(0)
  })

  it('ajuste lento não apaga o XP salvo no meio da espera', async () => {
    let soltar!: (v: { delta: number; condicao: null; ligar: null }) => void
    nuvemCombate.meusAjustesPendentes.mockResolvedValue([{ id: 1, participante_id: 'part-1', delta: -2, condicao: null, ligar: null }])
    nuvemCombate.pegarAjuste.mockReturnValueOnce(new Promise((r) => (soltar = r)))
    const antes = fichas[0]!.xp ?? 0
    const lento = aplicarAjustesPendentes()
    await vi.waitFor(() => expect(nuvemCombate.pegarAjuste).toHaveBeenCalled())
    nuvemNivel.meusRecadosDeNivel.mockResolvedValue([{ id: 7, personagem_id: 'pj-1', xp: 300, liberar: null }])
    await aplicarRecadosDeNivel()
    soltar({ delta: -2, condicao: null, ligar: null })
    await lento
    await vi.waitFor(() => expect(nuvemNivel.confirmarRecadoDeNivel).toHaveBeenCalledWith(7))
    await new Promise((r) => setTimeout(r, 20))
    expect(fichas[0]!.xp).toBe(antes + 300)
    expect(fichas[0]!.ajustesDeNivelAplicados).toEqual([7])
  })

  it('ajuste lento aplicado depois de um salvamento usa a ficha nova', async () => {
    const max = calcularFicha(fichas[0]!).pvMaximo
    let soltar!: (v: { delta: number; condicao: null; ligar: null }) => void
    nuvemCombate.meusAjustesPendentes.mockResolvedValue([{ id: 1, participante_id: 'part-1', delta: -2, condicao: null, ligar: null }])
    nuvemCombate.pegarAjuste.mockReturnValueOnce(new Promise((r) => (soltar = r)))
    const lento = aplicarAjustesPendentes()
    await vi.waitFor(() => expect(nuvemCombate.pegarAjuste).toHaveBeenCalled())
    fichas = [{ ...fichas[0]!, xp: 555 }]
    soltar({ delta: -2, condicao: null, ligar: null })
    await lento
    expect(fichas[0]!.xp).toBe(555)
    expect(fichas[0]!.estado.pvAtual).toBe(max - 2)
  })

  it('se salvar falha, não confirma', async () => {
    salvar.mockImplementationOnce(() => {
      throw new Error('disco cheio')
    })
    nuvemNivel.meusRecadosDeNivel.mockResolvedValue([{ id: 11, personagem_id: 'pj-1', xp: 50, liberar: null }])
    expect(await aplicarRecadosDeNivel()).toBe(0)
    expect(nuvemNivel.confirmarRecadoDeNivel).not.toHaveBeenCalled()
  })

  it('confirmação que falha não estoura e a próxima rodada só confirma', async () => {
    const antes = fichas[0]!.xp ?? 0
    nuvemNivel.meusRecadosDeNivel.mockResolvedValue([{ id: 12, personagem_id: 'pj-1', xp: 50, liberar: null }])
    nuvemNivel.confirmarRecadoDeNivel.mockRejectedValueOnce(new Error('sem rede'))
    await expect(aplicarRecadosDeNivel()).resolves.toBe(0)
    expect(fichas[0]!.xp).toBe(antes + 50)
    await aplicarRecadosDeNivel()
    expect(fichas[0]!.xp).toBe(antes + 50)
    expect(nuvemNivel.confirmarRecadoDeNivel).toHaveBeenCalledTimes(2)
  })
})
