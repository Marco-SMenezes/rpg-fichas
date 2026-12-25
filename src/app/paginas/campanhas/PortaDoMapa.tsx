/** A porta vista de cima, encaixada na borda da casa: fechada no vão, aberta girada na dobradiça. */
import type { TipoDePorta } from '../../../mapas/mapa'
import { U } from '../../../mapas/pedra'

const TINTA = '#1b120a'

/** Puxador de ferro: uma barrinha de cada lado da folha. */
function Puxador({ x }: { x: number }) {
  return <path d={`M${x} -5.500h-5M${x} 5.500h-5`} fill="none" stroke={TINTA} strokeWidth={2.4} strokeLinecap="round" />
}

/** A folha da porta, de 0 a `w`, deitada sobre a borda. */
function Folha({ tipo, w, id }: { tipo: TipoDePorta; w: number; id: string }) {
  switch (tipo) {
    case 'ferro':
      return (
        <>
          <rect y={-4} width={w} height={8} rx={1} fill="#6d7078" stroke={TINTA} />
          <path d={`M1 0h${w - 2}`} stroke="#41434a" strokeWidth={1.4} />
          {[0.18, 0.4, 0.6, 0.82].map((f) => (
            <path key={f} d={`M${w * f} -2h0M${w * f} 2h0`} stroke="#d6d8dc" strokeWidth={1.8} strokeLinecap="round" />
          ))}
        </>
      )
    case 'grade':
      return (
        <>
          <rect y={-1.5} width={w} height={3} fill="#3c3c44" stroke={TINTA} />
          {Array.from({ length: 6 }, (_, i) => (
            <circle key={i} cx={2 + i * ((w - 4) / 5)} cy={0} r={2} fill="#8b8f99" stroke={TINTA} />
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
    default:
      return (
        <>
          <rect y={-4} width={w} height={8} rx={1} fill={`url(#${id}-madeira)`} stroke={TINTA} />
          <path d={`M${w / 3} -4v8M${(2 * w) / 3} -4v8`} stroke="#4a2c12" strokeWidth={0.8} />
          <path d="M2.500 -4.500v9" stroke="#3c3c44" strokeWidth={3} />
        </>
      )
  }
}

export function PortaDoMapa({ chave, tipo, aberta, id }: { chave: string; tipo: TipoDePorta; aberta: boolean; id: string }) {
  const [x, y, d] = chave.split(',')
  const dupla = tipo === 'dupla'
  const comPuxador = tipo !== 'secreta' && tipo !== 'grade'
  const w = dupla ? 11 : 22
  const folha = (
    <>
      <Folha tipo={tipo} w={w} id={id} />
      {comPuxador && <Puxador x={w - 2} />}
    </>
  )
  return (
    <g
      className={`mapa__porta mapa__porta--${aberta ? 'aberta' : 'fechada'}`}
      transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}
    >
      {aberta && !dupla && <path d="M26 0A22 22 0 0 1 4 22" fill="none" stroke="#f4ecdd" strokeDasharray="3 2.500" opacity={0.8} />}
      <g transform={aberta ? 'translate(4,3) rotate(80)' : 'translate(4,0)'}>{folha}</g>
      {dupla && <g transform={aberta ? 'translate(26,3) rotate(100) scale(1,-1)' : 'translate(26,0) scale(-1,1)'}>{folha}</g>}
      {/* Batentes de pedra dos dois lados do vão. */}
      {[-4, 26].map((bx) => (
        <rect key={bx} x={bx} y={-8} width={8} height={16} rx={2} fill="#8b8274" stroke={TINTA} />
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
