import { afterEach, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro } from '../../../regras/dnd5e/registroDeLivros'
import type { Antecedente, Atributo } from '../../../regras/dnd5e/tipos'
import { aumentosDaCriacao, atributosAntesDoNivel } from './niveis'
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

describe('totais de atributo na criação', () => {
  const montar = () => {
    registrarLivro('phb24', { antecedentes: [origem] })
    return {
      ...rascunhoInicial(),
      racaId: 'humano',
      subracaId: null,
      antecedenteId: 'origem-soma',
      metodoAtributos: 'compra' as const,
      compra: { for: 8, des: 15, con: 13, int: 10, sab: 12, car: 14 },
      escolhasRaciais: { ...rascunhoInicial().escolhasRaciais, aumentos: ['des', 'con'] as Atributo[] },
      aumentosDoAntecedente: { des: 2, con: 1 },
    }
  }

  it('soma o aumento do antecedente ao da espécie', () => {
    const a = aumentosDaCriacao(montar())
    // espécie 2014 com +1 em tudo, +1 escolhido em des e con, antecedente +2 des e +1 con
    expect(a.des).toBe(1 + 1 + 2)
    expect(a.con).toBe(1 + 1 + 1)
    expect(a.for).toBe(1)
  })

  it('atributos antes do incremento incluem o antecedente', () => {
    const v = atributosAntesDoNivel(montar(), 99)
    expect(v.des).toBe(15 + 4)
    expect(v.con).toBe(13 + 3)
  })
})
