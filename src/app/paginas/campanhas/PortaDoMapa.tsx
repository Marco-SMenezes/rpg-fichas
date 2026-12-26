/** A porta vista de cima, encaixada na borda da casa: fechada no vão, aberta girada na dobradiça. */
import type { TipoDePorta } from '../../../mapas/mapa'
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

/** Janela no muro: ombreiras de pedra, o vão fundo com o vidro de chumbo e as duas folhas de madeira abertas para fora. */
export function JanelaDoMapa({ chave, dentro = 1, grossura = 11 }: { chave: string; dentro?: 1 | -1; grossura?: number }) {
  const [x, y, d] = chave.split(',')
  const meia = grossura / 2 + 0.5
  return (
    <g className="mapa__janela" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}>
      <g transform={`scale(1,${dentro})`}>
        {/* A parede de pedra continua, mais baixa, com o caixilho e o vidro de chumbo no meio. */}
        <rect x={3} y={-meia} width={24} height={meia * 2} fill="#5f5a52" stroke={TINTA} />
        <rect x={3} y={-3.4} width={24} height={6.8} fill="#6e4a2e" stroke={TINTA} strokeWidth={0.8} />
        <rect x={5} y={-1.8} width={20} height={3.6} fill="#8aa0a6" stroke="#2f3d42" strokeWidth={0.5} />
        <path d="M10 -1.800v3.600M15 -1.800v3.600M20 -1.800v3.600" stroke="#2f3d42" strokeWidth={0.8} />
        <path d="M6 .900l2.500-2M16 .900l2.500-2" stroke="#e8f0f0" strokeWidth={0.6} opacity={0.8} />
        {/* As folhas de madeira, abertas e encostadas no muro por fora. */}
        {[
          [2.5, -meia - 2.6, 180, -1],
          [27.5, -meia - 2.6, 0, 1],
        ].map(([px, py, giro, lado]) => (
          <g key={px} transform={`translate(${px},${py}) rotate(${giro}) scale(1,${lado})`}>
            <rect x={0} y={-0.5} width={12} height={4.8} rx={0.7} fill="#7a5233" stroke={TINTA} strokeWidth={0.9} />
            <path d="M.500 1.900h11" stroke="#3d2716" strokeWidth={0.5} />
            <path d="M2.500 -.500v4.800M9 -.500v4.800" stroke="#3d3d42" strokeWidth={1.2} />
          </g>
        ))}
        {[0, 27].map((ox) => (
          <rect key={ox} x={ox} y={-meia - 0.5} width={3} height={meia * 2 + 1} rx={0.8} fill="#8a847a" stroke={TINTA} strokeWidth={0.8} />
        ))}
      </g>
    </g>
  )
}
