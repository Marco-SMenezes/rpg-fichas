import { expect, it } from 'vitest'
import { deHex, paraHex } from './cor'

it('vai e volta entre o código da cor e as três barras', () => {
  expect(paraHex([0, 100, 50])).toBe('#ff0000')
  expect(deHex('#ff0000')).toEqual([0, 100, 50])
  expect(deHex('#808080')).toEqual([0, 0, 50])
  expect(paraHex(deHex('#2f6f73'))).toMatch(/^#[0-9a-f]{6}$/)
})
