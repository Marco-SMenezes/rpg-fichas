import { afterEach, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from '../registroDeLivros'
import { calcularFicha } from './ficha'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { descansoCurto, descansoLongo, usarRecurso } from './progressao'

// Classe inventada (só o motor): recursos de recarga longa em que um uso ou todos voltam no descanso curto.
const classe = {
  id: 'classe-parcial',
  nome: 'Classe Parcial',
  pagina: 1,
  dadoDeVida: 8,
  resistencias: ['des', 'int'],
  armaduras: [],
  armas: { categorias: ['simples'], especificas: [] },
  ferramentas: [],
  pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
  equipamentoFixo: [],
  equipamentoEscolhas: [],
  habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade', pagina: 1, resumo: 'Faz algo.' }],
  niveisIncremento: [4, 8],
  nivelSubclasse: 3,
  nomeSubclasse: 'Subclasse',
  mecanicas: [
    { nivel: 1, recurso: { id: 'furia', nome: 'Fúria', recarga: 'longo', maximo: 'degrau(1,2,3,3)', curtoRecupera: 1 } },
    { nivel: 1, recurso: { id: 'inspira', nome: 'Inspiração', recarga: 'longo', maximo: 4, curtoRecupera: 'todos', curtoApartirDe: 5 } },
  ],
} as unknown as ClasseDeLivro

// Mesma classe, mas com o recurso vindo de uma tabela por nível.
const classeDeTabela = {
  ...classe,
  id: 'classe-tabela',
  mecanicas: [],
  recursos: [
    {
      id: 'canal',
      nome: 'Canal',
      recarga: 'longo',
      detalhe: '',
      pagina: 1,
      porNivel: [2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
      curtoRecupera: 1,
    },
  ],
} as unknown as ClasseDeLivro

const base: EscolhasDeCriacao = {
  nome: 'T',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId: 'classe-parcial',
  antecedenteId: 'soldado',
  metodoAtributos: 'padrao',
  atributosBase: { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 },
  periciasEscolhidas: ['atletismo', 'percepcao'],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
}

afterEach(() => descarregarLivro('phb24'))

describe('recarga longa com volta parcial no descanso curto (2024)', () => {
  const gastarTudo = (nivel: number, classeId = 'classe-parcial', ids = ['furia', 'inspira']) => {
    registrarLivro('phb24', { classes: [classe, classeDeTabela] })
    let p = { ...criarPersonagem({ ...base, classeId }), nivel }
    for (const id of ids) for (let i = 0; i < 4; i++) p = usarRecurso(p, id, 1)
    return p
  }
  const gastos = (p: ReturnType<typeof gastarTudo>) => Object.fromEntries(calcularFicha(p).recursos.map((r) => [r.id, r.gastos]))
  it('devolve um uso por descanso curto, ou todos a partir do nível indicado', () => {
    expect(gastos(gastarTudo(3))).toEqual({ furia: 3, inspira: 4 })
    expect(gastos(descansoCurto(gastarTudo(3), []))).toEqual({ furia: 2, inspira: 4 })
    expect(gastos(descansoCurto(gastarTudo(5), []))).toEqual({ furia: 2, inspira: 0 })
  })
  it('vale também para o recurso que vem de tabela por nível', () => {
    const p = gastarTudo(4, 'classe-tabela', ['canal'])
    expect(gastos(p)).toEqual({ canal: 3 })
    expect(gastos(descansoCurto(p, []))).toEqual({ canal: 2 })
  })
  it('o descanso longo devolve tudo', () => {
    expect(Object.values(gastos(descansoLongo(gastarTudo(3))))).toEqual([0, 0])
  })
})

describe('meia proficiência vinda de livro (Pau pra Toda Obra de 2024)', () => {
  it('soma metade da proficiência (para baixo) às perícias sem proficiência e à iniciativa a partir do nível indicado', () => {
    const comMeia = { ...classe, id: 'classe-meia', mecanicas: [{ nivel: 2, meiaProficiencia: {} }] } as unknown as ClasseDeLivro
    registrarLivro('phb24', { classes: [comMeia] })
    const nivel1 = calcularFicha({ ...criarPersonagem({ ...base, classeId: 'classe-meia' }), nivel: 1 })
    const nivel5 = calcularFicha({ ...criarPersonagem({ ...base, classeId: 'classe-meia' }), nivel: 5 })
    const sem = (f: typeof nivel1) => f.pericias.find((x) => x.grau === 0 && x.atributo === 'des')!.bonus - f.atributos.des.modificador
    expect(sem(nivel1)).toBe(0)
    expect(sem(nivel5)).toBe(1)
    expect(nivel5.iniciativa).toBe(nivel5.atributos.des.modificador + 1)
  })
})

describe('recursos que não voltam por inteiro no descanso longo', () => {
  const especial = {
    ...classe,
    id: 'classe-surto',
    mecanicas: [
      { nivel: 1, recurso: { id: 'surto', nome: 'Surto', recarga: 'longo', maximo: 3, aposDescansoLongo: 1, curtoSeVazio: true } },
      { nivel: 1, recurso: { id: 'desejo', nome: 'Desejo', recarga: 'longo', maximo: 1, naoRecarrega: true } },
    ],
  } as unknown as ClasseDeLivro
  const restantes = (p: ReturnType<typeof criarPersonagem>, id: string) => {
    const r = calcularFicha(p).recursos.find((x) => x.id === id)!
    return r.maximo! - r.gastos
  }

  it('começa e volta do descanso longo com 1; o curto só devolve quando acabou', () => {
    registrarLivro('tce', { classes: [especial] })
    let p = criarPersonagem({ ...base, classeId: 'classe-surto' })
    expect(restantes(p, 'surto')).toBe(1)
    p = usarRecurso(p, 'surto', -1)
    expect(restantes(p, 'surto')).toBe(2)
    expect(restantes(descansoCurto(p, []), 'surto')).toBe(2)
    p = usarRecurso(usarRecurso(p, 'surto', 1), 'surto', 1)
    expect(restantes(descansoCurto(p, []), 'surto')).toBe(1)
    expect(restantes(descansoLongo(p), 'surto')).toBe(1)
  })

  it('o que não recarrega continua gasto depois do descanso longo', () => {
    registrarLivro('tce', { classes: [especial] })
    const p = usarRecurso(criarPersonagem({ ...base, classeId: 'classe-surto' }), 'desejo', 1)
    expect(restantes(descansoLongo(p), 'desejo')).toBe(0)
    expect(restantes(usarRecurso(descansoLongo(p), 'desejo', -1), 'desejo')).toBe(1)
  })
})
