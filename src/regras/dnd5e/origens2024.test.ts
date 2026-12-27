import { afterEach, describe, expect, it } from 'vitest'
import { ANTECEDENTES, RACAS, obterAntecedente } from './dados'
import { criarPersonagem, type EscolhasDeCriacao } from './motor/criacao'
import { aumentoDoAntecedente, aumentosValidosDoAntecedente, calcularFicha } from './motor/ficha'
import { descarregarLivro, registrarLivro, type TalentoDeLivro } from './registroDeLivros'
import { TALENTO_POR_ID } from './dados/talentos'
import { MAGIAS } from './dados/magias'
import { magiasDeTalentos } from './motor/magias'
import { talentosDe } from './motor/talentos'
import { problemaNasEscolhasDoTalento, requisitoDoTalento } from './motor/progressao'
import type { Antecedente, Raca } from './tipos'

// Dados inventados: só testam o motor, nada do livro.
const especie: Raca = {
  id: 'especie-teste',
  nome: 'Espécie de Teste',
  pagina: 1,
  tamanho: 'Médio',
  deslocamento: 9,
  idiomas: ['Comum'],
  aumentos: {},
  pericias: [],
  armas: [],
  tracos: [{ id: 'esp-a', nome: 'Traço', resumo: 'Faz algo.', pagina: 1 }],
  subracas: [],
}
const origem: Antecedente = {
  id: 'origem-teste',
  nome: 'Origem de Teste',
  pagina: 1,
  atributos: ['for', 'con', 'sab'],
  talento: 'alerta',
  pericias: ['atletismo', 'intuicao'],
  ferramentas: [],
  idiomasExtras: 0,
  equipamento: [],
  moedasPo: 50,
  caracteristica: { id: 'origem-a', nome: 'Origem', resumo: 'Nada.', pagina: 1 },
}

const base: EscolhasDeCriacao = {
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'especie-teste',
  subracaId: null,
  classeId: 'guerreiro',
  antecedenteId: 'origem-teste',
  metodoAtributos: 'padrao',
  atributosBase: { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 },
  periciasEscolhidas: ['acrobacia', 'percepcao'],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
}

afterEach(() => descarregarLivro('phb24'))

describe('espécies e antecedentes vindos de livro', () => {
  it('entram nas listas com a fonte do livro e saem ao descarregar', () => {
    const r = registrarLivro('phb24', { especies: [especie], antecedentes: [origem] })
    expect(r).toMatchObject({ especies: 1, antecedentes: 1, ignorados: [] })
    expect(RACAS.find((x) => x.id === 'especie-teste')?.fonte).toBe('phb24')
    expect(obterAntecedente('origem-teste').fonte).toBe('phb24')
    descarregarLivro('phb24')
    expect(RACAS.some((x) => x.id === 'especie-teste')).toBe(false)
    expect(ANTECEDENTES.some((x) => x.id === 'origem-teste')).toBe(false)
  })

  it('recusa id repetido e dado incompleto, sem derrubar o resto', () => {
    const r = registrarLivro('phb24', {
      especies: [{ ...especie, id: 'anao' }, { ...especie, id: 'sem-nome', nome: '' }, especie],
      antecedentes: [{ ...origem, id: 'acolito' }, origem],
    })
    expect(r.especies).toBe(1)
    expect(r.antecedentes).toBe(1)
    expect(r.ignorados).toHaveLength(3)
  })
})

