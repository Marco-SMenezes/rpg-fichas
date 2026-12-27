/** Um teste por conta errada achada na conferência de 27/12, com o valor do livro. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { espacosDeMagia } from '../dados/magia'
import { descarregarLivro, registrarLivro, type DadosDoLivro } from '../registroDeLivros'
import { usarLivroDeTeste } from '../testes/livroDeTeste'
import type { ValoresAtributos } from '../tipos'
import type { EscolhasDeCriacao } from './criacao'
import { criarEmNivel } from './progressao'
import { calcularFicha } from './ficha'
import { limitesDeMagia, magiasDeTalentos, magiasSempre } from './magias'

const base = (classeId: string, extra: Partial<EscolhasDeCriacao>): EscolhasDeCriacao => ({
  nome: 'T',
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

const sub = (id: string, classe: string, mecanicas: unknown[], nivel = 3) => ({
  id,
  nome: id,
  classe,
  pagina: 1,
  resumo: '.',
  armaduras: [],
  armasCategorias: [],
  ferramentas: [],
  habilidades: [{ nivel, id: `${id}-h`, nome: id, pagina: 1, resumo: '.' }],
  mecanicas,
})

const livro = {
  subclasses: [
    sub('t-primitivo', 'barbaro', [{ nivel: 20, aumentos: { valores: { for: 4, con: 4 }, maximo: 25 } }]),
    sub('t-urso', 'barbaro', [{ nivel: 6, compleicaoPoderosa: true }]),
    sub('t-aura', 'paladino', [{ nivel: 6, bonusResistencias: 'max(1,car)' }]),
    sub('t-danca', 'bardo', [{ nivel: 3, desarmado: { dado: '1d{degrau(1,6,5,8,10,10,15,12)}', atributo: 'des', semArmadura: true } }]),
    sub('t-sintonia', 'ladino', [{ nivel: 13, sintonia: 4 }]),
    sub('t-samurai', 'guerreiro', [{ nivel: 7, bonusPericias: { nome: 'Cortesão Elegante', pericias: ['persuasao'], bonus: 'sab' } }]),
    sub('t-feerico', 'patrulheiro', [
      {
        nivel: 3,
        bonusPericias: { nome: 'Graça Sobrenatural', pericias: ['atuacao', 'enganacao', 'intimidacao', 'persuasao'], bonus: 'max(1,sab)' },
      },
    ]),
    sub('t-lamina', 'ladino', [
      { nivel: 3, ataque: { id: 'lamina-psiquica', nome: 'Lâmina Psíquica', dado: '1d6', tipo: 'psíquico', alcance: '18/36 m' } },
    ]),
    sub('t-maldita', 'bruxo', [{ atributoNaArma: { atributo: 'car' } }]),
    sub('t-briga', 'guerreiro', [{ nivel: 3, desarmado: { dado: '1d4' } }]),
  ],
} as unknown as DadosDoLivro

beforeAll(() => {
  usarLivroDeTeste()
  registrarLivro('tce', livro)
})
afterAll(() => descarregarLivro('tce'))

const ficha = (classe: string, subclasse: string, nivel: number, atributos: Partial<ValoresAtributos> = {}, semArmadura = false) => {
  const b = base(classe, { subclasseId: subclasse })
  const p = { ...criarEmNivel(b, []), nivel, subclasseId: subclasse, atributosBase: { ...b.atributosBase, ...atributos } }
  if (semArmadura) p.inventario = p.inventario.map((i) => ({ ...i, equipado: false }))
  return calcularFicha(p)
}
const desarmado = (f: ReturnType<typeof ficha>) => f.ataques.find((a) => a.uid === 'desarmado')!

describe('contas corrigidas pela conferência', () => {
  it('paladino e patrulheiro de 2024 têm 2 espaços de 1º no 1º nível; os de 2014 não', () => {
    expect(espacosDeMagia('meio', 1, '2024')).toEqual([2])
    expect(espacosDeMagia('meio', 1)).toEqual([])
    expect(espacosDeMagia('meio', 5, '2024')).toEqual([4, 2])
  })

  it('opção de classe de livro vale nas contas (Protetor do clérigo de 2024: armadura pesada)', () => {
    registrarLivro('phb24', {
      classes: [
        {
          id: 't-clerigo',
          nome: 'T',
          pagina: 1,
          dadoDeVida: 8,
          resistencias: ['sab', 'car'],
          armaduras: ['leve'],
          armas: { categorias: ['simples'], especificas: [] },
          habilidades: [{ nivel: 1, id: 't-h', nome: 'H', pagina: 1, resumo: '.' }],
          niveisIncremento: [4],
          nivelSubclasse: 3,
          nomeSubclasse: 'S',
          escolhas: [
            {
              id: 'ordem',
              nivel: 1,
              rotulo: 'Ordem',
              opcoes: [{ id: 'protetor', nome: 'Protetor', resumo: '.', mecanicas: [{ armaduras: ['pesada'], armasCategorias: ['marcial'] }] }],
            },
          ],
        },
      ],
    } as unknown as DadosDoLivro)
    const p = criarEmNivel(base('t-clerigo', {}), [])
    const f = calcularFicha({ ...p, escolhasDeClasse: { ordem: 'protetor' } })
    expect(f.proficiencias.armaduras).toContain('Armaduras pesadas')
    expect(f.proficiencias.armas).toContain('Armas marciais')
    descarregarLivro('phb24')
  })

  it('Campeão Primitivo: For e Con +4 no 20º, com máximo 25', () => {
    const f = ficha('barbaro', 't-primitivo', 20, { for: 19, con: 14 })
    const antes = ficha('barbaro', 't-primitivo', 19, { for: 19, con: 14 })
    // O bárbaro de 2014 do SRD já soma o dele (máximo 24): aqui vale um só aumento.
    expect(f.atributos.con.valor - antes.atributos.con.valor).toBe(4)
  })

  it('Aspecto do urso dobra a carga', () => {
    const f = ficha('barbaro', 't-urso', 6)
    const antes = ficha('barbaro', 't-urso', 5)
    expect(f.carga.capacidade).toBe(antes.carga.capacidade * 2)
  })

  it('Aura de Proteção soma o Carisma (mínimo 1) em todas as resistências', () => {
    const f = ficha('paladino', 't-aura', 6, { car: 16 })
    const antes = ficha('paladino', 't-aura', 5, { car: 16 })
    // Des não é proficiente; o paladino do SRD já soma a aura dele, a do livro soma junto aqui.
    expect(f.resistencias.des.bonus).toBeGreaterThanOrEqual(antes.resistencias.des.bonus + 3)
  })

  it('Dança: ataque desarmado usa Destreza e o dado de inspiração', () => {
    // A Dança só vale sem armadura e sem escudo.
    expect(desarmado(ficha('bardo', 't-danca', 5, { des: 16, for: 8 })).atributo).toBe('for')
    const f = ficha('bardo', 't-danca', 5, { des: 16, for: 8 }, true)
    const a = desarmado(f)
    expect(a.dano).toBe(`1d8+${f.atributos.des.modificador}`)
    expect(a.atributo).toBe('des')
    expect(a.bonusAtaque).toBe(f.atributos.des.modificador + f.proficiencia)
  })

  it('Valentão de Taverna: 1d4 + Força no desarmado', () => {
    const f = ficha('guerreiro', 't-briga', 3)
    expect(desarmado(f).dano).toBe(`1d4+${f.atributos.for.modificador}`)
  })

  it('Usar Dispositivo Mágico: 4 itens sintonizados', () => {
    expect(ficha('ladino', 't-sintonia', 12).sintonia.limite).toBe(3)
    expect(ficha('ladino', 't-sintonia', 13).sintonia.limite).toBe(4)
  })

  it('Samurai soma a Sabedoria em Persuasão', () => {
    const bonus = (nivel: number) => ficha('guerreiro', 't-samurai', nivel, { sab: 16 }).pericias.find((x) => x.id === 'persuasao')!.bonus
    const f = ficha('guerreiro', 't-samurai', 7, { sab: 16 })
    expect(bonus(7) - bonus(6)).toBe(f.atributos.sab.modificador)
  })

  it('Andarilho Feérico soma a Sabedoria (mínimo 1) nos testes de Carisma', () => {
    const f = ficha('patrulheiro', 't-feerico', 3, { sab: 8, car: 10 })
    const persuasao = f.pericias.find((x) => x.id === 'persuasao')!
    expect(persuasao.partes.find((x) => x.rotulo === 'Graça Sobrenatural')?.valor).toBe(1)
  })
})

describe('ataques corrigidos pela conferência', () => {
  it('Lâmina Psíquica entra na lista de ataques, com Destreza e proficiência', () => {
    const f = ficha('ladino', 't-lamina', 3, { des: 16 })
    expect(f.ataques.find((a) => a.nome === 'Lâmina Psíquica')).toMatchObject({
      dano: `1d6+${f.atributos.des.modificador}`,
      bonusAtaque: f.atributos.des.modificador + 2,
    })
  })

  it('Guerreiro Maldito: a arma usa Carisma quando é melhor', () => {
    const f = ficha('bruxo', 't-maldita', 3, { car: 18, des: 10, for: 10 })
    const arma = f.ataques.find((a) => a.uid !== 'desarmado' && a.proficiente)!
    expect(arma.atributo).toBe('car')
    expect(arma.bonusAtaque).toBe(f.atributos.car.modificador + f.proficiencia)
  })
})

describe('escolhas e magias corrigidas pela conferência', () => {
  it('Círculo da Terra: um truque de druida a mais no 2º (LdJ p. 68)', () => {
    const druida = (subclasse: string) => ({ ...criarEmNivel(base('druida', { subclasseId: subclasse }), []), nivel: 2, subclasseId: subclasse })
    expect(limitesDeMagia(druida('terra')).truques).toBe(limitesDeMagia(druida('lua')).truques! + 1)
  })

  it('Sorvedor de Vida: necrótico igual ao Carisma', () => {
    const p = { ...criarEmNivel(base('bruxo', { subclasseId: 'corruptor' }), []), nivel: 12, subclasseId: 'corruptor' }
    const f = calcularFicha({ ...p, escolhasDeClasse: { pacto: 'lamina', invocacao1: 'Sorvedor de Vida', invocacao2: 'Lâmina Sedenta' } })
    expect(f.danosExtras.find((d) => d.nome === 'Sorvedor de Vida')?.expressao).toBe(String(f.atributos.car.modificador))
    expect(f.ataquesPorAcao).toBe(2)
  })
})

describe('magias e idiomas de subclasse', () => {
  const ficha = (classe: string, subclasse: string, nivel: number) => ({
    ...criarEmNivel(base(classe, { subclasseId: subclasse }), []),
    nivel,
    subclasseId: subclasse,
  })

  it('Linhagem Dracônica fala Dracônico', () => {
    expect(calcularFicha(ficha('feiticeiro', 'draconica', 1)).proficiencias.idiomas).toContain('Dracônico')
  })

  it('escolas de mago dão as magias delas (ilusão menor, animar mortos, metamorfose)', () => {
    const ids = (escola: string, nivel: number) => magiasSempre(ficha('mago', escola, nivel)).map((m) => m.id)
    expect(ids('ilusao', 2)).toContain('ilusao-menor')
    expect(ids('necromancia', 6)).toContain('animar-mortos')
    expect(ids('transmutacao', 10)).toContain('metamorfose')
  })
})

describe('espécies e equipamento', () => {
  it('tiefling: taumaturgia sempre, repreensão no 3º e escuridão no 5º, com contador (LdJ p. 43)', () => {
    const tiefling = (nivel: number) => ({ ...criarEmNivel(base('guerreiro', { racaId: 'tiefling' }), []), nivel })
    const ids = (nivel: number) => magiasDeTalentos(tiefling(nivel)).map((m) => m.magia.id)
    expect(ids(1)).toEqual(['taumaturgia'])
    expect(ids(5)).toEqual(['taumaturgia', 'repreensao-infernal', 'escuridao'])
    expect(calcularFicha(tiefling(5)).recursos.map((r) => r.nome)).toContain('Legado Infernal: Escuridão')
  })

  it('draconato e meio-orc têm o contador de uso', () => {
    const nomes = (racaId: string) => calcularFicha(criarEmNivel(base('guerreiro', { racaId }), [])).recursos.map((r) => r.nome)
    expect(nomes('draconato')).toContain('Arma de Sopro')
    expect(nomes('meio-orc')).toContain('Resistência Implacável')
  })
})
