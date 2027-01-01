import { describe, expect, it } from 'vitest'
import { lerTabelasDeTesouro, rolarDados, sortearCovil, sortearIndividual, sortearPilha, temCovil, type TabelasDeTesouro } from './sorteioDeTesouro'

// Tabelas inventadas só para os testes: o conteúdo de verdade mora na nuvem, nunca no repositório.
const TABELAS = {
  edicao: 'teste',
  individual: [
    {
      nd: '0-4',
      linhas: [
        { de: 1, ate: 60, moedas: { pc: { d: '2d6' } } },
        { de: 61, ate: 100, moedas: { po: { d: '1d4', x: 10 }, pl: { d: '1d6' } } },
      ],
    },
  ],
  pilha: [
    {
      nd: '5-10',
      moedas: { po: { d: '2d6', x: 100 } },
      linhas: [
        { de: 1, ate: 30, pedras: { d: '3d6', tipo: 'gema', valor: 50 } },
        { de: 31, ate: 60, pedras: { d: '2d4', tipo: 'arte', valor: 250 }, magicos: [{ tabela: 'X', vezes: '1d4' }] },
        { de: 61, ate: 100, magicos: [{ tabela: 'Y', vezes: '1' }] },
      ],
    },
  ],
  magicos: {
    X: {
      raridade: 'incomum',
      linhas: [
        { de: 1, ate: 50, nome: 'Poção de teste' },
        { de: 51, ate: 100, nome: 'Arma +1' },
      ],
    },
    Y: {
      raridade: 'raro',
      linhas: [
        {
          de: 1,
          ate: 100,
          nome: 'Estatueta',
          sub: [
            { d: '1–2', nome: 'Estatueta (coruja)' },
            { d: '3', nome: 'Estatueta (lobo)' },
            { d: '4', nome: 'Estatueta (urso)' },
          ],
        },
      ],
    },
  },
  gemas: { '50': ['Alfa', 'Beta'] },
} satisfies TabelasDeTesouro

/** Um sorteador que devolve, em ordem, o resultado pedido para cada dado de `lados` faces. */
function dados(...resultados: [lados: number, resultado: number][]) {
  const fila = [...resultados]
  return () => {
    const [lados, resultado] = fila.shift() ?? [2, 1]
    return (resultado - 0.5) / lados
  }
}

describe('lerTabelasDeTesouro', () => {
  it('aceita tabelas bem formadas', () => {
    expect(lerTabelasDeTesouro(JSON.parse(JSON.stringify(TABELAS)))).toMatchObject({ edicao: 'teste' })
  })

  it('recusa a tabela inteira se qualquer parte estiver fora do formato', () => {
    const copia = () => JSON.parse(JSON.stringify(TABELAS))
    expect(lerTabelasDeTesouro(null)).toBeNull()
    expect(lerTabelasDeTesouro({ ...copia(), individual: 'x' })).toBeNull()

    const dadoRuim = copia()
    dadoRuim.individual[0].linhas[0].moedas.pc.d = '2d7'
    expect(lerTabelasDeTesouro(dadoRuim)).toBeNull()

    const faixaInvertida = copia()
    faixaInvertida.pilha[0].linhas[0].de = 90
    expect(lerTabelasDeTesouro(faixaInvertida)).toBeNull()

    const raridadeRuim = copia()
    raridadeRuim.magicos.X.raridade = 'divino'
    expect(lerTabelasDeTesouro(raridadeRuim)).toBeNull()

    const fatorGigante = copia()
    fatorGigante.individual[0].linhas[1].moedas.po.x = 1e12
    expect(lerTabelasDeTesouro(fatorGigante)).toBeNull()
  })
})

describe('rolarDados', () => {
  it('soma os dados e multiplica pelo fator', () => {
    expect(rolarDados({ d: '2d6', x: 10 }, dados([6, 3], [6, 4]))).toBe(70)
    expect(rolarDados({ d: '1d4' }, dados([4, 4]))).toBe(4)
  })
})

describe('sortearIndividual', () => {
  it('lê a linha do d100 e rola as moedas', () => {
    // d100 = 10 (primeira linha), depois 2d6 = 3 + 5
    const r = sortearIndividual(TABELAS, '0-4', 1, dados([100, 10], [6, 3], [6, 5]))
    expect(r).toEqual({ moedas: { pc: 8, pp: 0, pe: 0, po: 0, pl: 0 }, itens: [] })
  })

  it('para um grupo, rola uma vez e multiplica pelo número de criaturas', () => {
    // d100 = 80 (segunda linha): 1d4 = 2 (x10 = 20 PO), 1d6 = 5 PL; três criaturas
    const r = sortearIndividual(TABELAS, '0-4', 3, dados([100, 80], [4, 2], [6, 5]))
    expect(r?.moedas).toMatchObject({ po: 60, pl: 15 })
  })

  it('devolve nulo para um nível que a tabela não tem', () => {
    expect(sortearIndividual(TABELAS, '17+', 1, dados([100, 1]))).toBeNull()
  })
})

