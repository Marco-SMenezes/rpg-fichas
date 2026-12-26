/** A porta vista de cima, encaixada na borda da casa: fechada no vão, aberta girada na dobradiça. */
import type { TipoDePorta } from '../../../mapas/mapa'
import { U } from '../../../mapas/pedra'

const TINTA = '#3d2e22'
const FERRO = '#4b4a4e'

/** Cravos de ferro, com o brilho de um lado. */
function Cravos({ xs, ys }: { xs: number[]; ys: number[] }) {
  return (
    <>
      {xs.map((x) =>
        ys.map((y) => (
          <g key={`${x},${y}`}>
            <circle cx={x} cy={y} r={0.9} fill="#2a2a2e" />
            <circle cx={x - 0.25} cy={y - 0.25} r={0.35} fill="#c4c6ca" />
          </g>
        )),
      )}
    </>
  )
}

/** Puxador de ferro: uma barrinha de cada lado da folha. */
function Puxador({ x }: { x: number }) {
  return (
    <>
      <path d={`M${x} -6h-4M${x} 6h-4`} fill="none" stroke="#2a2a2e" strokeWidth={2.2} strokeLinecap="round" />
      <path d={`M${x - 0.3} -6.400h-3M${x - 0.3} 5.600h-3`} fill="none" stroke="#9a9ca2" strokeWidth={0.6} strokeLinecap="round" />
    </>
  )
}

/** A folha da porta, de 0 a `w`, deitada sobre a borda. */
function Folha({ tipo, w, id }: { tipo: TipoDePorta; w: number; id: string }) {
  switch (tipo) {
    case 'ferro':
      return (
        <>
          <rect y={-4.8} width={w} height={9.6} rx={1} fill="#6b6c70" stroke={TINTA} strokeWidth={0.9} />
          <path d={`M1 -3.600h${w - 2}`} stroke="#a9abb0" strokeWidth={0.6} />
          {[0.06, 0.45, 0.84].map((f) => (
            <rect key={f} x={w * f} y={-4.8} width={w * 0.1} height={9.6} fill={FERRO} stroke={TINTA} strokeWidth={0.4} />
          ))}
          <Cravos xs={[0.11, 0.5, 0.89].map((f) => w * f)} ys={[-3, 0, 3]} />
          {/* Ferrugem. */}
          <path
            d={`M${w * 0.24} 2.500q3 1 5-.5M${w * 0.68} -2q2-1 3 .5`}
            fill="none"
            stroke="#8a5334"
            strokeWidth={1.2}
            strokeLinecap="round"
            opacity={0.7}
          />
        </>
      )
    case 'grade':
      return (
        <>
          <rect y={-1.6} width={w} height={3.2} rx={0.6} fill={FERRO} stroke={TINTA} strokeWidth={0.6} />
          <path d={`M1 -.700h${w - 2}`} stroke="#8c8e94" strokeWidth={0.5} />
          {Array.from({ length: 6 }, (_, i) => 2 + i * ((w - 4) / 5)).map((x) => (
            <g key={x}>
              <circle cx={x} cy={0} r={2.2} fill="#77797f" stroke={TINTA} strokeWidth={0.6} />
              <circle cx={x - 0.6} cy={-0.6} r={0.7} fill="#cfd1d5" />
            </g>
          ))}
        </>
      )
    case 'secreta':
      return (
        <>
          {/* Blocos de pedra que se confundem com o muro, com uma fresta e o arrasto no chão. */}
          {[
            [0, 8],
            [8, 7],
            [15, w - 15],
          ].map(([x, l], i) => (
            <g key={x}>
              <rect x={x} y={-5} width={l} height={10} rx={1.8} fill={['#7b776f', '#66625c', '#726a60'][i]} stroke={TINTA} strokeWidth={0.7} />
              <path d={`M${x! + 1.5} -3.500h${l! * 0.5}`} stroke="#a09b90" strokeWidth={0.6} />
            </g>
          ))}
          <path d={`M${w * 0.34} -5l1.500 3-1 3.500 1.500 3.500`} fill="none" stroke="#1c1712" strokeWidth={0.9} />
          <path d={`M2 7q${w / 2} 2.500 ${w - 4} 0`} fill="none" stroke="#2a1c10" strokeWidth={0.5} opacity={0.5} />
        </>
      )
    default:
      return (
        <>
          <rect y={-4.8} width={w} height={9.6} rx={0.8} fill={`url(#${id}-madeira)`} stroke={TINTA} strokeWidth={0.9} />
          {/* Tábuas, veios e as dobradiças de ferro abraçando a folha. */}
          <path d={`M.500 -1.600h${w - 1}M.500 1.600h${w - 1}`} stroke="#3c2b1d" strokeWidth={0.6} />
          <path
            d={`M${w * 0.3} -3.200q${w * 0.15} -.8 ${w * 0.34} 0M${w * 0.2} 0q${w * 0.2} .9 ${w * 0.42} 0M${w * 0.4} 3.200q${w * 0.14} -.7 ${w * 0.3} 0`}
            fill="none"
            stroke="#3c2b1d"
            strokeWidth={0.35}
          />
          <path d={`M1 -4h${w * 0.55}`} stroke="#d9b98c" strokeWidth={0.45} opacity={0.6} />
          {(w > 12 ? [1.5, w - 7] : [1.5]).map((x) => (
            <rect key={x} x={x} y={-5.2} width={2.6} height={10.4} rx={0.5} fill={FERRO} stroke={TINTA} strokeWidth={0.4} />
          ))}
          <Cravos xs={w > 12 ? [2.8, w - 5.7] : [2.8]} ys={[-3.2, 0, 3.2]} />
        </>
      )
  }
}

