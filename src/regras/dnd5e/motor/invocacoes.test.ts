import { describe, expect, it } from 'vitest'
import { criarPersonagem } from './criacao'
import { alternarCondicao, aplicarDano, descansoLongo, encerrarConcentracao, iniciarConcentracao } from './progressao'
import { chamarInvocacao, dispensarInvocacao, invocacoesAAvisar, invocacoesDe, marcarAvisoVisto, mudarPvDaInvocacao } from './invocacoes'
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

describe('invocações presas à concentração', () => {
  const conjurar = (magia = 'conjurar-animais') => chamarInvocacao(iniciarConcentracao(base(), magia), lobo, 'a', { id: magia, concentracao: true })
  const estadoDa = (p: Personagem) => invocacoesDe(p)[0]!.concentracao

  it('avisa quando a concentração acaba, sem tirar a criatura', () => {
    const casos = [
      encerrarConcentracao(conjurar()),
      iniciarConcentracao(conjurar(), 'bencao'),
      // Conjurar de novo a mesma magia encerra a anterior.
      iniciarConcentracao(conjurar(), 'conjurar-animais'),
      aplicarDano(conjurar(), 999),
      alternarCondicao(conjurar(), 'atordoado'),
    ]
    for (const p of casos) {
      expect(invocacoesDe(p)).toHaveLength(1)
      expect(estadoDa(p)).toBe('avisar')
      expect(invocacoesAAvisar(p)).toHaveLength(1)
    }
  })

  it('não avisa enquanto a concentração dura nem em magia sem concentração', () => {
    expect(estadoDa(conjurar())).toBe('presa')
    expect(estadoDa(aplicarDano(conjurar(), 1))).toBe('presa')
    const familiar = chamarInvocacao(base(), lobo, 'a', { id: 'convocar-familiar', concentracao: false })
    expect(estadoDa(encerrarConcentracao(familiar))).toBeUndefined()
    expect(estadoDa(encerrarConcentracao(chamarInvocacao(base(), lobo, 'a')))).toBeUndefined()
  })

  it('depois do ok a criatura continua marcada, sem avisar de novo', () => {
    const p = marcarAvisoVisto(encerrarConcentracao(conjurar()))
    expect(estadoDa(p)).toBe('perdida')
    expect(invocacoesAAvisar(p)).toEqual([])
    expect(estadoDa(iniciarConcentracao(p, 'bencao'))).toBe('perdida')
  })

  it('o elemental e a fada ficam hostis em vez de sumir', () => {
    expect(invocacoesDe(conjurar('conjurar-elemental'))[0]!.ficaHostil).toBe(true)
    expect(invocacoesDe(conjurar('conjurar-fada'))[0]!.ficaHostil).toBe(true)
    expect(invocacoesDe(conjurar())[0]!.ficaHostil).toBeUndefined()
  })
})
