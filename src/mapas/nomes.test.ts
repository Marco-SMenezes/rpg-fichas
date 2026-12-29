import { expect, it } from 'vitest'
import { arrumarNomes, type NomeNoMapa } from './nomes'

const medir = (l: NomeNoMapa) => l.nome.length * 14

it('nomes de lugares vizinhos não se sobrepõem', () => {
  const lugares: NomeNoMapa[] = [
    { tipo: 'vila', nome: 'Vau do Corvo', X: 500, Y: 500 },
    { tipo: 'cidade', nome: 'Pedravale', X: 440, Y: 500 },
  ]
  const [a, b] = arrumarNomes(lugares, medir, 1000, 1300)
  // A cidade escolhe primeiro e fica embaixo; a vila procura outro canto.
  expect(b!.x).toBe(440)
  const meio = (medir(lugares[0]!) + medir(lugares[1]!)) / 2
  expect(Math.abs(a!.x - b!.x) >= meio || Math.abs(a!.y - b!.y) >= 24).toBe(true)
})

it('sem canto livre o nome não some, e não sai do mapa', () => {
  const [p] = arrumarNomes([{ tipo: 'vila', nome: 'Um nome bem comprido', X: 5, Y: 1295 }], medir, 1000, 1300, [{ x0: 0, x1: 1000, y0: 0, y1: 1300 }])
  expect(p!.x).toBeGreaterThanOrEqual(140)
  expect(p!.y).toBeLessThanOrEqual(1290)
})