describe('sortearPilha', () => {
  it('sorteia gemas, repete nomes quando saem iguais e junta as quantidades', () => {
    // d100 = 20 (gemas); moedas 2d6 = 4 + 4 (x100); 3d6 = 1+1+1 gemas; nomes: Alfa, Beta, Alfa
    const r = sortearPilha(TABELAS, '5-10', dados([100, 20], [6, 4], [6, 4], [6, 1], [6, 1], [6, 1], [2, 1], [2, 2], [2, 1]))!
    expect(r.moedas.po).toBe(800)
    expect(r.itens.map((i) => [i.nome, i.quantidade, i.valorPo])).toEqual([
      ['Alfa (gema)', 2, 50],
      ['Beta (gema)', 1, 50],
    ])
  })

  it('sorteia objetos de arte e itens mágicos pela tabela indicada', () => {
    // d100 = 40; moedas 1+1; arte 2d4 = 1+2 (3 objetos); itens mágicos 1d4 = 2 vezes: d100 10 (poção) e d100 90 (arma +1)
    const r = sortearPilha(TABELAS, '5-10', dados([100, 40], [6, 1], [6, 1], [4, 1], [4, 2], [4, 2], [100, 10], [100, 90]))!
    const arte = r.itens.find((i) => i.valorPo === 250)
    expect(arte).toMatchObject({ nome: 'Objeto de arte de 250 PO', quantidade: 3 })
    const pocao = r.itens.find((i) => i.nome === 'Poção de teste')
    expect(pocao?.magico).toMatchObject({ raridade: 'incomum', bonus: 0, sintonia: false })
    const arma = r.itens.find((i) => i.nome === 'Arma +1')
    expect(arma?.magico).toMatchObject({ raridade: 'incomum', bonus: 1 })
    expect(arma?.notas).toBe('Tipo a escolher.')
  })

  it('rola de novo quando a linha manda (sub-tabela) e usa o nome final', () => {
    // d100 = 90 (só mágico, uma vez na tabela Y); d100 da tabela = 5; sub-dado d4 = 3 -> lobo
    const r = sortearPilha(TABELAS, '5-10', dados([100, 90], [6, 1], [6, 1], [100, 5], [4, 3]))!
    expect(r.itens).toHaveLength(1)
    expect(r.itens[0]).toMatchObject({ nome: 'Estatueta (lobo)', magico: { raridade: 'raro' } })
  })

  it('cada item sorteado ganha um uid próprio', () => {
    const r = sortearPilha(TABELAS, '5-10', dados([100, 40], [6, 1], [6, 1], [4, 1], [4, 1], [4, 4], [100, 10], [100, 10], [100, 10], [100, 10]))!
    const uids = r.itens.map((i) => i.uid)
    expect(new Set(uids).size).toBe(uids.length)
  })

  it('armadura +N e arma +N têm a raridade do bônus, não a da tabela', () => {
    const tabelas: TabelasDeTesouro = {
      ...TABELAS,
      pilha: [{ nd: '5-10', moedas: {}, linhas: [{ de: 1, ate: 100, magicos: [{ tabela: 'Z', vezes: '1d6' }] }] }],
      magicos: {
        Z: {
          raridade: 'lendario',
          linhas: [
            { de: 1, ate: 20, nome: 'Meia-armadura +1' },
            { de: 21, ate: 40, nome: 'Armadura de couro batido +3' },
            { de: 41, ate: 60, nome: 'Escudo +2' },
            { de: 61, ate: 80, nome: 'Arma +1' },
            { de: 81, ate: 100, nome: 'Anel de teste' },
          ],
        },
      },
    }
    const r = sortearPilha(tabelas, '5-10', dados([100, 6], [6, 5], [100, 10], [100, 30], [100, 50], [100, 70], [100, 90]))!
    expect(r.itens.map((i) => [i.nome, i.magico?.raridade])).toEqual([
      ['Meia-armadura +1', 'raro'],
      ['Armadura de couro batido +3', 'lendario'],
      ['Escudo +2', 'raro'],
      ['Arma +1', 'incomum'],
      ['Anel de teste', 'lendario'],
    ])
  })

  it('devolve nulo para um nível que a tabela não tem', () => {
    expect(sortearPilha(TABELAS, '0-4', dados([100, 1]))).toBeNull()
  })
})

