/**
 * Dificuldade de um encontro, regra do Livro do Mestre 2014: soma os limiares dos jogadores presentes, compara com o XP
 * dos monstros multiplicado pela quantidade de criaturas.
 */

export type Dificuldade = 'trivial' | 'facil' | 'medio' | 'dificil' | 'mortal'

/** Limiares por nível (índice = nível − 1): fácil, médio, difícil, mortal. */
const LIMIARES: readonly (readonly [number, number, number, number])[] = [
  [25, 50, 75, 100],
  [50, 100, 150, 200],
  [75, 150, 225, 400],
  [125, 250, 375, 500],
  [250, 500, 750, 1100],
  [300, 600, 900, 1400],
  [350, 750, 1100, 1700],
  [450, 900, 1400, 2100],
  [550, 1100, 1600, 2400],
  [600, 1200, 1900, 2800],
  [800, 1600, 2400, 3600],
  [1000, 2000, 3000, 4500],
  [1100, 2200, 3400, 5100],
  [1250, 2500, 3800, 5700],
  [1400, 2800, 4300, 6400],
  [1600, 3200, 4800, 7200],
  [2000, 3900, 5900, 8800],
  [2100, 4200, 6300, 9500],
  [2400, 4900, 7300, 10900],
  [2800, 5700, 8500, 12700],
]

const MULTIPLICADORES = [0.5, 1, 1.5, 2, 2.5, 3, 4] as const

export interface Limiares {
  facil: number
  medio: number
  dificil: number
  mortal: number
}

export interface ResultadoDoEncontro {
  dificuldade: Dificuldade
  limiares: Limiares
  xpBase: number
  multiplicador: number
  xpAjustado: number
  /** XP base dividido igualmente entre os presentes (arredondado para baixo); 0 sem jogadores. */
  xpPorJogador: number
}

export function limiaresDoGrupo(niveis: number[]): Limiares {
  const soma: Limiares = { facil: 0, medio: 0, dificil: 0, mortal: 0 }
  for (const n of niveis) {
    const i = Math.min(Math.max(Math.trunc(n) || 1, 1), 20) - 1
    const [f, m, d, mo] = LIMIARES[i]!
    soma.facil += f
    soma.medio += m
    soma.dificil += d
    soma.mortal += mo
  }
  return soma
}

/** Multiplicador pela quantidade de criaturas; grupo de menos de 3 sobe um degrau e de 6 ou mais desce um. */
export function multiplicadorDeQuantidade(criaturas: number, jogadores: number): number {
  if (criaturas <= 0) return 1
  let i = criaturas === 1 ? 1 : criaturas === 2 ? 2 : criaturas <= 6 ? 3 : criaturas <= 10 ? 4 : criaturas <= 14 ? 5 : 6
  if (jogadores > 0 && jogadores < 3) i = Math.min(i + 1, MULTIPLICADORES.length - 1)
  else if (jogadores >= 6) i = Math.max(i - 1, 0)
  return MULTIPLICADORES[i]!
}

export function avaliarEncontro(niveis: number[], monstros: { xp: number; quantidade: number }[]): ResultadoDoEncontro {
  const limiares = limiaresDoGrupo(niveis)
  const validos = monstros.filter((m) => m.quantidade > 0)
  const xpBase = validos.reduce((t, m) => t + Math.max(0, m.xp) * m.quantidade, 0)
  const criaturas = validos.reduce((t, m) => t + m.quantidade, 0)
  const multiplicador = multiplicadorDeQuantidade(criaturas, niveis.length)
  const xpAjustado = Math.round(xpBase * multiplicador)
  const dificuldade: Dificuldade =
    niveis.length === 0 || xpAjustado < limiares.facil
      ? 'trivial'
      : xpAjustado >= limiares.mortal
        ? 'mortal'
        : xpAjustado >= limiares.dificil
          ? 'dificil'
          : xpAjustado >= limiares.medio
            ? 'medio'
            : 'facil'
  return { dificuldade, limiares, xpBase, multiplicador, xpAjustado, xpPorJogador: niveis.length ? Math.floor(xpBase / niveis.length) : 0 }
}

export const NOME_DA_DIFICULDADE: Record<Dificuldade, string> = {
  trivial: 'Trivial',
  facil: 'Fácil',
  medio: 'Médio',
  dificil: 'Difícil',
  mortal: 'Mortal',
}
