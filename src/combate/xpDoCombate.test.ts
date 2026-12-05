import { describe, expect, it } from 'vitest'
import type { Participante, Segredo } from '../nuvem/combate'
import type { Monstro } from '../regras/dnd5e/dados/monstros/tipos'
import type { MembroDaMesa } from '../nuvem/campanhas'
import { candidatosAXp, xpDosDerrotados } from './xpDoCombate'

function linha(dados: Partial<Participante>): Participante {
  return {
    id: 'x',
    combate_id: 'cb',
    tipo: 'jogador',
    personagem_id: null,
    usuario: null,
    nome: 'Fulano',
    resumo: '',
    foto: null,
    iniciativa: 10,
    desempate: 0,
    pv: 10,
    pv_max: 10,
    pv_temp: 0,
    morte_sucessos: 0,
    morte_falhas: 0,
    condicoes: [],
    ca: 12,
    morto: false,
    ...dados,
  }
}
const segredo = (id: string, xp: number): Segredo => ({
  participante_id: id,
  pv: 0,
  pv_max: 7,
  pv_temp: 0,
  ca: 15,
  condicoes: [],
  monstro: { xp } as Monstro,
})

describe('xpDosDerrotados', () => {
  const goblins = [1, 2, 3].map((n) => linha({ id: `g${n}`, nome: `Goblin ${n}`, tipo: 'monstro', morto: n !== 3 }))
  const segredos = Object.fromEntries(goblins.map((g) => [g.id, segredo(g.id, 50)]))

  it('soma só os monstros mortos', () => {
    expect(xpDosDerrotados(goblins, segredos)).toEqual({ total: 100, derrotados: ['Goblin 1', 'Goblin 2'] })
  })
  it('aliado e NPC não contam', () => {
    const aliado = linha({ id: 'a', nome: 'Aliado', tipo: 'jogador', morto: true })
    expect(xpDosDerrotados([aliado], { a: segredo('a', 100) }).total).toBe(0)
  })
  it('personagem do mestre (aliado ou NPC com ficha) morto não entra', () => {
    const aliado = linha({ id: 'a', tipo: 'monstro', personagem_id: 'ficha-do-mestre', morto: true, nome: 'Capitã' })
    expect(xpDosDerrotados([aliado], { a: segredo('a', 100) })).toEqual({ total: 0, derrotados: [] })
  })
  it('ninguém derrotado → total 0', () => {
    expect(xpDosDerrotados([linha({ tipo: 'monstro', id: 'g' })], { g: segredo('g', 50) })).toEqual({ total: 0, derrotados: [] })
  })
})

describe('candidatosAXp', () => {
  it('jogador com ficha entra marcado', () => {
    const l = candidatosAXp([linha({ usuario: 'u1', personagem_id: 'f1', nome: 'Bruna' })])
    expect(l).toEqual([{ id: 'u1', usuario: 'u1', personagemId: 'f1', nome: 'Bruna', marcado: true, semFicha: false }])
  })
  it('aliado, NPC e monstro nunca entram', () => {
    const l = candidatosAXp([
      linha({ id: 'a' }), // aliado criado pelo mestre: sem dono e sem ficha
      linha({ id: 'm', tipo: 'monstro' }),
    ])
    expect(l).toEqual([])
  })
  it('jogador sem ficha entra desmarcado e desabilitado', () => {
    const l = candidatosAXp([linha({ usuario: 'u2', nome: 'Caio' })])
    expect(l).toEqual([{ id: 'u2', usuario: 'u2', personagemId: null, nome: 'Caio', marcado: false, semFicha: true }])
  })
  const membro = (usuario: string, personagem_id: string | null, apelido = usuario): MembroDaMesa =>
    ({ usuario, apelido, personagem_id, personagem_nome: null }) as MembroDaMesa

  it('os outros membros com ficha entram desmarcados, depois dos do combate; sem ficha, desabilitados', () => {
    const l = candidatosAXp(
      [linha({ usuario: 'u1', personagem_id: 'f1', nome: 'Bruna' })],
      [membro('u1', 'f1'), membro('u2', 'f2', 'Caio'), membro('u3', null, 'Duda')],
    )
    expect(l.map((c) => [c.id, c.marcado, c.semFicha])).toEqual([
      ['u1', true, false],
      ['u2', false, false],
      ['u3', false, true],
    ])
    expect(l[1]).toMatchObject({ usuario: 'u2', personagemId: 'f2', nome: 'Caio' })
  })
  it('o mestre não entra na lista de membros', () => {
    expect(candidatosAXp([], [membro('mestre', null), membro('u2', 'f2')], 'mestre').map((c) => c.id)).toEqual(['u2'])
  })
})
