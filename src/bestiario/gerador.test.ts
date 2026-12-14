import { describe, expect, it } from 'vitest'
import { normalizarMonstro } from '../regras/dnd5e/dados/monstros/busca'
import { criarDeModelo, MODELOS, ORIGENS_DE_NOME, sortearNome, sortearTracos, variar } from './gerador'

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
})
