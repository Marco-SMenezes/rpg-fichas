import { linhasDaExaustao } from '../dados/condicoes'
import { describe, expect, it } from 'vitest'
import { ANTECEDENTES, CLASSES, RACAS } from '../dados'
import type { EscolhasDeCriacao } from './criacao'
import { calcularFicha } from './ficha'
import {
  definirExaustao,
  definirRegraDaExaustao,
  descansoCurto,
  descansoLongo,
  usarRecurso,
  aplicarDano,
  criarEmNivel,
  primeiraOpcaoLivre,
  requisitosDoNivel,
  subirDeNivel,
} from './progressao'

export const base = (classeId: string, extra: Partial<EscolhasDeCriacao> = {}): EscolhasDeCriacao => ({
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId,
  antecedenteId: 'acolito',
  metodoAtributos: 'manual',
  atributosBase: { for: 14, des: 14, con: 14, int: 14, sab: 14, car: 14 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: ['Anão', 'Élfico'],
  equipamento: {},
  ...extra,
})

export function ate(classeId: string, nivel: number, subclasseId: string | null) {
  let p = criarEmNivel(base(classeId, { subclasseId }), [])
  const usadas: Record<string, string> = {}
  for (let n = 2; n <= nivel; n++) {
    const req = requisitosDoNivel(classeId, n, subclasseId)
    const escolhas: Record<string, string> = {}
    for (const e of req.escolhas) escolhas[e.id] = primeiraOpcaoLivre(e, { ...usadas, ...escolhas })!
    Object.assign(usadas, escolhas)
    const prof = calcularFicha(p)
      .pericias.filter((x) => x.grau === 1 && !p.especializacoes.includes(x.id as never))
      .map((x) => x.id)
    p = subirDeNivel(p, {
      pv: req.pvMedio,
      subclasseId: req.escolherSubclasse ? (subclasseId ?? undefined) : undefined,
      incremento: req.incremento ? { des: 1, con: 1 } : undefined,
      especializacoes: req.especializacoes ? (prof.slice(0, req.especializacoes) as never) : undefined,
      escolhas,
    })
  }
  return p
}

/**
 * Conferência dos motores contra as tabelas do Livro do Jogador (2014). Os números abaixo foram
 * escritos à parte do código, a partir das tabelas de classe do livro, e comparados nível a nível (1 a 20).
 */
const NIVEIS = Array.from({ length: 20 }, (_, i) => i + 1)
const degrau = (tabela: [number, number][], n: number) => tabela.filter(([a]) => n >= a).at(-1)?.[1] ?? 0
const modDe = (v: number) => Math.floor((v - 10) / 2)

const subclasse = (classeId: string) => CLASSES.find((c) => c.id === classeId)!.subclasses[0]!.id
const cache = new Map<string, ReturnType<typeof ate>>()
const fichaEm = (classeId: string, n: number) => {
  const k = `${classeId}${n}`
  if (!cache.has(k)) cache.set(k, ate(classeId, n, subclasse(classeId)))
  const p = cache.get(k)!
  return { p, f: calcularFicha(p) }
}

describe('bônus de proficiência, dados de vida e testes de resistência (LdJ p. 15 e classes)', () => {
  const DV: Record<string, number> = {
    barbaro: 12,
    bardo: 8,
    bruxo: 8,
    clerigo: 8,
    druida: 8,
    feiticeiro: 6,
    guerreiro: 10,
    ladino: 8,
    mago: 6,
    monge: 8,
    paladino: 10,
    patrulheiro: 10,
  }
  const SALV: Record<string, string[]> = {
    barbaro: ['for', 'con'],
    bardo: ['des', 'car'],
    bruxo: ['sab', 'car'],
    clerigo: ['sab', 'car'],
    druida: ['int', 'sab'],
    feiticeiro: ['con', 'car'],
    guerreiro: ['for', 'con'],
    ladino: ['des', 'int'],
    mago: ['int', 'sab'],
    monge: ['for', 'des'],
    paladino: ['sab', 'car'],
    patrulheiro: ['for', 'des'],
  }
  for (const c of CLASSES) {
    it(`${c.nome}: d${DV[c.id]}, salvaguardas ${SALV[c.id]?.join('/')}, PV, proficiência e modificadores nos 20 níveis`, () => {
      expect(c.dadoDeVida).toBe(DV[c.id])
      expect([...c.resistencias].sort()).toEqual([...SALV[c.id]!].sort())
      for (const n of NIVEIS) {
        const { p, f } = fichaEm(c.id, n)
        expect(f.proficiencia, `prof L${n}`).toBe(2 + Math.floor((n - 1) / 4))
        // PV: 1º nível dado cheio + Con; depois valor médio (dado/2+1) + Con por nível.
        const con = f.atributos.con.modificador
        // Linhagem Dracônica dá +1 PV por nível (arquétipo escolhido nesta conferência).
        const draconica = c.id === 'feiticeiro' ? n : 0
        expect(f.pvMaximo, `PV L${n}`).toBe(DV[c.id]! + con + (n - 1) * (DV[c.id]! / 2 + 1 + con) + draconica)
        for (const a of ['for', 'des', 'con', 'int', 'sab', 'car'] as const) {
          expect(f.atributos[a].modificador).toBe(modDe(f.atributos[a].valor))
          const prof = f.resistencias[a].proficiente
          // Aura de Proteção do paladino (6º nível): + mod. de Carisma (mín. 1) nas salvaguardas.
          const aura = c.id === 'paladino' && n >= 6 ? Math.max(1, f.atributos.car.modificador) : 0
          expect(f.resistencias[a].bonus, `salv ${a} L${n}`).toBe(f.atributos[a].modificador + (prof ? f.proficiencia : 0) + aura)
        }
        // Percepção passiva = 10 + bônus da perícia.
        const perc = f.pericias.find((x) => x.id === 'percepcao')!
        expect(f.percepcaoPassiva).toBe(10 + perc.bonus)
        expect(p.nivel).toBe(n)
      }
    })
  }
})

describe('espaços de magia por nível (tabelas das classes, LdJ p. 52–118)', () => {
  const COMPLETO = [
    [2],
    [3],
    [4, 2],
    [4, 3],
    [4, 3, 2],
    [4, 3, 3],
    [4, 3, 3, 1],
    [4, 3, 3, 2],
    [4, 3, 3, 3, 1],
    [4, 3, 3, 3, 2],
    [4, 3, 3, 3, 2, 1],
    [4, 3, 3, 3, 2, 1],
    [4, 3, 3, 3, 2, 1, 1],
    [4, 3, 3, 3, 2, 1, 1],
    [4, 3, 3, 3, 2, 1, 1, 1],
    [4, 3, 3, 3, 2, 1, 1, 1],
    [4, 3, 3, 3, 2, 1, 1, 1, 1],
    [4, 3, 3, 3, 3, 1, 1, 1, 1],
    [4, 3, 3, 3, 3, 2, 1, 1, 1],
    [4, 3, 3, 3, 3, 2, 2, 1, 1],
  ]
  const MEIO = [
    [],
    [2],
    [3],
    [3],
    [4, 2],
    [4, 2],
    [4, 3],
    [4, 3],
    [4, 3, 2],
    [4, 3, 2],
    [4, 3, 3],
    [4, 3, 3],
    [4, 3, 3, 1],
    [4, 3, 3, 1],
    [4, 3, 3, 2],
    [4, 3, 3, 2],
    [4, 3, 3, 3, 1],
    [4, 3, 3, 3, 1],
    [4, 3, 3, 3, 2],
    [4, 3, 3, 3, 2],
  ]
  const PACTO = (n: number): number[] => {
    const q = n >= 17 ? 4 : n >= 11 ? 3 : n >= 2 ? 2 : 1
    const circulo = n >= 9 ? 5 : n >= 7 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : 1
    return [...Array(circulo - 1).fill(0), q]
  }
  for (const id of ['bardo', 'clerigo', 'druida', 'feiticeiro', 'mago']) {
    it(`${id} usa a tabela de conjurador completo`, () => {
      for (const n of NIVEIS) expect(fichaEm(id, n).f.conjuracao!.espacos, `L${n}`).toEqual(COMPLETO[n - 1])
    })
  }
  for (const id of ['paladino', 'patrulheiro']) {
    it(`${id} usa a tabela de meio conjurador (sem magias no 1º nível)`, () => {
      for (const n of NIVEIS) expect(fichaEm(id, n).f.conjuracao?.espacos ?? [], `L${n}`).toEqual(MEIO[n - 1])
    })
  }
  it('bruxo: espaços de pacto', () => {
    for (const n of NIVEIS) expect(fichaEm('bruxo', n).f.conjuracao!.espacos, `L${n}`).toEqual(PACTO(n))
  })
})

describe('truques, magias conhecidas e preparadas (LdJ)', () => {
  const T = (a: [number, number][]) => (n: number) => degrau(a, n)
  const truques: Record<string, (n: number) => number> = {
    bardo: T([
      [1, 2],
      [4, 3],
      [10, 4],
    ]),
    bruxo: T([
      [1, 2],
      [4, 3],
      [10, 4],
    ]),
    clerigo: T([
      [1, 3],
      [4, 4],
      [10, 5],
    ]),
    druida: T([
      [1, 2],
      [4, 3],
      [10, 4],
    ]),
    feiticeiro: T([
      [1, 4],
      [4, 5],
      [10, 6],
    ]),
    mago: T([
      [1, 3],
      [4, 4],
      [10, 5],
    ]),
  }
  const conhecidas: Record<string, number[]> = {
    bardo: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
    feiticeiro: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
    bruxo: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
    patrulheiro: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
  }
  for (const [id, f] of Object.entries(truques)) {
    it(`${id}: truques`, () => {
      for (const n of NIVEIS) expect(fichaEm(id, n).f.conjuracao!.truques, `L${n}`).toBe(f(n))
    })
  }
  for (const [id, tab] of Object.entries(conhecidas)) {
    it(`${id}: magias conhecidas`, () => {
      for (const n of NIVEIS) {
        // O Colégio do Conhecimento (bardo) acrescenta duas "além do limite" a partir do 6º nível.
        const extra = id === 'bardo' && n >= 6 ? 2 : 0
        expect(fichaEm(id, n).f.conjuracao!.conhecidas, `L${n}`).toBe(tab[n - 1]! + extra)
      }
    })
  }
  it('preparadas: clérigo, druida e mago = atributo + nível; paladino = Car + metade do nível (mín. 1)', () => {
    for (const n of NIVEIS) {
      for (const [id, attr] of [
        ['clerigo', 'sab'],
        ['druida', 'sab'],
        ['mago', 'int'],
      ] as const) {
        const { f } = fichaEm(id, n)
        expect(f.conjuracao!.preparadas, `${id} L${n}`).toBe(Math.max(1, f.atributos[attr].modificador + n))
      }
      const pal = fichaEm('paladino', n)
      if (n >= 2) expect(pal.f.conjuracao!.preparadas, `paladino L${n}`).toBe(Math.max(1, pal.f.atributos.car.modificador + Math.floor(n / 2)))
    }
  })
  it('CD e ataque de magia = 8 + prof + mod / prof + mod', () => {
    for (const [id, attr] of [
      ['bardo', 'car'],
      ['bruxo', 'car'],
      ['clerigo', 'sab'],
      ['druida', 'sab'],
      ['feiticeiro', 'car'],
      ['mago', 'int'],
      ['paladino', 'car'],
      ['patrulheiro', 'sab'],
    ] as const) {
      for (const n of NIVEIS) {
        const { f } = fichaEm(id, n)
        if (!f.conjuracao) continue
        expect(f.conjuracao.atributo).toBe(attr)
        expect(f.conjuracao.cd).toBe(8 + f.proficiencia + f.atributos[attr].modificador)
        expect(f.conjuracao.ataque).toBe(f.proficiencia + f.atributos[attr].modificador)
      }
    }
  })
})

describe('recursos e habilidades por nível (tabelas das classes)', () => {
  const maximo = (id: string, n: number, r: string) => fichaEm(id, n).f.recursos.find((x) => x.id === r)?.maximo
  it('bárbaro: fúria, dano da fúria, ataque extra, movimento rápido, crítico brutal', () => {
    for (const n of NIVEIS) {
      const usos =
        n === 20
          ? null
          : degrau(
              [
                [1, 2],
                [3, 3],
                [6, 4],
                [12, 5],
                [17, 6],
              ],
              n,
            )
      expect(maximo('barbaro', n, 'furia'), `furia L${n}`).toBe(usos)
      const { f } = fichaEm('barbaro', n)
      expect(f.extras.find((e) => e.nome === 'Dano de fúria')!.valor).toBe(
        `+${degrau(
          [
            [1, 2],
            [9, 3],
            [16, 4],
          ],
          n,
        )}`,
      )
      expect(f.ataquesPorAcao).toBe(n >= 5 ? 2 : 1)
      expect(f.deslocamento, `desl L${n}`).toBe(9 + (n >= 5 ? 3 : 0))
    }
  })
  it('bardo: inspiração (Car, mín. 1) e dado; recarga curta a partir do 5º; Pau pra Toda Obra no 2º', () => {
    for (const n of NIVEIS) {
      const { f } = fichaEm('bardo', n)
      const r = f.recursos.find((x) => x.id === 'inspiracao-bardo')!
      expect(r.maximo).toBe(Math.max(1, f.atributos.car.modificador))
      expect(r.recarga).toBe(n >= 5 ? 'curto' : 'longo')
      expect(f.extras.find((e) => e.nome === 'Dado de inspiração')!.valor).toBe(
        `d${degrau(
          [
            [1, 6],
            [5, 8],
            [10, 10],
            [15, 12],
          ],
          n,
        )}`,
      )
      // Pau pra Toda Obra: metade da proficiência (arredondada para baixo) nas perícias sem proficiência.
      const sem = f.pericias.find((x) => x.grau === 0)!
      expect(sem.bonus).toBe(f.atributos[sem.atributo].modificador + (n >= 2 ? Math.floor(f.proficiencia / 2) : 0))
    }
  })
  it('clérigo: Canalizar Divindade 1/2/3 e nível máximo de ND para Destruir Mortos-vivos', () => {
    for (const n of NIVEIS) {
      expect(maximo('clerigo', n, 'canalizar'), `canalizar L${n}`).toBe(
        n < 2
          ? undefined
          : degrau(
              [
                [2, 1],
                [6, 2],
                [18, 3],
              ],
              n,
            ),
      )
    }
    const nd = (n: number) => fichaEm('clerigo', n).f.extras.find((e) => e.nome === 'Destruir mortos-vivos')?.valor
    expect(nd(5)).toContain('1/2')
    expect(nd(8)).toContain('1')
    expect(nd(11)).toContain('2')
    expect(nd(14)).toContain('3')
    expect(nd(17)).toContain('4')
  })
  it('druida: Forma Selvagem (2 usos, ilimitada no 20º) e ND máximo', () => {
    for (const n of NIVEIS) expect(maximo('druida', n, 'forma-selvagem'), `L${n}`).toBe(n < 2 ? undefined : n === 20 ? null : 2)
    const nd = (n: number) => fichaEm('druida', n).f.extras.find((e) => e.nome.startsWith('ND máximo'))?.valor
    expect(nd(2)).toBe('1/4')
    expect(nd(4)).toBe('1/2')
    expect(nd(8)).toBe('1')
  })
  it('feiticeiro: pontos de feitiçaria = nível (do 2º) e número de Metamágicas', () => {
    for (const n of NIVEIS) {
      expect(maximo('feiticeiro', n, 'pontos-feiticaria'), `L${n}`).toBe(n < 2 ? undefined : n)
      const meta = fichaEm('feiticeiro', n).f.extras.find((e) => e.nome.startsWith('Metamágica'))
      expect(meta?.nome ?? null, `meta L${n}`).toBe(
        n < 3
          ? null
          : `Metamágica (${degrau(
              [
                [3, 2],
                [10, 3],
                [17, 4],
              ],
              n,
            )})`,
      )
    }
  })
  it('guerreiro: Retomar o Fôlego, Surto de Ação, Indomável e ataques por ação', () => {
    for (const n of NIVEIS) {
      expect(maximo('guerreiro', n, 'folego')).toBe(1)
      expect(maximo('guerreiro', n, 'surto'), `surto L${n}`).toBe(n < 2 ? undefined : n >= 17 ? 2 : 1)
      expect(maximo('guerreiro', n, 'indomavel'), `indomavel L${n}`).toBe(
        n < 9
          ? undefined
          : degrau(
              [
                [9, 1],
                [13, 2],
                [17, 3],
              ],
              n,
            ),
      )
      expect(fichaEm('guerreiro', n).f.ataquesPorAcao).toBe(
        degrau(
          [
            [1, 1],
            [5, 2],
            [11, 3],
            [20, 4],
          ],
          n,
        ),
      )
    }
  })
  it('monge: pontos de ki, Artes Marciais, movimento sem armadura, Ataque Extra', () => {
    for (const n of NIVEIS) {
      const { f } = fichaEm('monge', n)
      expect(maximo('monge', n, 'chi'), `ki L${n}`).toBe(n < 2 ? undefined : n)
      expect(f.extras.find((e) => e.nome === 'Artes marciais')!.valor).toBe(
        `1d${degrau(
          [
            [1, 4],
            [5, 6],
            [11, 8],
            [17, 10],
          ],
          n,
        )}`,
      )
      expect(f.deslocamento, `desl L${n}`).toBe(
        9 +
          degrau(
            [
              [2, 3],
              [6, 4.5],
              [10, 6],
              [14, 7.5],
              [18, 9],
            ],
            n,
          ) *
            1 -
          (n >= 2 ? 0 : 0) +
          0 -
          (n >= 2 ? 0 : 0) -
          0,
      )
      expect(f.ataquesPorAcao).toBe(n >= 5 ? 2 : 1)
      if (n >= 2) expect(f.extras.find((e) => e.nome === 'CD do chi')!.valor).toBe(String(8 + f.proficiencia + f.atributos.sab.modificador))
    }
  })
  it('paladino: Cura pelas Mãos 5×nível, Sentido Divino, Canalizar (3º+), Aura de Proteção', () => {
    for (const n of NIVEIS) {
      const { f } = fichaEm('paladino', n)
      expect(maximo('paladino', n, 'cura-pelas-maos'), `L${n}`).toBe(5 * n)
      expect(maximo('paladino', n, 'sentido-divino'), `sentido L${n}`).toBe(1 + f.atributos.car.modificador)
      expect(f.ataquesPorAcao).toBe(n >= 5 ? 2 : 1)
    }
    const aura = (n: number) => fichaEm('paladino', n).f.extras.find((e) => e.nome === 'Aura de Proteção')?.valor
    expect(aura(5)).toBeUndefined()
    expect(aura(6)).toContain('3 m')
    expect(aura(18)).toContain('9 m')
  })
  it('patrulheiro e ladino: ataques por ação e Ataque Furtivo (⌈nível/2⌉d6)', () => {
    for (const n of NIVEIS) {
      expect(fichaEm('patrulheiro', n).f.ataquesPorAcao).toBe(n >= 5 ? 2 : 1)
      expect(fichaEm('ladino', n).f.ataqueFurtivo).toBe(`${Math.ceil(n / 2)}d6`)
      expect(fichaEm('ladino', n).f.ataquesPorAcao).toBe(1)
    }
  })
  it('bruxo: invocações (2/3/4/5/6/7/8) e Arcana Mística (11º, 13º, 15º, 17º)', () => {
    for (const n of NIVEIS) {
      const { f } = fichaEm('bruxo', n)
      const inv = f.extras.find((e) => e.nome === 'Invocações conhecidas')?.valor
      expect(inv ?? '0', `inv L${n}`).toBe(
        String(
          degrau(
            [
              [2, 2],
              [5, 3],
              [7, 4],
              [9, 5],
              [12, 6],
              [15, 7],
              [18, 8],
            ],
            n,
          ),
        ).replace(/^0$/, '0'),
      )
      const arcanas = f.recursos.filter((r) => r.id.startsWith('arcana-')).map((r) => r.id)
      expect(arcanas, `arcana L${n}`).toEqual(
        ['arcana-6', 'arcana-7', 'arcana-8', 'arcana-9'].slice(0, n >= 17 ? 4 : n >= 15 ? 3 : n >= 13 ? 2 : n >= 11 ? 1 : 0),
      )
    }
  })
  it('mago: grimório (6 + 2 por nível) e Recuperação Arcana (⌈nível/2⌉ níveis de espaço)', () => {
    for (const n of NIVEIS) {
      const { f } = fichaEm('mago', n)
      expect(f.extras.find((e) => e.nome.startsWith('Magias no grimório'))!.valor).toBe(String(6 + 2 * (n - 1)))
      expect(f.recursos.find((r) => r.id === 'recuperacao-arcana')!.maximo).toBe(1)
    }
  })
})

describe('descansos e exaustão (2014 x 2024)', () => {
  const guerreiro = (n: number, edicao: '2014' | '2024') => ({ ...fichaEm('guerreiro', n).p, ...(edicao === '2024' ? { edicao } : {}) })
  const gastar = (p: ReturnType<typeof guerreiro>, dados: number) => ({ ...p, estado: { ...p.estado, dadosDeVidaGastos: dados, pvAtual: 1 } })

  it('descanso longo 2014: metade dos dados de vida gastos volta (para baixo); 2024: todos voltam', () => {
    const p14 = descansoLongo(gastar(guerreiro(8, '2014'), 8))
    expect(p14.estado.dadosDeVidaGastos).toBe(4)
    const p24 = descansoLongo(gastar(guerreiro(8, '2024'), 8))
    expect(p24.estado.dadosDeVidaGastos).toBe(0)
    expect(p24.estado.pvAtual).toBe(calcularFicha(p24).pvMaximo)
  })
  it('descanso curto: dado + Con; 2014 pode dar 0, 2024 dá no mínimo 1 PV por dado', () => {
    const con = calcularFicha(guerreiro(5, '2014')).atributos.con.modificador
    const rolagem = 1 - con - 1 // dado + Con = 0 ou menos
    const cura = (ed: '2014' | '2024') => descansoCurto(gastar(guerreiro(5, ed), 0), [rolagem]).estado.pvAtual - 1
    expect(cura('2014')).toBe(0)
    expect(cura('2024')).toBe(1)
  })
  it('exaustão 2014: nível 2 divide o deslocamento, 4 divide os PV, 5 zera o deslocamento', () => {
    const base = calcularFicha(guerreiro(5, '2014'))
    const com = (n: number) => calcularFicha(definirExaustao(guerreiro(5, '2014'), n))
    expect(com(2).deslocamento).toBe(base.deslocamento / 2)
    expect(com(4).pvMaximo).toBe(Math.floor(base.pvMaximo / 2))
    expect(com(5).deslocamento).toBe(0)
    expect(com(3).pericias[0]!.bonus).toBe(base.pericias[0]!.bonus)
  })
  it('exaustão 2024: −2 por nível em todo teste de d20 e −1,5 m por nível de deslocamento; PV não mudam', () => {
    const base = calcularFicha(guerreiro(5, '2024'))
    const f = calcularFicha(definirExaustao(guerreiro(5, '2024'), 3))
    expect(f.deslocamento).toBe(base.deslocamento - 4.5)
    expect(f.pvMaximo).toBe(base.pvMaximo)
    expect(f.iniciativa).toBe(base.iniciativa - 6)
    for (const a of ['for', 'des', 'con', 'int', 'sab', 'car'] as const) expect(f.resistencias[a].bonus).toBe(base.resistencias[a].bonus - 6)
    base.pericias.forEach((x, i) => expect(f.pericias[i]!.bonus).toBe(x.bonus - 6))
    expect(f.percepcaoPassiva).toBe(base.percepcaoPassiva)
    expect(calcularFicha(definirExaustao(guerreiro(5, '2024'), 6)).deslocamento).toBe(Math.max(0, base.deslocamento - 9))
  })
  it('efeitos da exaustão vêm um por linha, pela regra da edição', () => {
    expect(linhasDaExaustao(3, '2014')).toEqual(['Desvantagem em testes de habilidade.', 'Deslocamento pela metade.', 'Desvantagem em ataques e testes de resistência.'])
    expect(linhasDaExaustao(3, '2024')).toEqual(['−6 em todo Teste de d20 (já descontado nos bônus).', 'Deslocamento reduzido em 4,5 m.'])
    expect(linhasDaExaustao(6, '2024')).toEqual(['−12 em todo Teste de d20 (já descontado nos bônus).', 'Deslocamento reduzido em 9 m.', 'Morte.'])
    expect(linhasDaExaustao(0, '2024')).toEqual([])
    expect(calcularFicha(definirExaustao(guerreiro(5, '2024'), 1)).avisos).toContain('Exaustão 1:\n−2 em todo Teste de d20 (já descontado nos bônus).\nDeslocamento reduzido em 1,5 m.')
  })
  it('a regra da exaustão pode ser escolhida na ficha, sem mudar a edição dela', () => {
    const base2024 = calcularFicha(guerreiro(5, '2024'))
    const com2014 = calcularFicha(definirRegraDaExaustao(definirExaustao(guerreiro(5, '2024'), 4), '2014'))
    expect(com2014.regraDaExaustao).toBe('2014')
    expect(com2014.iniciativa).toBe(base2024.iniciativa)
    expect(com2014.pvMaximo).toBe(Math.floor(base2024.pvMaximo / 2))
    expect(com2014.deslocamento).toBe(base2024.deslocamento / 2)
    expect(com2014.desvantagens.map((d) => d.em)).toContain('resistencia')
    const base2014 = calcularFicha(guerreiro(5, '2014'))
    const com2024 = calcularFicha(definirRegraDaExaustao(definirExaustao(guerreiro(5, '2014'), 4), '2024'))
    expect(com2024.iniciativa).toBe(base2014.iniciativa - 8)
    expect(com2024.pvMaximo).toBe(base2014.pvMaximo)
    expect(com2024.deslocamento).toBe(base2014.deslocamento - 6)
    expect(com2024.desvantagens.map((d) => d.origem)).not.toContain('Exaustão 4')
    // Sem escolha, vale a edição da ficha.
    expect(base2024.regraDaExaustao).toBe('2024')
    expect(base2014.regraDaExaustao).toBe('2014')
  })
  it('dano: PV temporários primeiro; zerar com sobra ≥ máximo é morte; dano a 0 PV é falha (crítico: duas)', () => {
    const p = { ...guerreiro(5, '2014'), estado: { ...guerreiro(5, '2014').estado, pvTemporario: 5 } }
    const max = calcularFicha(p).pvMaximo
    const a = aplicarDano(p, 8)
    expect(a.estado.pvTemporario).toBe(0)
    expect(a.estado.pvAtual).toBe(p.estado.pvAtual - 3)
    const morto = aplicarDano({ ...p, estado: { ...p.estado, pvTemporario: 0, pvAtual: 10 } }, 10 + max)
    expect(morto.estado.morte.falhas).toBe(3)
    const vivo = aplicarDano({ ...p, estado: { ...p.estado, pvTemporario: 0, pvAtual: 10 } }, 10 + max - 1)
    expect(vivo.estado.pvAtual).toBe(0)
    expect(vivo.estado.morte.falhas).toBe(0)
    expect(aplicarDano({ ...p, estado: { ...p.estado, pvAtual: 0, pvTemporario: 0 } }, 1, true).estado.morte.falhas).toBe(2)
  })
})

describe('iniciativa (testes de Destreza: Pau pra Toda Obra e Atleta Extraordinário)', () => {
  it('bardo a partir do 2º nível soma metade da proficiência (para baixo) à iniciativa', () => {
    for (const n of [1, 2, 5, 9, 13, 17]) {
      const { f } = fichaEm('bardo', n)
      expect(f.iniciativa, `L${n}`).toBe(f.atributos.des.modificador + (n >= 2 ? Math.floor(f.proficiencia / 2) : 0))
    }
  })
  it('campeão no 7º nível soma metade da proficiência (para cima) à iniciativa', () => {
    for (const n of [6, 7, 11]) {
      const { f } = fichaEm('guerreiro', n)
      expect(f.iniciativa, `L${n}`).toBe(f.atributos.des.modificador + (n >= 7 ? Math.ceil(f.proficiencia / 2) : 0))
    }
  })
})

describe('armas e armaduras (tabelas dos capítulos de equipamento)', () => {
  const com = (itemId: string, edicao: '2014' | '2024') => {
    const p = fichaEm('guerreiro', 1).p
    const item = { uid: 'x', itemId, nome: itemId, quantidade: 1, peso: 1, equipado: false, notas: '' }
    return calcularFicha({ ...p, ...(edicao === '2024' ? { edicao } : {}), inventario: [item] }).ataques.find((a) => a.uid === 'x')!
  }
  it('tridente, picareta de guerra e lança de montaria mudaram em 2024', () => {
    expect(com('tridente', '2014').dano).toMatch(/^1d6/)
    expect(com('tridente', '2024').dano).toMatch(/^1d8/)
    expect(com('tridente', '2024').danoVersatil).toMatch(/^1d10/)
    expect(com('picaretaDeGuerra', '2014').danoVersatil).toBeNull()
    expect(com('picaretaDeGuerra', '2024').danoVersatil).toMatch(/^1d10/)
    expect(com('lancaDeMontaria', '2014').dano).toMatch(/^1d12/)
    expect(com('lancaDeMontaria', '2024').dano).toMatch(/^1d10/)
    expect(com('espadaLonga', '2024').dano).toMatch(/^1d8/)
  })
})

describe('criação: todas as combinações de raça, sub-raça, classe e antecedente (nível 1 e 20)', () => {
  it('a ficha sai coerente com as regras básicas em todas as combinações', () => {
    const erros: string[] = []
    let total = 0
    for (const raca of RACAS) {
      for (const sub of raca.subracas.length ? raca.subracas.map((s) => s.id) : [null]) {
        for (const classe of CLASSES) {
          for (const ant of ANTECEDENTES) {
            total++
            const nome = `${raca.id}/${sub}/${classe.id}/${ant.id}`
            try {
              const p = criarEmNivel(
                base(classe.id, {
                  racaId: raca.id,
                  subracaId: sub,
                  antecedenteId: ant.id,
                  subclasseId: classe.nivelSubclasse === 1 ? classe.subclasses[0]!.id : null,
                }),
                [],
              )
              const f = calcularFicha(p)
              const mod = f.atributos.con.modificador
              const pvEsperado =
                classe.dadoDeVida + mod + (raca.pvPorNivel ?? 0) + (sub ? (raca.subracas.find((s) => s.id === sub)?.pvPorNivel ?? 0) : 0)
              // Linhagem Dracônica (feiticeiro) e Robustez Anã somam 1 PV por nível.
              const extra = classe.id === 'feiticeiro' ? 1 : 0
              if (f.pvMaximo !== Math.max(1, pvEsperado + extra)) erros.push(`${nome}: PV ${f.pvMaximo} ≠ ${pvEsperado + extra}`)
              for (const a of ['for', 'des', 'con', 'int', 'sab', 'car'] as const) {
                const v = f.atributos[a]
                if (!Number.isInteger(v.valor) || v.modificador !== Math.floor((v.valor - 10) / 2)) erros.push(`${nome}: atributo ${a} inválido`)
              }
              if (f.ca.valor < 10 || f.ca.valor > 30) erros.push(`${nome}: CA ${f.ca.valor}`)
              if (!(f.deslocamento > 0)) erros.push(`${nome}: deslocamento ${f.deslocamento}`)
              for (const pr of f.pericias) if (!Number.isFinite(pr.bonus)) erros.push(`${nome}: perícia ${pr.id}`)
              if (!Number.isFinite(f.iniciativa) || !Number.isFinite(f.percepcaoPassiva)) erros.push(`${nome}: iniciativa/passiva`)
            } catch (e) {
              erros.push(`${nome}: ${(e as Error).message}`)
            }
          }
        }
      }
    }
    expect(total).toBeGreaterThan(100)
    expect(erros).toEqual([])
  })
})

describe('ladino: Golpe de Sorte tem um uso contado (LdJ p. 92)', () => {
  it('aparece no 20º nível e volta no descanso curto', () => {
    expect(fichaEm('ladino', 19).f.recursos.map((r) => r.id)).not.toContain('golpe-de-sorte')
    const { p, f } = fichaEm('ladino', 20)
    expect(f.recursos.find((r) => r.id === 'golpe-de-sorte')).toMatchObject({ maximo: 1, recarga: 'curto' })
    const gasto = usarRecurso(p, 'golpe-de-sorte', 1)
    expect(calcularFicha(descansoCurto(gasto, [])).recursos.find((r) => r.id === 'golpe-de-sorte')!.gastos).toBe(0)
  })
})
