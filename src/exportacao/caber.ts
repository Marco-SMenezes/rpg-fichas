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

/** Quebra o texto em linhas que cabem na largura, por palavra. Palavra maior que a linha fica sozinha. */
export function quebrarEmLinhas(medir: Medidor, texto: string, tamanho: number, largura: number): string[] {
  return texto.split('\n').flatMap((linha) => {
    const saida: string[] = []
    let atual = ''
    for (const palavra of linha.split(' ')) {
      const tenta = atual ? `${atual} ${palavra}` : palavra
      if (atual && medir(tenta, tamanho) > largura) {
        saida.push(atual)
        atual = palavra
      } else atual = tenta
    }
    saida.push(atual)
    return saida
  })
}

/** Linha a partir deste tamanho é um parágrafo: pode ser partida entre palavras para encher a caixa. */
const PARAGRAFO = 200

/**
 * Parte o texto no que cabe na caixa com letra de pelo menos `minimo` pt e no que sobra (que continua em outra caixa em
 * vez de sair miúdo demais ou cortado). Corta entre linhas; parágrafo longo é cortado entre palavras.
 */
export function partirParaCaber(medir: Medidor, texto: string, caixa: Caixa, minimo = 6): { cabe: string; resto: string } {
  if (cabeNaCaixa(medir, texto, caixa, minimo)) return { cabe: texto, resto: '' }
  const linhas = texto.split('\n')
  /** Maior quantidade, de 0 a `total`, que ainda cabe. */
  const maior = (total: number, montar: (n: number) => string) => {
    let a = 0
    let b = total
    while (a < b) {
      const meio = Math.ceil((a + b) / 2)
      if (cabeNaCaixa(medir, montar(meio), caixa, minimo)) a = meio
      else b = meio - 1
    }
    return a
  }
  const n = maior(linhas.length, (k) => linhas.slice(0, k).join('\n'))
  const antes = linhas.slice(0, n)
  const proxima = linhas[n] ?? ''
  const depois = linhas.slice(n + 1)
  if (n > 0 && proxima.length < PARAGRAFO) return { cabe: antes.join('\n'), resto: linhas.slice(n).join('\n') }
  const palavras = proxima.split(' ')
  let k = maior(palavras.length, (q) => [...antes, palavras.slice(0, q).join(' ')].join('\n'))
  // sempre fica ao menos uma palavra, para o texto andar
  if (n === 0 && k === 0) k = 1
  const cabe = [...antes, ...(k ? [palavras.slice(0, k).join(' ')] : [])].join('\n')
  const sobra = palavras.slice(k).join(' ')
  return { cabe, resto: [...(sobra ? [sobra] : []), ...depois].join('\n') }
}
