/**
 * Anotações do mestre sobre o combate: quanto tempo falta para cada condição acabar e quem está concentrado.
 * Ficam só neste aparelho (a mesa não precisa delas) e valem para um combate. Puro, para testar.
 */

export interface Notas {
  /** Participante → condição → rodadas que faltam (o turno do próprio participante conta uma). */
  duracoes: Record<string, Record<string, number>>
  /** Participantes que estão mantendo concentração. */
  concentrando: string[]
}

export const NOTAS_VAZIAS: Notas = { duracoes: {}, concentrando: [] }

export function definirDuracao(n: Notas, quem: string, condicao: string, rodadas: number | null): Notas {
  const deles = { ...(n.duracoes[quem] ?? {}) }
  if (rodadas === null || !Number.isFinite(rodadas) || rodadas < 1) delete deles[condicao]
  else deles[condicao] = Math.trunc(rodadas)
  const duracoes = { ...n.duracoes }
  if (Object.keys(deles).length) duracoes[quem] = deles
  else delete duracoes[quem]
  return { ...n, duracoes }
}

/** Fim do turno de `quem`: cada condição com tempo perde uma rodada; as que chegam a zero acabam. */
export function fimDoTurno(n: Notas, quem: string | null): { notas: Notas; acabaram: string[] } {
  const deles = quem ? n.duracoes[quem] : undefined
  if (!quem || !deles) return { notas: n, acabaram: [] }
  const acabaram: string[] = []
  let notas = n
  for (const [condicao, resta] of Object.entries(deles)) {
    if (resta <= 1) {
      acabaram.push(condicao)
      notas = definirDuracao(notas, quem, condicao, null)
    } else notas = definirDuracao(notas, quem, condicao, resta - 1)
  }
  return { notas, acabaram }
}

export function alternarConcentracao(n: Notas, quem: string, ligar: boolean): Notas {
  const sem = n.concentrando.filter((x) => x !== quem)
  return { ...n, concentrando: ligar ? [...sem, quem] : sem }
}

/** Quem saiu do combate não deixa notas para trás. */
export function esquecer(n: Notas, quem: string): Notas {
  const duracoes = { ...n.duracoes }
  delete duracoes[quem]
  return { duracoes, concentrando: n.concentrando.filter((x) => x !== quem) }
}

const chave = (combateId: string) => `tomo:notas-do-combate:${combateId}`

export function lerNotas(combateId: string): Notas {
  try {
    const bruto = JSON.parse(localStorage.getItem(chave(combateId)) ?? 'null') as Partial<Notas> | null
    if (!bruto || typeof bruto !== 'object') return NOTAS_VAZIAS
    return {
      duracoes: bruto.duracoes && typeof bruto.duracoes === 'object' ? bruto.duracoes : {},
      concentrando: Array.isArray(bruto.concentrando) ? bruto.concentrando : [],
    }
  } catch {
    return NOTAS_VAZIAS
  }
}

export function gravarNotas(combateId: string, n: Notas) {
  try {
    localStorage.setItem(chave(combateId), JSON.stringify(n))
  } catch {
    // Sem armazenamento: as notas valem só até recarregar a página.
  }
}
