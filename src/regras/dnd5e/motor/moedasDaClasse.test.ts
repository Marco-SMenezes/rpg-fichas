import { afterEach, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from '../registroDeLivros'
import { calcularFicha } from './ficha'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'

// Classe inventada: só testa o motor, nada do livro.
const classe = {
  id: 'classe-ouro',
  nome: 'Classe de Ouro',
  pagina: 1,
  dadoDeVida: 8,
  resistencias: ['des', 'int'],
  armaduras: ['leve'],
  armas: { categorias: ['simples'], especificas: [] },
  ferramentas: [],
  pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
  equipamentoFixo: [],
  equipamentoEscolhas: [
    { id: 'inicial', opcoes: [{ rotulo: 'A: itens e 8 po', itens: [], moedasPo: 8 }, { rotulo: 'B: 100 po', itens: [], moedasPo: 100 }] },
  ],
  habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade', pagina: 1, resumo: 'Faz algo.' }],
  niveisIncremento: [4, 8],
  nivelSubclasse: 3,
  nomeSubclasse: 'Subclasse',
  mecanicas: [{ nivel: 1, idiomas: ['Gíria de Ladrão'] }],
} as unknown as ClasseDeLivro

const base: EscolhasDeCriacao = {
  nome: 'T', conceito: '', jogador: '', racaId: 'humano', subracaId: null, classeId: 'classe-ouro', antecedenteId: 'soldado',
  metodoAtributos: 'padrao', atributosBase: { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 },
  periciasEscolhidas: ['atletismo', 'percepcao'], especializacoes: [], ferramentasEscolhidas: [], idiomasEscolhidos: [], equipamento: {},
}

afterEach(() => descarregarLivro('phb24'))

describe('ouro do equipamento da classe e idioma fixo', () => {
  it('soma as moedas da opção escolhida às do antecedente', () => {
    registrarLivro('phb24', { classes: [classe] })
    const sem = criarPersonagem({ ...base, classeId: 'guerreiro' }).moedas.po
    expect(criarPersonagem(base).moedas.po).toBe(sem + 8)
    expect(criarPersonagem({ ...base, equipamento: { inicial: 1 } }).moedas.po).toBe(sem + 100)
  })
  it('idioma fixo da classe aparece na lista de idiomas', () => {
    registrarLivro('phb24', { classes: [classe] })
    expect(calcularFicha(criarPersonagem(base)).proficiencias.idiomas).toContain('Gíria de Ladrão')
  })
})
