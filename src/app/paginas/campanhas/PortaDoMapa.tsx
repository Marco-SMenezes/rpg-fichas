/** A porta vista de cima, encaixada na borda da casa: fechada no vão, aberta girada na dobradiça. */
import type { TipoDeJanela, TipoDePorta } from '../../../mapas/mapa'
import { U } from '../../../mapas/pedra'

const TINTA = '#1b120a'

/** Puxador de ferro: uma barrinha de cada lado da folha. */
function Puxador({ x }: { x: number }) {
  return <path d={`M${x} -5.800h-3.500M${x} 5.800h-3.500`} fill="none" stroke="#2a2a2e" strokeWidth={2} strokeLinecap="round" />
}

/** Cinta de ferro abraçando a folha, com dois cravos. */
function Cinta({ x }: { x: number }) {
  return (
    <>
      <rect x={x} y={-5} width={3.4} height={10} rx={0.5} fill="#3d3d42" stroke="#1b1b1e" strokeWidth={0.6} />
      {[-2.3, 2.3].map((y) => (
        <g key={y}>
          <circle cx={x + 1.7} cy={y} r={0.9} fill="#232327" />
          <circle cx={x + 1.4} cy={y - 0.3} r={0.35} fill="#b9bbc0" />
        </g>
      ))}
    </>
  )
}

/** A folha da porta, de 0 a `w`, deitada sobre a borda. */
function Folha({ tipo, w }: { tipo: TipoDePorta; w: number }) {
  switch (tipo) {
    case 'grade':
      return (
        <>
          <rect y={-1.5} width={w} height={3} fill="#3c3c44" stroke={TINTA} />
          {Array.from({ length: 7 }, (_, i) => (
            <circle key={i} cx={2 + i * ((w - 4) / 6)} cy={0} r={2} fill="#8b8f99" stroke={TINTA} />
          ))}
        </>
      )
    case 'secreta':
      return (
        <>
          <rect y={-4.5} width={w} height={9} rx={2} fill="#776e61" stroke={TINTA} />
          <path d={`M${w * 0.3} -4l3 4l-2 4M${w * 0.7} -4v3l3 2`} fill="none" stroke="#3a342b" strokeWidth={0.8} />
        </>
      )
    default: {
      const ferro = tipo === 'ferro'
      return (
        <>
          <rect y={-4.2} width={w} height={8.4} rx={0.8} fill={ferro ? '#66686e' : '#7a5233'} stroke={TINTA} strokeWidth={1.3} />
          {!ferro && <path d={`M.800 -1.500h${w - 1.6}M.800 1.500h${w - 1.6}`} stroke="#3d2716" strokeWidth={0.6} />}
          <path d={`M1.500 -3h${w * 0.55}`} stroke={ferro ? '#a9abb0' : '#b58a5e'} strokeWidth={0.6} />
          {ferro && (
            <path
              d={`M${w * 0.3} 2q2 1 4-.3M${w * 0.62} -1.500q1.500-.8 2.500.4`}
              fill="none"
              stroke="#8a5334"
              strokeWidth={1.1}
              strokeLinecap="round"
            />
          )}
          {(w > 20 ? [2.7, w - 8] : [2]).map((x) => (
            <Cinta key={x} x={x} />
          ))}
        </>
      )
    }
  }
}

/** Quanto o vão passa da casa para cada lado, para caber a folha aberta e ainda passar alguém. */
export const FOLGA_DA_PORTA = 6

/** Quanto a janela fica para dentro de cada face do muro. */
export const RECUO_DA_JANELA = 2.4

/** `dentro` diz de que lado do muro fica o piso, nas medidas da borda deitada: 1 embaixo, -1 em cima. */
export function PortaDoMapa({ chave, tipo, aberta, dentro = 1 }: { chave: string; tipo: TipoDePorta; aberta: boolean; dentro?: 1 | -1 }) {
  const [x, y, d] = chave.split(',')
  const dupla = tipo === 'dupla'
  const comPuxador = tipo !== 'secreta' && tipo !== 'grade'
  const w = dupla ? 19.5 : 39
  const folha = (
    <>
      <Folha tipo={tipo} w={w} />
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
      {[-FOLGA_DA_PORTA - 1.5, U + FOLGA_DA_PORTA - 1.5].map((bx) => (
        <g key={bx}>
          <rect x={bx} y={-7} width={3} height={14} rx={0.8} fill="#8a847a" stroke={TINTA} strokeWidth={0.8} />
          <path d={`M${bx + 1} -5.500v4`} stroke="#b4ada0" strokeWidth={0.6} />
        </g>
      ))}
    </g>
  )
}