describe('atributos que vêm do antecedente', () => {
  const com = (aumentosDoAntecedente?: Record<string, number>) => {
    registrarLivro('phb24', { especies: [especie], antecedentes: [origem] })
    return { ...criarPersonagem(base, new Date('2026-01-01T00:00:00Z')), edicao: '2024' as const, aumentosDoAntecedente }
  }

  it('+2 e +1 em atributos diferentes da lista do antecedente', () => {
    const p = com({ for: 2, sab: 1 })
    expect(aumentoDoAntecedente(p)).toEqual({ for: 2, sab: 1 })
    const f = calcularFicha(p)
    expect(f.atributos.for.valor).toBe(17)
    expect(f.atributos.sab.valor).toBe(11)
  })

  it('+1 em três atributos', () => {
    expect(aumentoDoAntecedente(com({ for: 1, con: 1, sab: 1 }))).toEqual({ for: 1, con: 1, sab: 1 })
  })

  it('escolha inválida não vale: atributo fora da lista, soma errada ou ausente', () => {
    expect(aumentoDoAntecedente(com({ des: 2, sab: 1 }))).toEqual({})
    expect(aumentoDoAntecedente(com({ for: 2, con: 2 }))).toEqual({})
    expect(aumentoDoAntecedente(com({ for: 3 }))).toEqual({})
    expect(aumentoDoAntecedente(com(undefined))).toEqual({})
  })

  it('antecedente de 2014 (sem atributos) nunca soma nada', () => {
    const p = {
      ...criarPersonagem({ ...base, racaId: 'anao', subracaId: 'anao-colina', antecedenteId: 'criminoso' }),
      aumentosDoAntecedente: { for: 2, con: 1 },
    }
    expect(aumentoDoAntecedente(p)).toEqual({})
  })
})

describe('criação com antecedente de 2024', () => {
  const criar = (aumentosDoAntecedente?: Record<string, number>) => {
    registrarLivro('phb24', { especies: [especie], antecedentes: [origem] })
    return criarPersonagem({ ...base, edicao: '2024', aumentosDoAntecedente }, new Date('2026-01-01T00:00:00Z'))
  }

  it('guarda a escolha na ficha e já conta a Constituição nos PV do 1º nível', () => {
    const com = criar({ con: 2, for: 1 })
    expect(com.aumentosDoAntecedente).toEqual({ con: 2, for: 1 })
    // Guerreiro d10: 10 + mod(13 + 2 = 15) = 12; sem o aumento seria 10 + mod(13) = 11.
    expect(com.estado.pvAtual).toBe(12)
    expect(criar().estado.pvAtual).toBe(11)
  })

  it('ficha de 2014 com espécie de 2014 não guarda nem conta o aumento, mesmo com antecedente de 2024', () => {
    registrarLivro('phb24', { especies: [especie], antecedentes: [origem] })
    const p = criarPersonagem({ ...base, racaId: 'elfo', subracaId: 'alto-elfo', aumentosDoAntecedente: { con: 2, for: 1 } }, new Date('2026-01-01T00:00:00Z'))
    expect(p.aumentosDoAntecedente).toBeUndefined()
    expect(p.estado.pvAtual).toBe(11)
  })

  it('escolha inválida não é guardada nem conta', () => {
    const p = criar({ des: 2, con: 1 })
    expect(p.aumentosDoAntecedente).toBeUndefined()
    expect(p.estado.pvAtual).toBe(11)
  })

  it('o validador pode ser usado direto, sem ficha', () => {
    expect(aumentosValidosDoAntecedente(origem, { for: 2, con: 1 })).toEqual({ for: 2, con: 1 })
    expect(aumentosValidosDoAntecedente(origem, { for: 2 })).toEqual({})
    expect(aumentosValidosDoAntecedente(undefined, { for: 2, con: 1 })).toEqual({})
  })
})

