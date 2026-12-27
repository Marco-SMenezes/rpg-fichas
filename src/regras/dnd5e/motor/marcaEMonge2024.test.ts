import { describe, expect, it } from 'vitest'
import { buscarItem, itemDaEdicao } from '../dados/equipamento'
import { dadoArtesMarciais2024 } from '../dados/monge'
import { danosExtrasDe } from './habilidadesDeCombate'

describe('2024: monge, Marca do Predador e armaduras', () => {
  it('o dado de artes marciais de 2024 vai de 1d6 a 1d12', () => {
    expect([1, 5, 11, 17].map(dadoArtesMarciais2024)).toEqual(['1d6', '1d8', '1d10', '1d12'])
  })

  it('a Marca do Predador concentrada soma nos ataques', () => {
    const extras = (nivel: number) =>
      danosExtrasDe({ classeId: 'guardiao-24', nivel, concentracao: 'marca-do-predador-24' } as never).find((d) => d.id === 'marca-do-predador-24')
    expect(extras(1)).toMatchObject({ expressao: '1d6', marcado: true })
    expect(extras(20)?.expressao).toBe('1d10')
  })

  it('loriga, cota de malha e placas pesam menos em 2024', () => {
    const peso = (id: string, edicao: '2014' | '2024') => itemDaEdicao(buscarItem(id)!, edicao).peso
    expect(['brunea', 'cotaDeMalha', 'placas'].map((i) => peso(i, '2024'))).toEqual([22, 27, 32])
    expect(peso('placas', '2014')).toBe(32.5)
  })
})
