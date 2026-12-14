/** Ordem das anotações na lista: a que a pessoa escolheu (campo `ordem`); empate fica na ordem em que vieram (criação). */
export function ordenar<T extends { ordem?: number }>(lista: T[]): T[] {
  return lista.map((x, i) => ({ x, i })).sort((a, b) => (a.x.ordem ?? 0) - (b.x.ordem ?? 0) || a.i - b.i).map((p) => p.x)
}

/**
 * Troca a anotação `id` com a vizinha `minha` mais próxima na direção pedida (só se pode mexer nas próprias).
 * Devolve os ids na nova ordem, ou null se não há para onde ir.
 */
export function mover<T extends { id: string }>(lista: T[], id: string, direcao: -1 | 1, podeMexer: (x: T) => boolean): string[] | null {
  const de = lista.findIndex((x) => x.id === id)
  if (de < 0) return null
  let para = de + direcao
  while (para >= 0 && para < lista.length && !podeMexer(lista[para]!)) para += direcao
  if (para < 0 || para >= lista.length) return null
  const ids = lista.map((x) => x.id)
  ids[de] = lista[para]!.id
  ids[para] = id
  return ids
}
