import { describe, expect, it } from 'vitest'
import { acoesRolaveisDe, dadosDaDestruicao, danosExtrasDe, temEvasao, type ContextoDeCombate } from './habilidadesDeCombate'

const base: ContextoDeCombate = { classeId: 'paladino', subclasseId: null, nivel: 2, modDes: 2, modCar: 3, concentracao: null }

describe('dano extra', () => {
  it('Destruição Divina vale a partir do 2º nível do paladino e cresce com o espaço até 5d8', () => {
    expect(danosExtrasDe({ ...base, nivel: 1 })).toEqual([])
    const d = danosExtrasDe(base)[0]!.porEspaco!
    expect([1, 2, 3, 4, 5].map((n) => dadosDaDestruicao(n, d))).toEqual([2, 3, 4, 5, 5])
  })
  it('Destruição Aprimorada já vem marcada no 11º', () => {
    expect(danosExtrasDe({ ...base, nivel: 11 }).find((d) => d.id === 'destruicao-aprimorada')).toMatchObject({ expressao: '1d8', marcado: true })
  })
  it('Golpe Divino do clérigo da Vida: 1d8 no 8º e 2d8 no 14º', () => {
    const c = { ...base, classeId: 'clerigo', subclasseId: 'vida' }
    expect(danosExtrasDe({ ...c, nivel: 7 })).toEqual([])
    expect(danosExtrasDe({ ...c, nivel: 8 })[0]!.expressao).toBe('1d8')
    expect(danosExtrasDe({ ...c, nivel: 14 })[0]!.expressao).toBe('2d8')
  })
  it('Marca do Caçador só entra com a magia em concentração', () => {
    const c = { ...base, classeId: 'patrulheiro' }
    expect(danosExtrasDe(c)).toEqual([])
    expect(danosExtrasDe({ ...c, concentracao: 'marca-do-cacador' })[0]).toMatchObject({ expressao: '1d6', marcado: true })
  })
})

describe('ações com dado', () => {
  it('Retomar o Fôlego cura 1d10 + nível e gasta o recurso', () => {
    expect(acoesRolaveisDe({ ...base, classeId: 'guerreiro', nivel: 5 })[0]).toMatchObject({ expressao: '1d10+5', cura: true, recursoId: 'folego' })
  })
  it('Defletir Projéteis: 1d10 + Des + nível, a partir do 3º', () => {
    expect(acoesRolaveisDe({ ...base, classeId: 'monge', nivel: 2 })).toEqual([])
    expect(acoesRolaveisDe({ ...base, classeId: 'monge', nivel: 3 })[0]!.expressao).toBe('1d10+5')
    expect(acoesRolaveisDe({ ...base, classeId: 'monge', nivel: 3, modDes: -1 })[0]!.expressao).toBe('1d10+2')
  })
  it('Inspiração de Bardo usa o dado do nível', () => {
    expect(acoesRolaveisDe({ ...base, classeId: 'bardo', nivel: 5 })[0]!.expressao).toBe('1d8')
  })
  it('Evasão no 7º de monge e ladino', () => {
    expect(temEvasao({ classeId: 'monge', nivel: 7 })).toBe(true)
    expect(temEvasao({ classeId: 'ladino', nivel: 6 })).toBe(false)
    expect(temEvasao({ classeId: 'guerreiro', nivel: 20 })).toBe(false)
  })
})

describe('classes de 2024', () => {
  it('Recuperar Fôlego gasta o recurso folego24', () => {
    expect(acoesRolaveisDe({ ...base, classeId: 'guerreiro-24', nivel: 5 })[0]).toMatchObject({
      expressao: '1d10+5',
      cura: true,
      recursoId: 'folego24',
    })
  })
  it('Defletir Ataques vale para o monge de 2024 a partir do 3º', () => {
    expect(acoesRolaveisDe({ ...base, classeId: 'monge-24', nivel: 2 })).toEqual([])
    expect(acoesRolaveisDe({ ...base, classeId: 'monge-24', nivel: 3 })[0]).toMatchObject({ nome: 'Defletir Ataques', expressao: '1d10+5' })
  })
  it('Evasão no 7º de monge e ladino de 2024', () => {
    expect(temEvasao({ classeId: 'monge-24', nivel: 7 })).toBe(true)
    expect(temEvasao({ classeId: 'ladino-24', nivel: 6 })).toBe(false)
  })
  it('Inspiração de Bardo de 2024 não gasta recurso do 2014', () => {
    expect(acoesRolaveisDe({ ...base, classeId: 'bardo-24', nivel: 5 })[0]).toMatchObject({ expressao: '1d8', recursoId: undefined })
  })
})
