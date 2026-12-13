import { afterEach, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro } from '../../../regras/dnd5e/registroDeLivros'
import type { Antecedente, Atributo, Raca } from '../../../regras/dnd5e/tipos'
import { aumentosAEscolher, aumentosDaCriacao, atributosAntesDoNivel } from './niveis'
import { rascunhoInicial } from './rascunho'

// Dados inventados: só testam o motor, nada do livro.
const origem: Antecedente = {
  id: 'origem-soma',
  nome: 'Origem de Soma',
  pagina: 1,
  atributos: ['des', 'con', 'sab'],
  talento: 'alerta',
  pericias: ['atletismo', 'intuicao'],
  ferramentas: [],
  idiomasExtras: 0,
  equipamento: [],
  moedasPo: 50,
  caracteristica: { id: 'origem-soma-a', nome: 'Origem', resumo: 'Nada.', pagina: 1 },
}

afterEach(() => descarregarLivro('phb24'))

const especie24: Raca = {
  id: 'especie-soma',
  nome: 'Espécie de Soma',
  pagina: 1,
  tamanho: 'Médio',
  deslocamento: 9,
  idiomas: ['Comum'],
  aumentos: {},
  pericias: [],
  armas: [],
  tracos: [],
  subracas: [],
}

describe('totais de atributo na criação', () => {
  const montar = (edicao: '2014' | '2024', racaId: string) => {
    registrarLivro('phb24', { antecedentes: [origem], especies: [especie24] })
    return {
      ...rascunhoInicial(),
      edicao,
      racaId,
      subracaId: null,
      antecedenteId: 'origem-soma',
      metodoAtributos: 'compra' as const,
      compra: { for: 8, des: 15, con: 13, int: 10, sab: 12, car: 14 },
      // sobra de uma escolha anterior de espécie de 2014
      escolhasRaciais: { ...rascunhoInicial().escolhasRaciais, aumentos: ['des', 'con'] as Atributo[] },
      aumentosDoAntecedente: { des: 2, con: 1 },
    }
  }

  it('ficha 2024 com espécie 2024: só o antecedente aumenta', () => {
    const a = aumentosDaCriacao(montar('2024', 'especie-soma'))
    expect(a.des).toBe(2)
    expect(a.con).toBe(1)
  })

  it('ficha 2024 com espécie de 2014: o aumento da espécie não vale, só o do antecedente', () => {
    const a = aumentosDaCriacao(montar('2024', 'humano'))
    expect(a.des).toBe(2)
    expect(a.con).toBe(1)
    expect(a.for).toBe(0)
    expect(atributosAntesDoNivel(montar('2024', 'humano'), 99).des).toBe(17)
  })

  it('humano variante de 2014 numa ficha 2024 não soma os +1 à escolha', () => {
    const a = aumentosDaCriacao(montar('2024', 'humano-variante'))
    expect(a.des).toBe(2)
    expect(a.con).toBe(1)
  })

  it('ficha 2014 não soma o aumento do antecedente de 2024', () => {
    const a = aumentosDaCriacao(montar('2014', 'humano'))
    expect(a.des).toBe(1)
    expect(a.con).toBe(1)
  })

  it('só pede atributos à escolha quando a espécie os oferece na edição da ficha', () => {
    expect(aumentosAEscolher(montar('2014', 'humano-variante'))).toBe(2)
    expect(aumentosAEscolher(montar('2024', 'humano-variante'))).toBe(0)
    expect(aumentosAEscolher(montar('2024', 'especie-soma'))).toBe(0)
  })
})
