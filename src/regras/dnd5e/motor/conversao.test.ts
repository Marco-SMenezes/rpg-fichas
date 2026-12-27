import { afterEach, describe, expect, it } from 'vitest'
import { obterRaca } from '../dados'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from '../registroDeLivros'
import type { Antecedente, Raca } from '../tipos'
import { converterPara2024, podeConverterPara2024 } from './conversao'
import { criarPersonagem } from './criacao'
import { calcularFicha } from './ficha'

// Dados inventados: o conteúdo de verdade dos livros fica só na nuvem.
const classe = {
  id: 'guerreiro-24',
  nome: 'Guerreiro',
  pagina: 1,
  dadoDeVida: 10,
  resistencias: ['for', 'con'],
  armaduras: ['leve'],
  armas: { categorias: ['simples'], especificas: [] },
  ferramentas: [],
  pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao'] },
  equipamentoFixo: [],
  equipamentoEscolhas: [],
  habilidades: [{ nivel: 1, id: 'g1', nome: 'H', pagina: 1, resumo: 'x' }],
  niveisIncremento: [4, 8],
  nivelSubclasse: 3,
  nomeSubclasse: 'Subclasse',
} as unknown as ClasseDeLivro
const especie: Raca = {
  id: 'humano-24',
  nome: 'Humano',
  pagina: 1,
  tamanho: 'Médio',
  deslocamento: 9,
  idiomas: ['Comum'],
  aumentos: {},
  pericias: [],
  armas: [],
  tracos: [{ id: 'h', nome: 'T', resumo: 'x', pagina: 1 }],
  subracas: [],
}
const origem: Antecedente = {
  id: 'soldado-24',
  nome: 'Soldado',
  pagina: 1,
  atributos: ['for', 'des', 'con'],
  talento: 'alerta',
  pericias: ['atletismo', 'intuicao'],
  ferramentas: [],
  idiomasExtras: 0,
  equipamento: [],
  moedasPo: 50,
  caracteristica: { id: 'o', nome: 'O', resumo: 'x', pagina: 1 },
}
const ficha2014 = () =>
  criarPersonagem({
    nome: 'Aldo',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId: 'guerreiro',
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 },
    periciasEscolhidas: ['atletismo', 'percepcao'],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
    escolhasDeClasse: { estiloDeLuta: 'arquearia' },
  })

afterEach(() => descarregarLivro('phb24'))

describe('converter uma ficha de 2014 para 2024', () => {
  it('só converte com o livro de 2024 carregado', () => {
    expect(podeConverterPara2024(ficha2014())).toBe(false)
    expect(converterPara2024(ficha2014())).toBeNull()
  })

  it('troca classe, espécie e antecedente, zera as escolhas que mudam e não toca na original', () => {
    registrarLivro('phb24', { classes: [classe], especies: [especie], antecedentes: [origem] })
    const original = ficha2014()
    const antes = structuredClone(original)
    expect(podeConverterPara2024(original)).toBe(true)
    const c = converterPara2024(original)!
    expect(original).toEqual(antes)
    expect(c.personagem).toMatchObject({
      edicao: '2024',
      classeId: 'guerreiro-24',
      racaId: 'humano-24',
      antecedenteId: 'soldado-24',
      nome: 'Aldo',
      nivel: 1,
      escolhasDeClasse: {},
      subclasseId: null,
    })
    expect(c.personagem.livros).toContain('phb24')
    expect(c.personagem.atributosBase).toEqual(original.atributosBase)
    expect(c.avisos.join(' ')).toContain('aumentos de atributo do antecedente')
    expect(() => calcularFicha(c.personagem)).not.toThrow()
    expect(podeConverterPara2024(c.personagem)).toBe(false)
  })

  it('antecedente que já é de 2024 fica e pede os aumentos; tiefling vira tiferino', () => {
    registrarLivro('phb24', { classes: [classe], especies: [{ ...especie, id: 'tiferino-24' }], antecedentes: [origem] })
    const c = converterPara2024({ ...ficha2014(), racaId: 'tiefling', antecedenteId: 'soldado-24' })!
    expect(c.personagem.racaId).toBe('tiferino-24')
    expect(c.personagem.antecedenteId).toBe('soldado-24')
    expect(c.avisos.join(' ')).toContain('aumentos de atributo do antecedente')
    expect(c.avisos.join(' ')).not.toContain('não tem versão de 2024')
  })

  it('espécie sem par de 2024 continua como está', () => {
    registrarLivro('phb24', { classes: [classe], antecedentes: [origem] })
    const c = converterPara2024({ ...ficha2014(), racaId: 'anao', subracaId: 'anao-da-colina' })!
    expect(c.personagem.racaId).toBe('anao')
    expect(c.personagem.subracaId).toBe('anao-da-colina')
    expect(obterRaca('anao').id).toBe('anao')
  })

  it('subclasse só rebatizada passa direto; a que não tem par pede a escolha', () => {
    const habilidades = [{ nivel: 3, id: 'mb', nome: 'H', pagina: 1, resumo: 'x' }]
    const sub = { id: 'mestre-batalha-24', classe: 'guerreiro-24', nome: 'Mestre da Batalha', pagina: 1, resumo: 'x', habilidades, ferramentas: [] }
    registrarLivro('phb24', { classes: [classe], subclasses: [sub] })
    const base = { ...ficha2014(), nivel: 3 }
    const rebatizada = converterPara2024({ ...base, subclasseId: 'mestre-de-batalha' })!
    expect(rebatizada.personagem.subclasseId).toBe('mestre-batalha-24')
    expect(rebatizada.avisos.join(' ')).not.toContain('subclasse')
    const semPar = converterPara2024({ ...base, subclasseId: 'campeao' })!
    expect(semPar.personagem.subclasseId).toBeNull()
    expect(semPar.avisos.join(' ')).toContain('Escolha de novo a subclasse')
  })
})
