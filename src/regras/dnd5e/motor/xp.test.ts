import { describe, expect, it } from 'vitest'
import type { Personagem } from '../tipos'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { subirDeNivel } from './progressao'
import { aplicarRecadoDeNivel, dividirXp, podeSubirDeNivel, progressoDeNivel, somarXp, xpEfetivo, xpMinimoDoNivel } from './xp'

const escolhas: EscolhasDeCriacao = {
  nome: 'Lia',
  conceito: '',
  jogador: '',
  racaId: 'elfo',
  subracaId: 'elfo-floresta',
  classeId: 'ladino',
  antecedenteId: 'criminoso',
  metodoAtributos: 'padrao',
  atributosBase: { for: 8, des: 15, con: 14, int: 12, sab: 13, car: 10 },
  periciasEscolhidas: ['acrobacia', 'investigacao', 'prestidigitacao', 'intuicao'],
  especializacoes: ['furtividade', 'prestidigitacao'],
  ferramentasEscolhidas: ['Conjunto de dados'],
  idiomasEscolhidos: [],
  equipamento: { 'arma-principal': 0, 'arma-secundaria': 0, pacote: 0 },
}

const ficha = (extra: Partial<Personagem>): Personagem => ({
  ...criarPersonagem(escolhas, new Date('2026-01-01T00:00:00Z')),
  ...extra,
})

describe('xp', () => {
  it('tabela do livro', () => {
    expect(xpMinimoDoNivel(2)).toBe(300)
    expect(xpMinimoDoNivel(5)).toBe(6500)
    expect(xpMinimoDoNivel(20)).toBe(355000)
    expect(xpMinimoDoNivel(1)).toBe(0)
  })

  it('ficha antiga sem xp', () => {
    const p = ficha({ nivel: 5, xp: undefined })
    expect(xpEfetivo(p)).toBe(6500)
    expect(Number.isNaN(xpEfetivo(p))).toBe(false)
  })

  it('progresso dentro do nível', () => {
    expect(progressoDeNivel(ficha({ nivel: 3, xp: 1800 }))).toEqual({ nivel: 3, atual: 900, meta: 1800, fracao: 0.5 })
    const topo = progressoDeNivel(ficha({ nivel: 20, xp: 355000 }))
    expect(topo.meta).toBeNull()
    expect(topo.fracao).toBe(1)
  })

  it('pode subir', () => {
    expect(podeSubirDeNivel(ficha({ nivel: 3, xp: 2699 }))).toBe(false)
    expect(podeSubirDeNivel(ficha({ nivel: 3, xp: 2700 }))).toBe(true)
    expect(podeSubirDeNivel(ficha({ nivel: 3, xp: 0, subidaLiberada: true }))).toBe(true)
    expect(podeSubirDeNivel(ficha({ nivel: 20, xp: 999999, subidaLiberada: true }))).toBe(false)
  })

  it('dividir', () => {
    expect(dividirXp(450, 2)).toBe(225)
    expect(dividirXp(10, 3)).toBe(3)
    expect(dividirXp(450, 0)).toBe(0)
  })

  it('somar', () => {
    const p = ficha({ nivel: 1, xp: undefined })
    expect(somarXp(p, 120).xp).toBe(120)
    expect(p.xp).toBeUndefined()
  })

  it('recado idempotente', () => {
    const p = ficha({ nivel: 1, xp: undefined })
    const a = aplicarRecadoDeNivel(p, { id: 7, xp: 100, liberar: null })
    expect(a.mudou).toBe(true)
    expect(a.ficha.xp).toBe(100)
    const b = aplicarRecadoDeNivel(a.ficha, { id: 7, xp: 100, liberar: null })
    expect(b.mudou).toBe(false)
    expect(b.ficha.xp).toBe(100)
    const c = aplicarRecadoDeNivel(a.ficha, { id: 8, xp: null, liberar: true })
    expect(c.ficha.subidaLiberada).toBe(true)

    let f = p
    for (let id = 1; id <= 60; id++) f = aplicarRecadoDeNivel(f, { id, xp: 1, liberar: null }).ficha
    expect(f.ajustesDeNivelAplicados).toHaveLength(50)
    expect(f.ajustesDeNivelAplicados?.[49]).toBe(60)
    expect(f.ajustesDeNivelAplicados?.[0]).toBe(11)
  })

  describe('subir de nível', () => {
    it('subir consome a liberação', () => {
      const p = ficha({ nivel: 1, subidaLiberada: true })
      expect(subirDeNivel(p, { pv: 5 }).subidaLiberada).toBe(false)
    })

    it('subir por liberação sem XP eleva ao piso', () => {
      const p = ficha({ nivel: 1, xp: 0, subidaLiberada: true })
      const novo = subirDeNivel(p, { pv: 5 })
      expect(novo.nivel).toBe(2)
      expect(novo.xp).toBe(300)
    })

    it('subir com XP de sobra mantém o excesso', () => {
      const novo = subirDeNivel(ficha({ nivel: 1, xp: 500 }), { pv: 5 })
      expect(novo.nivel).toBe(2)
      expect(novo.xp).toBe(500)
    })
  })
})
