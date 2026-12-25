/** Os objetos do mapa, vistos de cima. Cada casa tem 30 × 30; os grandes ocupam mais de uma. */
import { useId, type ReactNode } from 'react'
import { tamanhoDoObjeto, type Objeto, type TipoDeFundo, type TipoDeObjeto } from '../../../mapas/mapa'
import { CORES_DA_LAJE, CORES_DO_MURO, DESENHO_DO_FUNDO, U } from '../../../mapas/pedra'

/** Degradês usados pelos objetos; `id` separa os de um desenho dos de outro na mesma página. */
export function Degrades({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-madeira`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#a36a37" />
        <stop offset="1" stopColor="#5e3a1c" />
      </linearGradient>
      <radialGradient id={`${id}-pilar`} cx="0.35" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#cfc6b4" />
        <stop offset="1" stopColor="#5d564a" />
      </radialGradient>
      <radialGradient id={`${id}-luz`}>
        <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
      </radialGradient>
    </defs>
  )
}

function Forma({ tipo, id }: { tipo: TipoDeObjeto; id: string }) {
  const madeira = `url(#${id}-madeira)`
  switch (tipo) {
    case 'pilar':
      return (
        <>
          <circle cx={15} cy={15} r={13.5} fill="#6a6256" stroke="#221d18" strokeWidth={1.5} />
          <circle cx={15} cy={15} r={10} fill={`url(#${id}-pilar)`} stroke="#3a342b" />
          <path d="M11 8l4 7-1 5 4 3" fill="none" stroke="#3a342b" strokeWidth={0.9} />
        </>
      )
    case 'bau':
      return (
        <>
          <rect x={1.5} y={5} width={27} height={20} rx={3} fill={madeira} stroke="#25170a" strokeWidth={1.6} />
          <path d="M3 12h24M3 18.5h24" stroke="#3b2410" strokeWidth={0.8} />
          <path d="M7 5v20M23 5v20" stroke="#3d3d42" strokeWidth={3} />
          <rect x={12} y={17} width={6} height={7} rx={1} fill="#e0b84f" stroke="#6b4e10" />
          <circle cx={15} cy={20} r={1} fill="#222" />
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
            <rect key={`${x},${y}`} x={x! - 7.5} y={y! - 6} width={15} height={12} rx={4} fill="#7a4d27" stroke="#25170a" strokeWidth={1.2} />
          ))}
          <rect x={4} y={12} width={52} height={36} rx={3} fill={madeira} stroke="#25170a" strokeWidth={1.8} />
          <path d="M5 21h50M5 30h50M5 39h50" stroke="#3b2410" strokeWidth={0.8} />
          <circle cx={17} cy={24} r={6} fill="#cfc8b8" stroke="#555" />
          <circle cx={17} cy={24} r={2.6} fill="#8a5a3a" />
          <circle cx={42} cy={37} r={6} fill="#cfc8b8" stroke="#555" />
          <circle cx={31} cy={21} r={3.2} fill="#a8a29a" stroke="#333" />
          <rect x={25} y={33} width={3} height={7} fill="#e8dfc4" />
          <circle cx={26.5} cy={31} r={2} fill="#ffd56a" />
        </>
      )
    case 'escada':
      return (
        <>
          <rect x={1} y={1} width={28} height={58} fill="#2c261f" stroke="#1b1611" strokeWidth={1.5} />
          {['#b0a796', '#a0978a', '#8f877a', '#7e766a', '#6d665b', '#5c564c', '#4b463e', '#3a362f'].map((cor, i) => (
            <rect key={cor} x={3} y={3 + i * 7} width={24} height={6.2} fill={cor} stroke="#1b1611" strokeWidth={0.7} />
          ))}
        </>
      )
    case 'armadilha':
      return (
        <>
          <rect x={3} y={3} width={54} height={54} rx={3} fill="#1d1814" stroke="#4a4035" strokeWidth={3} />
          {Array.from({ length: 16 }, (_, i) => [12 + (i % 4) * 12, 13 + Math.floor(i / 4) * 12]).map(([x, y]) => (
            <path
              key={`${x},${y}`}
              d={`M${x! - 3.4} ${y! + 4}L${x} ${y! - 5}L${x! + 3.4} ${y! + 4}Z`}
              fill="#c9ccd1"
              stroke="#444"
              strokeWidth={0.7}
            />
          ))}
        </>
      )
    case 'cama':
      return (
        <>
          <rect x={2} y={1} width={26} height={58} rx={3} fill={madeira} stroke="#25170a" strokeWidth={1.6} />
          <rect x={4.5} y={5} width={21} height={51} rx={2} fill="#d9d2c2" />
          <rect x={7} y={8} width={16} height={11} rx={4} fill="#f1ece0" stroke="#8f887a" />
          <path d="M4.5 24h21v30a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2z" fill="#8e3b32" stroke="#4d1c17" />
          <path d="M4.5 29h21" stroke="#c9a24a" strokeWidth={2} />
        </>
      )
    case 'barril':
      return (
        <>
          <circle cx={15} cy={15} r={13} fill={madeira} stroke="#25170a" strokeWidth={1.6} />
          <circle cx={15} cy={15} r={9} fill="#8a5a30" stroke="#3d3d42" strokeWidth={2} />
          <path d="M10.5 7.5v15M15 6v18M19.5 7.5v15" stroke="#3b2410" strokeWidth={0.8} />
        </>
      )
    case 'tocha':
      return (
        <>
          <rect x={13} y={14} width={4} height={10} rx={1} fill="#4a2f17" stroke="#1b1006" />
          <path d="M15 4q6 7 0 12q-6-5 0-12z" fill="#ffcf5a" stroke="#d9641e" strokeWidth={1.2} />
          <path d="M15 9q2.5 3 0 5.5q-2.5-2.5 0-5.5z" fill="#fff3c4" />
        </>
      )
  }
}

