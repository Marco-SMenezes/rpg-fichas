import { describe, expect, it } from 'vitest'
import {
  ALTURA_DA_CIDADE,
  LADOS_DO_MAR,
  dentroDoMar,
  noMar,
  type Cidade,
  type LadoDoMar,
  LARGURA_DA_CIDADE,
  apagarNaCidade,
  cidadeVazia,
  ehCidade,
  gerarCidade,
  vistaDosJogadoresDaCidade,
  normalizarCidade,
  naMuralha,
  pecaEm,
  ocupadoAoMover,
  porPeca,
  formatosDe,
  girarPeca,
  trechosSobreAgua,
  raioDaPeca,
  tracarNaCidade,
  apagarCaminho,
  porPortao,
  portoesDa,
  VAO_DO_PORTAO,
  retanguloDeMuralha,
  torresDaMuralha,
  torresDa,
  chaoDaPeca,
  porTorre,
  anguloDa,
} from './cidade'

const vaziaDeCima = () => ({ ...cidadeVazia('pintado'), deCima: true })
const opcoes = { tamanho: 'vila', muralha: false, rio: false, visao: 'pintado' } as const
const predios = (c: ReturnType<typeof gerarCidade>) => c.pecas.filter((p) => !['arvore', 'praca', 'horta', 'banca', 'poco'].includes(p.tipo))

