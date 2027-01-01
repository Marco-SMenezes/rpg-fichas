import { describe, expect, it } from 'vitest'
import { paraWinAnsi, partirParaCaber, tamanhoQueCabe } from './caber'

// Cada letra mede metade do tamanho, como numa fonte média.
const medir = (texto: string, tamanho: number) => texto.length * tamanho * 0.5
const ascii = new Set(Array.from({ length: 95 }, (_, i) => i + 32))

describe('texto aceito pela letra do PDF', () => {
  it('troca símbolos de fora da Helvetica por equivalentes simples', () => {
    expect(paraWinAnsi('CA ≤ 15 → dano ≥ 3', ascii)).toBe('CA <= 15 -> dano >= 3')
  })

  it('tira o acento quando a letra não tem o caractere, e o que não tem conserto vira "?"', () => {
    expect(paraWinAnsi('ação', ascii)).toBe('acao')
    expect(paraWinAnsi('漢', ascii)).toBe('?')
  })

  it('mantém quebras de linha e o que a letra já aceita', () => {
    expect(paraWinAnsi('a\nb', ascii)).toBe('a\nb')
    expect(paraWinAnsi('ação', new Set([...ascii, 0xe7, 0xe3]))).toBe('ação')
  })
})

describe('texto que cabe na caixa', () => {
  const caixa = { width: 102, height: 52 } // 100 x 50 úteis

  it('escolhe a maior letra em que o texto cabe', () => {
    expect(tamanhoQueCabe(medir, 'oi', caixa)).toBe(9)
    expect(tamanhoQueCabe(medir, ('palavra ' as string).repeat(30), caixa)).toBeLessThan(9)
  })

  it('cai para a menor letra quando nada serve, em vez de falhar', () => {
    expect(tamanhoQueCabe(medir, 'x '.repeat(5000), caixa)).toBe(4.5)
  })

  it('caixa de retângulo invertido conta pelo tamanho, não pelo sinal', () => {
    expect(tamanhoQueCabe(medir, 'oi', { width: 102, height: -52 })).toBe(9)
  })

  it('parte entre linhas: o que cabe com letra legível fica, o resto continua em outra caixa', () => {
    const texto = Array.from({ length: 20 }, (_, i) => `linha ${i}`).join('\n')
    const { cabe, resto } = partirParaCaber(medir, texto, caixa)
    expect(resto).not.toBe('')
    expect(`${cabe}\n${resto}`).toBe(texto)
    expect(tamanhoQueCabe(medir, cabe, caixa)).toBeGreaterThanOrEqual(6)
  })

  it('um parágrafo só, maior que a caixa, é partido entre palavras sem perder nada', () => {
    const texto = Array.from({ length: 300 }, (_, i) => `p${i}`).join(' ')
    const { cabe, resto } = partirParaCaber(medir, texto, caixa)
    expect(cabe).not.toBe('')
    expect(`${cabe} ${resto}`).toBe(texto)
    expect(tamanhoQueCabe(medir, cabe, caixa)).toBeGreaterThanOrEqual(6)
  })

  it('não divide quando tudo cabe', () => {
    expect(partirParaCaber(medir, 'a\nb', caixa)).toEqual({ cabe: 'a\nb', resto: '' })
  })
})