describe('talento de Origem do antecedente', () => {
  const talentoDeOrigem = {
    id: 'origem-iniciado',
    nome: 'Iniciado Inventado',
    pagina: 1,
    resumo: 'Um truque e proficiência numa perícia.',
    categoria: 'origem',
    conjuracao: ['int', 'sab', 'car'],
    escolhas: [{ id: 'truque1', rotulo: 'Truque', tipo: 'magia', magia: { nivel: 0 } }],
    mecanicas: [{ pericias: ['escolha:pericia1'] }],
    magias: [{ id: 'escolha:truque1', uso: 'truque', atributo: 'conjuracao' }],
  } as unknown as TalentoDeLivro
  const preparar = () =>
    registrarLivro('phb24', {
      especies: [especie],
      antecedentes: [{ ...origem, talento: 'origem-iniciado' }],
      talentos: [{ ...talentoDeOrigem, escolhas: [...talentoDeOrigem.escolhas!, { id: 'pericia1', rotulo: 'Perícia', tipo: 'pericia' }] }],
    })

  it('entra na ficha, com as escolhas, como talento do antecedente', () => {
    preparar()
    const p = criarPersonagem(
      { ...base, talentoDoAntecedente: { conjuracao: 'sab', truque1: 'luz', pericia1: 'religiao' } },
      new Date('2026-01-01T00:00:00Z'),
    )
    expect(p.talentoDoAntecedente).toMatchObject({ conjuracao: 'sab', truque1: 'luz' })
    expect(talentosDe(p).map((t) => [t.talento.id, t.origem])).toEqual([['origem-iniciado', 'antecedente']])
    const f = calcularFicha(p)
    expect(f.habilidades.some((h) => h.origem === 'Talento (antecedente)' && h.nome === 'Iniciado Inventado')).toBe(true)
    expect(f.pericias.find((x) => x.id === 'religiao')?.grau).toBe(1)
  })

  it('o atributo de conjuração é uma escolha e a falta dela é apontada', () => {
    preparar()
    const t = TALENTO_POR_ID['origem-iniciado']!
    expect(t.escolhas?.map((e) => e.id)).toContain('conjuracao')
    expect(problemaNasEscolhasDoTalento({ id: 'origem-iniciado', escolhas: {} })).toMatch(/atributo de conjuração/i)
    expect(problemaNasEscolhasDoTalento({ id: 'origem-iniciado', escolhas: { conjuracao: 'sab', truque1: 'luz', pericia1: 'religiao' } })).toBeNull()
  })

  it('sem talento no antecedente, nada é guardado', () => {
    registrarLivro('phb24', { especies: [especie], antecedentes: [{ ...origem, talento: undefined }] })
    const p = criarPersonagem({ ...base, talentoDoAntecedente: { x: 'y' } })
    expect(p.talentoDoAntecedente).toBeUndefined()
  })
})

describe('dádiva épica e pré-requisito de armadura', () => {
  const epica = {
    id: 'dadiva-teste',
    nome: 'Dádiva Inventada',
    pagina: 1,
    resumo: 'Algo.',
    categoria: 'epica',
    aumento: ['for'],
  } as unknown as TalentoDeLivro
  const comArmadura = {
    id: 'mestre-teste',
    nome: 'Mestre Inventado',
    pagina: 1,
    resumo: 'Algo.',
    categoria: 'geral',
    requisito: { texto: 'Treinamento com Armadura Pesada', nivel: 4, armadura: 'pesada' },
  } as unknown as TalentoDeLivro
  const com = (nivel: number, forca: number) => {
    registrarLivro('phb24', { especies: [especie], antecedentes: [origem], talentos: [epica, comArmadura] })
    const p = criarPersonagem({ ...base, atributosBase: { ...base.atributosBase, for: forca } }, new Date('2026-01-01T00:00:00Z'))
    return { ...p, nivel, incrementos: [{ nivel, aumentos: {}, talento: { id: 'dadiva-teste', escolhas: {} } }] }
  }

  it('a dádiva épica passa do limite de 20 até 30', () => {
    expect(calcularFicha(com(19, 20)).atributos.for.valor).toBe(21)
    expect(calcularFicha(com(19, 29)).atributos.for.valor).toBe(30)
  })

  it('talento comum continua parando em 20', () => {
    registrarLivro('phb24', { especies: [especie], antecedentes: [origem], talentos: [{ ...epica, categoria: 'geral' } as TalentoDeLivro] })
    const p = criarPersonagem(
      { ...base, atributosBase: { ...base.atributosBase, for: 20 }, aumentosDoAntecedente: undefined },
      new Date('2026-01-01T00:00:00Z'),
    )
    const f = calcularFicha({ ...p, nivel: 4, incrementos: [{ nivel: 4, aumentos: {}, talento: { id: 'dadiva-teste', escolhas: {} } }] })
    expect(f.atributos.for.valor).toBe(20)
  })

  it('o pré-requisito de armadura vale quando o personagem não tem o treinamento', () => {
    registrarLivro('phb24', { especies: [especie], antecedentes: [origem], talentos: [epica, comArmadura] })
    const p = criarPersonagem(base, new Date('2026-01-01T00:00:00Z'))
    expect(requisitoDoTalento({ ...p, nivel: 4 }, TALENTO_POR_ID['mestre-teste']!)).toBeNull() // guerreiro tem armadura pesada
    expect(requisitoDoTalento({ ...p, classeId: 'mago', nivel: 4 }, TALENTO_POR_ID['mestre-teste']!)).toMatch(/treinamento com armadura pesada/i)
  })
})

