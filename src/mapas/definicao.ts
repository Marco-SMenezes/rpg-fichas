/** A definição das imagens do mapa é do aparelho, não do mapa: cada um escolhe o que o seu aguenta. */
import { useSyncExternalStore } from 'react'
import { arte } from './arte'
import type { TipoDeEstilo } from './mapa'

export type Definicao = 'baixa' | 'media' | 'alta'
export const DEFINICOES: { id: Definicao; nome: string }[] = [
  { id: 'baixa', nome: 'Baixa' },
  { id: 'media', nome: 'Média' },
  { id: 'alta', nome: 'Alta' },
]

const CHAVE = 'tomo:mapa-definicao'
const ouvintes = new Set<() => void>()

function ler(): Definicao {
  try {
    const d = localStorage.getItem(CHAVE)
    if (DEFINICOES.some((x) => x.id === d)) return d as Definicao
    // A escolha da primeira versão, que só ligava e desligava a alta.
    return localStorage.getItem('tomo:mapa-alta-definicao') === '1' ? 'alta' : 'media'
  } catch {
    return 'media'
  }
}

function assinar(ouvir: () => void) {
  ouvintes.add(ouvir)
  return () => void ouvintes.delete(ouvir)
}

export const useDefinicao = () => useSyncExternalStore(assinar, ler)

export function mudarDefinicao(definicao: Definicao) {
  try {
    localStorage.setItem(CHAVE, definicao)
  } catch {
    // Sem armazenamento (navegação privada), a escolha não fica guardada.
  }
  ouvintes.forEach((ouvir) => ouvir())
}

/** `arte` já na definição escolhida neste aparelho. */
export function useArte() {
  const definicao = useDefinicao()
  return (estilo: TipoDeEstilo, nome: string) => arte(estilo, nome, definicao)
}
