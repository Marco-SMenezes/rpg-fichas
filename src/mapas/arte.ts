/** As imagens do mapa, geradas por `ferramentas/arte-mapas` e servidas de `public/mapas/<estilo>/`. */
import type { Definicao } from './definicao'
import type { TipoDeEstilo } from './mapa'

export const arte = (estilo: TipoDeEstilo, nome: string, definicao: Definicao = 'media') =>
  `${import.meta.env.BASE_URL}mapas/${estilo}/${definicao === 'media' ? '' : `${definicao}/`}${nome}.webp`

/** Casas que a imagem de um piso ou fundo cobre antes de repetir. */
export const CASAS_DO_LADRILHO = 4
