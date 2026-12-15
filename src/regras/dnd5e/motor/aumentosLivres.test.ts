import { afterEach, describe, expect, it } from 'vitest'
import { obterRaca } from '../dados'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { calcularFicha } from './ficha'
import { descarregarLivro, registrarLivro } from '../registroDeLivros'
import type { Raca } from '../tipos'

// Dados inventados: só testam o motor (espécie com escolha de versão, aumentos +2/+1 ou +1/+1/+1, idiomas da versão).
const especie: Raca = {
  id: 'especie-versoes',
  nome: 'Espécie com versões',
  pagina: null,
  tamanho: 'Médio',
  deslocamento: 9,
  idiomas: ['Comum'],
  aumentos: {},
  pericias: [],
  armas: [],
  rotuloDaSubraca: 'Versão',
  tracos: [{ id: 'esp-a', nome: 'Traço', resumo: 'Faz algo.', pagina: null }],
  subracas: [
    {
      id: 'versao-antiga',
      nome: 'Antiga',
      pagina: null,
      aumentos: { sab: 2, for: 1 },
      idiomas: ['Élfico', 'Gigante'],
      pericias: [],
      armas: [],
      tracos: [],
    },
    {
      id: 'versao-nova',
      nome: 'Nova',
      pagina: null,
      aumentos: {},
      aumentosEscolha: {
        quantidade: 3,
        excluir: [],
        distribuicoes: [
          [2, 1],
          [1, 1, 1],
        ],
      },
      idiomasExtras: 1,
      pericias: [],
      armas: [],
      tracos: [],
    },
  ],
}

const base = (subracaId: string, escolhasRaciais: Partial<EscolhasDeCriacao['escolhasRaciais']> = {}): EscolhasDeCriacao => ({
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'especie-versoes',
  subracaId,
  classeId: 'ladino',
  antecedenteId: 'charlatao',
  metodoAtributos: 'manual',
  atributosBase: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 },
  periciasEscolhidas: ['acrobacia', 'atletismo', 'investigacao', 'percepcao'],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
  escolhasRaciais: { aumentos: [], pericias: [], ferramenta: '', ancestral: '', ...escolhasRaciais },
})
const ficha = (...args: Parameters<typeof base>) => calcularFicha(criarPersonagem(base(...args)))
const valores = (f: ReturnType<typeof ficha>) => Object.fromEntries(Object.entries(f.atributos).map(([k, a]) => [k, a.valor]))

describe('espécie de livro com escolha de versão', () => {
  afterEach(() => descarregarLivro('vgm'))

  it('entra na lista com a versão como sub-raça', () => {
    registrarLivro('vgm', { especies: [especie] })
    const raca = obterRaca('especie-versoes')
    expect(raca.fonte).toBe('vgm')
    expect(raca.subracas.map((s) => s.id)).toEqual(['versao-antiga', 'versao-nova'])
  })

  it('versão com aumentos fixos e idiomas próprios', () => {
    registrarLivro('vgm', { especies: [especie] })
    const f = ficha('versao-antiga')
    expect(valores(f)).toMatchObject({ sab: 12, for: 11, des: 10 })
    expect(f.proficiencias.idiomas).toEqual(expect.arrayContaining(['Comum', 'Élfico', 'Gigante']))
  })

  it('versão livre: por padrão o primeiro marcado ganha +2 e o segundo +1', () => {
    registrarLivro('vgm', { especies: [especie] })
    expect(valores(ficha('versao-nova', { aumentos: ['des', 'con'] }))).toMatchObject({ des: 12, con: 11, for: 10 })
  })

  it('versão livre: a segunda distribuição dá +1 em três atributos', () => {
    registrarLivro('vgm', { especies: [especie] })
    const f = ficha('versao-nova', { aumentos: ['des', 'con', 'int'], distribuicao: 1 })
    expect(valores(f)).toMatchObject({ des: 11, con: 11, int: 11, for: 10 })
  })

  it('o que passa do limite da distribuição escolhida não conta', () => {
    registrarLivro('vgm', { especies: [especie] })
    // Distribuição 0 só tem dois atributos: o terceiro é ignorado.
    expect(valores(ficha('versao-nova', { aumentos: ['des', 'con', 'int'] }))).toMatchObject({ des: 12, con: 11, int: 10 })
  })

  it('a versão livre pede mais um idioma à escolha', () => {
    registrarLivro('vgm', { especies: [especie] })
    expect(obterRaca('especie-versoes').subracas[1]!.idiomasExtras).toBe(1)
  })
})
