import { afterEach, describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from './motor/criacao'
import { calcularFicha } from './motor/ficha'
import { alternarPoder, descansoCurto, descansoLongo, trocarEscolha } from './motor/progressao'
import { dicasDoAtaque, efeitoServeAoAtaque } from './motor/habilidadesDeCombate'
import { descarregarLivro, registrarLivro, type SubclasseDeLivro } from './registroDeLivros'
import { problemaNaMecanica } from './mecanicas'
import { TALENTO_POR_ID } from './dados/talentos'
import { RACAS } from './dados'
import type { Personagem, Raca } from './tipos'

// Dados inventados: o conteúdo de verdade dos livros fica só na nuvem.
const base = (classeId: string): EscolhasDeCriacao => ({
  nome: 'T', conceito: '', jogador: '', racaId: 'humano', subracaId: null, classeId, antecedenteId: 'soldado',
  metodoAtributos: 'manual', atributosBase: { for: 14, des: 14, con: 14, int: 16, sab: 12, car: 10 },
  periciasEscolhidas: [], especializacoes: [], ferramentasEscolhidas: [], idiomasEscolhidos: [], equipamento: {},
})
const em = (classeId: string, nivel: number, subclasseId: string | null, escolhas: Record<string, string> = {}): Personagem => ({
  ...criarPersonagem(base(classeId)), nivel, subclasseId, escolhasDeClasse: escolhas,
})

const subclasse: SubclasseDeLivro = {
  classe: 'guerreiro', id: 'xge-caminho-de-poderes', nome: 'Caminho de Poderes', pagina: 1, resumo: 'x', ferramentas: [],
  habilidades: [{ id: 'xge-caminho-de-poderes-a', nome: 'A', nivel: 3, pagina: 1, resumo: 'x' }],
  escolhas: [
    {
      id: 'terrenoInventado', nivel: 3, pagina: 1, rotulo: 'Terreno', troca: 'longo',
      opcoes: [
        { id: 'gelo', nome: 'Gelo', resumo: 'x', mecanicas: [{ nivel: 3, resistenciasDano: ['frio'] }] },
        { id: 'brasa', nome: 'Brasa', resumo: 'x', mecanicas: [{ nivel: 3, resistenciasDano: ['fogo'] }, { nivel: 3, visaoNoEscuro: { metros: 18, soma: 18 } }] },
      ],
    } as unknown as NonNullable<SubclasseDeLivro['escolhas']>[number],
    { id: 'fixaInventada', nivel: 3, pagina: 1, rotulo: 'Fixa', opcoes: [{ id: 'a', nome: 'A', resumo: 'x' }] },
  ],
  mecanicas: [
    { nivel: 3, ativavel: { id: 'asas-inventadas', nome: 'Asas inventadas', resumo: 'Voo de 18 m.' }, movimento: { tipo: 'voo', metros: 18 }, resistenciasDano: ['trovao'] },
    { nivel: 5, ativavel: { id: 'forma-inventada', nome: 'Forma inventada', resumo: 'Dá pele dura.' }, ca: { bonus: 2, nome: 'Pele dura' } },
    { nivel: 3, quando: 'furia', resistenciasDano: ['veneno'] },
    { nivel: 3, quando: 'furia-sem-armadura', movimento: { tipo: 'voo' } },
  ],
}

afterEach(() => {
  descarregarLivro('xge')
  descarregarLivro('tce')
  descarregarLivro('phb24')
})

describe('poderes que se ligam e desligam', () => {
  it('lista os poderes do nível, desligados, sem mudar nada na ficha', () => {
    registrarLivro('xge', { subclasses: [subclasse] })
    const f = calcularFicha(em('guerreiro', 3, 'xge-caminho-de-poderes', { terrenoInventado: 'gelo' }))
    expect(f.poderes).toEqual([{ id: 'asas-inventadas', nome: 'Asas inventadas', resumo: 'Voo de 18 m.', ativo: false }])
    expect(f.movimentos).toEqual([])
    expect(f.resistenciasDano).not.toContain('trovao')
  })

  it('ligado, vale o que o poder muda; o poder do nível 5 só aparece no nível 5', () => {
    registrarLivro('xge', { subclasses: [subclasse] })
    let p = em('guerreiro', 5, 'xge-caminho-de-poderes', { terrenoInventado: 'gelo' })
    expect(calcularFicha(p).poderes.map((x) => x.id)).toEqual(['asas-inventadas', 'forma-inventada'])
    const semForma = calcularFicha(p).ca.valor
    p = alternarPoder(alternarPoder(p, 'asas-inventadas'), 'forma-inventada')
    const f = calcularFicha(p)
    expect(f.poderes.every((x) => x.ativo)).toBe(true)
    expect(f.movimentos).toContainEqual({ tipo: 'voo', metros: 18 })
    expect(f.resistenciasDano).toContain('trovao')
    expect(f.ca.valor).toBe(semForma + 2)
    expect(calcularFicha(alternarPoder(p, 'asas-inventadas')).movimentos).toEqual([])
  })

  it('descansar desliga os poderes', () => {
    registrarLivro('xge', { subclasses: [subclasse] })
    const ligado = alternarPoder(em('guerreiro', 3, 'xge-caminho-de-poderes', { terrenoInventado: 'gelo' }), 'asas-inventadas')
    expect(descansoCurto(ligado, []).estado.poderes).toEqual([])
    expect(descansoLongo(ligado).estado.poderes).toEqual([])
  })

  it('"quando: furia" só vale com a Fúria ligada; "furia-sem-armadura", também sem armadura', () => {
    registrarLivro('xge', { subclasses: [{ ...subclasse, classe: 'barbaro' }] })
    const p = em('barbaro', 3, 'xge-caminho-de-poderes', { terrenoInventado: 'gelo' })
    expect(calcularFicha(p).resistenciasDano).not.toContain('veneno')
    const furia = { ...p, estado: { ...p.estado, furia: true } }
    const f = calcularFicha(furia)
    expect(f.resistenciasDano).toContain('veneno')
    const vestido = {
      ...furia,
      inventario: [...furia.inventario, { uid: 'm', itemId: 'cotaDeMalha', nome: 'Cota', quantidade: 1, peso: 1, equipado: true }],
    } as Personagem
    expect(calcularFicha(vestido).movimentos).not.toContainEqual(expect.objectContaining({ tipo: 'voo' }))
    const nu = { ...furia, inventario: furia.inventario.map((i) => ({ ...i, equipado: false })) }
    expect(calcularFicha(nu).movimentos).toContainEqual({ tipo: 'voo', metros: calcularFicha(nu).deslocamento })
  })

  it('recusa poder que usa o id da Fúria e poder junto com ataques por ação', () => {
    expect(problemaNaMecanica({ ativavel: { id: 'furia', nome: 'x', resumo: 'x' } })).toBe('poder inválido')
    expect(problemaNaMecanica({ ativavel: { id: 'a', nome: 'x', resumo: 'x' }, ataquesPorAcao: 3 })).toMatch(/poder com/)
    expect(problemaNaMecanica({ quando: 'furia', margemCritico: 19 })).toMatch(/poder com/)
    expect(problemaNaMecanica({ quando: 'sempre' as never })).toBe('condição de uso inválida')
    expect(problemaNaMecanica({ ativavel: { id: 'a', nome: 'x', resumo: 'x' }, movimento: { tipo: 'voo' } })).toBeNull()
  })
})

describe('escolhas que se trocam no descanso', () => {
  it('a ficha lista só as escolhas com troca e a troca muda as contas', () => {
    registrarLivro('xge', { subclasses: [subclasse] })
    const p = em('guerreiro', 3, 'xge-caminho-de-poderes', { terrenoInventado: 'gelo', fixaInventada: 'a' })
    const f = calcularFicha(p)
    expect(f.trocas).toHaveLength(1)
    expect(f.trocas[0]).toMatchObject({ id: 'terrenoInventado', quando: 'longo', valor: 'gelo' })
    expect(f.trocas[0]!.opcoes.map((o) => o.id)).toEqual(['gelo', 'brasa'])
    expect(f.resistenciasDano).toContain('frio')
    const depois = calcularFicha(trocarEscolha(p, 'terrenoInventado', 'brasa'))
    expect(depois.resistenciasDano).toContain('fogo')
    expect(depois.resistenciasDano).not.toContain('frio')
  })

  it('a visão no escuro de uma opção só vale com a opção escolhida', () => {
    registrarLivro('xge', { subclasses: [subclasse] })
    const gelo = calcularFicha(em('guerreiro', 3, 'xge-caminho-de-poderes', { terrenoInventado: 'gelo' }))
    const brasa = calcularFicha(em('guerreiro', 3, 'xge-caminho-de-poderes', { terrenoInventado: 'brasa' }))
    expect(gelo.visaoNoEscuro).toBeNull()
    expect(brasa.visaoNoEscuro).toBe(18)
  })
})

describe('talentos decididos na hora', () => {
  const talento = {
    id: 'tce-talento-de-ataque', nome: 'Talento de Ataque', pagina: 1, resumo: 'x',
    mecanicas: [
      { danoExtra: { nome: 'Golpe Inventado', expressao: '10', detalhe: 'Troca precisão por dano.', ataque: -5, armas: 'pesada' as const, proficiente: true } },
      { danoExtra: { nome: 'Bônus de proficiência', expressao: '{prof}', detalhe: 'Em arma pesada.', armas: 'pesada' as const } },
      { aoAtacar: { nome: 'Perfurar', detalhe: 'Uma vez por turno: jogue de novo um dado de dano.', tipos: ['perfurante'] } },
      { ativavel: { id: 'postura-inventada', nome: 'Postura', resumo: 'Dura até descansar.' }, movimento: { tipo: 'natacao' as const } },
    ],
  }

  it('o dano extra do talento chega na ficha com redutor e filtro de arma, e a conta usa a proficiência', () => {
    registrarLivro('tce', { talentos: [talento] })
    expect(TALENTO_POR_ID['tce-talento-de-ataque']).toBeDefined()
    const p = em('guerreiro', 4, null)
    p.incrementos = [{ nivel: 4, aumentos: {}, talento: { id: 'tce-talento-de-ataque', escolhas: {} } }]
    const f = calcularFicha(p)
    expect(f.danosExtras).toContainEqual(expect.objectContaining({ nome: 'Golpe Inventado', expressao: '10', ataque: -5, armas: 'pesada', proficiente: true }))
    expect(f.danosExtras).toContainEqual(expect.objectContaining({ nome: 'Bônus de proficiência', expressao: '2' }))
    expect(f.dicasDeAtaque).toEqual([{ nome: 'Perfurar', detalhe: 'Uma vez por turno: jogue de novo um dado de dano.', tipos: ['perfurante'] }])
    expect(f.poderes.map((x) => x.id)).toEqual(['postura-inventada'])
    expect(f.movimentos).toEqual([])
    expect(calcularFicha(alternarPoder(p, 'postura-inventada')).movimentos).toContainEqual({ tipo: 'natacao', metros: f.deslocamento })
  })

  it('o filtro olha a arma pesada, o alcance, a proficiência e o tipo de dano sem acento', () => {
    const espada = { propriedades: ['pesada', 'duas mãos'], tipoDano: 'cortante', aDistancia: false, proficiente: true }
    const arco = { propriedades: [], tipoDano: 'perfurante', aDistancia: true, proficiente: true }
    const maca = { propriedades: [], tipoDano: 'concussão', aDistancia: false, proficiente: false }
    expect(efeitoServeAoAtaque(espada, { armas: 'pesada' })).toBe(true)
    expect(efeitoServeAoAtaque(arco, { armas: 'pesada' })).toBe(false)
    expect(efeitoServeAoAtaque(arco, { armas: 'distancia' })).toBe(true)
    expect(efeitoServeAoAtaque(espada, { armas: 'corpo' })).toBe(true)
    expect(efeitoServeAoAtaque(arco, { armas: 'corpo' })).toBe(false)
    expect(efeitoServeAoAtaque(maca, { proficiente: true })).toBe(false)
    expect(efeitoServeAoAtaque(maca, { tipos: ['Concussao'] })).toBe(true)
    expect(efeitoServeAoAtaque(espada, { tipos: ['perfurante'] })).toBe(false)
    const dicas = [{ nome: 'P', detalhe: 'd', tipos: ['perfurante'] }, { nome: 'T', detalhe: 'd', tipos: ['cortante'] }, { nome: 'Todas', detalhe: 'd' }]
    expect(dicasDoAtaque({ ...espada, uid: '1', nome: 'e', bonusAtaque: 0, dano: '1d8', danoVersatil: null, proficiente: true, atributo: 'for', alcance: '', furtivo: false }, dicas).map((d) => d.nome)).toEqual(['T', 'Todas'])
  })

  it('recusa dano extra com arma desconhecida e lembrete mal formado', () => {
    expect(problemaNaMecanica({ danoExtra: { nome: 'x', expressao: '1', detalhe: 'x', armas: 'tudo' as never } })).toBe('dano extra inválido')
    expect(problemaNaMecanica({ aoAtacar: { nome: 'x', detalhe: 1 as never } })).toBe('lembrete de ataque inválido')
    expect(problemaNaMecanica({ aoAtacar: { nome: 'x', detalhe: 'y', tipos: ['perfurante'] } })).toBeNull()
  })
})

describe('poderes da espécie', () => {
  const humano = RACAS.find((r) => r.id === 'humano')!
  const especie: Raca = {
    ...humano,
    id: 'especie-de-poderes',
    nome: 'Espécie de Poderes',
    subracas: [],
    poderes: [
      { id: 'asas-da-especie', nome: 'Asas', resumo: 'Voo igual ao deslocamento.', apartirDe: 3, movimentos: [{ tipo: 'voo' }], resistenciasDano: ['radiante'], deslocamento: 3, danoExtra: { nome: 'Brilho', expressao: '{prof}', detalhe: 'Uma vez por turno.' } },
    ],
  }

  it('só aparece a partir do nível e, ligado, dá voo, resistência e dano extra', () => {
    registrarLivro('phb24', { especies: [especie] })
    const sem = calcularFicha({ ...em('guerreiro', 2, null), racaId: 'especie-de-poderes' })
    expect(sem.poderes).toEqual([])
    const p = { ...em('guerreiro', 3, null), racaId: 'especie-de-poderes' }
    const desligado = calcularFicha(p)
    expect(desligado.poderes).toEqual([{ id: 'asas-da-especie', nome: 'Asas', resumo: 'Voo igual ao deslocamento.', ativo: false }])
    expect(desligado.movimentos).toEqual([])
    const ligado = calcularFicha(alternarPoder(p, 'asas-da-especie'))
    expect(ligado.movimentos).toContainEqual({ tipo: 'voo', metros: ligado.deslocamento })
    expect(ligado.resistenciasDano).toContain('radiante')
    expect(ligado.danosExtras).toContainEqual(expect.objectContaining({ nome: 'Brilho', expressao: '2' }))
  })

  it('ignora poder malformado da nuvem sem derrubar a espécie', () => {
    registrarLivro('phb24', { especies: [{ ...especie, poderes: [{ id: 'furia', nome: 'x', resumo: 'x' }, { id: 'ok', nome: 'Ok', resumo: 'x' }, { nome: 'sem id' } as never] }] })
    const f = calcularFicha({ ...em('guerreiro', 3, null), racaId: 'especie-de-poderes' })
    expect(f.poderes.map((x) => x.id)).toEqual(['ok'])
  })
})

describe('Linhagem Dracônica (SRD)', () => {
  it('Asas de Dragão e a resistência da afinidade só valem ligadas', () => {
    const p = em('feiticeiro', 14, 'draconica', { ancestralDraconico: 'vermelho' })
    const f = calcularFicha(p)
    expect(f.poderes.map((x) => x.id)).toEqual(['afinidade-elemental', 'asas-de-dragao'])
    expect(f.movimentos).toEqual([])
    const ligado = calcularFicha(alternarPoder(alternarPoder(p, 'asas-de-dragao'), 'afinidade-elemental'))
    expect(ligado.movimentos).toContainEqual({ tipo: 'voo', metros: ligado.deslocamento })
    expect(ligado.resistenciasDano.length).toBe(1)
  })
})

describe('Fúria', () => {
  const tres = ['contundente', 'cortante', 'perfurante']

  it('ligada, dá resistência a contundente, cortante e perfurante; desligada ou de armadura pesada, não', () => {
    const p = em('barbaro', 1, null)
    for (const r of tres) expect(calcularFicha(p).resistenciasDano).not.toContain(r)
    const furia = { ...p, estado: { ...p.estado, furia: true } }
    expect(calcularFicha(furia).resistenciasDano).toEqual(expect.arrayContaining(tres))
    const pesada = { ...furia, inventario: [...furia.inventario, { uid: 'm', itemId: 'cotaDeMalha', nome: 'Cota', quantidade: 1, peso: 1, equipado: true, notas: '' }] }
    for (const r of tres) expect(calcularFicha(pesada).resistenciasDano).not.toContain(r)
  })

  it('não repete o tipo que uma opção da Fúria também dá', () => {
    registrarLivro('xge', {
      subclasses: [{ ...subclasse, classe: 'barbaro', id: 'xge-furia-de-teste', escolhas: [], mecanicas: [{ nivel: 3, quando: 'furia', resistenciasDano: ['cortante', 'ígneo'] }] }],
    })
    const p = em('barbaro', 3, 'xge-furia-de-teste')
    const lista = calcularFicha({ ...p, estado: { ...p.estado, furia: true } }).resistenciasDano
    expect(lista.filter((x) => x === 'cortante')).toHaveLength(1)
    expect(lista).toContain('ígneo')
  })
})

describe('poderes do mesmo grupo', () => {
  const especie: Raca = {
    ...RACAS[0]!,
    id: 'especie-de-formas',
    nome: 'Espécie de Formas',
    subracas: [],
    poderes: [
      { id: 'forma-a', nome: 'A', resumo: 'x', grupo: 'formas', movimentos: [{ tipo: 'voo' }] },
      { id: 'forma-b', nome: 'B', resumo: 'x', grupo: 'formas', resistenciasDano: ['radiante'] },
      { id: 'solto', nome: 'C', resumo: 'x' },
    ],
  }
  const ficha = () => ({ ...em('guerreiro', 3, null), racaId: 'especie-de-formas' })

  it('ligar um desliga o outro do grupo, e não mexe em quem está fora dele', () => {
    registrarLivro('phb24', { especies: [especie] })
    let p = alternarPoder(alternarPoder(ficha(), 'solto'), 'forma-a')
    p = alternarPoder(p, 'forma-b')
    expect(p.estado.poderes).toEqual(['solto', 'forma-b'])
    const f = calcularFicha(p)
    expect(f.movimentos).toEqual([])
    expect(f.resistenciasDano).toContain('radiante')
    expect(alternarPoder(p, 'forma-b').estado.poderes).toEqual(['solto'])
  })

  it('o grupo também vale para poder de subclasse', () => {
    registrarLivro('xge', {
      subclasses: [{ ...subclasse, escolhas: [], mecanicas: [
        { nivel: 3, ativavel: { id: 'um', nome: 'Um', resumo: 'x', grupo: 'g' } },
        { nivel: 3, ativavel: { id: 'dois', nome: 'Dois', resumo: 'x', grupo: 'g' } },
      ] }],
    })
    const p = alternarPoder(alternarPoder(em('guerreiro', 3, 'xge-caminho-de-poderes'), 'um'), 'dois')
    expect(p.estado.poderes).toEqual(['dois'])
  })

  it('ficha que já tinha dois ligados fica só com o último', () => {
    registrarLivro('phb24', { especies: [especie] })
    const p = ficha()
    const f = calcularFicha({ ...p, estado: { ...p.estado, poderes: ['forma-a', 'forma-b'] } })
    expect(f.poderes.filter((x) => x.ativo).map((x) => x.id)).toEqual(['forma-b'])
    expect(f.movimentos).toEqual([])
  })
})