describe('tesouro de covil (itens por tema e raridade)', () => {
  const COVIL = {
    edicao: 'teste2',
    individual: [],
    pilha: [{ nd: '5-10', moedas: { po: { d: '1d4', x: 100 } }, itens: '1d3-1', linhas: [] }],
    magicos: {
      'alfa-comum': { raridade: 'comum', linhas: [{ de: 1, ate: 100, nome: 'Item alfa comum' }] },
      'alfa-incomum': { raridade: 'incomum', linhas: [{ de: 1, ate: 100, nome: 'Item alfa incomum' }] },
      'beta-incomum': { raridade: 'incomum', linhas: [{ de: 1, ate: 100, nome: 'Item beta incomum' }] },
    },
    temas: ['alfa', 'beta'],
    raridades: [
      {
        nd: '5-10',
        linhas: [
          { de: 1, ate: 40, raridade: 'comum' },
          { de: 41, ate: 100, raridade: 'incomum' },
        ],
      },
    ],
  } satisfies TabelasDeTesouro

  it('lê as tabelas e reconhece que têm covil', () => {
    const t = lerTabelasDeTesouro(COVIL)
    expect(t && temCovil(t)).toBe(true)
    expect(t!.pilha[0]!.itens).toBe('1d3-1')
  })

  it('recusa quantidade de itens fora do formato', () => {
    expect(lerTabelasDeTesouro({ ...COVIL, pilha: [{ ...COVIL.pilha[0], itens: '1d3-0' }] })).toBeNull()
    expect(lerTabelasDeTesouro({ ...COVIL, pilha: [{ ...COVIL.pilha[0], itens: 'muitos' }] })).toBeNull()
    expect(lerTabelasDeTesouro({ ...COVIL, raridades: [{ nd: '5-10', linhas: [{ de: 1, ate: 100, raridade: 'raríssimo' }] }] })).toBeNull()
  })

  it('sorteia moedas e a quantidade de itens, com a raridade do nível e o tema escolhido', () => {
    // moedas 1d4 = 3 (×100); itens 1d3-1 com d3 = 3 → 2 itens; raridade d100 = 10 (comum) e 90 (incomum)
    const r = sortearCovil(COVIL, '5-10', 'alfa', dados([4, 3], [3, 3], [100, 10], [100, 1], [100, 90], [100, 1]))!
    expect(r.moedas.po).toBe(300)
    expect(r.itens.map((i) => [i.nome, i.magico?.raridade])).toEqual([
      ['Item alfa comum', 'comum'],
      ['Item alfa incomum', 'incomum'],
    ])
  })

  it('sem tema escolhido, sorteia o tema de cada item', () => {
    // d3 = 3 → 2 itens; item 1: raridade 90 (incomum), tema d2... aleatorio()*2: 0.9 → beta; item 2: 0.1 → alfa
    const valores = [0.5, 0.9, 0.9, 0.1, 0.9, 0.1]
    const r = sortearCovil(COVIL, '5-10', null, () => valores.shift() ?? 0.5)!
    expect(r.itens.length).toBeGreaterThan(0)
    expect(r.itens.every((i) => i.nome.startsWith('Item '))).toBe(true)
  })

  it('devolve nulo sem raridades ou para nível que o livro não tem', () => {
    expect(sortearCovil(COVIL, '0-4', null, dados())).toBeNull()
    expect(sortearCovil({ ...COVIL, raridades: undefined }, '5-10', null, dados())).toBeNull()
  })

  it('a quantidade de itens nunca fica abaixo de zero', () => {
    // 1d3-1 com d3 = 1 → 0 itens
    const r = sortearCovil(COVIL, '5-10', 'alfa', dados([4, 1], [3, 1]))!
    expect(r.itens).toEqual([])
  })
})

describe('raridade do item e itens repetidos', () => {
  const tabelas = (linhas: unknown[], vezes: string) =>
    lerTabelasDeTesouro({
      edicao: 'teste',
      individual: [],
      pilha: [{ nd: '0-4', moedas: {}, linhas: [{ de: 1, ate: 100, magicos: [{ tabela: 'A', vezes }] }] }],
      magicos: { A: { raridade: 'comum', linhas } },
    })!

  it('a raridade da linha vale sobre a da tabela', () => {
    const t = tabelas([{ de: 1, ate: 100, nome: 'Pergaminho de teste', raridade: 'incomum' }], '1')
    expect(sortearPilha(t, '0-4', dados([100, 1], [100, 1]))!.itens[0]!.magico!.raridade).toBe('incomum')
  })

  it('raridade que não existe derruba a leitura', () => {
    expect(
      lerTabelasDeTesouro({ edicao: 't', individual: [], pilha: [], magicos: { A: { raridade: 'comum', linhas: [{ de: 1, ate: 100, nome: 'X', raridade: 'épico' }] } } }),
    ).toBeNull()
  })

  it('poções iguais vêm numa linha só; outros itens mágicos ficam separados', () => {
    const pocoes = tabelas([{ de: 1, ate: 100, nome: 'Poção de teste' }], '1d4')
    const r = sortearPilha(pocoes, '0-4', dados([100, 1], [4, 3], [100, 1], [100, 1], [100, 1]))!
    expect(r.itens.map((i) => [i.nome, i.quantidade])).toEqual([['Poção de teste', 3]])
    const aneis = tabelas([{ de: 1, ate: 100, nome: 'Anel de teste' }], '1d4')
    const a = sortearPilha(aneis, '0-4', dados([100, 1], [4, 2], [100, 1], [100, 1]))!
    expect(a.itens.map((i) => i.quantidade)).toEqual([1, 1])
  })
})
