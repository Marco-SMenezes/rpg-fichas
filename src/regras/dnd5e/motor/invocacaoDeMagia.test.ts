import { describe, expect, it } from 'vitest'
import { carregarSRD } from '../dados/monstros/srd'
import { ESPIRITO_DE_TESTE as M } from '../testes/invocacaoDeTeste'
import {
  bestiarioDaMagia,
  chamaCriatura,
  criaturasDaMagia,
  espiritoDaMagia,
  invocacaoValida,
  montarEspirito,
  opcoesDoBestiario,
} from './invocacaoDeMagia'

const ctx = { ataque: 7, cd: 15 }

describe('espírito chamado por magia', () => {
  it('a vida e o dano crescem com o círculo do espaço', () => {
    const dois = montarEspirito(M, 'Alfa', 2, ctx)
    expect(dois).toMatchObject({ pv: 10, ca: 12 })
    expect(dois.ataques).toEqual([{ nome: 'Golpe', bonus: 7, dano: '1d6+3', tipo: 'cortante' }])
    const quatro = montarEspirito(M, 'Alfa', 4, ctx)
    expect(quatro.pv).toBe(18)
    expect(quatro.ataques[0]?.dano).toBe('1d6+5')
  })
  it('só traz o ataque e os traços da opção escolhida, com círculo e CD preenchidos', () => {
    const beta = montarEspirito(M, 'Beta', 5, ctx)
    expect(beta.ca).toBe(17)
    expect(beta.pv).toBe(32)
    expect(beta.ataques.map((a) => a.nome)).toEqual(['Golpe', 'Raio'])
    expect(beta.tracos.map((t) => t.texto)).toEqual(['Faz 2 ataque(s) por ação.', 'Resistência de Sabedoria (CD 15); cura 2d8+5.'])
    expect(montarEspirito(M, 'Alfa', 5, ctx).tracos).toHaveLength(1)
  })
  it('espaço abaixo do círculo base conta como o base', () => {
    expect(montarEspirito(M, 'Alfa', 1, ctx).ca).toBe(12)
  })
  it('a invocação vem do dado da magia e só vale se estiver bem formada', () => {
    const magia = { id: 'qualquer', invocacao: { espirito: M } }
    expect(espiritoDaMagia(magia)).toBe(M)
    expect(chamaCriatura({ id: 'qualquer' })).toBe(false)
    expect(invocacaoValida(magia.invocacao)).toBe(true)
    expect(invocacaoValida({ espirito: { ...M, opcoes: [] } })).toBe(false)
    expect(invocacaoValida({ espirito: { ...M, ataques: [{ nome: 'x', dado: 'muito', fixo: 1, tipo: 'y' }] } })).toBe(false)
    expect(invocacaoValida({ espirito: M, bestiario: { tipos: ['Besta'], circuloBase: 3, ndPorCirculo: [1] } })).toBe(false)
    expect(invocacaoValida({ bestiario: { tipos: ['Besta'], circuloBase: 3, ndPorCirculo: [1] } })).toBe(true)
    expect(invocacaoValida({ bestiario: { tipos: ['Besta'], circuloBase: 3 } })).toBe(false)
    expect(invocacaoValida(null)).toBe(false)
  })
})

describe('criaturas do bestiário chamadas por magia (SRD)', () => {
  it('Conjurar Animais dobra a quantidade no 5º círculo', () => {
    const r = bestiarioDaMagia({ id: 'conjurar-animais' })!
    expect(opcoesDoBestiario(r, 3)).toEqual([
      { nd: '2', qtd: 1 },
      { nd: '1', qtd: 2 },
      { nd: '1/2', qtd: 4 },
      { nd: '1/4', qtd: 8 },
    ])
    expect(opcoesDoBestiario(r, 5)[3]).toEqual({ nd: '1/4', qtd: 16 })
    expect(opcoesDoBestiario(r, 9)[0]).toEqual({ nd: '2', qtd: 4 })
  })
  it('Conjurar Elemental aceita ND igual ao círculo e Celestial sobe no 9º', () => {
    expect(opcoesDoBestiario(bestiarioDaMagia({ id: 'conjurar-elemental' })!, 7)).toEqual([{ nd: '7', qtd: 1 }])
    const c = bestiarioDaMagia({ id: 'conjurar-celestial' })!
    expect(opcoesDoBestiario(c, 8)[0]?.nd).toBe('4')
    expect(opcoesDoBestiario(c, 9)[0]?.nd).toBe('5')
  })
  it('filtra o SRD por tipo e ND', async () => {
    const todos = await carregarSRD()
    const feras = criaturasDaMagia(bestiarioDaMagia({ id: 'conjurar-animais' })!, '1', todos)
    expect(feras.length).toBeGreaterThan(5)
    expect(feras.every((m) => m.tipo === 'Besta')).toBe(true)
    expect(feras.some((m) => m.nome === 'Lobo')).toBe(true)
  })
})