export interface ObjetoPosto extends Objeto {
  /** Deslocamento dentro da casa (a tocha encosta no muro). */
  dx?: number
  dy?: number
}

export function DesenhoDoObjeto({ o, id }: { o: ObjetoPosto; id: string }) {
  const { nome, l, a } = tamanhoDoObjeto(o.tipo)
  return (
    <g transform={`translate(${o.x * U + (o.dx ?? 0)},${o.y * U + (o.dy ?? 0)})`} className="mapa__objeto">
      <title>{nome}</title>
      {o.tipo !== 'tocha' && o.tipo !== 'armadilha' && (
        <rect x={3} y={5} width={l * U - 3} height={a * U - 4} rx={U / 3} fill="#000" opacity={0.25} />
      )}
      <Forma tipo={o.tipo} id={id} />
    </g>
  )
}

/** O quadro de um ícone do menu: todos quadrados, do mesmo tamanho e com o mesmo piso. */
function Quadro({ x = 0, y = 0, lado = U, children }: { x?: number; y?: number; lado?: number; children: ReactNode }) {
  return (
    <svg className="mapa__amostra" viewBox={`${x} ${y} ${lado} ${lado}`} aria-hidden="true" focusable="false">
      <rect x={x} y={y} width={lado} height={lado} fill="#938a7a" />
      {children}
    </svg>
  )
}

/** O desenho de um objeto sozinho, centrado no quadro (para o menu). */
export function AmostraDoObjeto({ tipo }: { tipo: TipoDeObjeto }) {
  const id = useId()
  const { l, a } = tamanhoDoObjeto(tipo)
  // A tocha é pequena dentro da casa: o quadro chega mais perto para ela ficar do porte das outras.
  const lado = tipo === 'tocha' ? 24 : Math.max(l, a) * U
  return (
    <Quadro x={(l * U - lado) / 2} y={tipo === 'tocha' ? 2 : (a * U - lado) / 2} lado={lado}>
      <Degrades id={id} />
      <Forma tipo={tipo} id={id} />
    </Quadro>
  )
}

export type DesenhoDeFerramenta = 'mover' | 'sala' | 'agua' | 'parede' | 'porta' | 'apagar'

const bloco = (x: number, y: number, w: number, h: number, cor = CORES_DO_MURO[0]) => (
  <rect key={`${x},${y}`} x={x} y={y} width={w} height={h} rx={2} fill={cor} stroke="#15110e" strokeWidth={1.2} />
)