describe('mapa de cidade', () => {
  it('a mesma semente dá a mesma cidade, e outra semente dá outra', () => {
    expect(gerarCidade(opcoes, 7)).toEqual(gerarCidade(opcoes, 7))
    expect(gerarCidade(opcoes, 7).pecas).not.toEqual(gerarCidade(opcoes, 8).pecas)
  })

  it('cresce com o tamanho e tem templo, taverna e loja com nome', () => {
    for (const semente of [1, 2, 3, 40, 500]) {
      const n = (['aldeia', 'vila', 'cidade'] as const).map((tamanho) => predios(gerarCidade({ ...opcoes, tamanho }, semente)).length)
      expect(n[0]).toBeGreaterThanOrEqual(8)
      expect(n[1]).toBeGreaterThan(n[0]!)
      expect(n[2]).toBeGreaterThan(n[1]!)
      const c = gerarCidade(opcoes, semente)
      for (const tipo of ['templo', 'taverna', 'loja']) expect(c.pecas.find((p) => p.tipo === tipo)?.nome).toBeTruthy()
    }
  })

  it('as construções não se atropelam nem saem do mapa', () => {
    const c = gerarCidade({ ...opcoes, tamanho: 'cidade', rio: true, muralha: true }, 12)
    const p = predios(c)
    for (const [i, a] of p.entries()) {
      expect(a.x).toBeGreaterThan(0)
      expect(a.x).toBeLessThan(LARGURA_DA_CIDADE)
      expect(a.y).toBeGreaterThan(0)
      expect(a.y).toBeLessThan(ALTURA_DA_CIDADE)
      for (const b of p.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((raioDaPeca(a) + raioDaPeca(b)) * 0.8)
    }
  })

  it('muralha e rio só quando pedidos', () => {
    expect(gerarCidade(opcoes, 3).muralhas).toEqual([])
    expect(gerarCidade(opcoes, 3).rios).toEqual([])
    const c = gerarCidade({ ...opcoes, muralha: true, rio: true }, 3)
    expect(c.muralhas.length).toBeGreaterThan(1)
    expect(c.rios.length).toBe(1)
  })

  it('normaliza o que vem do banco', () => {
    const c = gerarCidade(opcoes, 5)
    expect(normalizarCidade(JSON.parse(JSON.stringify(c)))).toEqual(c)
    const torto = normalizarCidade({
      cidade: 1,
      visao: 'x',
      pecas: [
        { tipo: 'nave', x: 1, y: 1 },
        { tipo: 'casa', x: 10, y: 10, telhado: 99 },
      ],
    })
    expect(torto.visao).toBe('pintado')
    expect(torto.pecas).toHaveLength(1)
    expect(torto.pecas[0]!.telhado).toBeUndefined()
    expect(ehCidade(c)).toBe(true)
    expect(ehCidade({ regiao: 1 })).toBe(false)
  })

  it('põe, acha e apaga', () => {
    const c = porPeca(vaziaDeCima(), { x: 500, y: 600, tipo: 'casa' })
    expect(pecaEm(c, { x: 510, y: 605 })).toBe(c.pecas[0])
    expect(apagarNaCidade(c, { x: 500, y: 600 }).pecas).toEqual([])
    const comRua = tracarNaCidade(c, 'ruas', [
      { x: 0, y: 100 },
      { x: 300, y: 100 },
    ])
    expect(comRua.ruas).toHaveLength(1)
    expect(apagarNaCidade(comRua, { x: 150, y: 104 }, true).ruas).toEqual([])
  })

  const rua = [
    { x: 0, y: 100 },
    { x: 300, y: 100 },
  ]

  it('a borracha tira só o pedaço tocado, e o resto guarda a grossura', () => {
    const c = tracarNaCidade(vaziaDeCima(), 'ruas', rua, 52)
    const cortada = apagarNaCidade(c, { x: 150, y: 100 }).ruas
    expect(cortada).toHaveLength(2)
    expect(cortada[0]![1]!.x).toBeLessThan(150)
    expect(cortada[1]![0]!.x).toBeGreaterThan(150)
    expect(cortada.flat().every((p) => p.l === 52)).toBe(true)
    expect(normalizarCidade(JSON.parse(JSON.stringify(c))).ruas).toEqual(c.ruas)
    // Arrastando do meio até o fim, sobra o começo.
    expect(
      apagarCaminho(c, [
        { x: 150, y: 100 },
        { x: 320, y: 100 },
      ]).ruas,
    ).toHaveLength(1)
  })

  it('a muralha em retângulo tem torre nos quatro cantos, e portão onde for tocada', () => {
    const c = retanguloDeMuralha(cidadeVazia('pintado'), { x: 100, y: 100 }, { x: 500, y: 400 })
    const torres = torresDaMuralha(c.muralhas[0]!)
    for (const canto of c.muralhas[0]!) expect(torres).toContainEqual(canto)
    expect(torres.filter((t) => t.x === 100 && t.y === 100)).toHaveLength(1)
    const comPortao = porPortao(c, { x: 300, y: 408 })
    expect(comPortao.portoes).toEqual([{ x: 300, y: 400 }])
    expect(porPortao(comPortao, { x: 305, y: 400 }).portoes).toBeUndefined()
    expect(porPortao(c, { x: 300, y: 250 })).toBe(c)
    expect(normalizarCidade(comPortao).portoes).toEqual(comPortao.portoes)
    // Sem a muralha embaixo, o portão sai junto.
    expect(apagarNaCidade(comPortao, { x: 100, y: 250 }, true).portoes).toBeUndefined()
  })

  it('a cor montada pela pessoa fica na peça', () => {
    const c = porPeca(vaziaDeCima(), { x: 500, y: 600, tipo: 'casa', telhado: '#12ab9f', parede: 13 })
    expect(c.pecas[0]).toMatchObject({ telhado: '#12ab9f', parede: 13 })
    expect(porPeca(vaziaDeCima(), { x: 500, y: 600, tipo: 'casa', telhado: '#zz' as never }).pecas[0]!.telhado).toBeUndefined()
  })
})

describe('o que os jogadores recebem', () => {
  const cidade = normalizarCidade({
    cidade: 1,
    jogadores: true,
    pecas: [
      { x: 100, y: 100, tipo: 'taverna', nome: 'Secreta', descricao: 'porão' },
      { x: 200, y: 200, tipo: 'loja', nome: 'Aberta', revelado: true },
    ],
  })

  it('nome e descrição só do que foi revelado, com as construções todas no lugar', () => {
    const vista = vistaDosJogadoresDaCidade(cidade)
    expect(vista.pecas.map((p) => p.nome)).toEqual(['', 'Aberta'])
    expect(JSON.stringify(vista)).not.toContain('porão')
    expect(vista.jogadores).toBeUndefined()
  })

  it('com o mapa todo, vão todos os nomes', () => {
    expect(vistaDosJogadoresDaCidade({ ...cidade, mapaTodo: true }).pecas.map((p) => p.nome)).toEqual(['Secreta', 'Aberta'])
  })
})

describe('quadriculado', () => {
  const grade = { ...cidadeVazia('pintado'), grade: true }

  it('prende a peça no quadrado, e a que ocupa dois, na quina', () => {
    expect(porPeca(grade, { x: 112, y: 188, tipo: 'casa' }).pecas[0]).toMatchObject({ x: 125, y: 175 })
    expect(porPeca(grade, { x: 112, y: 188, tipo: 'templo' }).pecas[0]).toMatchObject({ x: 100, y: 200 })
    // Na beira, continua inteira dentro do mapa.
    expect(porPeca(grade, { x: 999, y: 1, tipo: 'templo' }).pecas[0]).toMatchObject({ x: 950, y: 50 })
  })

  it('a árvore grande ocupa um quadrado só', () => {
    const uma = porPeca(grade, { x: 112, y: 188, tipo: 'arvore', tamanho: 'g' })
    expect(uma.pecas[0]).toMatchObject({ x: 125, y: 175 })
    expect(porPeca(uma, { x: 175, y: 175, tipo: 'arvore', tamanho: 'g' }).pecas).toHaveLength(2)
    // A que foi guardada na quina vai para o meio de um dos quatro quadrados que ocupava.
    const antiga = { ...uma, pecas: [{ ...uma.pecas[0]!, x: 100, y: 200 }] }
    expect(normalizarCidade(antiga).pecas[0]).toMatchObject({ x: 125, y: 225 })
  })

  it('não constrói em quadrado ocupado, mas a praça é chão', () => {
    const casa = porPeca(grade, { x: 125, y: 175, tipo: 'casa' })
    expect(porPeca(casa, { x: 130, y: 180, tipo: 'loja' })).toBe(casa)
    expect(porPeca(casa, { x: 175, y: 175, tipo: 'casa' }).pecas).toHaveLength(2)
    const praca = porPeca(grade, { x: 500, y: 500, tipo: 'praca' })
    expect(porPeca(praca, { x: 500, y: 500, tipo: 'poco' }).pecas).toHaveLength(2)
  })

  it('o traço anda de quadrado em quadrado, sem diagonal', () => {
    const rua = tracarNaCidade(grade, 'ruas', [
      { x: 110, y: 120 },
      { x: 330, y: 135 },
      { x: 320, y: 320 },
    ]).ruas[0]!
    expect(rua[0]).toEqual({ x: 125, y: 125 })
    expect(rua[rua.length - 1]).toEqual({ x: 325, y: 325 })
    for (let i = 1; i < rua.length; i++) expect(Math.abs(rua[i]!.x - rua[i - 1]!.x) + Math.abs(rua[i]!.y - rua[i - 1]!.y)).toBe(50)
  })

  it('no modo livre nada muda, e os jogadores não recebem o quadriculado', () => {
    expect(porPeca(cidadeVazia('pintado'), { x: 112, y: 188, tipo: 'casa' }).pecas[0]).toMatchObject({ x: 112, y: 188 })
    expect(normalizarCidade(grade).grade).toBe(true)
    expect(vistaDosJogadoresDaCidade(grade)).not.toHaveProperty('grade')
  })
})

describe('árvore e muralha', () => {
  const comMuro = {
    ...cidadeVazia('pintado'),
    muralhas: [
      [
        { x: 100, y: 500 },
        { x: 600, y: 500 },
      ],
    ],
  }
  const arvore = (y: number) => porPeca(cidadeVazia('pintado'), { x: 300, y, tipo: 'arvore' }).pecas[0]!

  it('a muralha cobre a árvore que a atravessaria, no pé ou pela copa', () => {
    expect(naMuralha(comMuro, arvore(500))).toBe(true)
    expect(naMuralha(comMuro, arvore(480))).toBe(true)
    expect(naMuralha(comMuro, arvore(540))).toBe(true)
    expect(naMuralha(comMuro, arvore(450))).toBe(false)
    expect(naMuralha(comMuro, arvore(580))).toBe(false)
  })

  it('árvore coberta não é tocada: apagar ali apaga a muralha, e ela volta a aparecer', () => {
    const c = { ...comMuro, pecas: [arvore(505)] }
    expect(pecaEm(c, { x: 300, y: 502 })).toBeNull()
    const sem = apagarNaCidade(c, { x: 300, y: 502 }, true)
    expect(sem.muralhas).toHaveLength(0)
    expect(pecaEm(sem, { x: 300, y: 502 })).toBe(c.pecas[0])
  })

  it('não se planta árvore em cima da muralha', () => {
    expect(porPeca(comMuro, { x: 300, y: 505, tipo: 'arvore' })).toBe(comMuro)
  })
})

describe('pontes', () => {
  const rio = [
    { x: 500, y: 0 },
    { x: 500, y: 1000 },
  ]
  const rua = Array.from({ length: 41 }, (_, i) => ({ x: 300 + i * 10, y: 400 }))

  it('a ponte cobre a água e um pouco de cada margem, seguindo os pontos da rua', () => {
    const [ponte, ...mais] = trechosSobreAgua(rua, [rio], [])
    expect(mais).toHaveLength(0)
    expect(ponte![0]).toEqual({ x: 460, y: 400 })
    expect(ponte![ponte!.length - 1]).toEqual({ x: 540, y: 400 })
  })

  it('rua que só beira o rio não ganha ponte, nem a água escondida pela praça', () => {
    expect(
      trechosSobreAgua(
        [
          { x: 455, y: 100 },
          { x: 455, y: 200 },
        ],
        [rio],
        [],
      ),
    ).toHaveLength(0)
    expect(trechosSobreAgua(rua, [rio], [{ tipo: 'praca', tamanho: 'm', x: 500, y: 400 }])).toHaveLength(0)
  })
})

describe('formatos', () => {
  it('cada tipo tem os seus, e o que não serve para ele vira o primeiro', () => {
    expect(formatosDe('casa').map((f) => f.tipo)).toEqual(['simples', 'puxado', 'sobrado', 'redonda'])
    expect(formatosDe('moinho').map((f) => f.tipo)).toEqual(['simples', 'madeira', 'agua'])
    expect(formatosDe('torre').map((f) => f.tipo)).toEqual(['simples', 'quadrada', 'ameias', 'vigia'])
    expect(formatosDe('arvore').map((f) => f.nome)).toContain('Pinheiro')
    expect(formatosDe('banca').map((f) => f.nome)).toEqual(['Frutas', 'Pães', 'Peixes', 'Tecidos', 'Poções', 'Armas'])
    expect(formatosDe('poco')).toEqual([])
    const nova = (formato: 'redonda' | 'agua') => porPeca(vaziaDeCima(), { x: 500, y: 600, tipo: 'moinho', formato }).pecas[0]!.formato
    expect(nova('redonda')).toBe('simples')
    expect(nova('agua')).toBe('agua')
  })
})

describe('girar', () => {
  it('sempre passa pela frente, mesmo partindo de um ângulo quebrado', () => {
    expect(girarPeca(0, 1, 90)).toBe(90)
    expect(girarPeca(0, -1, 90)).toBe(270)
    expect(girarPeca(24, 1, 90)).toBe(90)
    expect(girarPeca(24, -1, 90)).toBe(0)
    expect(girarPeca(-7, 1, 15)).toBe(0)
    expect(girarPeca(37, -1, 15)).toBe(30)
    expect(girarPeca(345, 1, 15)).toBe(0)
  })
  it('as bancas de uma cidade sorteada não vendem todas a mesma coisa', () => {
    const vendas = gerarCidade({ ...opcoes, tamanho: 'vila' }, 3)
      .pecas.filter((p) => p.tipo === 'banca')
      .map((p) => p.formato)
    expect(new Set(vendas).size).toBe(vendas.length)
  })
})

describe('portão alinhado com a rua', () => {
  const muro = [
    { x: 125, y: 125 },
    { x: 625, y: 125 },
    { x: 625, y: 625 },
    { x: 125, y: 625 },
    { x: 125, y: 125 },
  ]
  const com = (extra: object) => ({ ...cidadeVazia('pintado'), muralhas: [muro], portoes: [{ x: 350, y: 625 }], ...extra })

  it('no quadriculado vai para onde a rua passa, mesmo em muralha já feita', () => {
    const c = com({
      grade: true,
      ruas: [
        [
          { x: 325, y: 300 },
          { x: 325, y: 700 },
        ],
      ],
    })
    expect(portoesDa(c)[0]).toMatchObject({ x: 325, y: 625, vao: VAO_DO_PORTAO })
  })
  it('no quadriculado, sem rua, fica no meio de um quadrado', () => {
    expect(portoesDa(com({ grade: true }))[0]).toMatchObject({ x: 375, y: 625 })
  })
  it('no livre encaixa na rua que chega perto, mesmo sem atravessar', () => {
    const c = com({
      ruas: [
        [
          { x: 380, y: 300 },
          { x: 380, y: 600 },
        ],
      ],
    })
    expect(portoesDa(c)[0]).toMatchObject({ x: 380, y: 625 })
  })
  it('no livre, sem rua perto, fica onde foi posto', () => {
    expect(
      portoesDa(
        com({
          ruas: [
            [
              { x: 500, y: 300 },
              { x: 500, y: 700 },
            ],
          ],
        }),
      )[0],
    ).toMatchObject({ x: 350, y: 625 })
  })
  it('alarga o vão para a rua larga', () => {
    const c = com({
      ruas: [
        [
          { x: 350, y: 300, l: 52 },
          { x: 350, y: 700, l: 52 },
        ],
      ],
    })
    expect(portoesDa(c)[0]!.vao).toBe(42)
  })
  it('tocar no portão onde ele aparece tira', () => {
    const c = com({
      ruas: [
        [
          { x: 390, y: 300 },
          { x: 390, y: 700 },
        ],
      ],
    })
    expect(porPortao(c, { x: 415, y: 625 }).portoes).toBeUndefined()
  })
})

describe('portão coberto', () => {
  it('guarda o estilo de cada portão', () => {
    const muro = {
      ...cidadeVazia('pintado'),
      muralhas: [
        [
          { x: 100, y: 100 },
          { x: 600, y: 100 },
        ],
      ],
    }
    const c = porPortao(porPortao(muro, { x: 200, y: 100 }, true), { x: 450, y: 100 })
    expect(portoesDa(normalizarCidade(c)).map((p) => p.casa)).toEqual([true, false])
  })
})

describe('torres da muralha', () => {
  const muro = (pontos: [number, number][]) => ({ ...cidadeVazia('pintado'), muralhas: [pontos.map(([x, y]) => ({ x, y }))] })
  // Duas viradas a um quadrado uma da outra, como um degrau.
  const degrau = muro([
    [200, 600],
    [200, 500],
    [250, 500],
    [250, 450],
    [600, 450],
    [600, 600],
    [200, 600],
  ])
  const lugares = (c: ReturnType<typeof muro>) => torresDa(c).map((t) => `${t.x} ${t.y}`)

  it('de duas coladas fica só a da ponta de fora', () => {
    expect(lugares(degrau)).toContain('200 500')
    expect(lugares(degrau)).not.toContain('250 500')
    expect(lugares(degrau)).toContain('250 450')
    expect(lugares(degrau)).toHaveLength(5)
  })

  it('tocar numa torre tira, e ela não volta; tocar no muro põe', () => {
    const sem = porTorre(degrau, { x: 600, y: 440 })
    expect(lugares(sem)).not.toContain('600 450')
    expect(lugares(normalizarCidade(JSON.parse(JSON.stringify(sem))))).not.toContain('600 450')
    expect(lugares(porTorre(sem, { x: 600, y: 450 }))).toContain('600 450')
    const mais = porTorre(degrau, { x: 420, y: 456 })
    expect(lugares(mais)).toContain('420 450')
    expect(porTorre(mais, { x: 420, y: 450 }).torresPostas).toBeUndefined()
    expect(porTorre(degrau, { x: 420, y: 250 })).toBe(degrau)
    expect(vistaDosJogadoresDaCidade(sem).torresTiradas).toEqual(sem.torresTiradas)
  })

  it('a borracha tira a torre antes do muro, e o muro apagado leva as torres', () => {
    const sem = apagarNaCidade(degrau, { x: 600, y: 440 })
    expect(sem.muralhas).toEqual(degrau.muralhas)
    expect(lugares(sem)).not.toContain('600 450')
    const vazio = apagarNaCidade(porTorre(sem, { x: 420, y: 450 }), { x: 350, y: 450 }, true)
    expect(vazio.muralhas).toEqual([])
    expect(vazio.torresPostas).toBeUndefined()
    expect(vazio.torresTiradas).toBeUndefined()
  })
})

describe('cidade gerada sem coisas sobrepostas', () => {
  it('nenhuma peça invade o chão de outra, e a muralha fica de um lado só do rio', () => {
    for (const semente of [1, 3, 7, 12, 99]) {
      const c = gerarCidade({ tamanho: 'cidade', muralha: true, rio: true, visao: 'pintado' }, semente)
      // A praça é chão, e o que fica nela é posto em roda.
      const p = c.pecas.filter((q) => !['praca', 'banca', 'poco'].includes(q.tipo)).map(chaoDaPeca)
      for (const [i, a] of p.entries()) for (const b of p.slice(i + 1)) expect(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0).toBe(false)
      const rio = c.rios[0]!
      for (const m of c.muralhas.flat()) expect(m.y).toBeLessThan(Math.max(...rio.map((q) => q.y)))
    }
  })
})

describe('cidade costeira', () => {
  const costeira = (mar: LadoDoMar, semente: number) => gerarCidade({ tamanho: 'cidade', muralha: true, rio: true, mar, visao: 'pintado' }, semente)

  it('o gerador não põe construção no mar, e o rio deságua nele', () => {
    for (const { tipo: mar } of LADOS_DO_MAR)
      for (const semente of [1, 7, 99]) {
        const c = costeira(mar, semente)
        expect(c.mar).toBe(mar)
        expect(c.pecas.filter((p) => dentroDoMar(c, p))).toEqual([])
        expect(c.rios[0]!.some((p) => noMar(c, p))).toBe(true)
        expect(c.pecas.length).toBeGreaterThan(30)
      }
  })

  it('não deixa construir no mar, e o mar vai para os jogadores e sobrevive à leitura', () => {
    const c: Cidade = { ...cidadeVazia('pintado'), mar: 'baixo' }
    expect(porPeca(c, { x: 500, y: 1280, tipo: 'casa' })).toBe(c)
    expect(porPeca(c, { x: 500, y: 600, tipo: 'casa' }).pecas).toHaveLength(1)
    expect(normalizarCidade(c).mar).toBe('baixo')
    expect(vistaDosJogadoresDaCidade(c).mar).toBe('baixo')
    expect(normalizarCidade({ ...c, mar: 'lua' }).mar).toBeUndefined()
  })
})

it('nome de construção oculto fica guardado e não vai para os jogadores', () => {
  const peca = { x: 100, y: 100, tipo: 'taverna', nome: 'Javali', semNome: true, revelado: true, semente: 1 }
  const c = normalizarCidade({ cidade: 1, pecas: [peca] })
  expect(c.pecas[0]).toMatchObject({ nome: 'Javali', semNome: true })
  expect(vistaDosJogadoresDaCidade(c).pecas[0]!.nome).toBe('')
})

describe('vista escura', () => {
  const salva = { cidade: 1, visao: 'escuro', deCima: true, ruas: [], rios: [], muralhas: [], pecas: [] }

  it('guarda a vista e o ângulo, também no que vai para os jogadores', () => {
    const c = normalizarCidade(salva)
    expect([c.visao, c.deCima]).toEqual(['escuro', true])
    expect(vistaDosJogadoresDaCidade(c).deCima).toBe(true)
  })

  it('o ângulo do desenho sai da vista; só a escura tem os dois', () => {
    expect(anguloDa({ visao: 'escuro' })).toBe('pintado')
    expect(anguloDa({ visao: 'escuro', deCima: true })).toBe('cima')
    expect(anguloDa({ visao: 'mao', deCima: true })).toBe('mao-cima')
    expect(anguloDa({ visao: 'pintado', deCima: true })).toBe('cima')
  })
})

describe('cidade nova com quantidades', () => {
  it('tem o que foi pedido, e guarda para gerar de novo', () => {
    const quantas = { casa: 10, taverna: 3, templo: 2, loja: 0, banca: 8, poco: 2, moinho: 0, arvore: 20, horta: 2 }
    const c = gerarCidade({ ...opcoes, tamanho: 'cidade', quantas }, 4)
    for (const [tipo, n] of Object.entries(quantas)) expect([tipo, c.pecas.filter((p) => p.tipo === tipo).length]).toEqual([tipo, n])
    expect(normalizarCidade(JSON.parse(JSON.stringify(c))).gerada?.quantas).toEqual(quantas)
  })
})

describe('visual e vista', () => {
  it('a antiga "Vista de cima" abre como Normal, vista de cima', () => {
    const c = normalizarCidade({ cidade: 1, visao: 'cima', ruas: [], rios: [], muralhas: [], pecas: [] })
    expect([c!.visao, c!.deCima]).toEqual(['pintado', true])
  })
})

describe('poste perto das casas e passos curtos', () => {
  const grade = { ...cidadeVazia('escuro'), grade: true }

  it('no quadriculado o poste anda de meio em meio quadrado e encosta na construção', () => {
    const casa = porPeca(grade, { x: 500, y: 500, tipo: 'taverna' })
    const um = porPeca(casa, { x: 550, y: 500, tipo: 'poste' })
    const dois = porPeca(um, { x: 575, y: 500, tipo: 'poste' })
    expect(dois.pecas.map((p) => p.x)).toEqual([500, 550, 575])
    expect(porPeca(dois, { x: 574, y: 502, tipo: 'poste' })).toBe(dois)
    expect(porPeca(dois, { x: 500, y: 500, tipo: 'poste' })).toBe(dois)
  })

  it('pondo um poste, o telhado e a folga do dedo não contam como ocupado', () => {
    const c = porPeca(cidadeVazia('escuro'), { x: 500, y: 500, tipo: 'taverna' })
    expect(pecaEm(c, { x: 500, y: 465 })).not.toBeNull()
    expect(pecaEm(c, { x: 500, y: 465 }, true)).toBeNull()
    const poste = porPeca(cidadeVazia('escuro'), { x: 500, y: 500, tipo: 'poste' })
    expect(pecaEm(poste, { x: 515, y: 500 })).not.toBeNull()
    expect(pecaEm(poste, { x: 515, y: 500 }, true)).toBeNull()
  })

  it('quem já estava junto não prende o passo, mas não se entra em cima de outra', () => {
    const livre = cidadeVazia('escuro')
    const c = porPeca(porPeca(porPeca(livre, { x: 525, y: 525, tipo: 'casa', tamanho: 'p' }), { x: 555, y: 525, tipo: 'casa', tamanho: 'p' }), {
      x: 425,
      y: 525,
      tipo: 'poco',
    })
    const [casa] = c.pecas
    const presa = { ...c, grade: true }
    expect(ocupadoAoMover(presa, { ...casa!, y: 575 }, casa!)).toBe(false)
    expect(ocupadoAoMover(presa, { ...casa!, y: 475 }, casa!)).toBe(false)
    expect(ocupadoAoMover(presa, { ...casa!, x: 425 }, casa!)).toBe(true)
  })
})
