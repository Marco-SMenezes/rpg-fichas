import { describe, expect, it } from 'vitest'
import {
  COLUNAS,
  LINHAS,
  apagarCaminho,
  ehRegiao,
  encaixarLugar,
  riscar,
  normalizarRegiao,
  numerados,
  pintar,
  porLugar,
  porPorCima,
  regiaoVazia,
  simplificar,
  sobreAgua,
  tracar,
  vistaDosJogadores,
} from './regiao'

const em = (t: string, x: number, y: number) => t[y * COLUNAS + x]

describe('mapa de região', () => {
  it('começa todo de campo e se distingue do mapa de batalha', () => {
    const r = regiaoVazia()
    expect(r.terreno).toBe('c'.repeat(COLUNAS * LINHAS))
    expect(ehRegiao(r)).toBe(true)
    expect(ehRegiao({ largura: 20, altura: 20, chao: '' })).toBe(false)
  })

  it('pinta um pincel redondo sem sair do mapa', () => {
    const r = pintar(regiaoVazia(), [{ x: 0.5, y: 0.5 }], 'm', 1.5)
    expect(em(r.terreno, 0, 0)).toBe('m')
    expect(em(r.terreno, 1, 0)).toBe('m')
    expect(em(r.terreno, 3, 0)).toBe('c')
    expect(r.terreno).toHaveLength(COLUNAS * LINHAS)
  })

  it('arrastar rápido não deixa buracos no traço', () => {
    const r = pintar(
      regiaoVazia(),
      [
        { x: 2.5, y: 2.5 },
        { x: 20.5, y: 2.5 },
      ],
      'a',
      1,
    )
    for (let x = 2; x <= 20; x++) expect(em(r.terreno, x, 2)).toBe('a')
  })

  it('pintar o que já está pintado devolve o mesmo mapa', () => {
    const r = regiaoVazia()
    expect(pintar(r, [{ x: 4, y: 4 }], 'c', 2)).toBe(r)
  })

  it('guarda rios e estradas só quando há um traço de verdade', () => {
    const r = regiaoVazia()
    expect(tracar(r, 'rios', [{ x: 1, y: 1 }])).toBe(r)
    expect(
      tracar(r, 'rios', [
        { x: 1, y: 1 },
        { x: 6, y: 4 },
      ]).rios,
    ).toHaveLength(1)
  })

  it('simplifica o traço do dedo mantendo as pontas e as curvas', () => {
    const reta = Array.from({ length: 30 }, (_, i) => ({ x: i / 3, y: 0 }))
    expect(simplificar(reta)).toEqual([reta[0], reta[29]])
    expect(
      simplificar([
        { x: 0, y: 0 },
        { x: 5, y: 5 },
        { x: 10, y: 0 },
      ]),
    ).toHaveLength(3)
  })

  it('apaga em linha: corta rio e estrada só onde o risco passa e tira os lugares tocados', () => {
    let r = tracar(regiaoVazia(), 'rios', [
      { x: 2, y: 10 },
      { x: 30, y: 10 },
    ])
    r = tracar(r, 'estradas', [
      { x: 20, y: 2 },
      { x: 20, y: 30 },
    ])
    r = porLugar(r, { x: 5, y: 20, tipo: 'vila', nome: 'A' })
    r = pintar(r, [{ x: 10, y: 10 }], 'm', 3)

    // Atravessando o rio, sobram as duas metades, e a mata por baixo fica.
    const cortado = apagarCaminho(
      r,
      [
        { x: 10, y: 7 },
        { x: 10, y: 13 },
      ],
      1,
    )
    expect(cortado.rios).toHaveLength(2)
    expect(cortado.rios[0]!.at(-1)!.x).toBeLessThanOrEqual(9)
    expect(cortado.rios[1]![0]!.x).toBeGreaterThanOrEqual(11)
    expect(cortado.estradas).toEqual(r.estradas)
    expect(cortado.terreno).toBe(r.terreno)

    // Um toque num lugar tira o lugar; arrastar ao longo do caminho leva ele inteiro.
    expect(apagarCaminho(r, [{ x: 5.4, y: 20 }], 1).lugares).toHaveLength(0)
    expect(
      apagarCaminho(
        r,
        [
          { x: 20, y: 0 },
          { x: 20, y: 32 },
        ],
        1,
      ).estradas,
    ).toHaveLength(0)
    expect(apagarCaminho(r, [{ x: 35, y: 45 }], 1)).toBe(r)
  })

  it('sem caminho nem lugar embaixo, apaga o que está por cima e depois o terreno', () => {
    let r = pintar(regiaoVazia(), [{ x: 10, y: 10 }], 'm', 3)
    r = porPorCima(r, [{ x: 10, y: 10 }], 'pedras', 3)
    const semPedras = apagarCaminho(r, [{ x: 10, y: 10 }], 4.5)
    expect(semPedras.porCima).toBeUndefined()
    expect(semPedras.terreno).toBe(r.terreno)
    expect(apagarCaminho(semPedras, [{ x: 10, y: 10 }], 4.5).terreno).toBe(regiaoVazia().terreno)
  })

  it('apaga o caminho onde ele aparece, mesmo erguido pelo relevo', () => {
    const r = tracar(regiaoVazia(), 'estradas', [
      { x: 2, y: 10 },
      { x: 30, y: 10 },
    ])
    const erguido = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - 3 })
    expect(apagarCaminho(r, [{ x: 10, y: 10 }], 1, erguido)).toBe(r)
    expect(apagarCaminho(r, [{ x: 10, y: 7 }], 1, erguido).estradas).toHaveLength(2)
  })

  it('conserta o que vier torto do banco', () => {
    const r = normalizarRegiao({
      regiao: 1,
      terreno: 'mXq',
      estilo: 'x',
      rios: [[{ x: 1, y: 1 }], 'a'],
      lugares: [
        { x: 999, y: 1, tipo: 'vila', nome: 'fora' },
        { x: 1, y: 1, tipo: 'nada' },
      ],
    })
    expect(r.terreno).toHaveLength(COLUNAS * LINHAS)
    expect(r.terreno.slice(0, 3)).toBe('mcc')
    expect(r.estilo).toBe('pintado')
    expect(r.rios).toEqual([])
    expect(r.lugares).toEqual([])
  })

  it('aos jogadores vão só os lugares revelados, sem as ligações do mestre', () => {
    let r = porLugar(regiaoVazia(), { x: 1, y: 1, tipo: 'vila', nome: 'Aberta', revelado: true, mapaId: 'm1', anotacaoId: 'n1' })
    r = porLugar(r, { x: 9, y: 9, tipo: 'ruina', nome: 'Secreta' })
    const vista = vistaDosJogadores({ ...r, jogadores: true })
    expect(vista.lugares).toEqual([{ x: 1, y: 1, tipo: 'vila', nome: 'Aberta' }])
    expect(JSON.stringify(vista)).not.toContain('Secreta')
  })

  it('com o mapa todo, vão todos os lugares, ainda sem as ligações', () => {
    let r = porLugar(regiaoVazia(), { x: 1, y: 1, tipo: 'vila', nome: 'Aberta', descricao: 'feira', mapaId: 'm1' })
    r = porLugar(r, { x: 9, y: 9, tipo: 'ruina', nome: 'Secreta' })
    const vista = vistaDosJogadores({ ...r, jogadores: true, mapaTodo: true })
    expect(vista.lugares.map((l) => l.nome)).toEqual(['Aberta', 'Secreta'])
    expect(vista.lugares[0]).toEqual({ x: 1, y: 1, tipo: 'vila', nome: 'Aberta', descricao: 'feira' })
  })

  it('o banco guarda as escolhas de quem vê', () => {
    const r = { ...porLugar(regiaoVazia(), { x: 1, y: 1, tipo: 'vila', nome: 'a', revelado: true }), jogadores: true, mapaTodo: true }
    expect(normalizarRegiao(r)).toEqual(r)
  })
})

