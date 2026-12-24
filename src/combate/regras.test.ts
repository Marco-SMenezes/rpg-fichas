import { describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from '../regras/dnd5e/motor/criacao'
import { calcularFicha } from '../regras/dnd5e/motor/ficha'
import { ataquesDaFicha } from './ataques'
import { atualDoRecurso, modeloDeExemplo, valoresIniciais, type FichaLivre } from '../universal/modelo'
import {
  ehAliadoCriatura,
  ehInimigo,
  ajustarVidaLivre,
  ajustarVidaSimples,
  aplicarDeltas,
  comCondicao,
  condicoesDaFicha,
  nomesNumerados,
  ordenarParticipantes,
  proximoTurno,
  resumoDoPersonagem,
  rolarPV,
  turnoDepoisDeRemover,
  vezDepoisDeRemover,
  vidaDaFichaLivre,
} from './regras'

const p = (nome: string, iniciativa: number | null, desempate = 0) => ({ id: nome, nome, iniciativa, desempate })

describe('ordem de iniciativa', () => {
  it('maior iniciativa primeiro, desempate pela Destreza, sem iniciativa no fim', () => {
    const o = ordenarParticipantes([p('A', 12, 1), p('B', 18), p('C', 12, 3), p('D', null, 9)])
    expect(o.map((x) => x.nome)).toEqual(['B', 'C', 'A', 'D'])
  })
  it('empate total: nome em ordem natural', () => {
    expect(ordenarParticipantes([p('Goblin 10', 15, 2), p('Goblin 2', 15, 2)]).map((x) => x.nome)).toEqual(['Goblin 2', 'Goblin 10'])
  })
})

describe('turno', () => {
  const ordem = [p('B', 18), p('C', 12), p('A', 10)]
  it('passa para o próximo e, do último, volta ao topo com rodada nova', () => {
    expect(proximoTurno(ordem, 'B', 1)).toEqual({ vez: 'C', rodada: 1 })
    expect(proximoTurno(ordem, 'A', 1)).toEqual({ vez: 'B', rodada: 2 })
    expect(proximoTurno(ordem, null, 1)).toEqual({ vez: 'B', rodada: 1 })
    expect(proximoTurno([], 'B', 3)).toEqual({ vez: null, rodada: 3 })
  })
  it('pula quem está morto, contando a rodada nova se der a volta', () => {
    const ordem4 = [p('B', 18), p('C', 12), p('A', 10), p('D', 5)]
    const morto = (x: { nome: string }) => x.nome === 'C' || x.nome === 'D'
    expect(proximoTurno(ordem4, 'B', 1, morto)).toEqual({ vez: 'A', rodada: 1 })
    expect(proximoTurno(ordem4, 'A', 1, morto)).toEqual({ vez: 'B', rodada: 2 })
    expect(proximoTurno(ordem4, null, 1, (x) => x.nome === 'B')).toEqual({ vez: 'C', rodada: 1 })
  })
  it('se todos estão mortos, a vez anda normalmente (o mestre decide o que fazer)', () => {
    expect(proximoTurno(ordem, 'B', 1, () => true)).toEqual({ vez: 'C', rodada: 1 })
  })
  it('remover quem está na vez passa a vez adiante', () => {
    expect(vezDepoisDeRemover(ordem, 'C', 'C')).toBe('A')
    expect(vezDepoisDeRemover(ordem, 'A', 'A')).toBe('B')
    expect(vezDepoisDeRemover(ordem, 'B', 'C')).toBe('B')
    expect(vezDepoisDeRemover([p('B', 1)], 'B', 'B')).toBeNull()
  })
})

describe('nomes dos monstros', () => {
  it('numera e continua a numeração da mesa', () => {
    expect(nomesNumerados('Goblin', 3, [])).toEqual(['Goblin 1', 'Goblin 2', 'Goblin 3'])
    expect(nomesNumerados('Goblin', 2, ['Goblin 1', 'Goblin 2'])).toEqual(['Goblin 3', 'Goblin 4'])
    expect(nomesNumerados('Ogro', 1, [])).toEqual(['Ogro'])
    expect(nomesNumerados('Ogro', 1, ['Ogro'])).toEqual(['Ogro 2'])
  })
})

describe('PV rolado', () => {
  it('rola os dados de vida ou usa a média', () => {
    expect(rolarPV('2d6', 7, () => 0)).toBe(2)
    expect(rolarPV('2d6', 7, () => 0.999)).toBe(12)
    expect(rolarPV('2d8+4', 13, () => 0)).toBe(6)
    expect(rolarPV('', 7)).toBe(7)
  })
})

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

describe('vida', () => {
  it('ajustes do mestre aplicados em ordem na ficha', () => {
    const g = criarPersonagem(escolhas)
    const max = calcularFicha(g).pvMaximo
    expect(aplicarDeltas(g, [-5, -3]).estado.pvAtual).toBe(max - 8)
    expect(resumoDoPersonagem(g)).toMatch(/Humano · Guerreiro 1/)
  })
  it('ficha livre usa o primeiro recurso', () => {
    const modelo = modeloDeExemplo()
    const f: FichaLivre = { id: 'livre-1', modeloId: modelo.id, nome: 'Kai', valores: valoresIniciais(modelo), criadoEm: 'x', atualizadoEm: 'x' }
    const v = vidaDaFichaLivre(modelo, f)!
    expect(v.max).toBeGreaterThan(0)
    const recurso = modelo.campos.find((c) => c.tipo === 'recurso')!
    expect(atualDoRecurso(recurso, ajustarVidaLivre(modelo, f, -100).valores)).toBe(0)
    expect(vidaDaFichaLivre(modelo, ajustarVidaLivre(modelo, ajustarVidaLivre(modelo, f, -100), 999))!.pv).toBe(v.max)
  })
})

describe('vida simples (monstros e prévia)', () => {
  it('dano tira primeiro do temporário, cura até o máximo, o resto vira temporário', () => {
    expect(ajustarVidaSimples({ pv: 7, pv_max: 7, pv_temp: 2 }, -3)).toEqual({ pv: 6, pv_max: 7, pv_temp: 0 })
    expect(ajustarVidaSimples({ pv: 2, pv_max: 7, pv_temp: 0 }, -5)).toEqual({ pv: 0, pv_max: 7, pv_temp: 0 })
    expect(ajustarVidaSimples({ pv: 5, pv_max: 7, pv_temp: 0 }, 4)).toEqual({ pv: 7, pv_max: 7, pv_temp: 2 })
  })
})

describe('tirar do combate', () => {
  const ordem = [p('B', 18), p('C', 12), p('A', 10)]
  it('tirar o último quando é a vez dele volta ao topo e conta rodada nova', () => {
    expect(turnoDepoisDeRemover(ordem, 'A', 2, 'A')).toEqual({ vez: 'B', rodada: 3 })
    expect(turnoDepoisDeRemover(ordem, 'C', 2, 'C')).toEqual({ vez: 'A', rodada: 2 })
    expect(turnoDepoisDeRemover(ordem, 'B', 2, 'C')).toEqual({ vez: 'B', rodada: 2 })
  })
})

describe('condições', () => {
  it('liga e desliga pelo nome, sem duplicar', () => {
    const g = criarPersonagem(escolhas)
    const env = comCondicao(g, 'Envenenado', true)
    expect(condicoesDaFicha(env)).toEqual(['Envenenado'])
    expect(comCondicao(env, 'Envenenado', true)).toBe(env)
    expect(condicoesDaFicha(comCondicao(env, 'Envenenado', false))).toEqual([])
    expect(comCondicao(g, 'Inventada', true)).toBe(g)
  })
})

describe('ehInimigo (o que a mesa vê marcado como inimigo)', () => {
  it('monstro de verdade é inimigo', () => {
    expect(ehInimigo({ tipo: 'monstro', personagem_id: null })).toBe(true)
  })
  it('jogador, e aliado do mestre (que entra como jogador), não', () => {
    expect(ehInimigo({ tipo: 'jogador', personagem_id: 'ficha-1' })).toBe(false)
    expect(ehInimigo({ tipo: 'jogador', personagem_id: null })).toBe(false)
  })
  it('ficha escondida do mestre (monstro com ficha) não é marcada: pode ser um aliado secreto', () => {
    expect(ehInimigo({ tipo: 'monstro', personagem_id: 'ficha-do-mestre' })).toBe(false)
  })
})

describe('ehAliadoCriatura (aliado criado em Meus personagens: jogador sem ficha e sem dono)', () => {
  it('jogador sem ficha e sem dono é aliado criatura', () => {
    expect(ehAliadoCriatura({ tipo: 'jogador', personagem_id: null, usuario: null })).toBe(true)
  })
  it('jogador com ficha, ou com dono, não é', () => {
    expect(ehAliadoCriatura({ tipo: 'jogador', personagem_id: 'ficha-1', usuario: 'u1' })).toBe(false)
    expect(ehAliadoCriatura({ tipo: 'jogador', personagem_id: 'ficha-1', usuario: null })).toBe(false)
    expect(ehAliadoCriatura({ tipo: 'jogador', personagem_id: null, usuario: 'u1' })).toBe(false)
  })
  it('monstro nunca é, com ou sem ficha', () => {
    expect(ehAliadoCriatura({ tipo: 'monstro', personagem_id: null, usuario: null })).toBe(false)
    expect(ehAliadoCriatura({ tipo: 'monstro', personagem_id: 'ficha-do-mestre', usuario: 'u1' })).toBe(false)
  })
})

describe('Forma Selvagem no combate', () => {
  const fera = {
    monstroId: 'x',
    nome: 'Fera',
    nd: '1',
    ca: 12,
    pv: 10,
    pvMaximo: 10,
    deslocamento: '9 m',
    atributos: { for: 10, des: 14, con: 12 },
    tracos: [],
    ataques: [{ nome: 'Mordida', bonus: 4, dano: '1d6+2', tipo: 'perfurante' }],
  }
  const naForma = () => {
    const g = criarPersonagem(escolhas)
    return { ...g, estado: { ...g.estado, forma: fera as never } }
  }
  it('o dano do mestre vai na fera e o excesso volta ao druida', () => {
    const p = naForma()
    const max = p.estado.pvAtual
    expect(aplicarDeltas(p, [-4]).estado.forma?.pv).toBe(6)
    expect(aplicarDeltas(p, [-4]).estado.pvAtual).toBe(max)
    expect(aplicarDeltas(p, [-4, 2]).estado.forma?.pv).toBe(8)
    const caiu = aplicarDeltas(p, [-13])
    expect(caiu.estado.forma ?? null).toBeNull()
    expect(caiu.estado.pvAtual).toBe(max - 3)
  })
  it('o combate usa os ataques da fera', () => {
    expect(ataquesDaFicha(naForma())).toEqual([{ nome: 'Mordida', bonus: 4, dano: '1d6+2', tipo: 'perfurante' }])
  })
})
