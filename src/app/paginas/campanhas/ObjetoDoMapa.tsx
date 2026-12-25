/** Os objetos do mapa, vistos de cima. Cada casa tem 30 × 30; os grandes ocupam mais de uma. */
import { type ReactNode } from 'react'
import { tamanhoDoObjeto, type Objeto, type TipoDeFundo, type TipoDeObjeto } from '../../../mapas/mapa'
import { DESENHO_DO_FUNDO, U } from '../../../mapas/pedra'

/** Degradês usados pelos objetos; `id` separa os de um desenho dos de outro na mesma página. */
export function Degrades({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-madeira`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8e6b4b" />
        <stop offset="1" stopColor="#58402c" />
      </linearGradient>
      <radialGradient id={`${id}-pilar`} cx="0.35" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#c2bcaf" />
        <stop offset="1" stopColor="#5c5750" />
      </radialGradient>
      <filter id={`${id}-sombra`} x="-30%" y="-30%" width="170%" height="170%">
        <feDropShadow dx="1" dy="2" stdDeviation="2" floodOpacity="0.45" />
      </filter>
      <radialGradient id={`${id}-brasa`}>
        <stop offset="0" stopColor="#ffb03a" />
        <stop offset="0.55" stopColor="#b83a12" stopOpacity="0.85" />
        <stop offset="1" stopColor="#5a1606" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-luz`}>
        <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
      </radialGradient>
    </defs>
  )
}

/** A moita do vaso: centro, raio e verde de cada tufo, dos de baixo para os de cima. */
const MOITA: [number, number, number, string][] = [
  [11, 11, 4.6, '#425935'],
  [19.5, 11.5, 4.4, '#425935'],
  [20, 19, 4.6, '#425935'],
  [11, 19.5, 4.4, '#425935'],
  [15.5, 9.5, 3.8, '#536f40'],
  [9.5, 15.5, 3.8, '#536f40'],
  [21, 15, 3.6, '#536f40'],
  [15, 20.5, 3.8, '#536f40'],
  [13, 13.5, 3.8, '#6c8952'],
  [17.5, 16.5, 3.6, '#6c8952'],
  [16.5, 12.5, 2.6, '#83a163'],
  [13, 17, 2.4, '#83a163'],
]

const LINHA = '#3d2e22'
const VEIO = '#3c2b1d'

/** Número entre 0 e 1 que só depende da semente: a mesma peça na mesma casa sai sempre igual. */
function acaso(n: number) {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}

/** Veios, um nó de vez em quando, pregos nas pontas e a quina gasta de um tampo de madeira (tábuas deitadas). */
function Veios({
  x,
  y,
  w,
  h,
  s,
  tabuas = 3,
  pregos = true,
}: {
  x: number
  y: number
  w: number
  h: number
  s: number
  tabuas?: number
  pregos?: boolean
}) {
  const alt = h / tabuas
  return (
    <g fill="none" strokeLinecap="round">
      {Array.from({ length: tabuas }, (_, i) => {
        const topo = y + i * alt
        const r = (k: number) => acaso(s + i * 17 + k)
        const meio = x + w * (0.25 + r(1) * 0.5)
        return (
          <g key={i}>
            {r(2) > 0.5 && <rect x={x + 0.6} y={topo + 0.6} width={w - 1.2} height={alt - 1.2} fill="#1d120a" opacity={0.14} />}
            {i > 0 && <path d={`M${x} ${topo}h${w}`} stroke={VEIO} strokeWidth={0.7} />}
            {[0.3, 0.58, 0.8].map((f, k) => {
              const de = x + 1.5 + r(3 + k) * w * 0.35
              const ate = Math.min(x + w - 1.5, de + w * (0.3 + r(6 + k) * 0.45))
              const yy = topo + alt * f
              return (
                <path
                  key={f}
                  d={`M${de} ${yy}Q${(de + ate) / 2} ${yy + (r(9 + k) - 0.5) * 2.2} ${ate} ${yy}`}
                  stroke={VEIO}
                  strokeWidth={0.32}
                  opacity={0.75}
                />
              )
            })}
            {r(12) > 0.65 && w > 20 && (
              <>
                <ellipse cx={meio} cy={topo + alt / 2} rx={1.5} ry={0.8} fill="#35230f" />
                <ellipse cx={meio} cy={topo + alt / 2} rx={2.9} ry={1.6} stroke={VEIO} strokeWidth={0.3} />
              </>
            )}
            {pregos && [x + 2, x + w - 2].map((px) => <circle key={px} cx={px} cy={topo + alt / 2} r={0.6} fill="#241a12" />)}
            <path d={`M${x + 1 + r(13) * 4} ${topo + 0.7}h${w * (0.25 + r(14) * 0.4)}`} stroke="#d9b98c" strokeWidth={0.45} opacity={0.45} />
          </g>
        )
      })}
    </g>
  )
}