/** Janela no muro, de três modelos: em arco (vidro de chumbo), com folhas de madeira e com grade em moldura de pedra. */
export function JanelaDoMapa({
  chave,
  tipo = 'arco',
  dentro = 1,
  grossura = 11,
}: {
  chave: string
  tipo?: TipoDeJanela
  dentro?: 1 | -1
  grossura?: number
}) {
  const [x, y, d] = chave.split(',')
  // A janela fica um pouco mais fina que o muro.
  const meia = grossura / 2 - RECUO_DA_JANELA
  return (
    <g className="mapa__janela" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}>
      <g transform={`scale(1,${dentro})`}>
        {/* Como a porta, a janela passa da casa para os dois lados: vai de -6 a 36. */}
        {tipo === 'grade' ? (
          <>
            <rect x={-4.5} y={-meia} width={39} height={meia * 2} fill="#5f5a52" stroke={TINTA} />
            {/* Pedra em toda a volta do vão escuro, com as barras de ferro atravessando. */}
            {[-meia, meia - 3].map((py) =>
              [-4.5, 5.25, 15, 24.75].map((px) => (
                <rect key={`${px},${py}`} x={px} y={py} width={9.75} height={3} rx={0.6} fill="#8a847a" stroke={TINTA} strokeWidth={0.7} />
              )),
            )}
            <rect x={-3} y={-meia + 3} width={36} height={meia * 2 - 6} fill="#14100c" />
            <path d="M-3 0h36" stroke="#4b4a4e" strokeWidth={1.1} />
            {Array.from({ length: 8 }, (_, i) => 1 + i * 4).map((bx) => (
              <g key={bx}>
                <circle cx={bx} cy={0} r={1.6} fill="#77797f" stroke="#1b1b1e" strokeWidth={0.6} />
                <circle cx={bx - 0.4} cy={-0.4} r={0.5} fill="#d6d8dc" />
              </g>
            ))}
          </>
        ) : (
          <>
            {/* Vidro transparente, só com o chumbo e o reflexo, entre as duas travessas de madeira do caixilho. */}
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
            {[-meia, meia - 1.5].map((py) => (
              <rect key={py} x={-4.5} y={py} width={39} height={1.5} fill="#7a5233" stroke={TINTA} strokeWidth={0.6} />
            ))}
            <rect x={14} y={-meia} width={2} height={meia * 2} fill="#7a5233" stroke={TINTA} strokeWidth={0.6} />
          </>
        )}
        {[-FOLGA_DA_PORTA - 1.5, U + FOLGA_DA_PORTA - 1.5].map((ox) => (
          <rect key={ox} x={ox} y={-meia} width={3} height={meia * 2} rx={0.8} fill="#8a847a" stroke={TINTA} strokeWidth={0.8} />
        ))}
        {tipo === 'folhas' &&
          // As folhas saem da face de fora da janela, presas pela dobradiça.
          [
            [-3, -122, 1],
            [33, -58, -1],
          ].map(([px, giro, lado]) => (
            <g key={px} transform={`translate(${px},${-meia}) rotate(${giro}) scale(1,${lado})`}>
              <rect x={0} y={-2.4} width={18} height={4.8} rx={0.7} fill="#7a5233" stroke={TINTA} strokeWidth={0.9} />
              <path d="M.500 0h17" stroke="#3d2716" strokeWidth={0.5} />
              <path d="M5 -2.400v4.800M14 -2.400v4.800" stroke="#3d3d42" strokeWidth={1.3} />
              <circle r={1.3} fill="#2a2a2e" stroke="#9a9ca2" strokeWidth={0.4} />
            </g>
          ))}
      </g>
    </g>
  )
}
