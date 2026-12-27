import { afterEach, describe, expect, it } from 'vitest'
import { ANTECEDENTES } from './dados'
import { compraDisponivel, custoDasCompras, lojaDaEdicao, RIQUEZA_INICIAL, rolarRiqueza } from './loja'
import { criarPersonagem, type EscolhasDeCriacao } from './motor/criacao'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from './registroDeLivros'

const antecedente = ANTECEDENTES[0]!

const escolhas = (extra: Partial<EscolhasDeCriacao> = {}): EscolhasDeCriacao => ({
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId: 'barbaro',
  antecedenteId: antecedente.id,
  metodoAtributos: 'padrao',
  atributosBase: { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
  ...extra,
})

const quantidadeDe = (e: EscolhasDeCriacao, itemId: string) => criarPersonagem(e).inventario.find((i) => i.itemId === itemId)?.quantidade ?? 0

afterEach(() => descarregarLivro('phb24'))

describe('comprar o equipamento com ouro (2014)', () => {
  const comRiqueza = () => registrarLivro('phb24', { riquezaInicial: { barbaro: { dados: 2, faces: 4, vezes: 10 } } })

  it('sem o livro que traz a riqueza inicial não há compra', () => {
    expect(RIQUEZA_INICIAL.barbaro).toBeUndefined()
    expect(compraDisponivel(escolhas({ comprarComOuro: true, ouroRolado: 50 }))).toBeNull()
  })

  it('rola os dados e multiplica', () => {
    expect(rolarRiqueza({ dados: 2, faces: 4, vezes: 10 }, () => 0.99)).toBe(80)
    expect(rolarRiqueza({ dados: 2, faces: 4, vezes: 10 }, () => 0)).toBe(20)
  })

  it('duas cimitarras no lugar do equipamento da classe e do antecedente, com o troco em moedas', () => {
    comRiqueza()
    const e = escolhas({ comprarComOuro: true, ouroRolado: 60, compras: { cimitarra: 2, tocha: 3 } })
    const p = criarPersonagem(e)
    expect(p.inventario.map((i) => [i.itemId, i.quantidade])).toEqual([
      ['cimitarra', 2],
      ['tocha', 3],
    ])
    expect(p.moedas).toMatchObject({ po: 9, pp: 9, pc: 7 })
  })

  it('compra mais cara que o ouro não entra', () => {
    comRiqueza()
    const e = escolhas({ comprarComOuro: true, ouroRolado: 40, compras: { cimitarra: 2 } })
    expect(quantidadeDe(e, 'cimitarra')).toBe(0)
    expect(criarPersonagem(e).moedas.po).toBe(40)
  })

  it('sem marcar a compra, o equipamento da classe continua igual', () => {
    comRiqueza()
    const e = escolhas({ ouroRolado: 60, compras: { cimitarra: 2 } })
    expect(quantidadeDe(e, 'cimitarra')).toBe(0)
    expect(quantidadeDe(e, 'machadoGrande')).toBe(1)
  })
})

describe('gastar o ouro da opção em moedas (2024)', () => {
  const registrar = () =>
    registrarLivro('phb24', {
      classes: [
        {
          id: 'barbaro-teste',
          nome: 'Bárbaro de Teste',
          pagina: 1,
          dadoDeVida: 12,
          resistencias: ['for', 'con'],
          armaduras: [],
          armas: { categorias: ['simples', 'marcial'], especificas: [] },
          ferramentas: [],
          pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao'] },
          equipamentoFixo: [],
          equipamentoEscolhas: [
            {
              id: 'inicial',
              opcoes: [
                { rotulo: 'A', itens: [{ itemId: 'machadoGrande', quantidade: 1 }], moedasPo: 15 },
                { rotulo: 'B', itens: [], moedasPo: 75 },
              ],
            },
          ],
          habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade', pagina: 1, resumo: 'Faz algo.' }],
          niveisIncremento: [4],
          nivelSubclasse: 3,
          nomeSubclasse: 'Trilha',
        } as ClasseDeLivro,
      ],
    })

  it('soma o ouro da classe e do antecedente e desconta a compra', () => {
    registrar()
    const e = escolhas({ classeId: 'barbaro-teste', equipamento: { inicial: 1 }, compras: { cimitarra: 2 } })
    expect(compraDisponivel(e)).toEqual({ ouro: 75 + antecedente.moedasPo, substituiTudo: false })
    expect(quantidadeDe(e, 'cimitarra')).toBe(2)
    expect(criarPersonagem(e).moedas.po).toBe(25 + antecedente.moedasPo)
  })

  it('quem fica com o equipamento gasta as moedas que vêm com ele e com o antecedente', () => {
    registrar()
    const e = escolhas({ classeId: 'barbaro-teste', equipamento: { inicial: 0 }, compras: { adaga: 3 } })
    expect(compraDisponivel(e)).toEqual({ ouro: 15 + antecedente.moedasPo, substituiTudo: false })
    expect(quantidadeDe(e, 'machadoGrande')).toBe(1)
    expect(quantidadeDe(e, 'adaga')).toBe(3)
    expect(criarPersonagem(e).moedas.po).toBe(15 + antecedente.moedasPo - 6)
  })
})

describe('loja', () => {
  it('pacotes têm preço, munição sai em lotes de 20 e item sem preço não é vendido', () => {
    expect(custoDasCompras({ pacoteAventureiro: 1 })).toBe(1200)
    expect(custoDasCompras({ flechas: 1 })).toBe(100)
    expect(lojaDaEdicao('2014').some((x) => x.id === 'instrumento')).toBe(false)
  })
})
