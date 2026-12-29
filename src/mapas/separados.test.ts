import { describe, expect, it } from 'vitest'
import { separados } from './desenhoRegiao'

const cobrem = (v: { x: number; y: number; r: number }[]) =>
  v.some((a, i) => v.slice(i + 1).some((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r))

describe('montanhas vistas de cima', () => {
  it('se afastam até não se cobrirem, sem sumir nem encolher', () => {
    const montes = [
      { x: 0, y: 0, r: 40 },
      { x: 30, y: 10, r: 30 },
      { x: 10, y: 40, r: 30 },
    ]
    const cabem = [...separados(montes).values()]
    expect(cabem).toHaveLength(3)
    expect(cobrem(cabem)).toBe(false)
    expect(cabem.map((m) => m.r).sort()).toEqual([30, 30, 40])
  })

  it('sem para onde ir, a menor encolhe e a que não cabe sai', () => {
    const grande = { x: 0, y: 0, r: 60 }
    const vizinha = { x: 100, y: 0, r: 50 }
    const dentro = { x: 20, y: 10, r: 40 }
    const cabem = separados([dentro, vizinha, grande], () => false)
    expect(cabem.get(grande)?.r).toBe(60)
    expect(cabem.get(vizinha)?.r).toBeCloseTo(100 / 1.05 - 60)
    expect(cabem.has(dentro)).toBe(false)
  })
})
