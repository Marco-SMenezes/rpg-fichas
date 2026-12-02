/**
 * Aparência do livro de cada campanha na estante: o estilo (pano ou couro) e a cor. O mestre escolhe e vale para toda a
 * mesa (colunas `capa_estilo` e `capa_matiz` da campanha); sem escolha, a cor vem do nome (sempre a mesma). Puro, para testar.
 */

export type EstiloDaCapa = 'pano' | 'couro'
export interface Capa {
  estilo: EstiloDaCapa
  /** Matiz em graus (0 a 359); `null` deixa a cor automática, pelo nome. */
  matiz: number | null
}

export const CAPA_PADRAO: Capa = { estilo: 'pano', matiz: null }

/** Cores prontas, em matiz (graus). As automáticas saem desta lista. */
export const CORES_DA_CAPA = [
  { nome: 'Terra', matiz: 25 },
  { nome: 'Marrom', matiz: 50 },
  { nome: 'Oliva', matiz: 90 },
  { nome: 'Verde', matiz: 150 },
  { nome: 'Petróleo', matiz: 190 },
  { nome: 'Azul', matiz: 245 },
  { nome: 'Roxo', matiz: 295 },
  { nome: 'Vinho', matiz: 340 },
] as const

export const ESTILOS_DA_CAPA: { id: EstiloDaCapa; nome: string; ajuda: string }[] = [
  { id: 'pano', nome: 'Pano', ajuda: 'Lombada com nervuras e moldura dourada.' },
  { id: 'couro', nome: 'Couro', ajuda: 'Cantoneiras, cinta e etiqueta de papel com o nome.' },
]

/** A cor que o nome escolhe sozinho. */
export function matizDoNome(nome: string): number {
  return CORES_DA_CAPA[[...nome].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % CORES_DA_CAPA.length]!.matiz
}

export const matizDaCapa = (capa: Capa, nome: string) => capa.matiz ?? matizDoNome(nome)

/** Lixo vira a capa padrão; só entra o que é válido. */
export function normalizarCapa(x: unknown): Capa {
  if (!x || typeof x !== 'object') return CAPA_PADRAO
  const { estilo, matiz } = x as Record<string, unknown>
  return {
    estilo: estilo === 'couro' ? 'couro' : 'pano',
    matiz: typeof matiz === 'number' && Number.isFinite(matiz) ? ((Math.round(matiz) % 360) + 360) % 360 : null,
  }
}

/** A capa guardada na campanha. */
export const capaDaCampanha = (c: { capa_estilo?: string | null; capa_matiz?: number | null }): Capa =>
  normalizarCapa({ estilo: c.capa_estilo, matiz: c.capa_matiz })
