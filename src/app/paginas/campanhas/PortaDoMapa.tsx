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
  const meia = grossura / 2 + 0.5
  return (
    <g className="mapa__janela" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}>
      <g transform={`scale(1,${dentro})`}>
        <rect x={3} y={-meia} width={24} height={meia * 2} fill="#5f5a52" stroke={TINTA} />
        {tipo === 'grade' ? (
          <>
            {/* Pedra em toda a volta do vão escuro, com as barras de ferro atravessando. */}
            {[-meia - 0.5, meia - 2.5].map((py) =>
              [3, 11, 19].map((px) => (
                <rect key={`${px},${py}`} x={px} y={py} width={8} height={3} rx={0.6} fill="#8a847a" stroke={TINTA} strokeWidth={0.7} />
              )),
            )}
            <rect x={4} y={-meia + 2.6} width={22} height={meia * 2 - 5.2} fill="#14100c" />
            <path d="M4 0h22" stroke="#4b4a4e" strokeWidth={1.1} />
            {[7.5, 11.25, 15, 18.75, 22.5].map((bx) => (
              <g key={bx}>
                <circle cx={bx} cy={0} r={1.5} fill="#77797f" stroke="#1b1b1e" strokeWidth={0.6} />
                <circle cx={bx - 0.4} cy={-0.4} r={0.5} fill="#d6d8dc" />
              </g>
            ))}
          </>
        ) : (
          <>
            {/* O caixilho de madeira com o vidro de chumbo, e o peitoril do lado de dentro. */}
            <rect x={3} y={-3.4} width={24} height={6.8} fill="#6e4a2e" stroke={TINTA} strokeWidth={0.8} />
            <rect x={5} y={-1.8} width={20} height={3.6} fill="#8aa0a6" stroke="#2f3d42" strokeWidth={0.5} />
            <path
              d={Array.from({ length: 6 }, (_, i) => `M${5 + i * 3.2} -1.800l3.600 3.600M${8.6 + i * 3.2} -1.800l-3.600 3.600`).join('')}
              stroke="#2f3d42"
              strokeWidth={0.45}
            />
            <path d="M15 -3.400v6.800" stroke="#6e4a2e" strokeWidth={1.6} />
            <rect x={4} y={meia - 2.6} width={22} height={3.6} rx={0.8} fill="#8a847a" stroke={TINTA} strokeWidth={0.7} />
          </>
        )}
        {[0, 27].map((ox) => (
          <rect key={ox} x={ox} y={-meia - 0.5} width={3} height={meia * 2 + 1} rx={0.8} fill="#8a847a" stroke={TINTA} strokeWidth={0.8} />
        ))}
        {tipo === 'folhas' && (
          <>
            {/* O caixilho chega até a face de fora, e é dele que as duas folhas saem. */}
            {[3, 23].map((px) => (
              <rect key={px} x={px} y={-meia - 1} width={4} height={meia - 1.5} fill="#6e4a2e" stroke={TINTA} strokeWidth={0.8} />
            ))}
            {[
              [5, -125, 1],
              [25, -55, -1],
            ].map(([px, giro, lado]) => (
              <g key={px} transform={`translate(${px},${-meia - 0.5}) rotate(${giro}) scale(1,${lado})`}>
                <rect x={0} y={-3.8} width={17} height={7.6} rx={0.6} fill="#8a603c" stroke={TINTA} strokeWidth={1.2} />
                <path d="M.800 -1.300h15.400M.800 1.300h15.400" stroke="#3d2716" strokeWidth={0.5} />
                {/* A dobradiça comprida, que sai do caixilho por cima das tábuas. */}
                <path d="M0 -1.300h11l2.500 1.300-2.500 1.300H0z" fill="#3d3d42" stroke="#1b1b1e" strokeWidth={0.6} />
                <path d="M4 0h0M8.500 0h0" stroke="#c4c6ca" strokeWidth={1.1} strokeLinecap="round" />
                <circle r={1.8} fill="#2a2a2e" stroke="#9a9ca2" strokeWidth={0.6} />
              </g>
            ))}
          </>
        )}
      </g>
    </g>
  )
}
