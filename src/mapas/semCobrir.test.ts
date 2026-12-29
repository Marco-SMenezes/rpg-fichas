import { describe, expect, it } from 'vitest'
import { semCobrir } from './desenhoRegiao'

describe('montanhas vistas de cima', () => {
  it('par que se cobre encolhe na mesma proporção, sem sair do lugar', () => {
    const [a, b, c] = semCobrir([
      { x: 0, y: 0, r: 60 },
      { x: 54, y: 0, r: 30 },
      { x: 500, y: 0, r: 40 },
    ])
    expect(a).toBeCloseTo(40)
    expect(b).toBeCloseTo(20)
    expect(c).toBe(40)
  })

  it('ninguém some, mesmo em cima de outro', () => {
    expect(
      semCobrir([
        { x: 0, y: 0, r: 40 },
        { x: 1, y: 0, r: 40 },
      ]),
    ).toEqual([14, 14])
  })
})
