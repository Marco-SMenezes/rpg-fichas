/** No computador, o editor de mapa vira mapa e painel lado a lado, e a tela já abre nele. */
import { useEffect, useRef } from 'react'
import { useTelaLarga } from '../../useTelaLarga'

export function usePainelAoLado() {
  const larga = useTelaLarga()
  const editor = useRef<HTMLElement>(null)
  // Desce o cabeçalho da campanha, para o mapa e o painel caberem na tela sem rolar.
  useEffect(() => {
    if (larga) editor.current?.scrollIntoView({ block: 'start' })
  }, [larga])
  return { larga, editor }
}
