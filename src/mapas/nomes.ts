/** Onde cada nome cabe no mapa sem cair em cima de um lugar ou de outro nome. */
import type { TipoDeLugar } from './regiao'

export interface Caixa {
  x0: number
  x1: number
  y0: number
  y1: number
}
export interface NomeNoMapa {
  tipo: TipoDeLugar
  nome: string
  /** Onde o lugar está desenhado. */
  X: number
  Y: number
}

export const tamanhoDoNome = (t: TipoDeLugar) => (t === 'cidade' || t === 'nome' ? 34 : t === 'vila' || t === 'forte' ? 28 : 24)
export const raioDoLugar = (t: TipoDeLugar) => (t === 'cidade' ? 44 : t === 'vila' || t === 'forte' ? 34 : 28)
/** Quem escolhe canto primeiro. */
const VEZ: Record<TipoDeLugar, number> = { cidade: 0, nome: 1, vila: 2, forte: 3, navio: 4, ruina: 5, palafitas: 5, aldeia: 6 }

const bate = (a: Caixa, b: Caixa) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

/**
 * A posição (meio da linha de base) do nome de cada lugar, na ordem recebida. Sem canto livre, o nome fica
 * no lugar de sempre, embaixo: nenhum nome some.
 */
export function arrumarNomes(
  lugares: readonly NomeNoMapa[],
  medir: (l: NomeNoMapa) => number,
  largura: number,
  altura: number,
  reservado: readonly Caixa[] = [],
): { x: number; y: number }[] {
  const desenhos = lugares.map((l) => {
    const r = l.tipo === 'nome' ? 0 : raioDoLugar(l.tipo)
    return { x0: l.X - r, x1: l.X + r, y0: l.Y - r, y1: l.Y + r * 0.8 }
  })
  const nomes: Caixa[] = [...reservado]
  const saida: { x: number; y: number }[] = new Array(lugares.length)
  const ordem = lugares.map((_, i) => i).sort((a, b) => VEZ[lugares[a]!.tipo] - VEZ[lugares[b]!.tipo])
  for (const i of ordem) {
    const l = lugares[i]!
    const t = tamanhoDoNome(l.tipo)
    const w = medir(l)
    const r = raioDoLugar(l.tipo)
    const lado = r + w / 2 + 2
    const quina = r * 0.7 + w / 2
    const cantos: [number, number][] =
      l.tipo === 'nome'
        ? [[0, 12], [0, -30], [0, 46]]
        : [[0, r + t * 0.7], [0, -r - 6], [lado, t * 0.3], [-lado, t * 0.3], [quina, r + t * 0.4], [-quina, r + t * 0.4], [quina, -r * 0.6], [-quina, -r * 0.6]]
    const opcoes = cantos.map(([dx, dy]) => {
      // O nome não sai pela beira do mapa.
      const x = Math.max(w / 2 + 8, Math.min(largura - w / 2 - 8, l.X + dx))
      const y = Math.min(altura - 10, Math.max(t, l.Y + dy))
      return { x, y, caixa: { x0: x - w / 2 - 3, x1: x + w / 2 + 3, y0: y - t * 0.75, y1: y + t * 0.25 } }
    })
    const livre = opcoes.find((o) => !nomes.some((n) => bate(o.caixa, n)) && !desenhos.some((d, j) => j !== i && bate(o.caixa, d)))
    const escolha = livre ?? opcoes[0]!
    nomes.push(escolha.caixa)
    saida[i] = { x: escolha.x, y: escolha.y }
  }
  return saida
}

const area = (a: Caixa, b: Caixa) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))

/**
 * Onde escrever o nome de uma construção (letra de 22): embaixo, em cima do telhado ou mais afastado. Fica o
 * canto que cobre menos casas, e nunca em cima de outro nome.
 */
export function cantoDoNome(
  p: { x: number; y: number },
  meia: number,
  escritos: readonly Caixa[],
  casas: readonly Caixa[],
  largura: number,
  altura: number,
): { x: number; y: number; caixa: Caixa } {
  const em = (dx: number, dy: number) => {
    const x = Math.max(meia + 4, Math.min(largura - meia - 4, p.x + dx))
    const y = Math.max(20, Math.min(altura - 8, p.y + dy))
    return { x, y, caixa: { x0: x - meia, x1: x + meia, y0: y - 18, y1: y + 6 } }
  }
  const opcoes = [em(0, 42), em(0, -52), em(0, 66), em(0, -76), em(meia + 34, 8), em(-meia - 34, 8), em(0, 92), em(0, -102), em(0, 120)]
  const livres = opcoes.filter((o) => !escritos.some((n) => bate(o.caixa, n)))
  const coberto = (o: (typeof opcoes)[number]) => casas.reduce((s, c) => s + area(o.caixa, c), 0)
  // Na falta de canto sem casa, vence o que cobre menos; a ordem das opções desempata a favor do mais perto.
  return (livres.length ? livres : opcoes).reduce((a, b) => (coberto(b) < coberto(a) - 200 ? b : a))
}
