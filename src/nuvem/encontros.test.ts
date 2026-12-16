import { describe, expect, it } from 'vitest'
import { normalizarMonstro } from '../regras/dnd5e/dados/monstros/busca'
import type { Monstro } from '../regras/dnd5e/dados/monstros/tipos'
import { prepararEncontro } from './encontros'

const monstro = (id: string, nome: string, extra: Record<string, unknown> = {}) =>
  normalizarMonstro({ id, nome, ca: 12, pv: 7, ...extra }, 'srd') as Monstro

describe('encontros na nuvem: preparo', () => {
  it('tira a foto, apara o nome e dá nome a quem não tem', () => {
    const p = prepararEncontro({ nome: '  Emboscada  ', criaturas: [{ monstro: monstro('g', 'Goblin', { foto: 'data:image/png;base64,xx' }), quantidade: 3 }], presentes: ['a'] })
    expect(p.nome).toBe('Emboscada')
    expect(p.criaturas[0]!.monstro).not.toHaveProperty('foto')
    expect(prepararEncontro({ nome: '   ', criaturas: [], presentes: [] }).nome).toBe('Encontro sem nome')
  })
  it('soma o mesmo monstro, limita a quantidade e descarta quantidade zero', () => {
    const g = monstro('g', 'Goblin')
    const p = prepararEncontro({
      nome: 'x',
      criaturas: [
        { monstro: g, quantidade: 15 },
        { monstro: g, quantidade: 15 },
        { monstro: monstro('b', 'Bugbear'), quantidade: 0 },
        { monstro: monstro('o', 'Orc'), quantidade: 2.9 },
      ],
      presentes: ['a', 'a', 'b'],
    })
    expect(p.criaturas.map((c) => [c.monstro.id, c.quantidade])).toEqual([['g', 20], ['o', 2]])
    expect(p.presentes).toEqual(['a', 'b'])
  })
})
