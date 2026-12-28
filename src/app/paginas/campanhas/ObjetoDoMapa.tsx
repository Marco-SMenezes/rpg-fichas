/** Os objetos do mapa, vistos de cima. Cada casa tem 30 × 30; os grandes ocupam mais de uma. */
import { arte, CASAS_DO_LADRILHO } from '../../../mapas/arte'
import { U } from '../../../mapas/desenho'
import { Pintavel } from './Pintavel'
import { miudo, tamanhoDoObjeto, type Material, type Objeto, type TipoDeEstilo, type TipoDeFundo, type TipoDeObjeto } from '../../../mapas/mapa'

/** A imagem de um objeto sobra um quarto de casa de cada lado, para a sombra. */
const MARGEM = U / 4

/** Peça redonda encolhe por igual junto do muro, para não virar oval. */
const REDONDOS: TipoDeObjeto[] = ['barril', 'pilar', 'vaso', 'banqueta', 'mesa-redonda']

/** O miúdo é desenhado em três quartos de casa, no meio do lugar dele. */
export const LADO_DO_MIUDO = U * 0.75

export interface ObjetoPosto extends Objeto {
  /** Deslocamento dentro da casa (a tocha encosta no muro). */
  dx?: number
  dy?: number
  /** Quanto o muro toma de cada lado; a peça encolhe para não entrar nele. */
  folga?: { cima: number; baixo: number; esquerda: number; direita: number }
}

/** Onde a peça é desenhada: as casas dela, encolhidas e afastadas dos muros em volta. */
export function encaixe(o: ObjetoPosto) {
  const t = tamanhoDoObjeto(o.tipo)
  const giro = o.giro ?? 0
  const [l, a] = giro % 2 ? [t.a, t.l] : [t.l, t.a]
  const f = o.folga ?? { cima: 0, baixo: 0, esquerda: 0, direita: 0 }
  let ex = (l * U - f.esquerda - f.direita) / (l * U)
  let ey = (a * U - f.cima - f.baixo) / (a * U)
  if (REDONDOS.includes(o.tipo)) ex = ey = Math.min(ex, ey)
  const x = o.x * U + (o.dx ?? 0) + f.esquerda + (l * U * (1 - ex) - f.esquerda - f.direita) / 2
  const y = o.y * U + (o.dy ?? 0) + f.cima + (a * U * (1 - ey) - f.cima - f.baixo) / 2
  return { l, a, x, y, ex, ey }
}

export function DesenhoDoObjeto({ o, estilo, tinta }: { o: ObjetoPosto; estilo: TipoDeEstilo; tinta?: string }) {
  const t = tamanhoDoObjeto(o.tipo)
  const giro = o.giro ?? 0
  const { l, a, x, y, ex, ey } = encaixe(o)
  // Gira em volta do canto e traz de volta para as casas ocupadas.
  const volta = [undefined, `translate(${l * U},0) rotate(90)`, `translate(${l * U},${a * U}) rotate(180)`, `translate(0,${a * U}) rotate(270)`][giro]
  const caixa = miudo(o.tipo)
    ? { x: (U - LADO_DO_MIUDO) / 2, y: (U - LADO_DO_MIUDO) / 2, width: LADO_DO_MIUDO, height: LADO_DO_MIUDO }
    : { x: -MARGEM, y: -MARGEM, width: t.l * U + 2 * MARGEM, height: t.a * U + 2 * MARGEM }
  return (
    <g transform={`translate(${x},${y}) scale(${ex},${ey})`} className="mapa__objeto">
      <title>{t.nome}</title>
      <g transform={volta}>
        <Pintavel estilo={estilo} nome={o.tipo} tinta={tinta} {...caixa} />
      </g>
    </g>
  )
}

/** Um pedaço de um piso, líquido ou fundo, para o menu. O preto liso não tem imagem. */
export function Amostra({ estilo, de }: { estilo: TipoDeEstilo; de: { chao: Material } | { fundo: TipoDeFundo } }) {
  const nome = 'chao' in de ? `chao-${de.chao}` : de.fundo === 'preto' ? null : `fundo-${de.fundo}`
  return (
    <svg className="mapa__amostra" viewBox={`0 0 ${U} ${U}`} aria-hidden="true" focusable="false">
      {nome ? (
        // Uma casa e meia do ladrilho, para a textura aparecer no quadro pequeno.
        <image href={arte(estilo, nome)} width={(CASAS_DO_LADRILHO * U) / 1.5} height={(CASAS_DO_LADRILHO * U) / 1.5} />
      ) : (
        <rect width={U} height={U} fill="#0c0b0b" />
      )}
    </svg>
  )
}
