import { afterEach, describe, expect, it } from 'vitest'
import type { Antecedente, Raca } from '../tipos'
import { descarregarLivro, registrarLivro } from '../registroDeLivros'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { atributosDoAumento, calcularFicha } from './ficha'
import { ajustarPV, curar, descansoCurto, descansoLongo, salvamentoContraMorte } from './progressao'
import { rolagemContraMorte, rolagemDeConcentracao } from './testesDeVida'

const base: EscolhasDeCriacao = {
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId: 'feiticeiro',
  subclasseId: 'draconica',
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 10, des: 14, con: 14, int: 10, sab: 10, car: 15 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
}
const nova = () => criarPersonagem(base, new Date('2026-01-01T00:00:00Z'))
const com = (estado: Partial<ReturnType<typeof nova>['estado']>) => {
  const p = nova()
  return { ...p, estado: { ...p.estado, ...estado } }
}

describe('vida inicial, descanso curto e morte', () => {
  it('a ficha nasce com a vida cheia, contando o PV da subclasse', () => {
    const p = nova()
    expect(p.estado.pvAtual).toBe(calcularFicha(p).pvMaximo)
  })
  it('Armadura Arcana atravessa o descanso curto e acaba no longo', () => {
    const p = com({ efeitos: [{ id: 'armadura-arcana' }, { id: 'escudo-da-fe' }] })
    expect(descansoCurto(p, []).estado.efeitos).toEqual([{ id: 'armadura-arcana' }])
    expect(descansoLongo(p).estado.efeitos).toEqual([])
  })
  it('cura não traz um morto de volta', () => {
    const morto = com({ pvAtual: 0, morte: { sucessos: 0, falhas: 3 } })
    expect(curar(morto, 50).estado).toEqual(morto.estado)
    expect(ajustarPV(morto, 50).estado).toEqual(morto.estado)
  })
})

describe('concentração e teste contra a morte', () => {
  it('somam os efeitos ligados e respeitam a desvantagem', () => {
    const f = calcularFicha(com({ efeitos: [{ id: 'bencao' }], exaustao: 3 }))
    expect(rolagemContraMorte(f)).toMatchObject({ expressao: '1d20+0+1d4', modo: 'desvantagem' })
    expect(rolagemDeConcentracao(f).expressao).toContain('+1d4')
    expect(rolagemDeConcentracao(f).modo).toBe('desvantagem')
  })
  it('a vantagem para manter a concentração entra sozinha', () => {
    const f = calcularFicha(nova())
    const belico = { ...f, vantagens: [{ em: 'resistencia' as const, atributos: ['con' as const], contra: 'manter Concentração', origem: 'Conjurador Bélico' }] }
    expect(rolagemDeConcentracao(belico).modo).toBe('vantagem')
  })
  it('o total decide o sucesso; 1 e 20 são do dado', () => {
    const caido = com({ pvAtual: 0 })
    expect(salvamentoContraMorte(caido, 8, 11).estado.morte.sucessos).toBe(1)
    expect(salvamentoContraMorte(caido, 12, 8).estado.morte.falhas).toBe(1)
    expect(salvamentoContraMorte(caido, 1, 12).estado.morte.falhas).toBe(2)
  })
})

describe('aumento de atributo quando a espécie é 5.5', () => {
  const especie: Raca = { id: 'especie-teste', nome: 'Espécie', pagina: 1, tamanho: 'Médio', deslocamento: 9, idiomas: ['Comum'], aumentos: {}, pericias: [], armas: [], tracos: [], subracas: [] }
  const origem: Antecedente = {
    id: 'origem-teste',
    nome: 'Origem',
    pagina: 1,
    atributos: ['for', 'con', 'sab'],
    pericias: ['atletismo', 'intuicao'],
    ferramentas: [],
    idiomasExtras: 0,
    equipamento: [],
    moedasPo: 0,
    caracteristica: { id: 'o', nome: 'O', resumo: 'Nada.', pagina: 1 },
  }
  afterEach(() => descarregarLivro('phb24'))
  const ficha = (parte: Partial<EscolhasDeCriacao>) => {
    registrarLivro('phb24', { especies: [especie], antecedentes: [origem] })
    return criarPersonagem({ ...base, ...parte }, new Date('2026-01-01T00:00:00Z'))
  }

  it('classe 5.0 com espécie e antecedente 5.5: soma os do antecedente', () => {
    const p = ficha({ racaId: 'especie-teste', antecedenteId: 'origem-teste', aumentosDoAntecedente: { for: 2, con: 1 } })
    expect(calcularFicha(p).atributos.for.valor).toBe(12)
    expect(atributosDoAumento(p)).toEqual(['for', 'con', 'sab'])
  })
  it('espécie 5.5 com antecedente 5.0: escolhe em qualquer atributo', () => {
    const p = ficha({ racaId: 'especie-teste', aumentosDoAntecedente: { int: 2, des: 1 } })
    expect(calcularFicha(p).atributos.int.valor).toBe(12)
    expect(atributosDoAumento(p)).toHaveLength(6)
  })
  it('espécie 5.0 em ficha 5.0 continua como era, sem somar o do antecedente', () => {
    const p = ficha({ antecedenteId: 'origem-teste', aumentosDoAntecedente: { for: 2, con: 1 } })
    expect(calcularFicha(p).atributos.for.valor).toBe(11)
    expect(atributosDoAumento(p)).toBeNull()
  })
  it('avisa a ficha que ficou sem escolher', () => {
    expect(calcularFicha(ficha({ racaId: 'especie-teste' })).avisos.join(' ')).toContain('aumento de atributo')
  })
})
