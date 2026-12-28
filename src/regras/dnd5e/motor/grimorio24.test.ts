import { afterEach, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from '../registroDeLivros'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { contagemDeMagias } from './magias'
import { limiteDoGrimorio, limitesPorCirculo, motivoParaCopiar, temGrimorio } from './travas'
import type { Personagem } from '../tipos'

afterEach(() => descarregarLivro('phb24'))

const base = (classeId: string): EscolhasDeCriacao => ({
  nome: 'T',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId,
  antecedenteId: 'acolito',
  metodoAtributos: 'manual',
  atributosBase: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: ['Anão', 'Élfico'],
  equipamento: {},
})

const magoDe2024 = {
  id: 'mago-24',
  nome: 'Mago',
  pagina: 1,
  dadoDeVida: 6,
  resistencias: ['int', 'sab'],
  armaduras: [],
  armas: { categorias: ['simples'], especificas: [] },
  ferramentas: [],
  pericias: { quantidade: 0, opcoes: [] },
  equipamentoFixo: [],
  equipamentoEscolhas: [],
  habilidades: [{ nivel: 1, id: 'h', nome: 'H', pagina: 1, resumo: '.' }],
  niveisIncremento: [4],
  nivelSubclasse: 3,
  nomeSubclasse: 'S',
  conjuracao: { tipo: 'completo', atributo: 'int' },
  truques: Array(20).fill(3),
  preparadasPorNivel: Array(20).fill(4),
  mecanicas: [],
} as unknown as ClasseDeLivro

describe('grimório do mago de 2024', () => {
  it('limita o grimório como o de 2014: 6 no 1º nível e mais 2 por nível', () => {
    registrarLivro('phb24', { classes: [magoDe2024] })
    const p: Personagem = criarPersonagem(base('mago-24'))
    expect(temGrimorio(p)).toBe(true)
    expect(limiteDoGrimorio(p)).toBe(6)
    expect(limiteDoGrimorio({ ...p, nivel: 5 })).toBe(14)
    expect(contagemDeMagias(p).grimorio).toBe(0)
    expect(motivoParaCopiar(p, 'mísseis-mágicos')).toBe('Peça ao mestre para liberar a cópia.')
  })
  it('as magias grátis de Versado contam no máximo de cada círculo', () => {
    registrarLivro('phb24', {
      classes: [magoDe2024],
      subclasses: [
        {
          id: 'versado-24',
          ferramentas: [],
          nome: 'Versado',
          classe: 'mago-24',
          pagina: 1,
          resumo: '.',
          habilidades: [{ nivel: 3, id: 'v', nome: 'V', pagina: 1, resumo: '.' }],
          mecanicas: [{ nivel: 3, grimorio: '2+floor((min(nivel,17)-3)/2)' }],
        },
      ],
    })
    const p: Personagem = { ...criarPersonagem(base('mago-24')), nivel: 5, subclasseId: 'versado-24' }
    // 14 por nível e mais 3 grátis; as de 2º ou mais: 4 (níveis 3 e 4) + 2 (nível 5) + as 3 grátis.
    expect(limiteDoGrimorio(p)).toBe(17)
    expect(limitesPorCirculo(p).map((x) => x.maximo)).toEqual([9, 3])
  })
  it('outras classes não têm grimório', () => {
    expect(limiteDoGrimorio(criarPersonagem(base('clerigo')))).toBeNull()
  })
})