/** Caneca de madeira cintada, vista de cima, com a alça para um lado qualquer. */
function Caneca({ x, y, s }: { x: number; y: number; s: number }) {
  const g = Math.round(acaso(s) * 360)
  return (
    <g transform={`translate(${x},${y}) rotate(${g})`}>
      <path d="M2.400-1.400q2.600 1.400 0 2.800" fill="none" stroke="#8a7250" strokeWidth={0.9} />
      <circle r={2.7} fill="#8a6b47" stroke={LINHA} strokeWidth={0.6} />
      <circle r={1.8} fill={acaso(s + 1) > 0.4 ? '#b58a3e' : '#4a2a1c'} />
      <path d="M-1.200-.4a1.300 1.300 0 0 1 1.600-.9" fill="none" stroke="#e6d9b8" strokeWidth={0.5} />
    </g>
  )
}

/** Prato de estanho com o que sobrou da refeição. */
function Prato({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x},${y}) rotate(${Math.round(acaso(s) * 360)})`}>
      <circle r={5} fill="#b9b5aa" stroke="#5b5853" strokeWidth={0.6} />
      <circle r={3.5} fill="#cdcac0" stroke="#8f8b82" strokeWidth={0.4} />
      {acaso(s + 2) > 0.5 ? (
        <>
          <ellipse cx={-0.6} cy={0.3} rx={2.3} ry={1.6} fill="#a9763f" stroke="#5f3f1f" strokeWidth={0.4} />
          <path d="M-1.800-.4l.8.9M-.4-.8l.8 1" stroke="#d9b073" strokeWidth={0.35} />
        </>
      ) : (
        <>
          <path d="M-2 1.200L1.600-1" stroke="#d9d0bd" strokeWidth={1} strokeLinecap="round" />
          <circle cx={1.6} cy={1.4} r={0.6} fill="#7a5a34" />
          <circle cx={-1.2} cy={-1.3} r={0.5} fill="#7a5a34" />
        </>
      )}
      <path d="M2.400 2.600l2-3.200" stroke="#6b6760" strokeWidth={0.6} />
    </g>
  )
}

function Vela({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <circle r={3.4} fill="#8b7445" stroke={LINHA} strokeWidth={0.5} />
      <path d="M-1.900.2a1.900 1.900 0 1 1 3.8 0q0 2.400-1 1.600t-1.4.2q-1.400.4-1.4-1.8z" fill="#e6dcc0" />
      <path d="M0 .8c-1.200-1-.4-2.4.3-3.400.3 1.3 1.3 2.400-.3 3.400z" fill="#f09a2c" />
      <circle r={5.5} fill="#ffb347" opacity={0.14} />
    </g>
  )
}

/** Pontos de costura. */
const Costura = ({ d }: { d: string }) => <path d={d} fill="none" stroke="#d7bfa0" strokeWidth={0.4} strokeDasharray="1 1.100" opacity={0.7} />

function Forma({ tipo, id, s }: { tipo: TipoDeObjeto; id: string; s: number }) {
  const madeira = `url(#${id}-madeira)`
  switch (tipo) {
    case 'pilar':
      return (
        <>
          <rect x={1} y={1} width={28} height={28} rx={2} fill="#67625b" stroke="#3d2e22" strokeWidth={0.96} />
          <path d="M1 1l6 6M29 1l-6 6M1 29l6-6M29 29l-6-6" stroke="#3d2e22" strokeWidth={0.6} />
          <circle cx={15} cy={15} r={11.5} fill="#aea89c" stroke="#3d2e22" strokeWidth={0.9} />
          <circle cx={15} cy={15} r={7.5} fill={`url(#${id}-pilar)`} stroke="#3d3933" strokeWidth={0.72} />
          {/* Rachaduras, lascas e musgo na base. */}
          <path d="M4 9l3 2-1 3 2 2M22 5l-2 4 2 2M25 22l-3 1-1 3" fill="none" stroke="#3a342b" strokeWidth={0.45} />
          <path d="M9 14q2-6 8-6M12 20q4 3 8-1" fill="none" stroke="#8f877a" strokeWidth={0.5} />
          {[
            [5, 24],
            [7, 26],
            [4, 21],
            [25, 6],
          ].map(([x, y]) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r={1.1} fill="#56653f" opacity={0.8} />
          ))}
        </>
      )
    case 'bau':
      return (
        <>
          <rect x={1.5} y={5} width={27} height={20} rx={3} fill={madeira} stroke="#3d2e22" strokeWidth={0.96} />
          <path d="M3 12h24M3 18.5h24" stroke="#3c2b1d" strokeWidth={0.68} />
          <path d="M7 5v20M23 5v20" stroke="#424246" strokeWidth={2.55} />
          <rect x={12} y={17} width={6} height={7} rx={1} fill="#c2a864" stroke="#604d24" />
          <circle cx={15} cy={20} r={1} fill="#292929" />
          <Veios x={2.5} y={6} w={25} h={18} s={s} tabuas={3} pregos={false} />
          {[7, 23].map((x) => [7, 12.5, 18.5, 23].map((y) => <circle key={`${x},${y}`} cx={x} cy={y} r={0.6} fill="#a9adb3" />))}
          {[
            [2.5, 6],
            [24, 6],
            [2.5, 20.5],
            [24, 20.5],
          ].map(([x, y]) => (
            <rect key={`${x},${y}`} x={x} y={y} width={3.5} height={3.5} fill="#57575d" stroke={LINHA} strokeWidth={0.4} />
          ))}
          <rect x={12} y={17} width={6} height={7} rx={1} fill="#a89160" stroke={LINHA} strokeWidth={0.6} />
          <path d="M15 19.500v2.500" stroke="#1c140d" strokeWidth={1} strokeLinecap="round" />
        </>
      )
    case 'mesa':
      return (
        <>
          {[
            [15, 7],
            [45, 7],
            [15, 53],
            [45, 53],
          ].map(([x, y]) => (
            <g key={`${x},${y}`}>
              <rect x={x! - 7.5} y={y! - 6} width={15} height={12} rx={4} fill="#6e5139" stroke={LINHA} strokeWidth={0.72} />
              <Veios x={x! - 6.5} y={y! - 5} w={13} h={10} s={s + x! + y!} tabuas={2} pregos={false} />
              <path d={`M${x! - 6} ${y! < 30 ? y! - 4.5 : y! + 4.5}h12`} stroke="#3f2e1f" strokeWidth={2.2} strokeLinecap="round" />
            </g>
          ))}
          <rect x={4} y={12} width={52} height={36} rx={3} fill={madeira} stroke={LINHA} strokeWidth={1.08} />
          <Veios x={5} y={13} w={50} h={34} s={s} tabuas={4} />
          <Caneca x={14 + acaso(s) * 6} y={20} s={s + 1} />
          <Caneca x={44} y={36 + acaso(s + 2) * 5} s={s + 3} />
          <Vela x={30} y={30} />
          <g transform={`translate(40,21) rotate(${-20 + acaso(s + 4) * 40})`}>
            <rect x={-3} y={-4} width={6} height={8} rx={0.6} fill="#d9d2c2" stroke="#6b6354" strokeWidth={0.4} />
            <path d="M0-1.500l1.400 1.500L0 1.500-1.400 0z" fill="#8a3f38" />
            <rect x={2} y={-3} width={6} height={8} rx={0.6} fill="#d9d2c2" stroke="#6b6354" strokeWidth={0.4} transform="rotate(18 2 -3)" />
          </g>
        </>
      )
    case 'escada':
      return (
        <>
          <rect x={1} y={1} width={28} height={58} fill="#312d28" stroke="#3d2e22" strokeWidth={0.9} />
          {['#a6a095', '#98928a', '#89847b', '#79746d', '#6a665f', '#5b5851', '#4d4944', '#3e3b36'].map((cor, i) => (
            <rect key={cor} x={3} y={3 + i * 7} width={24} height={6.2} fill={cor} stroke="#3d2e22" strokeWidth={0.59} />
          ))}
          <path
            d={Array.from({ length: 8 }, (_, i) => `M${4 + acaso(s + i) * 16} ${5 + i * 7}l${2 + acaso(s + i + 9) * 3} ${1 + acaso(i) * 2}`).join('')}
            stroke="#2c261f"
            strokeWidth={0.5}
            fill="none"
          />
        </>
      )
    case 'armadilha':
      return (
        <>
          <rect x={3} y={3} width={54} height={54} rx={3} fill="#24201d" stroke="#4b443d" strokeWidth={2.55} />
          {Array.from({ length: 16 }, (_, i) => [12 + (i % 4) * 12, 13 + Math.floor(i / 4) * 12]).map(([x, y]) => (
            <path
              key={`${x},${y}`}
              d={`M${x! - 3.4} ${y! + 4}L${x} ${y! - 5}L${x! + 3.4} ${y! + 4}Z`}
              fill="#c0c2c6"
              stroke="#484848"
              strokeWidth={0.59}
            />
          ))}
        </>
      )
    case 'cama':
      return (
        <>
          <rect x={2} y={1} width={26} height={58} rx={3} fill={madeira} stroke="#3d2e22" strokeWidth={0.96} />
          <rect x={4.5} y={5} width={21} height={51} rx={2} fill="#ccc7bb" />
          <rect x={7} y={8} width={16} height={11} rx={4} fill="#e4dfd4" stroke="#89847b" />
          <path d="M4.5 24h21v30a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2z" fill="#7e4a44" stroke="#4a2925" />
          <path d="M4.5 29h21" stroke="#af965e" strokeWidth={1.7} />
          <Veios x={3} y={1.5} w={24} h={3.5} s={s} tabuas={1} />
          <path d="M9 11q4 2 8 0M11 16q4-2 9 0" fill="none" stroke="#b5ac98" strokeWidth={0.5} />
          <path d="M6 34q8 3 17-1M7 44q6-3 15 1M10 52q5-2 11 0" fill="none" stroke="#4d1c17" strokeWidth={0.6} opacity={0.7} />
          <path d="M8 39q7 2 13-2" fill="none" stroke="#b8766c" strokeWidth={0.5} />
          <Costura d="M6.500 31v22h17v-22M8 9.500h14v8h-14z" />
        </>
      )
    case 'barril':
      return (
        <>
          <circle cx={15} cy={15} r={13} fill={madeira} stroke={LINHA} strokeWidth={0.96} />
          {/* As aduelas em volta, o aro de ferro rebitado e a tampa de tábuas com a rolha. */}
          <path
            d={Array.from(
              { length: 14 },
              (_, i) =>
                `M15 15m${(9 * Math.cos((i * Math.PI) / 7)).toFixed(2)} ${(9 * Math.sin((i * Math.PI) / 7)).toFixed(2)}l${(3.8 * Math.cos((i * Math.PI) / 7)).toFixed(2)} ${(3.8 * Math.sin((i * Math.PI) / 7)).toFixed(2)}`,
            ).join('')}
            stroke={VEIO}
            strokeWidth={0.5}
          />
          <circle cx={15} cy={15} r={9.6} fill="#765535" stroke="#47474d" strokeWidth={1.8} />
          {[20, 110, 200, 290].map((g) => (
            <circle key={g} cx={15 + 9.6 * Math.cos((g * Math.PI) / 180)} cy={15 + 9.6 * Math.sin((g * Math.PI) / 180)} r={0.6} fill="#a9adb3" />
          ))}
          <g transform={`rotate(${Math.round(acaso(s) * 180)} 15 15)`}>
            <path d="M11 7.800v14.400M15 6.400v17.200M19 7.800v14.400" stroke={VEIO} strokeWidth={0.6} />
            <path d="M9 12q1 4 .2 7M13 8q-1 6 .4 12M17.500 10q1 5-.2 11" fill="none" stroke={VEIO} strokeWidth={0.3} />
            <circle cx={17} cy={19} r={1.3} fill="#3f2a18" stroke="#b39568" strokeWidth={0.5} />
          </g>
        </>
      )
    case 'tocha':
      return (
        <>
          <rect x={13} y={14} width={4} height={10} rx={1} fill="#483525" stroke="#3d2e22" />
          <circle cx={15} cy={13} r={6} fill={`url(#${id}-brasa)`} />
          <path d="M11 15c-1-4 2-4 2-9 2 2 1 4 2 5 1-2 1-3 1-4 3 3 2 5 3 7 1-1 1-1 1-2 1 4-1 8-5 8-2 0-4-2-4-5z" fill="#c8481a" opacity={0.9} />
          <path d="M13 15c0-2 1-3 1-6 2 2 1 3 2 4 1-1 1-1 1-2 1 3 1 6-2 6-1 0-2-1-2-2z" fill="#f09a2c" />
          <path d="M14.500 15c0-1 .5-2 .8-3 1 1 1 3 0 3.500z" fill="#ffd98a" />
        </>
      )
    case 'cadeira':
      return (
        <>
          <rect x={6} y={8} width={18} height={18} rx={4} fill={madeira} stroke="#3d2e22" strokeWidth={0.84} />
          <rect x={4} y={3} width={22} height={6} rx={3} fill="#58402c" stroke="#3d2e22" strokeWidth={0.84} />
          <Veios x={7} y={9} w={16} h={16} s={s} tabuas={3} pregos={false} />
          <path d="M7 6h16" stroke="#8a6b4c" strokeWidth={0.6} />
          {[7.5, 22.5].map((x) => (
            <circle key={x} cx={x} cy={6} r={0.9} fill="#3f2e1f" />
          ))}
        </>
      )
    case 'banqueta':
      return (
        <>
          <circle cx={15} cy={15} r={9.5} fill="#58402c" stroke="#3d2e22" strokeWidth={0.84} />
          <circle cx={15} cy={15} r={6.5} fill="#7c3e3a" />
          <circle cx={13} cy={13} r={2.2} fill="#9f5a53" />
          <circle cx={15} cy={15} r={5.3} fill="none" stroke="#d7bfa0" strokeWidth={0.35} strokeDasharray="1 1.100" opacity={0.7} />
          {Array.from({ length: 10 }, (_, i) => (
            <circle key={i} cx={15 + 8 * Math.cos((i * Math.PI) / 5)} cy={15 + 8 * Math.sin((i * Math.PI) / 5)} r={0.55} fill="#b39568" />
          ))}
        </>
      )
    // Encosto alto atrás, um braço de cada lado, a almofada no meio e os pés da frente.
    case 'poltrona':
      return (
        <>
          {[4, 22].map((x) => (
            <rect key={x} x={x} y={25} width={4} height={4} rx={1} fill="#3f2e1f" stroke="#3d2e22" />
          ))}
          <rect x={3} y={1} width={24} height={10} rx={4} fill="#7e4a44" stroke="#3d2e22" strokeWidth={0.84} />
          {[1, 22].map((x) => (
            <rect key={x} x={x} y={7} width={7} height={20} rx={3.5} fill="#6e3e39" stroke="#3d2e22" strokeWidth={0.84} />
          ))}
          <rect x={8} y={11} width={14} height={15} rx={2.5} fill="#9f5a53" stroke="#3d2e22" strokeWidth={0.72} />
          <path d="M6 4.500h18" stroke="#b1706a" strokeWidth={0.96} strokeLinecap="round" />
          {/* Capitonê no encosto e costuras na almofada e nos braços. */}
          <path d="M6 3l4 5 4-5 4 5 4-5" fill="none" stroke="#5e342f" strokeWidth={0.45} />
          {[10, 18].map((x) => (
            <circle key={x} cx={x} cy={7.5} r={0.8} fill="#4a2723" />
          ))}
          <circle cx={14} cy={4} r={0.8} fill="#4a2723" />
          <Costura d="M9.500 12.500h11v12h-11zM4.500 10v14M25.500 10v14" />
          <path d="M11 20q4 2 8-1" fill="none" stroke="#7e4a44" strokeWidth={0.6} />
        </>
      )
    case 'banco':
      return (
        <>
          {[5, 49].map((x) => [6, 22].map((y) => <rect key={`${x},${y}`} x={x} y={y} width={6} height={6} rx={1} fill="#3f2e1f" stroke="#3d2e22" />))}
          <rect x={2} y={2} width={56} height={5} rx={2} fill="#624731" stroke="#3d2e22" strokeWidth={0.84} />
          {[10, 18].map((y) => (
            <rect key={y} x={2} y={y} width={56} height={6.5} rx={1.5} fill={madeira} stroke="#3d2e22" strokeWidth={0.84} />
          ))}
          <path d="M8 2v5M52 2v5" stroke="#3d2e22" strokeWidth={2.04} />
          {[2.8, 10.8, 18.8].map((y, i) => (
            <Veios key={y} x={3} y={y} w={54} h={i ? 5 : 3.5} s={s + i * 5} tabuas={1} />
          ))}
        </>
      )
    case 'mesa-redonda':
      return (
        <>
          {[0, 90, 180, 270].map((g) => (
            <g key={g} transform={`rotate(${g + Math.round((acaso(s + g) - 0.5) * 14)} 30 30)`}>
              <rect x={23} y={4} width={14} height={13} rx={4} fill="#6e5139" stroke={LINHA} strokeWidth={0.72} />
              <Veios x={24} y={7} w={12} h={9} s={s + g} tabuas={2} pregos={false} />
              <rect x={21} y={2} width={18} height={5} rx={2.5} fill="#58402c" stroke={LINHA} />
            </g>
          ))}
          <circle cx={30} cy={30} r={19} fill={madeira} stroke={LINHA} strokeWidth={1.08} />
          <path d="M16.800 16.500v27M23.500 12.200v35.600M30 11v38M36.500 12.200v35.600M43.200 16.500v27" stroke={VEIO} strokeWidth={0.6} />
          <path
            d="M14 24q1 7-.3 13M19.500 16q-1 10 .5 18M26 14q1.500 9-.5 16M27 36q-1 6 .5 11M33.500 20q1 10-.6 22M40 16q-1 8 .4 14M46 26q.6 5-.4 9"
            fill="none"
            stroke={VEIO}
            strokeWidth={0.32}
          />
          <ellipse cx={40} cy={38} rx={1} ry={2} fill="#35230f" />
          <circle cx={30} cy={30} r={17} fill="none" stroke="#d9b98c" strokeWidth={0.45} strokeDasharray="14 9 6 11" opacity={0.4} />
          <Prato x={23} y={23} s={s + 1} />
          <Caneca x={38} y={24} s={s + 2} />
          <Caneca x={24} y={39} s={s + 3} />
          <Vela x={33} y={33} />
        </>
      )
    case 'mesa-comprida':
      return (
        <>
          {[2, 47].map((y) => (
            <g key={y}>
              <rect x={8} y={y} width={74} height={11} rx={3} fill="#6e5139" stroke={LINHA} strokeWidth={0.78} />
              <Veios x={9} y={y + 1} w={72} h={9} s={s + y} tabuas={1} />
            </g>
          ))}
          <rect x={4} y={16} width={82} height={28} rx={3} fill={madeira} stroke={LINHA} strokeWidth={1.08} />
          <Veios x={5} y={17} w={80} h={26} s={s} tabuas={3} />
          <Prato x={17} y={23} s={s + 1} />
          <Caneca x={26} y={21} s={s + 2} />
          <Prato x={46} y={37} s={s + 3} />
          <Caneca x={56} y={36} s={s + 4} />
          <Prato x={70} y={23} s={s + 6} />
          <Caneca x={79} y={26} s={s + 7} />
          <Vela x={36} y={29} />
          <g transform="translate(58,26) rotate(-14)">
            <ellipse rx={6} ry={3.2} fill="#a9763f" stroke="#5f3f1f" strokeWidth={0.6} />
            <path d="M-3-1.500l1.500 2.500M0-2l1.500 3M3-1.500l1 2.500" stroke="#d9b073" strokeWidth={0.6} />
          </g>
          {[
            [30, 37],
            [32.5, 35.5],
            [63, 31],
            [21, 32],
          ].map(([x, y]) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r={0.55} fill="#c99d62" />
          ))}
        </>
      )
    // Balcão: tampo de mogno bem escuro com friso de latão, para se destacar do assoalho, e a frente almofadada.
    case 'balcao':
      return (
        <>
          <rect x={0} y={2} width={30} height={26} fill="#3d2e22" />
          {[2, 17].map((x) => (
            <rect key={x} x={x} y={3.5} width={11} height={4} rx={1} fill="#482b22" />
          ))}
          <rect x={0} y={9} width={30} height={17} fill="#61372e" />
          <path d="M0 16h30M0 21h30" stroke="#4f2b24" strokeWidth={0.68} />
          <path d="M0 11h30" stroke="#c9ad69" strokeWidth={1.7} />
          <path d="M0 2h30M0 9h30M0 26h30M0 28h30" stroke="#3d2e22" strokeWidth={0.9} />
          <Veios x={0} y={12} w={30} h={13} s={s} tabuas={2} pregos={false} />
          {acaso(s) > 0.45 && <Caneca x={6 + acaso(s + 1) * 18} y={18} s={s + 2} />}
          {acaso(s + 3) > 0.45 && (
            <g transform={`translate(${8 + acaso(s + 4) * 14},${20 + acaso(s + 5) * 2})`}>
              <circle r={3} fill="#3f5a44" stroke="#1f2e22" strokeWidth={0.6} />
              <circle r={1.2} fill="#8a7250" />
              <path d="M-1.900-.6a2 2 0 0 1 1.400-1.4" fill="none" stroke="#b9d0bc" strokeWidth={0.5} />
            </g>
          )}
        </>
      )
    case 'balcao-canto':
      return (
        <>
          <path d="M0 2H28V30H2V28H0Z" fill="#3d2e22" />
          <rect x={2} y={3.5} width={12} height={4} rx={1} fill="#482b22" />
          <rect x={22.5} y={14} width={4} height={13} rx={1} fill="#482b22" />
          <path d="M0 9H21V30H4V26H0Z" fill="#61372e" />
          <path d="M0 16h14v14M0 21h9v9" fill="none" stroke="#4f2b24" strokeWidth={0.68} />
          <path d="M0 11h19v19" fill="none" stroke="#c9ad69" strokeWidth={1.7} />
          <path d="M0 2H28V30M0 9H21V30M0 26H4V30M0 28H2V30" fill="none" stroke="#3d2e22" strokeWidth={0.9} />
          <path d="M2 14h9M5 18.500h7M2 23.500h4M14 23v5M17.500 18v10" fill="none" stroke="#4f2b24" strokeWidth={0.4} />
          {acaso(s) > 0.35 && <Caneca x={9} y={17} s={s + 2} />}
        </>
      )
    case 'lareira':
      return (
        <>
          <rect x={1} y={1} width={58} height={27} rx={3} fill="#6d6a65" stroke="#241f1b" strokeWidth={0.96} />
          <path d="M11 1v8M23 1v8M37 1v8M49 1v8M1 9h58M1 18h9M50 18h9" stroke="#3e3a35" />
          {/* Pedra por pedra, com as juntas tortas, e a fuligem em volta da boca. */}
          {[
            [2, 2, 8.5, 6.5],
            [12, 2.5, 10, 5.5],
            [24, 2, 12.5, 6],
            [38, 2.5, 10, 5.5],
            [50, 2, 8, 6.5],
            [2, 10, 7.5, 7.5],
            [2, 19, 7.5, 7.5],
            [50.5, 10, 7.5, 7],
            [50.5, 18.5, 7.5, 8],
          ].map(([x, y, w, h], i) => (
            <g key={i}>
              <rect x={x} y={y} width={w} height={h} rx={2} fill={['#7b776f', '#66625c', '#726a60'][i % 3]} />
              <path d={`M${x! + 1.5} ${y! + 1}h${w! * 0.5}`} stroke="#a09b90" strokeWidth={0.6} />
              <circle cx={x! + w! * (0.3 + acaso(i) * 0.5)} cy={y! + h! * 0.65} r={0.5} fill="#45413b" />
            </g>
          ))}
          <path d="M13 9q4-5 8-2t9-3q6 1 9 4t9 1" fill="none" stroke="#241f1b" strokeWidth={2.5} opacity={0.35} />
          <rect x={10} y={9} width={40} height={19} rx={2} fill="#201915" />
          {/* Brasa no fundo, duas achas queimadas em cruz e chamas finas, sem contorno. */}
          <ellipse cx={30} cy={22} rx={17} ry={7} fill={`url(#${id}-brasa)`} />
          <path d="M16 25.500L40 18M21 17.500L45 25" stroke="#2f221b" strokeWidth={3.82} strokeLinecap="round" />
          <path d="M19 24.500l6-1.800M31 21l5-1.500M25 19l5 1.700M36 22.500l5 1.500" stroke="#e2621b" strokeWidth={0.68} strokeLinecap="round" />
          <path
            d="M23 23c-2-4 1-5 1-9 2 3 1 4 3 5 0-4 3-5 2-9 3 3 2 6 4 8 1-2 1-3 1-4 3 4 1 5 2 8 1-1 2-2 2-3 2 5-2 8-7 8s-7-1-8-4z"
            fill="#c8481a"
            opacity={0.85}
          />
          <path d="M26 24c-1-3 1-3 1-6 2 2 1 3 2 3 0-3 2-4 2-7 2 3 1 5 2 7 1-1 1-2 1-3 2 4 0 7-3 7s-4 0-5-1z" fill="#f09a2c" opacity={0.9} />
          <path d="M29 24c-1-2 1-3 1-5 2 2 2 4 1 5z" fill="#ffd98a" />
          <path d="M22 13h0M37 11h0M34 15h0" stroke="#ffb45a" strokeWidth={0.72} strokeLinecap="round" />
          <ellipse cx={30} cy={26} rx={30} ry={20} fill={`url(#${id}-luz)`} />
          {/* Lenha cortada ao lado. */}
          {[
            [53, 29],
            [57, 28],
            [55.5, 32],
          ].map(([x, y]) => (
            <g key={`${x},${y}`}>
              <circle cx={x} cy={y} r={2.3} fill="#a07a4e" stroke="#3f2a18" strokeWidth={0.9} />
              <circle cx={x} cy={y} r={0.9} fill="none" stroke="#6b4a2a" strokeWidth={0.35} />
            </g>
          ))}
        </>
      )
    case 'estante': {
      const CORES = ['#7e4a44', '#49654d', '#4a596f', '#998151', '#674a69', '#8a6b47']
      // Livros de larguras e alturas diferentes, um tombado de vez em quando, um vão com pote ou pergaminhos.
      const livros: ReactNode[] = []
      let x = 3.5
      for (let i = 0; x < 43; i++) {
        const w = 1.9 + acaso(s + i) * 2.4
        const h = 9 + acaso(s + i + 40) * 4.5
        const tombado = acaso(s + i + 80) > 0.86
        livros.push(
          <g key={i} transform={tombado ? `rotate(-14 ${x + w} 17)` : undefined}>
            <rect x={x} y={17 - h} width={w} height={h} fill={CORES[Math.floor(acaso(s + i + 7) * CORES.length)]} stroke={LINHA} strokeWidth={0.45} />
            <path d={`M${x + 0.4} ${19 - h}h${w - 0.8}M${x + 0.4} 15h${w - 0.8}`} stroke="#cdb88d" strokeWidth={0.45} />
          </g>,
        )
        x += w + (tombado ? 1.8 : 0.3)
      }
      return (
        <>
          <rect x={1} y={2} width={58} height={17} rx={2} fill="#553e2a" stroke={LINHA} strokeWidth={0.96} />
          <rect x={3} y={3.5} width={54} height={14} fill="#2f2117" />
          {livros}
          <g transform="translate(50,13)">
            <circle r={3.6} fill="#8d7a64" stroke={LINHA} strokeWidth={0.6} />
            <ellipse cy={-1} rx={2} ry={1.3} fill="#2f2117" />
          </g>
          {[4.5, 7.5].map((y) => (
            <g key={y}>
              <rect x={45} y={y} width={11} height={2.4} rx={1.2} fill="#d3c6a4" stroke="#6b6354" strokeWidth={0.4} />
              <path d={`M50 ${y}v2.400`} stroke="#8a3f38" strokeWidth={0.7} />
            </g>
          ))}
          <path d="M2 18h56" stroke="#8a6b4c" strokeWidth={0.6} />
        </>
      )
    }
    case 'tapete':
      return (
        <>
          <path d={Array.from({ length: 11 }, (_, i) => `M${7 + i * 4.6} 1v6M${7 + i * 4.6} 83v6`).join('')} stroke="#c8bda4" strokeWidth={0.72} />
          <rect x={3} y={6} width={54} height={78} rx={2} fill="#6d3634" stroke="#3d2e22" strokeWidth={0.9} />
          <rect x={7} y={10} width={46} height={70} fill="none" stroke="#ad9264" strokeWidth={1.7} />
          <rect x={12} y={15} width={36} height={60} fill="none" stroke="#3e283c" strokeWidth={2.55} />
          <path d="M30 22l15 23-15 23-15-23z" fill="#ad9264" stroke="#3d2e22" />
          <circle cx={30} cy={45} r={7} fill="#3e283c" stroke="#cdb88d" strokeWidth={0.9} />
          {/* Barra de losangos, flores nos cantos, trama e um canto puído. */}
          <path
            d={Array.from(
              { length: 13 },
              (_, i) => `M9.500 ${15 + i * 5}l1.400 1.800-1.4 1.800-1.4-1.800zM50.500 ${15 + i * 5}l1.400 1.8-1.4 1.8-1.4-1.8z`,
            ).join('')}
            fill="#cdb88d"
          />
          <path
            d={Array.from(
              { length: 8 },
              (_, i) => `M${15 + i * 4.2} 11l1.800 1.400-1.8 1.400-1.8-1.400zM${15 + i * 4.2} 76l1.8 1.4-1.8 1.4-1.8-1.4z`,
            ).join('')}
            fill="#cdb88d"
          />
          {[
            [17, 21],
            [43, 21],
            [17, 69],
            [43, 69],
          ].map(([x, y]) => (
            <g key={`${x},${y}`}>
              {[0, 90, 180, 270].map((g) => (
                <ellipse key={g} cx={x} cy={y! - 2.3} rx={1.1} ry={2} fill="#ad9264" transform={`rotate(${g} ${x} ${y})`} />
              ))}
              <circle cx={x} cy={y} r={1} fill="#3e283c" />
            </g>
          ))}
          <path d="M30 27l12 18-12 18-12-18z" fill="none" stroke="#6d3634" strokeWidth={0.8} />
          <path d={Array.from({ length: 24 }, (_, i) => `M4 ${8 + i * 3.2}h52`).join('')} stroke="#1d120a" strokeWidth={0.35} opacity={0.22} />
          <path d="M5 70q7 3 6 8t6 5H5z" fill="#c8bda4" opacity={0.16} />
        </>
      )
    // Vaso de barro visto de cima, com a borda à mostra, e uma moita de folhas redondas dentro.
    case 'vaso':
      return (
        <>
          <circle cx={15} cy={15} r={12.5} fill="#9c6b54" stroke="#3d2e22" strokeWidth={0.84} />
          <circle cx={15} cy={15} r={9.5} fill="#3c2c20" stroke="#704838" strokeWidth={0.6} />
          {MOITA.map(([x, y, r, cor]) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={cor} stroke="#3d2e22" strokeWidth={0.59} />
          ))}
          {/* Nervura em cada folha e lasca na borda do vaso. */}
          {MOITA.map(([x, y, r]) => (
            <path
              key={`n${x},${y}`}
              d={`M${x - r * 0.55} ${y + r * 0.45}Q${x} ${y} ${x + r * 0.5} ${y - r * 0.55}`}
              fill="none"
              stroke="#a9c48a"
              strokeWidth={0.4}
              opacity={0.6}
            />
          ))}
          <path d="M4 9l2.500 1.500L5 13M24 23l-2 .5" fill="none" stroke="#5f3a28" strokeWidth={0.6} />
        </>
      )
  }
}