describe('casas vistas de cima', () => {
  it('fica guardado no mapa e vai para os jogadores', () => {
    const r = normalizarRegiao({ ...regiaoVazia(), casas: 'cima' })
    expect(r.casas).toBe('cima')
    expect(vistaDosJogadores(r).casas).toBe('cima')
    expect(normalizarRegiao({ ...regiaoVazia(), casas: 'outra' }).casas).toBeUndefined()
  })
})

describe('pontes', () => {
  const reta = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
  ]
  const entre = (de: number, ate: number) => (p: { x: number }) => p.x >= de && p.x <= ate

  it('cobre o trecho na água e um pedaço de cada margem', () => {
    const pontes = sobreAgua(reta, entre(40, 60), 5)
    expect(pontes).toHaveLength(1)
    expect(pontes[0]![0]).toEqual({ x: 30, y: 0 })
    expect(pontes[0]!.at(-1)).toEqual({ x: 70, y: 0 })
  })

  it('travessias coladas viram uma ponte só, e separadas viram duas', () => {
    const duas = (de: number) => (p: { x: number }) => entre(10, 20)(p) || entre(de, de + 10)(p)
    expect(sobreAgua(reta, duas(30), 5)).toHaveLength(1)
    expect(sobreAgua(reta, duas(70), 5)).toHaveLength(2)
  })

  it('não faz ponte em terra firme', () => {
    expect(sobreAgua(reta, () => false, 5)).toEqual([])
  })
})

