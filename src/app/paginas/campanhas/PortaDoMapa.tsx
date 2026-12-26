/** A porta vista de cima, encaixada na borda da casa: fechada no vão, aberta girada na dobradiça. */
import { useArte } from '../../../mapas/definicao'
import { U } from '../../../mapas/desenho'
import type { TipoDeEstilo, TipoDeJanela, TipoDePorta } from '../../../mapas/mapa'

/** Puxador de ferro: uma barrinha de cada lado da folha. */
function Puxador({ x }: { x: number }) {
  return <path d={`M${x} -5.800h-3.500M${x} 5.800h-3.500`} fill="none" stroke="#2a2a2e" strokeWidth={2} strokeLinecap="round" />
}

/** Quanto o vão passa da casa para cada lado, para caber a folha aberta e ainda passar alguém. */
export const FOLGA_DA_PORTA = 6

/** Quanto a janela fica para dentro de cada face do muro. */
export const RECUO_DA_JANELA = 2.4

/** `dentro` diz de que lado do muro fica o piso, nas medidas da borda deitada: 1 embaixo, -1 em cima. */
export function PortaDoMapa({
  chave,
  tipo,
  aberta,
  estilo,
  dentro = 1,
}: {
  chave: string
  tipo: TipoDePorta
  aberta: boolean
  estilo: TipoDeEstilo
  dentro?: 1 | -1
}) {
  const arte = useArte()
  const [x, y, d] = chave.split(',')
  const dupla = tipo === 'dupla'
  const comPuxador = tipo !== 'secreta' && tipo !== 'grade'
  const w = dupla ? 19.5 : 39
  const folha = (
    <>
      {/* A imagem da folha tem um terço da largura em altura; a grossura fica a mesma em qualquer vão. */}
      <image href={arte(estilo, `porta-${dupla ? 'madeira' : tipo}`)} y={-7} width={w} height={14} preserveAspectRatio="none" />
      {comPuxador && <Puxador x={w - 0.8} />}
    </>
  )
  // Aberta, a porta gira por inteiro para o lado de dentro, presa na dobradiça junto do batente.
  return (
    <g
      className={`mapa__porta mapa__porta--${aberta ? 'aberta' : 'fechada'}`}
      transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}
    >
      <g transform={aberta ? `scale(1,${dentro})` : undefined}>
        {aberta && !dupla && <path d="M34.500 1A39 39 0 0 1 4 40" fill="none" stroke="#f4ecdd" strokeDasharray="3 2.500" opacity={0.7} />}
        <g transform={aberta ? 'translate(-.3,1) rotate(90)' : 'translate(-4.5,0)'}>{folha}</g>
        {dupla && <g transform={aberta ? 'translate(30.3,1) rotate(90) scale(1,-1)' : 'translate(34.5,0) scale(-1,1)'}>{folha}</g>}
      </g>
      {/* Batentes finos, da espessura do muro. */}
      {[-FOLGA_DA_PORTA, U + FOLGA_DA_PORTA].map((bx) => (
        <image key={bx} href={arte(estilo, 'poste-pedra')} x={bx - 5.5} y={-26} width={11} height={52} preserveAspectRatio="none" />
      ))}
    </g>
  )
}

/** Janela no muro, de três modelos: em arco (vidro de chumbo), com folhas de madeira e com grade em moldura de pedra. */
export function JanelaDoMapa({
  chave,
  estilo,
  tipo = 'arco',
  dentro = 1,
  grossura = 11,
}: {
  chave: string
  estilo: TipoDeEstilo
  tipo?: TipoDeJanela
  dentro?: 1 | -1
  grossura?: number
}) {
  const arte = useArte()
  const [x, y, d] = chave.split(',')
  // A janela fica um pouco mais fina que o muro.
  const meia = grossura / 2 - RECUO_DA_JANELA
  return (
    <g className="mapa__janela" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}>
      <g transform={`scale(1,${dentro})`}>
        {/* Como a porta, a janela passa da casa para os dois lados: com os batentes, vai de -7,5 a 37,5. */}
        {tipo !== 'grade' && (
          <>
            {/* Vidro transparente, só com o chumbo e o reflexo, por baixo do caixilho. */}
            <rect x={-4.5} y={-meia} width={39} height={meia * 2} fill="#dcecef" opacity={0.16} />
            <path
              d={Array.from(
                { length: 9 },
                (_, i) => `M${-4.5 + i * 4.33} ${-meia + 1.8}l4.330 ${meia * 2 - 3.6}m0 ${3.6 - meia * 2}l-4.330 ${meia * 2 - 3.6}`,
              ).join('')}
              stroke="#c3d2d6"
              strokeWidth={0.35}
              opacity={0.7}
            />
            <path
              d={`M-1 ${meia - 2.2}l5 ${4.4 - meia * 2}M20 ${meia - 2.2}l5 ${4.4 - meia * 2}`}
              stroke="#f2fafb"
              strokeWidth={1.6}
              opacity={0.55}
            />
          </>
        )}
        <image
          href={arte(estilo, tipo === 'grade' ? 'janela-grade' : 'janela')}
          x={-7.5}
          y={-meia}
          width={45}
          height={meia * 2}
          preserveAspectRatio="none"
        />
        {tipo === 'folhas' &&
          // As folhas saem da face de fora da janela, presas pela dobradiça.
          [
            [-3, -122, 1],
            [33, -58, -1],
          ].map(([px, giro, lado]) => (
            <g key={px} transform={`translate(${px},${-meia}) rotate(${giro}) scale(1,${lado})`}>
              <image href={arte(estilo, 'folha-de-janela')} y={-2.4} width={18} height={4.8} preserveAspectRatio="none" />
            </g>
          ))}
      </g>
    </g>
  )
}
