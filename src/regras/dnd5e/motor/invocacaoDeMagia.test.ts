import { describe, expect, it } from 'vitest'
import { carregarSRD } from '../dados/monstros/srd'
import { ESPIRITO_DE_TESTE as M, GRUPO_DE_TESTE as G } from '../testes/invocacaoDeTeste'
import {
  bestiarioDaMagia,
  chamaCriatura,
  criaturasDaMagia,
  espiritoDaMagia,
  invocacaoValida,
  limiteDeVarios,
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

describe('várias criaturas por conjuração', () => {
  it('CA fixa, atributos e ataque por opção, com modificador e dados a mais por círculo', () => {
    const grande = montarEspirito(G, 'Grande', 4, { ataque: 7, cd: 15, mod: 4 })
    expect(grande).toMatchObject({ ca: 15, pv: 30, atributos: { for: 16, des: 8, con: 10 } })
    expect(grande.ataques).toEqual([{ nome: 'Pancada', bonus: 9, dano: '2d6+7', tipo: 'energético' }])
    const pequeno = montarEspirito(G, 'Pequeno', 6, { ataque: 7, cd: 15, mod: 4 })
    expect(pequeno.ataques).toEqual([{ nome: 'Pancada', bonus: 7, dano: '3d4+2', tipo: 'energético' }])
    expect(montarEspirito(G, 'Grande', 6, { ataque: 7, cd: 15, mod: 4 }).ataques[0]?.dano).toBe('4d6+7')
  })
  it('o limite vem do modificador e sobe por círculo; cada tamanho gasta o seu', () => {
    expect(limiteDeVarios(G, 4, 3)).toEqual({ limite: 3, custo: { Pequeno: 1, Grande: 2 } })
    expect(limiteDeVarios(G, 6, 3)?.limite).toBe(7)
    expect(limiteDeVarios(M, 3, 3)).toBeNull()
  })
  it('a ficha dos livros só vale bem formada', () => {
    expect(invocacaoValida({ espirito: G })).toBe(true)
    expect(invocacaoValida({ espirito: { ...G, varios: { limite: 'mod', custo: { Pequeno: 1 } } } })).toBe(false)
    expect(invocacaoValida({ espirito: { ...G, atributos: { Pequeno: { for: 8, des: 14, con: 10 } } } })).toBe(false)
  })
})

describe('Animar Objetos, Animar Mortos, Familiar e Montaria (SRD)', () => {
  it('Animar Objetos: 10 pontos, o Médio gasta 2, o Enorme 8; sobe 2 por círculo acima do 5º', () => {
    const modelo = espiritoDaMagia({ id: 'animar-objetos' })!
    expect(invocacaoValida({ espirito: modelo })).toBe(true)
    expect(limiteDeVarios(modelo, 5, 3)?.limite).toBe(10)
    expect(limiteDeVarios(modelo, 7, 3)?.limite).toBe(14)
    expect(limiteDeVarios(modelo, 5, 3)?.custo).toMatchObject({ Miúdo: 1, Pequeno: 1, Médio: 2, Grande: 4, Enorme: 8 })
    const medio = montarEspirito(modelo, 'Médio', 5, { ataque: 7, cd: 15, mod: 3 })
    expect(medio).toMatchObject({ ca: 13, pv: 40, atributos: { for: 10, des: 12, con: 10 } })
    expect(medio.ataques).toEqual([{ nome: 'Pancada', bonus: 5, dano: '2d6+1', tipo: 'concussão' }])
    expect(montarEspirito(modelo, 'Miúdo', 9, { ataque: 7, cd: 15, mod: 3 }).ataques[0]?.dano).toBe('1d4+4')
  })
  it('Animar Mortos: 1 no 3º e 2 a mais por círculo, só esqueleto e zumbi', async () => {
    const r = bestiarioDaMagia({ id: 'animar-mortos' })!
    expect(opcoesDoBestiario(r, 3)).toEqual([{ nd: '1/4', qtd: 1 }])
    expect(opcoesDoBestiario(r, 5)).toEqual([{ nd: '1/4', qtd: 5 }])
    const nomes = criaturasDaMagia(r, '1/4', await carregarSRD()).map((m) => m.nome)
    expect(nomes.sort()).toEqual(['Esqueleto', 'Zumbi'])
  })
  it('Familiar e Montaria só mostram as formas do livro', async () => {
    const todos = await carregarSRD()
    const familiares = criaturasDaMagia(bestiarioDaMagia({ id: 'convocar-familiar' })!, '1/8', todos)
    expect(familiares).toHaveLength(15)
    const montarias = criaturasDaMagia(bestiarioDaMagia({ id: 'convocar-montaria' })!, '1/2', todos).map((m) => m.nome)
    expect(montarias.sort()).toEqual(['Alce', 'Camelo', 'Cavalo de Guerra', 'Mastim', 'Pônei'])
  })
})
