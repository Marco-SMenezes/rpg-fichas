import { describe, expect, it } from 'vitest'
import { criarPersonagem } from './criacao'
import { calcularFicha } from './ficha'
import { converterEspacoEmPontos, criarEspacoComPontos, curarComReserva, gastarDaReserva, restanteDaReserva } from './progressao'
import type { Personagem } from '../tipos'

function ficha(classeId: string, nivel: number): Personagem {
  const p = criarPersonagem({
    nome: 'Teste',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId,
    subclasseId: null,
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 10, des: 12, con: 12, int: 10, sab: 12, car: 15 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
  })
  return { ...p, nivel }
}

describe('reserva de Cura pelas Mãos', () => {
  it('gasta uma quantidade, sem passar do que sobra', () => {
    const p = ficha('paladino', 4)
    expect(restanteDaReserva(p, 'cura-pelas-maos')).toBe(20)
    const g = gastarDaReserva(p, 'cura-pelas-maos', 7)
    expect(restanteDaReserva(g, 'cura-pelas-maos')).toBe(13)
    expect(restanteDaReserva(gastarDaReserva(g, 'cura-pelas-maos', 99), 'cura-pelas-maos')).toBe(0)
    expect(restanteDaReserva(gastarDaReserva(g, 'cura-pelas-maos', -99), 'cura-pelas-maos')).toBe(20)
  })
  it('curar a si mesmo gasta a reserva e soma PV até o máximo', () => {
    const p = { ...ficha('paladino', 4) }
    const ferido = { ...p, estado: { ...p.estado, pvAtual: 1 } }
    const curado = curarComReserva(ferido, 'cura-pelas-maos', 6)!
    expect(curado.estado.pvAtual).toBe(7)
    expect(restanteDaReserva(curado, 'cura-pelas-maos')).toBe(14)
    expect(curarComReserva(ferido, 'cura-pelas-maos', 21)).toBeNull()
  })
})

describe('Fonte de Magia', () => {
  const f = ficha('feiticeiro', 5)
  it('converte espaço livre em pontos, sem passar do máximo', () => {
    const sem = gastarDaReserva(f, 'pontos-feiticaria', 4)
    const novo = converterEspacoEmPontos(sem, 2)!
    expect(restanteDaReserva(novo, 'pontos-feiticaria')).toBe(3)
    expect(novo.estado.espacosGastos[1]).toBe(1)
    const cheio = converterEspacoEmPontos(f, 3)!
    expect(restanteDaReserva(cheio, 'pontos-feiticaria')).toBe(5)
  })
  it('cria espaço pelo custo da tabela e só devolve um espaço já gasto', () => {
    const gastouUm = { ...f, estado: { ...f.estado, espacosGastos: [0, 1] } }
    const novo = criarEspacoComPontos(gastouUm, 2)!
    expect(novo.estado.espacosGastos[1]).toBe(0)
    expect(restanteDaReserva(novo, 'pontos-feiticaria')).toBe(5 - 3)
    expect(criarEspacoComPontos(f, 2)).toBeNull()
    expect(calcularFicha(f).conjuracao!.espacos[2]).toBe(2)
  })
  it('sem pontos suficientes não cria', () => {
    const pobre = gastarDaReserva({ ...f, estado: { ...f.estado, espacosGastos: [0, 1] } }, 'pontos-feiticaria', 4)
    expect(criarEspacoComPontos(pobre, 2)).toBeNull()
  })
})
