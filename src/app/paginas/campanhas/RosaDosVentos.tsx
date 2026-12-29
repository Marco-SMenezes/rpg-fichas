/** A rosa dos ventos embaixo à direita do mapa de região: acompanha a janela e não sai cortada. */
import { useEffect, useRef } from 'react'
import { LADO_DA_ROSA, desenharRosaDosVentos } from '../../../mapas/desenhoRegiao'
import type { Regiao } from '../../../mapas/regiao'

export function RosaDosVentos({ estilo, pronto }: { estilo: Regiao['estilo']; pronto: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (pronto) desenharRosaDosVentos(tela.current!, estilo)
  }, [estilo, pronto])
  return <canvas ref={tela} className="regiao__rosa" width={LADO_DA_ROSA} height={LADO_DA_ROSA} aria-hidden="true" />
}
