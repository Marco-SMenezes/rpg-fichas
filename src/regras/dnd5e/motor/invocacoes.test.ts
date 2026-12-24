import { describe, expect, it } from 'vitest'
import { criarPersonagem } from './criacao'
import { descansoLongo } from './progressao'
import { chamarInvocacao, dispensarInvocacao, invocacoesDe, mudarPvDaInvocacao } from './invocacoes'
import type { FormaSelvagemAtiva, Personagem } from '../tipos'

const lobo: FormaSelvagemAtiva = {
  monstroId: 'lobo', nome: 'Lobo', nd: '1/4', ca: 13, pv: 11, pvMaximo: 11, deslocamento: '12 m', sentidos: '', atributos: { for: 12, des: 15, con: 12 },
  ataques: [{ nome: 'Mordida', bonus: 4, dano: '2d4+2', tipo: 'perfurante' }], tracos: [],
}
const base = (): Personagem =>
  criarPersonagem({
    nome: 'T', conceito: '', jogador: '', racaId: 'humano', subracaId: null, classeId: 'druida', antecedenteId: 'soldado',
    metodoAtributos: 'manual', atributosBase: { for: 10, des: 10, con: 10, int: 10, sab: 16, car: 10 },
    periciasEscolhidas: [], especializacoes: [], ferramentasEscolhidas: [], idiomasEscolhidos: [], equipamento: {},
  })

describe('invocações', () => {
  it('chama, numera repetidas, aplica dano e cura sem passar dos limites e dispensa', () => {
    let p = chamarInvocacao(base(), lobo, 'a')
    p = chamarInvocacao(p, lobo, 'b')
    expect(invocacoesDe(p).map((i) => i.nome)).toEqual(['Lobo', 'Lobo 2'])
    p = mudarPvDaInvocacao(p, 'a', -4)
    expect(invocacoesDe(p)[0]!.pv).toBe(7)
    p = mudarPvDaInvocacao(p, 'a', -99)
    expect(invocacoesDe(p)[0]!.pv).toBe(0)
    p = mudarPvDaInvocacao(p, 'a', 99)
    expect(invocacoesDe(p)[0]!.pv).toBe(11)
    expect(invocacoesDe(dispensarInvocacao(p, 'a')).map((i) => i.uid)).toEqual(['b'])
  })

  it('o descanso longo dispensa as criaturas', () => {
    const p = chamarInvocacao(base(), lobo, 'a')
    expect(invocacoesDe(descansoLongo(p))).toEqual([])
  })
})
