import { useSyncExternalStore } from 'react'

/** Tela de computador: cabe lista e detalhe lado a lado. */
const LARGA = '(min-width: 1100px)'

const assinar = (avisar: () => void) => {
  const m = window.matchMedia(LARGA)
  m.addEventListener('change', avisar)
  return () => m.removeEventListener('change', avisar)
}

export function useTelaLarga(): boolean {
  return useSyncExternalStore(
    assinar,
    () => window.matchMedia(LARGA).matches,
    () => false,
  )
}