it('nome oculto fica guardado no mestre e não vai para os jogadores', () => {
  const r = normalizarRegiao({ regiao: 1, lugares: [{ x: 5, y: 5, tipo: 'vila', nome: 'Pedravale', semNome: true, revelado: true }] })
  expect(r.lugares[0]).toMatchObject({ nome: 'Pedravale', semNome: true })
  expect(vistaDosJogadores(r).lugares[0]!.nome).toBe('')
})

describe('quadriculado', () => {
  it('prende o lugar no meio do quadrado, menos o letreiro e os hexágonos', () => {
    const r = { ...regiaoVazia(), grade: true }
    expect(encaixarLugar(r, { x: 4.3, y: 7.9 }, 'vila')).toEqual({ x: 5, y: 7 })
    expect(encaixarLugar(r, { x: COLUNAS, y: LINHAS }, 'forte')).toEqual({ x: COLUNAS - 1, y: LINHAS - 1 })
    expect(encaixarLugar(r, { x: 4.34, y: 7.91 }, 'nome')).toEqual({ x: 4.3, y: 7.9 })
    expect(encaixarLugar({ ...r, estilo: 'hexagonos' }, { x: 4.3, y: 7.9 }, 'vila')).toEqual({ x: 4.3, y: 7.9 })
  })
  it('fica guardado no mapa e não vai para os jogadores', () => {
    const r = normalizarRegiao({ ...regiaoVazia(), grade: true })
    expect(r.grade).toBe(true)
    expect(vistaDosJogadores(r).grade).toBeUndefined()
  })
})

describe('modos dos nomes', () => {
  const lugares = [
    { x: 10, y: 20, tipo: 'vila', nome: 'Baixa', revelado: true },
    { x: 5, y: 5, tipo: 'cidade', nome: 'Alta', revelado: true },
    { x: 7, y: 7, tipo: 'forte', nome: 'Escondido', semNome: true, revelado: true },
    { x: 8, y: 2, tipo: 'nome', nome: 'Serra', revelado: true },
  ]
  it('o modo fica guardado e vai para os jogadores', () => {
    for (const nomes of ['numeros', 'zoom'] as const) {
      expect(vistaDosJogadores(normalizarRegiao({ ...regiaoVazia(), nomes })).nomes).toBe(nomes)
    }
    expect(normalizarRegiao({ ...regiaoVazia(), nomes: 'outro' }).nomes).toBeUndefined()
  })
  it('numera de cima para baixo, sem letreiro nem nome oculto', () => {
    expect(numerados(normalizarRegiao({ regiao: 1, lugares })).map((l) => l.nome)).toEqual(['Alta', 'Baixa'])
  })
})

describe('riscar e pintar no quadriculado', () => {
  const r = { ...regiaoVazia(), grade: true }

  it('a estrada anda pelo meio dos quadrados, só reto, guardando as quinas', () => {
    const [estrada] = riscar(r, 'estradas', [
      { x: 1.2, y: 0.8 },
      { x: 11.3, y: 1.2 },
      { x: 10.8, y: 8.9 },
    ]).estradas
    expect(estrada).toEqual([
      { x: 1, y: 1 },
      { x: 9, y: 1 },
      { x: 11, y: 1 },
      { x: 11, y: 3 },
      { x: 11, y: 9 },
    ])
  })

  it('a ponta presa a um lugar fora do meio continua nele', () => {
    const lugar = { x: 8.4, y: 1.3 }
    const [rio] = riscar(r, 'rios', [{ x: 1, y: 1 }, lugar], [lugar]).rios
    expect(rio!.at(-1)).toEqual(lugar)
  })

  it('o pincel pinta quadrados inteiros, mesmo num toque na quina', () => {
    const pintadas = [...pintar(r, [{ x: 4.05, y: 4.05 }], 'a', 0.5).terreno].flatMap((t, i) =>
      t === 'a' ? [[i % COLUNAS, Math.floor(i / COLUNAS)]] : [],
    )
    expect(pintadas).toEqual([
      [4, 4],
      [5, 4],
      [4, 5],
      [5, 5],
    ])
  })
})
