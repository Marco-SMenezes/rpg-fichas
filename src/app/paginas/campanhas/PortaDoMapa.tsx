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

export function PortaDoMapa({ chave, tipo, aberta }: { chave: string; tipo: TipoDePorta; aberta: boolean }) {
  const [x, y, d] = chave.split(',')
  const dupla = tipo === 'dupla'
  const comPuxador = tipo !== 'secreta' && tipo !== 'grade'
  const w = dupla ? 13.5 : 27
  const folha = (
    <>
      <Folha tipo={tipo} w={w} />
      {comPuxador && <Puxador x={w - 0.8} />}
    </>
  )
  // Aberta, a folha gira para fora e começa na face do muro: não entra nele.
  return (
    <g
      className={`mapa__porta mapa__porta--${aberta ? 'aberta' : 'fechada'}`}
      transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}
    >
      {aberta && !dupla && <path d="M28.500 7.500A27 27 0 0 1 5.700 34.500" fill="none" stroke="#f4ecdd" strokeDasharray="3 2.500" opacity={0.7} />}
      <g transform={aberta ? 'translate(5.7,7.5) rotate(90)' : 'translate(1.5,0)'}>{folha}</g>
      {dupla && <g transform={aberta ? 'translate(24.3,7.5) rotate(90) scale(1,-1)' : 'translate(28.5,0) scale(-1,1)'}>{folha}</g>}
      {/* Batentes finos, da espessura do muro. */}
      {[-1.5, 28.5].map((bx) => (
        <g key={bx}>
          <rect x={bx} y={-7} width={3} height={14} rx={0.8} fill="#8a847a" stroke={TINTA} strokeWidth={0.8} />
          <path d={`M${bx + 1} -5.500v4`} stroke="#b4ada0" strokeWidth={0.6} />
        </g>
      ))}
    </g>
  )
}

/** Janela na parede: caixilho de madeira e vidro, com o montante no meio. */
export function JanelaDoMapa({ chave }: { chave: string }) {
  const [x, y, d] = chave.split(',')
  return (
    <g className="mapa__janela" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}>
      <rect x={2} y={-6} width={26} height={12} rx={1.5} fill="#6a421f" stroke={TINTA} />
      <rect x={5} y={-3.5} width={20} height={7} fill="#a9d0e3" stroke="#31536a" />
      <path d="M15 -3.500v7M5 0h20" stroke="#31536a" />
      <path d="M7 -2l4 0M17 -2l4 0" stroke="#fff" opacity={0.8} />
    </g>
  )
}
