/** O interior das construções sem teto, desenhado por cima do mapa da cidade, no lugar de cada uma. */
import type { CSSProperties } from 'react'
import { ALTURA_DA_CIDADE, LARGURA_DA_CIDADE, raioDaPeca, type Cidade, type Peca } from '../../../mapas/cidade'
import type { Mapa } from '../../../mapas/mapa'
import { PlantaDoMapa } from './DesenhoDoMapa'

export const semTeto = (interiores: Record<string, Mapa>) => (p: Peca) => !!p.semTeto && !!p.interior && !!interiores[p.interior]

export function InterioresDaCidade({ cidade, interiores }: { cidade: Cidade; interiores: Record<string, Mapa> }) {
  return cidade.pecas.filter(semTeto(interiores)).map((p) => {
    const m = interiores[p.interior!]!
    // Cabe no lugar da construção, na proporção do mapa dela.
    const [l, a] = [m.largura - 1.6, m.altura - 1.6]
    const escala = Math.min((raioDaPeca(p) * 2.4) / l, (raioDaPeca(p) * 2.1) / a)
    const lugar: CSSProperties = {
      left: `${(p.x / LARGURA_DA_CIDADE) * 100}%`,
      top: `${(p.y / ALTURA_DA_CIDADE) * 100}%`,
      width: `${((l * escala) / LARGURA_DA_CIDADE) * 100}%`,
      aspectRatio: `${l} / ${a}`,
      transform: `translate(-50%, -50%) rotate(${p.giro}deg)`,
    }
    return (
      <div key={p.interior} className="cidade__interior" style={lugar}>
        <PlantaDoMapa mapa={m} />
      </div>
    )
  })
}
