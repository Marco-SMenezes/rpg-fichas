/**
 * Aparência do livro de cada campanha na estante: o estilo (pano ou couro) e a cor. Fica neste aparelho, só para quem
 * escolheu; sem escolha, a cor vem do nome da campanha (sempre a mesma). Puro, para testar.
 */
import { useSyncExternalStore } from 'react'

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

/** Lixo no armazenamento vira a capa padrão; só entra o que é válido. */
export function normalizarCapa(x: unknown): Capa {
  if (!x || typeof x !== 'object') return CAPA_PADRAO
  const { estilo, matiz } = x as Record<string, unknown>
  return {
    estilo: estilo === 'couro' ? 'couro' : 'pano',
    matiz: typeof matiz === 'number' && Number.isFinite(matiz) ? ((Math.round(matiz) % 360) + 360) % 360 : null,
  }
}

const CHAVE = 'tomo:capas-dos-livros'
type Mapa = Record<string, Capa>
let cache: Mapa | null = null
const ouvintes = new Set<() => void>()

function ler(): Mapa {
  if (cache) return cache
  let bruto: unknown = {}
  try {
    bruto = JSON.parse(localStorage.getItem(CHAVE) ?? '{}')
  } catch {
    // Sem armazenamento: usa as capas padrão.
  }
  cache = {}
  if (bruto && typeof bruto === 'object')
    for (const [id, v] of Object.entries(bruto)) cache[id] = normalizarCapa(v)
  return cache
}

export function gravarCapa(campanhaId: string, capa: Capa) {
  const novo = { ...ler() }
  if (capa.estilo === 'pano' && capa.matiz === null) delete novo[campanhaId]
  else novo[campanhaId] = capa
  cache = novo
  try {
    localStorage.setItem(CHAVE, JSON.stringify(novo))
  } catch {
    // Vale só até recarregar.
  }
  ouvintes.forEach((f) => f())
}

export function useCapa(campanhaId: string): Capa {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f)
      return () => void ouvintes.delete(f)
    },
    () => ler()[campanhaId] ?? CAPA_PADRAO,
  )
}
