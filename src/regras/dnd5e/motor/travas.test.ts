import { describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { contagemDeMagias, magiasDisponiveis, magiasValidas } from './magias'
import { circulosDeArcana, excessos, limiteDoGrimorio } from './travas'

const base = (classeId: string): EscolhasDeCriacao => ({
  nome: 'T',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId,
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 10, des: 12, con: 12, int: 15, sab: 14, car: 10 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
})

/** Ficha direto no nível e com as magias dadas: aqui só importam as regras de magia. */
const em = (classeId: string, nivel: number, subclasseId: string | null = null, magias: string[] = []) => ({
  ...criarPersonagem(base(classeId)),
  nivel,
  subclasseId,
  magias: magias.map((id) => ({ id, preparada: false })),
})

describe('quantidades, grimório e Arcana Mística', () => {
  it('grimório: 6 no 1º e +2 por nível', () => {
    expect(limiteDoGrimorio(em('mago', 1))).toBe(6)
    expect(limiteDoGrimorio(em('mago', 5, 'evocacao'))).toBe(14)
    expect(limiteDoGrimorio(em('clerigo', 5, 'vida'))).toBeNull()
  })
  it('Arcana Mística: um círculo no 11º, quatro no 17º', () => {
    expect(circulosDeArcana(em('bruxo', 10, 'corruptor'))).toEqual([])
    expect(circulosDeArcana(em('bruxo', 11, 'corruptor'))).toEqual([6])
    expect(circulosDeArcana(em('bruxo', 17, 'corruptor'))).toEqual([6, 7, 8, 9])
  })
  it('bruxo do 11º vê magias de 6º, mas não de 7º', () => {
    const niveis = new Set(magiasDisponiveis(em('bruxo', 11, 'corruptor')).map((m) => m.nivel))
    expect([niveis.has(5), niveis.has(6), niveis.has(7)]).toEqual([true, true, false])
  })
  it('arcana não conta como conhecida', () => {
    const c = contagemDeMagias(em('bruxo', 11, 'corruptor', ['bruxaria', 'circulo-da-morte']))
    expect(c).toMatchObject({ conhecidas: 1, arcana: 1 })
  })
  it('a magia da Arcana continua valendo depois de conferir a lista', () => {
    const p = em('bruxo', 11, 'corruptor', ['circulo-da-morte'])
    expect(magiasValidas(p, p.magias)).toHaveLength(1)
  })
  it('excessos aponta a categoria', () => {
    const p = em('mago', 1, null, ['luz', 'mensagem', 'consertar', 'amizade'])
    expect(excessos(p)).toEqual([expect.stringMatching(/Truques 4\/3/)])
    expect(excessos(em('mago', 1, null, ['luz']))).toEqual([])
  })
})
