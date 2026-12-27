import { afterEach, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from '../registroDeLivros'
import type { FormaSelvagemAtiva, Personagem } from '../tipos'
import { criarPersonagem } from './criacao'
import { calcularFicha } from './ficha'
import {
  alternarFormaConhecida,
  caNaForma,
  assumirForma,
  curaNaForma,
  danoNaForma,
  motivoDaFeraNaoServir,
  ndMaximoDaForma,
  sairDaForma,
  usosDaFormaSelvagem,
} from './formaSelvagem'
import { descansoCurto, descansoLongo, motivoParaNaoConjurar } from './progressao'

function druida(nivel: number, subclasseId: string | null = null): Personagem {
  const p = criarPersonagem({
    nome: 'Teste',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId: 'druida',
    subclasseId: null,
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 10, des: 12, con: 14, int: 10, sab: 15, car: 10 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
  })
  return { ...p, nivel, subclasseId, estado: { ...p.estado, pvAtual: 20 } }
}

const lobo: FormaSelvagemAtiva = {
  monstroId: 'lobo',
  nome: 'Lobo',
  nd: '1/4',
  ca: 13,
  pv: 11,
  pvMaximo: 11,
  deslocamento: '12 m',
  sentidos: '',
  atributos: { for: 12, des: 15, con: 12 },
  ataques: [{ nome: 'Mordida', bonus: 4, dano: '2d4+2', tipo: 'perfurante' }],
  tracos: [],
}

describe('Forma Selvagem', () => {
  it('salvaguardas e perícias usam For, Des e Con da fera, com as proficiências do druida e da fera', () => {
    const base = { ...druida(4), periciasEscolhidas: ['furtividade' as const] }
    const fera: FormaSelvagemAtiva = { ...lobo, pericias: [{ nome: 'Percepção', bonus: 7 }], salvaguardas: { con: 6 } }
    const fora = calcularFicha(base)
    const f = calcularFicha({ ...base, estado: { ...base.estado, forma: fera } })
    const pericia = (x: typeof f, id: string) => x.pericias.find((s) => s.id === id)!
    // Des 15 (+2) e proficiência +2: Furtividade do druida com o corpo da fera.
    expect(pericia(f, 'furtividade').bonus).toBe(4)
    expect(pericia(f, 'acrobacia').bonus).toBe(2)
    // Atletismo vem do antecedente: For 12 (+1) com proficiência.
    expect(pericia(f, 'atletismo').bonus).toBe(3)
    // A fera é proficiente em Percepção e o número dela é maior: vale o do bloco (e a passiva acompanha).
    expect(pericia(f, 'percepcao')).toMatchObject({ grau: 1, bonus: 7 })
    expect(f.percepcaoPassiva).toBe(17)
    expect(f.resistencias.for.bonus).toBe(1)
    expect(f.resistencias.con).toMatchObject({ proficiente: true, bonus: 6 })
    // Sabedoria continua a do druida, e os PV máximos não mudam.
    expect(f.resistencias.sab.bonus).toBe(fora.resistencias.sab.bonus)
    expect(f.pvMaximo).toBe(fora.pvMaximo)
    expect(f.iniciativa).toBe(2)
    expect(f.atributosDeTeste.for.valor).toBe(12)
    expect(f.atributos).toEqual(fora.atributos)
  })

  it('o ND máximo cresce com o nível e é maior no Círculo da Lua', () => {
    expect(ndMaximoDaForma(druida(2))).toBe(0.25)
    expect(ndMaximoDaForma(druida(4))).toBe(0.5)
    expect(ndMaximoDaForma(druida(8))).toBe(1)
    expect(ndMaximoDaForma(druida(2, 'lua'))).toBe(1)
    expect(ndMaximoDaForma(druida(12, 'lua'))).toBe(4)
  })

  it('escolhe a fera pelo ND, pelo nado e pelo voo', () => {
    const urso = { tipo: 'Besta', nome: 'Urso-negro', nd: '1/2', deslocamento: '12 m, escalada 9 m' }
    expect(motivoDaFeraNaoServir(druida(2), urso)).toMatch(/ND/)
    expect(motivoDaFeraNaoServir(druida(4), urso)).toBeNull()
    const polvo = { tipo: 'Besta', nome: 'Polvo', nd: '1/8', deslocamento: '1,5 m, natação 9 m' }
    expect(motivoDaFeraNaoServir(druida(3), polvo)).toMatch(/nado/)
    expect(motivoDaFeraNaoServir(druida(4), polvo)).toBeNull()
    const aguia = { tipo: 'Besta', nome: 'Águia-gigante', nd: '1', deslocamento: '3 m, voo 24 m' }
    expect(motivoDaFeraNaoServir(druida(7, 'lua'), aguia)).toMatch(/voo/)
    expect(motivoDaFeraNaoServir(druida(8), aguia)).toBeNull()
    expect(motivoDaFeraNaoServir(druida(8), { ...urso, tipo: 'Humanoide' })).toMatch(/besta/)
    expect(motivoDaFeraNaoServir(druida(8), { ...urso, nome: 'Enxame de Morcegos' })).toMatch(/Enxame/)
  })

  it('assumir a forma gasta um uso; trocar de fera não gasta de novo; acabam os usos', () => {
    let p = druida(4)
    expect(usosDaFormaSelvagem(p)).toBe(2)
    p = assumirForma(p, lobo)
    expect(p.estado.forma?.nome).toBe('Lobo')
    expect(usosDaFormaSelvagem(p)).toBe(1)
    p = assumirForma(p, { ...lobo, nome: 'Pantera' })
    expect(usosDaFormaSelvagem(p)).toBe(1)
    p = assumirForma(sairDaForma(p), lobo)
    expect(usosDaFormaSelvagem(p)).toBe(0)
    expect(assumirForma(sairDaForma(p), lobo).estado.forma).toBeFalsy()
  })

  it('o dano tira PV da fera; o que passa de zero vai para o druida e a forma acaba', () => {
    let p = assumirForma(druida(4), lobo)
    p = danoNaForma(p, 4)
    expect(p.estado.forma?.pv).toBe(7)
    expect(p.estado.pvAtual).toBe(20)
    p = danoNaForma(p, 12)
    expect(p.estado.forma).toBeNull()
    expect(p.estado.pvAtual).toBe(15)
  })

  it('a cura não passa do máximo da fera', () => {
    let p = assumirForma(druida(4), lobo)
    p = danoNaForma(p, 5)
    expect(curaNaForma(p, 99).estado.forma?.pv).toBe(11)
  })

  it('na forma não conjura, até o 18º nível', () => {
    expect(motivoParaNaoConjurar(assumirForma(druida(4), lobo))).toMatch(/Forma Selvagem/)
    expect(motivoParaNaoConjurar(assumirForma(druida(18), lobo))).toBeNull()
  })

  it('descansar desfaz a forma', () => {
    const p = assumirForma(druida(4), lobo)
    expect(descansoCurto(p, []).estado.forma).toBeNull()
    expect(descansoLongo(p).estado.forma).toBeNull()
  })
})

const classe2024 = {
  id: 'druida-24',
  nome: 'Druida 2024',
  pagina: 1,
  dadoDeVida: 8,
  resistencias: ['int', 'sab'],
  armaduras: ['leve', 'escudo'],
  armas: { categorias: ['simples'], especificas: [] },
  ferramentas: [],
  pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
  equipamentoFixo: [],
  equipamentoEscolhas: [],
  habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade', pagina: 1, resumo: 'Faz algo.' }],
  niveisIncremento: [4, 8, 12, 16],
  nivelSubclasse: 3,
  nomeSubclasse: 'Círculo',
  recursos: [
    {
      id: 'forma24',
      nome: 'Forma Selvagem',
      pagina: 93,
      detalhe: '',
      recarga: 'longo',
      curtoRecupera: 1,
      porNivel: [0, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4],
      apartirDe: 2,
    },
  ],
} as unknown as ClasseDeLivro

function druida2024(nivel: number, subclasseId: string | null = null): Personagem {
  return { ...druida(nivel), classeId: 'druida-24', subclasseId }
}

describe('Forma Selvagem de 2024', () => {
  afterEach(() => descarregarLivro('phb24'))
  const registrar = () => registrarLivro('phb24', { classes: [classe2024] })

  it('o ND e o voo seguem o nível; o Círculo da Lua usa nível ÷ 3', () => {
    registrar()
    expect(ndMaximoDaForma(druida2024(2))).toBe(0.25)
    expect(ndMaximoDaForma(druida2024(4))).toBe(0.5)
    expect(ndMaximoDaForma(druida2024(8))).toBe(1)
    expect(ndMaximoDaForma(druida2024(9, 'lua-24'))).toBe(3)
    const aguia = { tipo: 'Besta', nome: 'Águia', nd: '1/8', deslocamento: '3 m, voo 18 m' }
    expect(motivoDaFeraNaoServir(druida2024(7), aguia)).toMatch(/voo/)
    expect(motivoDaFeraNaoServir(druida2024(8), aguia)).toBeNull()
    const polvo = { tipo: 'Besta', nome: 'Polvo', nd: '1/8', deslocamento: '1,5 m, natação 9 m' }
    expect(motivoDaFeraNaoServir(druida2024(2), polvo)).toBeNull()
  })

  it('dá PV temporários iguais ao nível, sem tirar os que já eram maiores, e não cria vida própria para a fera', () => {
    registrar()
    let p = assumirForma(druida2024(4), lobo)
    expect(p.estado.pvTemporario).toBe(4)
    expect(p.estado.forma).toMatchObject({ edicao: '2024', pv: 0 })
    expect(usosDaFormaSelvagem(p)).toBe(1)
    const alto = { ...druida2024(4), estado: { ...druida2024(4).estado, pvTemporario: 9 } }
    expect(assumirForma(alto, lobo).estado.pvTemporario).toBe(9)
    p = danoNaForma(p, 6)
    expect(p.estado.forma).toBeTruthy()
    expect(p.estado.pvTemporario).toBe(0)
    expect(p.estado.pvAtual).toBe(18)
  })

  it('Círculo da Lua: PV temporários ×3 e CA de 13 + Sabedoria se for maior; pode conjurar', () => {
    registrar()
    const p = assumirForma(druida2024(6, 'lua-24'), lobo)
    expect(p.estado.pvTemporario).toBe(18)
    expect(p.estado.forma!.ca).toBe(16)
    expect(motivoParaNaoConjurar(p)).toBeNull()
    expect(motivoParaNaoConjurar(assumirForma(druida2024(6), lobo))).toMatch(/Forma Selvagem/)
  })

  it('guarda até 4 formas conhecidas (6 no 4º nível, 8 no 8º)', () => {
    let p = druida2024(2)
    for (const id of ['a', 'b', 'c', 'd', 'e']) p = alternarFormaConhecida(p, id)
    expect(p.estado.formasConhecidas).toEqual(['a', 'b', 'c', 'd'])
    expect(alternarFormaConhecida(p, 'b').estado.formasConhecidas).toEqual(['a', 'c', 'd'])
    let q = druida2024(4)
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) q = alternarFormaConhecida(q, id)
    expect(q.estado.formasConhecidas).toHaveLength(6)
  })
})

describe('CA na forma com efeitos ligados', () => {
  const fera: FormaSelvagemAtiva = {
    monstroId: 'x',
    nome: 'Fera',
    nd: '1',
    ca: 12,
    pv: 10,
    pvMaximo: 10,
    deslocamento: '9 m',
    atributos: { for: 10, des: 14, con: 12 },
    tracos: [],
    ataques: [],
  } as unknown as FormaSelvagemAtiva
  const com = (...ids: string[]) => {
    const p = druida(4)
    return { ...p, estado: { ...p.estado, forma: fera, efeitos: ids.map((id) => ({ id })) } }
  }
  it('soma Escudo da Fé, respeita a CA mínima da Pele-Casca e aceita Armadura Arcana', () => {
    expect(caNaForma(com())).toBe(12)
    expect(caNaForma(com('escudo-da-fe'))).toBe(14)
    expect(caNaForma(com('pele-casca'))).toBe(16)
    expect(caNaForma(com('pele-casca', 'escudo-da-fe'))).toBe(16)
    expect(caNaForma(com('armadura-arcana'))).toBe(15)
  })
})
