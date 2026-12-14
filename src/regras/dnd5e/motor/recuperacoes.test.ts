import { afterEach, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from '../registroDeLivros'
import { calcularFicha } from './ficha'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { descansoLongo, gastarEspaco, usarRecurso } from './progressao'
import { recuperacoesDisponiveis, recuperarEspacos, recuperarPacto, restaurarPontos } from './recuperacoes'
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

const gastarTodos = (p: Personagem) => {
  let q = p
  calcularFicha(p).conjuracao!.espacos.forEach((total, i) => {
    for (let k = 0; k < total; k++) q = gastarEspaco(q, i + 1, 1)
  })
  return q
}

// Classes inventadas de 2024 (só o motor): ids no padrão das classes do livro.
const classeDe2024 = (id: string, tipo: string, mecanicas: unknown[]) =>
  ({
    id,
    nome: id,
    pagina: 1,
    dadoDeVida: 8,
    resistencias: ['des', 'int'],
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
    conjuracao: { tipo, atributo: 'car' },
    truques: Array(20).fill(0),
    preparadasPorNivel: Array(20).fill(1),
    mecanicas,
  }) as unknown as ClasseDeLivro

describe('Recuperação Arcana (mago de 2014)', () => {
  const mago = (nivel: number): Personagem => ({ ...criarPersonagem(base('mago')), nivel })
  it('devolve espaços de até 5º círculo cuja soma cabe em metade do nível (para cima), uma vez por descanso longo', () => {
    const p = gastarTodos(mago(5)) // espaços 4/3/2, orçamento 3
    expect(recuperacoesDisponiveis(p)[0]).toMatchObject({ id: 'recuperacao-arcana', orcamento: 3 })
    expect(() => recuperarEspacos(p, 'recuperacao-arcana', [2, 2])).toThrow()
    expect(() => recuperarEspacos(p, 'recuperacao-arcana', [6])).toThrow()
    const q = recuperarEspacos(p, 'recuperacao-arcana', [2, 1])
    expect(q.estado.espacosGastos).toEqual([3, 2, 2])
    expect(recuperacoesDisponiveis(q)).toEqual([])
    expect(recuperacoesDisponiveis(descansoLongo({ ...q, estado: { ...q.estado, pvAtual: 1 } }))).toEqual([])
  })
  it('não oferece nada sem espaço gasto e volta a valer no descanso longo', () => {
    expect(recuperacoesDisponiveis(mago(5))).toEqual([])
    const usado = usarRecurso(gastarTodos(mago(5)), 'recuperacao-arcana', 1)
    expect(recuperacoesDisponiveis(usado)).toEqual([])
    const novo = descansoLongo(usado)
    expect(recuperacoesDisponiveis(gastarTodos(novo))).toHaveLength(1)
  })
})

describe('Recuperação Natural (druida do Círculo da Terra, 2014)', () => {
  it('vale a partir do 2º nível, com o mesmo orçamento', () => {
    const p = gastarTodos({ ...criarPersonagem(base('druida')), nivel: 4, subclasseId: 'terra' })
    expect(recuperacoesDisponiveis(p)[0]).toMatchObject({ id: 'recuperacao-natural', orcamento: 2 })
  })
})

describe('Restauração Feiticeira e Astúcia Mágica (2024)', () => {
  it('feiticeiro: devolve pontos até metade do nível (para baixo), uma vez', () => {
    registrarLivro('phb24', {
      classes: [
        classeDe2024('feiticeiro-24', 'completo', [
          { nivel: 2, recurso: { id: 'pontos-feiticaria24', nome: 'Pontos', recarga: 'longo', maximo: 'nivel' } },
        ]),
      ],
    })
    let p: Personagem = { ...criarPersonagem(base('feiticeiro-24')), nivel: 7 }
    for (let i = 0; i < 7; i++) p = usarRecurso(p, 'pontos-feiticaria24', 1)
    expect(recuperacoesDisponiveis(p)[0]).toMatchObject({ id: 'restauracao-feiticeira24', quantos: 3 })
    const q = restaurarPontos(p)
    expect(calcularFicha(q).recursos.find((r) => r.id === 'pontos-feiticaria24')!.gastos).toBe(4)
    expect(recuperacoesDisponiveis(q)).toEqual([])
    expect(() => restaurarPontos(q)).toThrow()
  })
  it('bruxo: devolve metade dos espaços de pacto (para cima), uma vez', () => {
    registrarLivro('phb24', { classes: [classeDe2024('bruxo-24', 'pacto', [])] })
    const p = gastarTodos({ ...criarPersonagem(base('bruxo-24')), nivel: 11 }) // 3 espaços de 5º círculo
    expect(recuperacoesDisponiveis(p)[0]).toMatchObject({ id: 'astucia-magica24', quantos: 2, circulo: 5 })
    const q = recuperarPacto(p)
    expect(q.estado.espacosGastos[4]).toBe(1)
    expect(recuperacoesDisponiveis(q)).toEqual([])
  })
})
