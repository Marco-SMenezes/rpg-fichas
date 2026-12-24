import { afterEach, describe, expect, it } from 'vitest'
import { obterClasse } from './dados'
import { requisitosDoNivel } from './motor/progressao'
import { descarregarLivro, registrarLivro, type ClasseDeLivro, type SubclasseDeLivro } from './registroDeLivros'

const classe24: ClasseDeLivro = {
  id: 'barbaro-24',
  nome: 'Bárbaro',
  pagina: 1,
  dadoDeVida: 12,
  resistencias: ['for', 'con'],
  armaduras: ['leve'],
  armas: { categorias: ['simples'], especificas: [] },
  ferramentas: [],
  pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao'] },
  equipamentoFixo: [],
  equipamentoEscolhas: [],
  habilidades: [{ nivel: 1, id: 'h1', nome: 'Fúria', pagina: 1, resumo: 'Faz algo.' }],
  niveisIncremento: [4, 8],
  nivelSubclasse: 3,
  nomeSubclasse: 'Trilha',
} as ClasseDeLivro

const sub = (id: string): SubclasseDeLivro => ({
  classe: 'barbaro',
  id,
  nome: id,
  pagina: 1,
  resumo: 'x',
  ferramentas: [],
  habilidades: [{ nivel: 3, id: `${id}-h`, nome: 'H', pagina: 1, resumo: 'x' }],
})

afterEach(() => {
  descarregarLivro('xge')
  descarregarLivro('phb24')
})

describe('subclasses de complementos valem nas duas versões da classe', () => {
  it('Xanathar carregado antes do livro de 2024', () => {
    registrarLivro('xge', { subclasses: [sub('xge-espelho')] })
    registrarLivro('phb24', { classes: [classe24] })
    expect(obterClasse('barbaro-24').subclasses.some((s) => s.id === 'xge-espelho')).toBe(true)
    expect(obterClasse('barbaro').subclasses.some((s) => s.id === 'xge-espelho')).toBe(true)
  })

  it('Xanathar carregado depois do livro de 2024', () => {
    registrarLivro('phb24', { classes: [classe24] })
    registrarLivro('xge', { subclasses: [sub('xge-espelho')] })
    expect(obterClasse('barbaro-24').subclasses.some((s) => s.id === 'xge-espelho')).toBe(true)
  })

  it('desligar o complemento tira das duas classes', () => {
    registrarLivro('phb24', { classes: [classe24] })
    registrarLivro('xge', { subclasses: [sub('xge-espelho')] })
    descarregarLivro('xge')
    expect(obterClasse('barbaro-24').subclasses.some((s) => s.id === 'xge-espelho')).toBe(false)
    expect(obterClasse('barbaro').subclasses.some((s) => s.id === 'xge-espelho')).toBe(false)
  })
})

describe('escolha da subclasse de complemento que vem antes do nível em que a classe a escolhe', () => {
  const comEscolha: SubclasseDeLivro = {
    ...sub('xge-escolha'),
    escolhas: [{ nivel: 1, id: 'tipoDeTeste', rotulo: 'Tipo', pagina: 1, opcoes: [{ id: 'a', nome: 'A', resumo: 'x' }] }],
  }

  it('é pedida na subida que escolhe a subclasse (2024: nível 3)', () => {
    registrarLivro('phb24', { classes: [classe24] })
    registrarLivro('xge', { subclasses: [comEscolha] })
    expect(requisitosDoNivel('barbaro-24', 3, 'xge-escolha').escolhas.map((e) => e.id)).toEqual(['tipoDeTeste'])
    expect(requisitosDoNivel('barbaro-24', 4, 'xge-escolha').escolhas).toEqual([])
  })
})

describe('classe que mudou de nome em 2024', () => {
  it('as subclasses de complemento do Patrulheiro valem no Guardião', () => {
    registrarLivro('phb24', { classes: [{ ...classe24, id: 'guardiao-24' }] })
    registrarLivro('xge', { subclasses: [{ ...sub('xge-espelho'), classe: 'patrulheiro' }] })
    expect(obterClasse('guardiao-24').subclasses.some((s) => s.id === 'xge-espelho')).toBe(true)
  })
})
