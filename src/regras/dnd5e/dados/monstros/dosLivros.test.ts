import { afterEach, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro } from '../../registroDeLivros'
import { livrosAtivos } from '../../livros'
import { normalizarMonstro } from './busca'
import { monstrosDosLivros } from './dosLivros'
import { linhasDeMonstros } from '../../../../nuvem/combate'

const inventado = {
  id: 'mm24-bicho-de-teste',
  nome: 'Bicho de Teste',
  tipo: 'Corruptor',
  linhaDoTipo: 'Ínfero Médio (teste), neutro e mau',
  iniciativa: 7,
  equipamento: 'Bastão de teste',
  xpNoCovil: 2300,
  atributos: { for: 10, des: 14, con: 12, int: 10, sab: 10, car: 10 },
  nd: '5',
  pv: 30,
  dadosDeVida: '4d8+12',
}

describe('monstros que vêm de um livro da nuvem', () => {
  afterEach(() => descarregarLivro('mm24'))

  it('entram na lista ao registrar e saem ao descarregar', () => {
    expect(monstrosDosLivros()).toEqual([])
    const r = registrarLivro('mm24', { monstros: [inventado, { semNome: true }] })
    expect(r.monstros).toBe(1)
    expect(r.ignorados).toHaveLength(1)
    const [m] = monstrosDosLivros()
    expect(m).toMatchObject({
      id: 'mm24-bicho-de-teste',
      origem: 'srd',
      iniciativa: 7,
      linhaDoTipo: inventado.linhaDoTipo,
      equipamento: 'Bastão de teste',
      xpNoCovil: 2300,
      xp: 1800,
    })
    expect(monstrosDosLivros()).toBe(monstrosDosLivros())
    registrarLivro('mm24', { monstros: [inventado] })
    expect(monstrosDosLivros()).toHaveLength(1)
    descarregarLivro('mm24')
    expect(monstrosDosLivros()).toEqual([])
  })

  it('não vira livro de regras ligado em ficha ou campanha', () => {
    expect(livrosAtivos({})).not.toContain('mm24')
  })

  it('a iniciativa impressa vale no combate; sem ela, vale a Destreza', () => {
    const com = normalizarMonstro(inventado, 'srd')!
    expect(linhasDeMonstros(com, 1, false, [])[0]!.participante.desempate).toBe(7)
    const sem = normalizarMonstro({ ...inventado, iniciativa: undefined }, 'srd')!
    expect(linhasDeMonstros(sem, 1, false, [])[0]!.participante.desempate).toBe(2)
    expect('iniciativa' in sem).toBe(false)
  })
})
