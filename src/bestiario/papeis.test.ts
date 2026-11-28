import { describe, expect, it } from 'vitest'
import { entraNoCombate, PAPEIS, papelDe } from './papeis'

describe('papelDe', () => {
  it('sem papel, ou com papel inválido, é inimigo', () => {
    expect(papelDe({})).toBe('inimigo')
    expect(papelDe({ papel: 'chefe' })).toBe('inimigo')
    expect(papelDe({ papel: 3 })).toBe('inimigo')
    expect(papelDe({ papel: null })).toBe('inimigo')
  })
  it('os três papéis válidos são mantidos', () => {
    expect(papelDe({ papel: 'inimigo' })).toBe('inimigo')
    expect(papelDe({ papel: 'aliado' })).toBe('aliado')
    expect(papelDe({ papel: 'npc' })).toBe('npc')
  })
})

describe('entraNoCombate', () => {
  it('inimigo e aliado entram; NPC nunca', () => {
    expect(entraNoCombate({ papel: 'inimigo' })).toBe(true)
    expect(entraNoCombate({ papel: 'aliado' })).toBe(true)
    expect(entraNoCombate({ papel: 'npc' })).toBe(false)
  })
  it('sem papel (monstro antigo) entra, como inimigo', () => {
    expect(entraNoCombate({})).toBe(true)
  })
})

describe('PAPEIS', () => {
  it('lista os três, com nome e ajuda', () => {
    expect(PAPEIS.map((p) => p.id)).toEqual(['inimigo', 'aliado', 'npc'])
    expect(PAPEIS.map((p) => p.nome)).toEqual(['Inimigo', 'Aliado', 'NPC'])
    expect(PAPEIS.every((p) => p.ajuda.length > 0)).toBe(true)
  })
})
