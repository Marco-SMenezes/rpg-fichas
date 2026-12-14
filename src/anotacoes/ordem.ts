/** Ordem das anotações na lista: a que a pessoa escolheu (campo `ordem`); empate fica na ordem em que vieram (criação). */
export function ordenar<T extends { ordem?: number }>(lista: T[]): T[] {
  return lista.map((x, i) => ({ x, i })).sort((a, b) => (a.x.ordem ?? 0) - (b.x.ordem ?? 0) || a.i - b.i).map((p) => p.x)
}