function Ferramenta({ tipo, id }: { tipo: DesenhoDeFerramenta; id: string }) {
  switch (tipo) {
    case 'mover':
      return (
        <path
          d="M15 2l5 6h-3v5h5v-3l6 5-6 5v-3h-5v5h3l-5 6-5-6h3v-5H8v3l-6-5 6-5v3h5V8h-3z"
          fill="#f1c65c"
          stroke="#3a2a08"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      )
    case 'sala':
      return (
        <>
          <rect x={4} y={4} width={22} height={22} fill="#4a4339" />
          {[
            [6, 6, 8.5, 18],
            [15.5, 6, 8.5, 8.5],
            [15.5, 15.5, 8.5, 8.5],
          ].map(([x, y, w, h]) => bloco(x!, y!, w!, h!, CORES_DA_LAJE[3]))}
          <rect x={4} y={4} width={22} height={22} fill="none" stroke="#15110e" strokeWidth={7} />
          <rect x={4} y={4} width={22} height={22} fill="none" stroke="#b3a997" strokeWidth={4} strokeDasharray="6.3 1" />
        </>
      )
    case 'agua':
      return (
        <>
          <rect width={U} height={U} fill="#35697c" />
          <path d="M3 8q3.5-4 7 0t7 0t7 0M6 16q3.5-4 7 0t7 0t7 0M3 24q3.5-4 7 0t7 0t7 0" fill="none" stroke="#bfe6ee" strokeWidth={1.8} />
        </>
      )
    case 'parede':
      return (
        <>
          <rect width={U} height={U} fill="#24201d" />
          {[
            [2, 4, 12, 7],
            [15.5, 4, 12.5, 7],
            [2, 12, 6, 7],
            [9.5, 12, 12, 7],
            [23, 12, 5, 7],
            [2, 20, 12, 7],
            [15.5, 20, 12.5, 7],
          ].map(([x, y, w, h], i) => bloco(x!, y!, w!, h!, CORES_DO_MURO[i % 3]))}
        </>
      )
    case 'porta':
      // De frente, para não se confundir com o baú.
      return (
        <>
          <path d="M5 28V11a10 9 0 0 1 20 0v17z" fill="#4a4339" stroke="#15110e" strokeWidth={1.4} />
          <path d="M8 28V12a7 6.5 0 0 1 14 0v16z" fill={`url(#${id}-madeira)`} stroke="#25170a" strokeWidth={1.2} />
          <path d="M12.7 7v21M17.3 7v21" stroke="#3b2410" strokeWidth={0.8} />
          <path d="M8 13h8M8 23h8" stroke="#2f2f33" strokeWidth={2} />
          <circle cx={19} cy={18} r={1.6} fill="#e0b84f" />
        </>
      )
    case 'apagar':
      // Um X: o desenho de borracha se confundia com a cama.
      return (
        <>
          <path d="M8 8l14 14M22 8L8 22" stroke="#3a1512" strokeWidth={8} strokeLinecap="round" />
          <path d="M8 8l14 14M22 8L8 22" stroke="#e0493a" strokeWidth={5} strokeLinecap="round" />
        </>
      )
  }
}

export function AmostraDaFerramenta({ tipo }: { tipo: DesenhoDeFerramenta }) {
  const id = useId()
  return (
    <Quadro>
      <Degrades id={id} />
      <Ferramenta tipo={tipo} id={id} />
    </Quadro>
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
      {traco && <path d={`M5 16${traco.d}M16 8${traco.d}M13 27${traco.d}`} fill="none" stroke={traco.cor} strokeWidth={1.6} />}
    </Quadro>
  )
}

/** O botão que abre os fundos: uma paisagem, para não sumir no menu quando o fundo é escuro. */
export function IconeDeFundo() {
  return (
    <Quadro>
      <rect width={U} height={U} fill="#8cc6e8" />
      <circle cx={22} cy={8} r={4} fill="#ffd56a" stroke="#c98a1e" />
      <path d="M0 22L9 11l8 11z" fill="#7d8a96" />
      <path d="M0 30v-9q8-6 15 0t15-2v11z" fill="#4f8a3a" />
    </Quadro>
  )
}
