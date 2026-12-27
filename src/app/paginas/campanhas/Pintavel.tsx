/** Uma imagem do mapa que aceita cor: a original e, por cima, só o material principal tingido. */
import type { SVGProps } from 'react'
import { useArte } from '../../../mapas/definicao'
import type { TipoDeEstilo } from '../../../mapas/mapa'

/** O mesmo ganho de `ferramentas/arte-mapas/tintas.py`, que gera as camadas. */
export const GANHO_DA_TINTA = 1.4

export function Pintavel({
  estilo,
  nome,
  tinta,
  ...imagem
}: Omit<SVGProps<SVGImageElement>, 'href' | 'filter'> & {
  estilo: TipoDeEstilo
  nome: string
  /** Filtro da cor escolhida; sem ele, só a imagem original. */
  tinta?: string
}) {
  const arte = useArte()
  return (
    <>
      <image {...imagem} href={arte(estilo, nome)} />
      {tinta && <image {...imagem} href={arte(estilo, `tinta/${nome}`)} filter={tinta} />}
    </>
  )
}
