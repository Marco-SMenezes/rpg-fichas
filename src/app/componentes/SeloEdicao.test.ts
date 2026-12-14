import { describe, expect, it } from 'vitest'
import { misturaEdicoes } from './SeloEdicao'

describe('selo de edição', () => {
  it('só aparece quando livros das duas edições estão ligados', () => {
    expect(misturaEdicoes(['srd'])).toBe(false)
    expect(misturaEdicoes(['srd', 'phb14', 'xge'])).toBe(false)
    expect(misturaEdicoes(['srd', 'phb24'])).toBe(true)
  })
})