describe('usos limitados da espécie', () => {
  it('viram recursos da ficha, com máximo pela proficiência e pelo nível', () => {
    registrarLivro('phb24', {
      antecedentes: [origem],
      especies: [
        {
          ...especie,
          recursos: [
            { id: 'esp-sopro', nome: 'Sopro', maximo: 'proficiencia', recarga: 'longo', detalhe: 'Teste', pagina: 1 },
            { id: 'esp-voo', nome: 'Voo', maximo: 1, recarga: 'longo', detalhe: 'Teste', pagina: 1, apartirDe: 5 },
            { id: 'esp-ruim', nome: 'Ruim', maximo: 'muito' as never, recarga: 'longo', detalhe: '', pagina: 1 },
          ],
        },
      ],
    })
    const p = criarPersonagem({ ...base, edicao: '2024' })
    const f1 = calcularFicha(p)
    expect(f1.recursos.filter((r) => r.id.startsWith('esp-')).map((r) => [r.id, r.maximo])).toEqual([['esp-sopro', 2]])
    const f5 = calcularFicha({ ...p, nivel: 5 })
    expect(f5.recursos.filter((r) => r.id.startsWith('esp-')).map((r) => [r.id, r.maximo])).toEqual([
      ['esp-sopro', 3],
      ['esp-voo', 1],
    ])
  })
})

describe('magias de espécie', () => {
  it('usam o atributo escolhido, só valem a partir do nível indicado e entram na lista de magias', () => {
    const [truque, diaria] = [MAGIAS.find((m) => m.nivel === 0)!.id, MAGIAS.find((m) => m.nivel === 1)!.id]
    registrarLivro('phb24', {
      antecedentes: [origem],
      especies: [
        {
          ...especie,
          conjuracao: ['int', 'sab', 'car'],
          magias: [
            { id: truque, uso: 'truque', atributo: 'conjuracao' },
            { id: diaria, uso: 'diaria', atributo: 'conjuracao', apartirDe: 3, recursoId: 'esp-m3' },
            { id: 'magia-que-nao-existe', uso: 'truque', atributo: 'conjuracao' },
            { id: truque, uso: 'voo' as never, atributo: 'conjuracao' },
          ],
          recursos: [{ id: 'esp-m3', nome: 'M3', maximo: 1, recarga: 'longo', detalhe: 'x', pagina: 1, apartirDe: 3 }],
        },
      ],
    })
    const sem = criarPersonagem({ ...base, edicao: '2024' })
    expect(magiasDeTalentos(sem).map((x) => [x.magia.id, x.uso, x.atributo])).toEqual([[truque, 'truque', null]])
    const p = criarPersonagem({ ...base, edicao: '2024', escolhasRaciais: { aumentos: [], pericias: [], ferramenta: '', ancestral: '', conjuracao: 'sab' } })
    expect(magiasDeTalentos(p).map((x) => [x.magia.id, x.atributo, x.talento])).toEqual([[truque, 'sab', 'Espécie de Teste']])
    expect(calcularFicha(p).magiasDeTalento).toBe(1)
    const n3 = { ...p, nivel: 3 }
    expect(magiasDeTalentos(n3).map((x) => [x.magia.id, x.uso, x.recursoId])).toEqual([
      [truque, 'truque', undefined],
      [diaria, 'diaria', 'esp-m3'],
    ])
    expect(calcularFicha(n3).magiasDeTalento).toBe(2)
  })
})
