import { describe, expect, it } from 'vitest'
import { normalizarMonstro } from '../regras/dnd5e/dados/monstros/busca'
import { criarDeModelo, MODELOS, ORIGENS_DE_NOME, rolarVida, sortearIdiomas, sortearNome, sortearTendencia, sortearTracos, variar } from './gerador'

const guarda = normalizarMonstro(
  { id: 'srd-guard', nome: 'Guarda', nd: '1/8', pv: 11, ca: 16, atributos: { for: 13, des: 12, con: 12, int: 10, sab: 11, car: 10 } },
  'srd',
)!

// Aleatório fixo: devolve os valores em ordem, repetindo o último.
const fixo =
  (...v: number[]) =>
  () =>
    v.length > 1 ? v.shift()! : v[0]!

describe('gerador de personagens', () => {
  it('sorteia nome da origem pedida, com nome e sobrenome', () => {
    for (const o of ORIGENS_DE_NOME) expect(sortearNome(o.id, Math.random).split(' ').length).toBeGreaterThanOrEqual(2)
    expect(sortearNome(ORIGENS_DE_NOME[0]!.id, fixo(0))).toBe(sortearNome(ORIGENS_DE_NOME[0]!.id, fixo(0)))
  })

  it('sorteia nome sem sobrenome quando pedido', () => {
    for (const o of ORIGENS_DE_NOME) expect(sortearNome(o.id, Math.random, false)).not.toMatch(/ /)
    expect(criarDeModelo(guarda, 'npc', 'elfo', Math.random, { comSobrenome: false }).nome).not.toMatch(/ /)
  })

  it('CA do mago: usa a CA com armadura arcana e deixa só o nome da origem', () => {
    const mago = { ...guarda, ca: 12, caDescricao: '15 com _armadura arcana_' }
    const m = criarDeModelo(mago, 'inimigo', 'humano', Math.random)
    expect(m.ca).toBe(15)
    expect(m.caDescricao).toBe('armadura arcana')
    expect(criarDeModelo(guarda, 'inimigo', 'humano', Math.random).ca).toBe(16)
  })

  it('rola os dados de vida', () => {
    expect(rolarVida('2d8+2', fixo(0))).toBe(2 + 2) // dado mínimo 1 em cada
    expect(rolarVida('9d8+18', fixo(0.999))).toBe(9 * 8 + 18)
    expect(rolarVida('1d4-9', fixo(0))).toBe(1)
    expect(rolarVida('texto', Math.random)).toBeNull()
    expect(rolarVida('', Math.random)).toBeNull()
    expect(criarDeModelo({ ...guarda, dadosDeVida: '2d8+2' }, 'inimigo', 'humano', fixo(0.999), { rolarVida: true }).pv).toBe(18)
  })

  it('o mago nasce com a classe Mago', () => {
    expect(criarDeModelo({ ...guarda, id: 'srd-mage' }, 'aliado', 'humano', Math.random).classe).toBe('Mago')
    expect(criarDeModelo(guarda, 'aliado', 'humano', Math.random).classe).toBeUndefined()
  })

  it('sorteia personalidade, aparência e objetivo como traços', () => {
    const t = sortearTracos(Math.random)
    expect(t.map((x) => x.nome)).toEqual(['Personalidade', 'Aparência', 'Objetivo'])
    expect(t.every((x) => x.texto.length > 3)).toBe(true)
  })

  it('variar muda PV em até 15% e atributos em no máximo 1, sem mexer no original', () => {
    const v = variar(guarda, fixo(1, 1, 1, 1, 1, 1, 1, 1))
    expect(v.pv).toBe(13)
    expect(Math.abs(v.atributos.for - 13)).toBeLessThanOrEqual(1)
    expect(guarda.pv).toBe(11)
    expect(variar({ ...guarda, pv: 1 }, fixo(0)).pv).toBeGreaterThanOrEqual(1)
  })

  it('criarDeModelo vira personagem do mestre com papel, id novo e traços sorteados', () => {
    const m = criarDeModelo(guarda, 'aliado', 'humano', Math.random)
    expect(m.origem).toBe('meu')
    expect(m.papel).toBe('aliado')
    expect(m.id).not.toBe(guarda.id)
    expect(m.id.startsWith('monstro-')).toBe(true)
    expect(m.nome).not.toBe('Guarda')
    expect(m.tracos.some((t) => t.nome === 'Personalidade')).toBe(true)
    expect(m.acoes).toEqual(guarda.acoes)
  })

  it('os modelos apontam para ids do SRD', () => {
    expect(MODELOS.length).toBeGreaterThan(8)
    expect(MODELOS.every((m) => m.id.startsWith('srd-'))).toBe(true)
  })

  it('sorteia tendência respeitando a restrição do modelo', () => {
    expect(sortearTendencia('qualquer tendência', fixo(0))).toBe('leal e bom')
    for (let i = 0; i < 40; i++) {
      expect(sortearTendencia('qualquer tendência não leal', Math.random)).not.toMatch(/leal/)
      expect(sortearTendencia('qualquer tendência não boa', Math.random)).not.toMatch(/bom/)
    }
    expect(sortearTendencia('neutro e mau', Math.random)).toBe('neutro e mau')
  })

  it('sorteia idiomas concretos no lugar de "um idioma qualquer"', () => {
    expect(sortearIdiomas('um idioma qualquer (geralmente Comum)', 'anao', Math.random)).toBe('Comum')
    const dois = sortearIdiomas('quaisquer dois idiomas', 'anao', Math.random).split(', ')
    expect(dois).toHaveLength(2)
    expect(dois).toContain('Comum')
    expect(sortearIdiomas('quaisquer quatro idiomas', 'elfo', Math.random).split(', ')).toHaveLength(4)
    expect(sortearIdiomas('Comum, Orc', 'humano', Math.random)).toBe('Comum, Orc')
  })

  it('criarDeModelo não deixa "qualquer" nem campo-modelo sem preencher', () => {
    const modelo = { ...guarda, subtipo: 'qualquer raça', tendencia: 'qualquer tendência', idiomas: 'quaisquer dois idiomas' }
    const m = criarDeModelo(modelo, 'inimigo', 'elfo', Math.random)
    expect(m.subtipo).toBe('elfo')
    expect(m.tendencia).not.toMatch(/qualquer/)
    expect(m.idiomas).not.toMatch(/qualquer|quaisquer/)
    expect(m.idiomas.split(', ')).toHaveLength(2)
  })
})
