import { afterEach, describe, expect, it } from 'vitest'
import { TALENTO_POR_ID } from './dados/talentos'
import { criarPersonagem } from './motor/criacao'
import { requisitoDoTalento } from './motor/progressao'
import { descarregarLivro, registrarLivro } from './registroDeLivros'
import { CATEGORIAS_DE_TALENTO, talentosDaCategoria } from './talentosPorCategoria'
import type { EscolhasDeCriacao } from './motor/criacao'
import type { TalentoDeLivro } from './registroDeLivros'

// Talentos inventados: só testam o motor.
const talento = (id: string, categoria?: string, nivel?: number): TalentoDeLivro =>
  ({
    id,
    nome: `Talento ${id}`,
    pagina: 1,
    resumo: 'Faz algo.',
    ...(categoria ? { categoria } : {}),
    ...(nivel ? { requisito: { texto: `Nível ${nivel} ou superior`, nivel } } : {}),
  }) as TalentoDeLivro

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
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
}

afterEach(() => descarregarLivro('phb24'))

describe('talentos por categoria', () => {
  it('conhece as quatro categorias de 2024', () => {
    expect(CATEGORIAS_DE_TALENTO.map((c) => c.id)).toEqual(['origem', 'geral', 'estilo-de-luta', 'epica'])
  })

  it('o livro marca a categoria; a lista filtra por ela e talento sem categoria fica de fora', () => {
    const r = registrarLivro('phb24', {
      talentos: [talento('t-origem', 'origem'), talento('t-geral', 'geral'), talento('t-luta', 'estilo-de-luta'), talento('t-sem')],
    })
    expect(r.talentos).toBe(4)
    expect(TALENTO_POR_ID['t-origem']?.categoria).toBe('origem')
    expect(talentosDaCategoria('origem').map((t) => t.id)).toEqual(['t-origem'])
    expect(talentosDaCategoria('estilo-de-luta').map((t) => t.id)).toEqual(['t-luta'])
    expect(talentosDaCategoria('epica')).toEqual([])
  })

  it('recusa categoria desconhecida', () => {
    const r = registrarLivro('phb24', { talentos: [talento('t-ruim', 'divina')] })
    expect(r.talentos).toBe(0)
    expect(r.ignorados[0]).toMatch(/categoria/)
  })

  it('pré-requisito de nível impede o talento antes da hora', () => {
    registrarLivro('phb24', { talentos: [talento('t-epico', 'epica', 19)] })
    const p = criarPersonagem(escolhas, new Date('2026-01-01T00:00:00Z'))
    const t = TALENTO_POR_ID['t-epico']!
    expect(requisitoDoTalento(p, t)).toMatch(/nível 19/i)
    expect(requisitoDoTalento({ ...p, nivel: 19 }, t)).toBeNull()
  })
})
