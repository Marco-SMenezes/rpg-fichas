import { describe, expect, it } from 'vitest'
import type { FormaSelvagemAtiva, Personagem } from '../tipos'
import { criarPersonagem } from './criacao'
import { assumirForma, curaNaForma, danoNaForma, motivoDaFeraNaoServir, ndMaximoDaForma, sairDaForma, usosDaFormaSelvagem } from './formaSelvagem'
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
