import type { Camada } from '../../../mapas/pedra'

/** Os caminhos de chão e parede gerados em `pedra.ts`. */
export function Camadas({ camadas }: { camadas: Camada[] }) {
  return camadas.map((c, i) => (
    <path key={i} d={c.d} fill={c.cor ?? 'none'} stroke={c.traco} strokeWidth={c.grossura} strokeLinecap="round" opacity={c.opacidade} />
  ))
}
