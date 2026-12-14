/**
 * Contas de texto do PDF: caracteres que a letra do modelo aceita e quanto texto cabe numa caixa.
 * Não conhece a biblioteca de PDF: a largura de um texto vem de `Medidor`.
 */

/** Largura de um texto, em pontos, no tamanho dado. */
export type Medidor = (texto: string, tamanho: number) => number

export interface Caixa {
  width: number
  height: number
}

const SUBSTITUTOS: Record<string, string> = {
  '≤': '<=',
  '≥': '>=',
  '≠': '!=',
  '≈': '~',
  '→': '->',
  '←': '<-',
  '−': '-',
  '‐': '-',
  '‑': '-',
  '‒': '-',
  '⅓': '1/3',
  '⅔': '2/3',
  '⅛': '1/8',
  '\t': ' ',
  '\u00a0': ' ',
  '\u202f': ' ',
  '\u2009': ' ',
  '\u2002': ' ',
  '\u2003': ' ',
  '\u200b': '',
  '\r': '',
  '✓': 'x',
  '✔': 'x',
}

/**
 * A letra do PDF é a Helvetica padrão (WinAnsi): um caractere fora dela (≤, →, travessão especial…) derruba o preenchimento
 * inteiro. Troca pelos equivalentes simples e o que não tiver vira "?".
 */
export function paraWinAnsi(texto: string, suportados: ReadonlySet<number>): string {
  let saida = ''
  for (const c of texto.normalize('NFC')) {
    const cp = c.codePointAt(0)!
    if (c === '\n' || suportados.has(cp)) saida += c
    else if (c in SUBSTITUTOS) saida += SUBSTITUTOS[c]
    else {
      const base = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      saida += base !== c && [...base].every((b) => suportados.has(b.codePointAt(0)!)) ? base : '?'
    }
  }
  return saida
}

/** Altura de cada linha, como a biblioteca de PDF a calcula para a Helvetica. */
const ALTURA_DA_LINHA = 1.12
/** Folga que a biblioteca deixa nas bordas de um campo de texto. */
const FOLGA = 2

/** Quantas linhas o texto ocupa ao quebrar por palavra na largura dada. Palavra maior que a linha é cortada. */
export function contarLinhas(medir: Medidor, texto: string, tamanho: number, largura: number): number {
  let total = 0
  for (const linha of texto.split('\n')) {
    let n = 1
    let atual = ''
    for (const palavra of linha.split(' ')) {
      const tenta = atual ? `${atual} ${palavra}` : palavra
      if (atual && medir(tenta, tamanho) > largura) {
        n++
        atual = palavra
      } else atual = tenta
      if (medir(atual, tamanho) > largura) {
        // palavra sem espaço maior que a linha: quebra em pedaços
        n += Math.floor(medir(atual, tamanho) / largura)
        atual = ''
      }
    }
    total += n
  }
  return total
}

export const TAMANHOS_DE_LETRA = [9, 8, 7, 6.5, 6, 5.5, 5, 4.5]

/** O texto cabe na caixa nesse tamanho de letra? */
export function cabeNaCaixa(medir: Medidor, texto: string, caixa: Caixa, tamanho: number): boolean {
  const largura = Math.abs(caixa.width) - FOLGA
  const altura = Math.abs(caixa.height) - FOLGA
  return contarLinhas(medir, texto, tamanho, largura) * tamanho * ALTURA_DA_LINHA <= altura
}

/** Maior letra (de 9 a 4,5 pt) em que o texto cabe na caixa; sem caixa, 7. Se nem a menor serve, devolve a menor. */
export function tamanhoQueCabe(medir: Medidor, texto: string, caixa?: Caixa): number {
  if (!caixa) return 7
  return TAMANHOS_DE_LETRA.find((t) => cabeNaCaixa(medir, texto, caixa, t)) ?? TAMANHOS_DE_LETRA[TAMANHOS_DE_LETRA.length - 1]!
}

/**
 * Parte as linhas em o que cabe na caixa com letra de pelo menos `minimo` pt e o que sobra
 * (que vai continuar em outra caixa em vez de sair miúdo demais ou cortado).
 */
export function cortarParaCaber(medir: Medidor, linhas: string[], caixa: Caixa, minimo = 6): { cabe: string[]; resto: string[] } {
  let n = linhas.length
  while (n > 0 && !cabeNaCaixa(medir, linhas.slice(0, n).join('\n'), caixa, minimo)) n--
  // sempre fica ao menos uma linha na caixa de origem
  n = Math.max(n, Math.min(1, linhas.length))
  return { cabe: linhas.slice(0, n), resto: linhas.slice(n) }
}
