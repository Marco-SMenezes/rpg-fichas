import { describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from '../regras/dnd5e/motor/criacao'
import { fichaDisponivel, fichaOuNulo, resumoPersonagem, TEXTO_LIVRO_NAO_CARREGADO } from './util'

const escolhas: EscolhasDeCriacao = {
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId: 'guerreiro',
  antecedenteId: 'soldado',
  metodoAtributos: 'padrao',
  atributosBase: { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 },
  periciasEscolhidas: ['acrobacia', 'percepcao'],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
}

describe('ficha de livro que ainda não carregou', () => {
  it('ficha comum está disponível e tem resumo', () => {
    const p = criarPersonagem(escolhas, new Date('2026-01-01T00:00:00Z'))
    expect(fichaDisponivel(p)).toBe(true)
    expect(resumoPersonagem(p)).toContain('Guerreiro')
  })

  it('antecedente desconhecido não derruba: ficha indisponível e resumo neutro', () => {
    const p = { ...criarPersonagem(escolhas, new Date('2026-01-01T00:00:00Z')), antecedenteId: 'origem-que-nao-carregou-24' }
    expect(fichaDisponivel(p)).toBe(false)
    expect(() => resumoPersonagem(p)).not.toThrow()
    expect(() => resumoPersonagem({ ...p, racaId: 'raca-que-nao-carregou-24' })).not.toThrow()
    expect(resumoPersonagem({ ...p, racaId: 'raca-que-nao-carregou-24' })).toBe(TEXTO_LIVRO_NAO_CARREGADO)
  })

  it('fichaOuNulo devolve nulo em vez de lançar', () => {
    const p = criarPersonagem(escolhas, new Date('2026-01-01T00:00:00Z'))
    expect(fichaOuNulo(p)).not.toBeNull()
    expect(fichaOuNulo({ ...p, antecedenteId: 'criminoso-24' })).toBeNull()
  })
})