/** Peças baixas e largas têm sombra retangular; as recortadas, a sombra do próprio desenho; tocha, armadilha, tapete e balcão, nenhuma. */
const COM_BLOCO: TipoDeObjeto[] = ['pilar', 'bau', 'mesa', 'escada', 'cama', 'barril']
const SEM_SOMBRA: TipoDeObjeto[] = ['tocha', 'armadilha', 'tapete', 'balcao', 'balcao-canto']

const REDONDOS: TipoDeObjeto[] = ['barril', 'pilar', 'vaso', 'banqueta', 'mesa-redonda']

export interface ObjetoPosto extends Objeto {
  /** Deslocamento dentro da casa (a tocha encosta no muro). */
  dx?: number
  dy?: number
  /** Quanto o muro toma de cada lado; a peça encolhe para não entrar nele. */
  folga?: { cima: number; baixo: number; esquerda: number; direita: number }
}

export function DesenhoDoObjeto({ o, id }: { o: ObjetoPosto; id: string }) {
  const t = tamanhoDoObjeto(o.tipo)
  const giro = o.giro ?? 0
  const [l, a] = giro % 2 ? [t.a, t.l] : [t.l, t.a]
  // Gira em volta do canto e traz de volta para as casas ocupadas.
  const volta = [undefined, `translate(${l * U},0) rotate(90)`, `translate(${l * U},${a * U}) rotate(180)`, `translate(0,${a * U}) rotate(270)`][giro]
  const f = o.folga ?? { cima: 0, baixo: 0, esquerda: 0, direita: 0 }
  let ex = (l * U - f.esquerda - f.direita) / (l * U)
  let ey = (a * U - f.cima - f.baixo) / (a * U)
  // Peça redonda encolhe por igual, para não virar oval.
  if (REDONDOS.includes(o.tipo)) ex = ey = Math.min(ex, ey)
  const x = o.x * U + (o.dx ?? 0) + f.esquerda + (l * U * (1 - ex) - f.esquerda - f.direita) / 2
  const y = o.y * U + (o.dy ?? 0) + f.cima + (a * U * (1 - ey) - f.cima - f.baixo) / 2
  const escala = `scale(${ex},${ey})`
  return (
    <g transform={`translate(${x},${y}) ${escala}`} className="mapa__objeto">
      <title>{t.nome}</title>
      {COM_BLOCO.includes(o.tipo) && <rect x={3} y={5} width={l * U - 3} height={a * U - 4} rx={U / 3} fill="#0b0b0b" opacity={0.25} />}
      <g filter={COM_BLOCO.includes(o.tipo) || SEM_SOMBRA.includes(o.tipo) ? undefined : `url(#${id}-sombra)`}>
        <g transform={volta}>
          <Forma tipo={o.tipo} id={id} s={o.x * 31 + o.y * 57} />
        </g>
      </g>
    </g>
  )
}

/** O quadro de um ícone do menu: todos quadrados, do mesmo tamanho e com o mesmo piso. */
function Quadro({ x = 0, y = 0, lado = U, children }: { x?: number; y?: number; lado?: number; children: ReactNode }) {
  return (
    <svg className="mapa__amostra" viewBox={`${x} ${y} ${lado} ${lado}`} aria-hidden="true" focusable="false">
      <rect x={x} y={y} width={lado} height={lado} fill="#8c867c" />
      {children}
    </svg>
  )
}

/** Um pedaço do fundo (para o menu). */
export function AmostraDoFundo({ tipo }: { tipo: TipoDeFundo }) {
  const { base, manchas, traco } = DESENHO_DO_FUNDO[tipo]
  return (
    <Quadro>
      <rect width={U} height={U} fill={base} />
      {[
        [7, 7, 5, 3],
        [22, 12, 4, 3],
        [12, 23, 6, 4],
      ].map(([x, y, rx, ry], i) => manchas[i] && <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill={manchas[i]} />)}
      {traco && <path d={`M5 16${traco.d}M16 8${traco.d}M13 27${traco.d}`} fill="none" stroke={traco.cor} strokeWidth={0.96} />}
    </Quadro>
  )
}
