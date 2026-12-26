/** A definição das imagens do mapa é do aparelho, não do mapa: cada um escolhe o que o seu aguenta. */
import { useSyncExternalStore } from 'react'
import { arte } from './arte'
import type { TipoDeEstilo } from './mapa'

const CHAVE = 'tomo:mapa-alta-definicao'
const ouvintes = new Set<() => void>()

function ler() {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

function assinar(ouvir: () => void) {
  ouvintes.add(ouvir)
  return () => void ouvintes.delete(ouvir)
}

export const useAlta = () => useSyncExternalStore(assinar, ler)

export function mudarAlta(alta: boolean) {
  try {
    localStorage.setItem(CHAVE, alta ? '1' : '0')
  } catch {
    // Sem armazenamento (navegação privada), a escolha não fica guardada.
  }
  ouvintes.forEach((ouvir) => ouvir())
}

/** `arte` já na definição escolhida neste aparelho. */
export function useArte() {
  const alta = useAlta()
  return (estilo: TipoDeEstilo, nome: string) => arte(estilo, nome, alta)
}