/** Batente: um bloco de cantaria chanfrado, com brilho e uma lasca. */
function Batente({ x }: { x: number }) {
  return (
    <g>
      <rect x={x} y={-8} width={8} height={16} rx={1.8} fill="#7b766c" stroke={TINTA} />
      <rect x={x + 1.4} y={-6.6} width={5.2} height={13.2} rx={1} fill="#918b80" />
      <path d={`M${x + 2} -5.500h3.500M${x + 2} -5.500v5`} stroke="#b8b2a5" strokeWidth={0.6} />
      <path d={`M${x + 6} 2l-1.800 1.500 .8 2.500`} fill="none" stroke="#57524a" strokeWidth={0.5} />
    </g>
  )
}

export function PortaDoMapa({ chave, tipo, aberta, id }: { chave: string; tipo: TipoDePorta; aberta: boolean; id: string }) {
  const [x, y, d] = chave.split(',')
  const dupla = tipo === 'dupla'
  const comPuxador = tipo !== 'secreta' && tipo !== 'grade'
  const w = dupla ? 11 : 22
  const folha = (
    <>
      <Folha tipo={tipo} w={w} id={id} />
      {comPuxador && <Puxador x={w - 0.5} />}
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
        <Batente key={bx} x={bx} />
      ))}
    </g>
  )
}

/** Janela na parede: caixilho de madeira, quatro vidros com reflexo e o peitoril de pedra. */
export function JanelaDoMapa({ chave }: { chave: string }) {
  const [x, y, d] = chave.split(',')
  return (
    <g className="mapa__janela" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}>
      <rect x={1} y={-7} width={28} height={14} rx={1.5} fill="#7b766c" stroke={TINTA} />
      <rect x={3} y={-5} width={24} height={10} rx={1} fill="#6e5139" stroke={TINTA} strokeWidth={0.7} />
      <path d="M4 -4h22M5 4h8M17 4h7" stroke="#a98660" strokeWidth={0.45} />
      {[5, 15.6].map((vx) => (
        <g key={vx}>
          <rect x={vx} y={-3} width={9.4} height={6} fill="#8fb0bd" stroke="#344a55" strokeWidth={0.6} />
          <path d={`M${vx + 4.7} -3v6`} stroke="#344a55" strokeWidth={0.6} />
          <path d={`M${vx + 1} 1.800l2.500-3.600M${vx + 6} 1.500l1.800-2.600`} stroke="#e8f2f4" strokeWidth={0.6} opacity={0.75} />
        </g>
      ))}
      <circle cx={15} cy={0} r={0.8} fill="#8f7a4c" />
    </g>
  )
}
