import type { TipoConjurador } from '../tipos'

/**
 * Espaços de magia por nível de conjurador (índice 0 = 1º nível de magia).
 * Conjurador completo: tabela de multiclasse, LdJ p. 167.
 */
const COMPLETO: number[][] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
]

/** Meio conjurador por nível de classe (paladino p. 109, patrulheiro p. 116). */
const MEIO: number[][] = [
  [],
  [2],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
]

/** Um terço de conjurador por nível de classe (Trapaceiro Arcano, p. 93). */
const TERCO: number[][] = [
  [],
  [],
  [2],
  [3],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
]

const TABELAS: Record<Exclude<TipoConjurador, 'pacto' | 'artifice'>, number[][]> = { completo: COMPLETO, meio: MEIO, terco: TERCO }

/**
 * Magia de pacto do bruxo (LdJ p. 57): poucos espaços, todos do mesmo nível,
 * que voltam no descanso curto. Devolve um vetor com zeros nos níveis abaixo.
 */
export function espacosDePacto(nivel: number): number[] {
  const quantidade = nivel >= 17 ? 4 : nivel >= 11 ? 3 : nivel >= 2 ? 2 : 1
  const nivelDoEspaco = Math.min(5, Math.ceil(nivel / 2))
  return Array.from({ length: nivelDoEspaco }, (_, i) => (i === nivelDoEspaco - 1 ? quantidade : 0))
}

export function espacosDeMagia(tipo: TipoConjurador, nivelDeClasse: number, edicao: '2014' | '2024' = '2014'): number[] {
  const nivel = Math.min(Math.max(nivelDeClasse, 1), 20)
  // Paladino e patrulheiro de 2024 já conjuram no 1º nível (LdJ 2024, tabelas das classes): dois espaços de 1º.
  if (edicao === '2024' && tipo === 'meio' && nivel === 1) return [2]
  if (tipo === 'pacto') return espacosDePacto(nivel)
  // Artífice: espaços do conjurador completo com metade do nível, arredondada para cima (CTT p. 10).
  if (tipo === 'artifice') return [...(COMPLETO[Math.ceil(nivel / 2) - 1] ?? [])]
  return [...(TABELAS[tipo][nivel - 1] ?? [])]
}
