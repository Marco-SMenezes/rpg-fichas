/** Os objetos do mapa, vistos de cima. Cada casa tem 30 × 30; os grandes ocupam mais de uma. */
import { type ReactNode } from 'react'
import { tamanhoDoObjeto, type Objeto, type TipoDeFundo, type TipoDeObjeto } from '../../../mapas/mapa'
import { DESENHO_DO_FUNDO, U } from '../../../mapas/pedra'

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
      <filter id={`${id}-sombra`} x="-30%" y="-30%" width="170%" height="170%">
        <feDropShadow dx="2" dy="3" stdDeviation="1.2" floodOpacity="0.4" />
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
  [11, 11, 4.6, '#3c5f27'],
  [19.5, 11.5, 4.4, '#3c5f27'],
  [20, 19, 4.6, '#3c5f27'],
  [11, 19.5, 4.4, '#3c5f27'],
  [15.5, 9.5, 3.8, '#4f7a30'],
  [9.5, 15.5, 3.8, '#4f7a30'],
  [21, 15, 3.6, '#4f7a30'],
  [15, 20.5, 3.8, '#4f7a30'],
  [13, 13.5, 3.8, '#6b9a41'],
  [17.5, 16.5, 3.6, '#6b9a41'],
  [16.5, 12.5, 2.6, '#86b554'],
  [13, 17, 2.4, '#86b554'],
]

function Forma({ tipo, id }: { tipo: TipoDeObjeto; id: string }) {
  const madeira = `url(#${id}-madeira)`
  switch (tipo) {
    case 'pilar':
      return (
        <>
          <rect x={1} y={1} width={28} height={28} rx={2} fill="#6a6256" stroke="#221d18" strokeWidth={1.6} />
          <path d="M1 1l6 6M29 1l-6 6M1 29l6-6M29 29l-6-6" stroke="#221d18" strokeWidth={1} />
          <circle cx={15} cy={15} r={11.5} fill="#b9b09e" stroke="#221d18" strokeWidth={1.5} />
          <circle cx={15} cy={15} r={7.5} fill={`url(#${id}-pilar)`} stroke="#3a342b" strokeWidth={1.2} />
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
          <circle cx={15} cy={13} r={6} fill={`url(#${id}-brasa)`} />
          <path d="M11 15c-1-4 2-4 2-9 2 2 1 4 2 5 1-2 1-3 1-4 3 3 2 5 3 7 1-1 1-1 1-2 1 4-1 8-5 8-2 0-4-2-4-5z" fill="#c8481a" opacity={0.9} />
          <path d="M13 15c0-2 1-3 1-6 2 2 1 3 2 4 1-1 1-1 1-2 1 3 1 6-2 6-1 0-2-1-2-2z" fill="#f09a2c" />
          <path d="M14.500 15c0-1 .5-2 .8-3 1 1 1 3 0 3.500z" fill="#ffd98a" />
        </>
      )
    case 'cadeira':
      return (
        <>
          <rect x={6} y={8} width={18} height={18} rx={4} fill={madeira} stroke="#25170a" strokeWidth={1.4} />
          <rect x={4} y={3} width={22} height={6} rx={3} fill="#5e3a1c" stroke="#25170a" strokeWidth={1.4} />
        </>
      )
    case 'banqueta':
      return (
        <>
          <circle cx={15} cy={15} r={9.5} fill="#5e3a1c" stroke="#25170a" strokeWidth={1.4} />
          <circle cx={15} cy={15} r={6.5} fill="#8e2b25" />
          <circle cx={13} cy={13} r={2.2} fill="#b9483c" />
        </>
      )
    // Encosto alto atrás, um braço de cada lado, a almofada no meio e os pés da frente.
    case 'poltrona':
      return (
        <>
          {[4, 22].map((x) => (
            <rect key={x} x={x} y={25} width={4} height={4} rx={1} fill="#3f2712" stroke="#1b1006" />
          ))}
          <rect x={3} y={1} width={24} height={10} rx={4} fill="#8e3b32" stroke="#3a0f0d" strokeWidth={1.4} />
          {[1, 22].map((x) => (
            <rect key={x} x={x} y={7} width={7} height={20} rx={3.5} fill="#7a2f28" stroke="#3a0f0d" strokeWidth={1.4} />
          ))}
          <rect x={8} y={11} width={14} height={15} rx={2.5} fill="#b9483c" stroke="#3a0f0d" strokeWidth={1.2} />
          <path d="M6 4.500h18" stroke="#c9645a" strokeWidth={1.6} strokeLinecap="round" />
        </>
      )
    case 'banco':
      return (
        <>
          {[5, 49].map((x) => [6, 22].map((y) => <rect key={`${x},${y}`} x={x} y={y} width={6} height={6} rx={1} fill="#3f2712" stroke="#1b1006" />))}
          <rect x={2} y={2} width={56} height={5} rx={2} fill="#6b4220" stroke="#25170a" strokeWidth={1.4} />
          {[10, 18].map((y) => (
            <rect key={y} x={2} y={y} width={56} height={6.5} rx={1.5} fill={madeira} stroke="#25170a" strokeWidth={1.4} />
          ))}
          <path d="M8 2v5M52 2v5" stroke="#25170a" strokeWidth={2.4} />
        </>
      )
    case 'mesa-redonda':
      return (
        <>
          {[0, 90, 180, 270].map((g) => (
            <g key={g} transform={`rotate(${g} 30 30)`}>
              <rect x={23} y={4} width={14} height={13} rx={4} fill="#7a4d27" stroke="#25170a" strokeWidth={1.2} />
              <rect x={21} y={2} width={18} height={5} rx={2.5} fill="#5e3a1c" stroke="#25170a" />
            </g>
          ))}
          <circle cx={30} cy={30} r={19} fill={madeira} stroke="#25170a" strokeWidth={1.8} />
          <path d="M20 14.500v31M30 11v38M40 14.500v31" stroke="#3b2410" strokeWidth={0.8} />
        </>
      )
    case 'mesa-comprida':
      return (
        <>
          {[2, 47].map((y) => (
            <rect key={y} x={8} y={y} width={74} height={11} rx={3} fill="#7a4d27" stroke="#25170a" strokeWidth={1.3} />
          ))}
          <rect x={4} y={16} width={82} height={28} rx={3} fill={madeira} stroke="#25170a" strokeWidth={1.8} />
          <path d="M5 25h80M5 35h80" stroke="#3b2410" strokeWidth={0.8} />
          {[
            [18, 23],
            [46, 36],
            [70, 24],
          ].map(([x, y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r={5} fill="#d9d5c8" stroke="#5b574e" />
              <circle cx={x! + 9} cy={y} r={2.5} fill="#b9863f" stroke="#25170a" />
            </g>
          ))}
        </>
      )
    // Balcão: tampo de mogno bem escuro com friso de latão, para se destacar do assoalho, e a frente almofadada.
    case 'balcao':
      return (
        <>
          <rect x={0} y={2} width={30} height={26} fill="#24100a" />
          {[2, 17].map((x) => (
            <rect key={x} x={x} y={3.5} width={11} height={4} rx={1} fill="#4a2014" />
          ))}
          <rect x={0} y={9} width={30} height={17} fill="#6b2a1c" />
          <path d="M0 16h30M0 21h30" stroke="#541f14" strokeWidth={0.8} />
          <path d="M0 11h30" stroke="#e8bd55" strokeWidth={2} />
          <path d="M0 2h30M0 9h30M0 26h30M0 28h30" stroke="#120804" strokeWidth={1.5} />
        </>
      )
    case 'balcao-canto':
      return (
        <>
          <path d="M0 2H28V30H2V28H0Z" fill="#24100a" />
          <rect x={2} y={3.5} width={12} height={4} rx={1} fill="#4a2014" />
          <rect x={22.5} y={14} width={4} height={13} rx={1} fill="#4a2014" />
          <path d="M0 9H21V30H4V26H0Z" fill="#6b2a1c" />
          <path d="M0 16h14v14M0 21h9v9" fill="none" stroke="#541f14" strokeWidth={0.8} />
          <path d="M0 11h19v19" fill="none" stroke="#e8bd55" strokeWidth={2} />
          <path d="M0 2H28V30M0 9H21V30M0 26H4V30M0 28H2V30" fill="none" stroke="#120804" strokeWidth={1.5} />
        </>
      )
    case 'lareira':
      return (
        <>
          <rect x={1} y={1} width={58} height={27} rx={3} fill="#6f6a62" stroke="#1d1712" strokeWidth={1.6} />
          <path d="M11 1v8M23 1v8M37 1v8M49 1v8M1 9h58M1 18h9M50 18h9" stroke="#3a352e" />
          <rect x={10} y={9} width={40} height={19} rx={2} fill="#17100c" />
          {/* Brasa no fundo, duas achas queimadas em cruz e chamas finas, sem contorno. */}
          <ellipse cx={30} cy={22} rx={17} ry={7} fill={`url(#${id}-brasa)`} />
          <path d="M16 25.500L40 18M21 17.500L45 25" stroke="#2a1a10" strokeWidth={4.5} strokeLinecap="round" />
          <path d="M19 24.500l6-1.800M31 21l5-1.500M25 19l5 1.700M36 22.500l5 1.500" stroke="#e2621b" strokeWidth={0.8} strokeLinecap="round" />
          <path
            d="M23 23c-2-4 1-5 1-9 2 3 1 4 3 5 0-4 3-5 2-9 3 3 2 6 4 8 1-2 1-3 1-4 3 4 1 5 2 8 1-1 2-2 2-3 2 5-2 8-7 8s-7-1-8-4z"
            fill="#c8481a"
            opacity={0.85}
          />
          <path d="M26 24c-1-3 1-3 1-6 2 2 1 3 2 3 0-3 2-4 2-7 2 3 1 5 2 7 1-1 1-2 1-3 2 4 0 7-3 7s-4 0-5-1z" fill="#f09a2c" opacity={0.9} />
          <path d="M29 24c-1-2 1-3 1-5 2 2 2 4 1 5z" fill="#ffd98a" />
          <path d="M22 13h0M37 11h0M34 15h0" stroke="#ffb45a" strokeWidth={1.2} strokeLinecap="round" />
          <ellipse cx={30} cy={26} rx={30} ry={20} fill={`url(#${id}-luz)`} />
        </>
      )
    case 'estante':
      return (
        <>
          <rect x={1} y={2} width={58} height={17} rx={2} fill="#5b381b" stroke="#25170a" strokeWidth={1.6} />
          {['#8e3b32', '#3f6b45', '#3d5578', '#b08a3c', '#6d3f70', '#8e3b32', '#3f6b45', '#b08a3c', '#3d5578', '#8e3b32'].map((cor, i) => (
            <rect key={i} x={4 + i * 5.3} y={5 + (i % 3)} width={4.4} height={11 - (i % 3)} fill={cor} stroke="#25170a" strokeWidth={0.6} />
          ))}
        </>
      )
    case 'tapete':
      return (
        <>
          <path d={Array.from({ length: 11 }, (_, i) => `M${7 + i * 4.6} 1v6M${7 + i * 4.6} 83v6`).join('')} stroke="#d8c9a4" strokeWidth={1.2} />
          <rect x={3} y={6} width={54} height={78} rx={2} fill="#7a2521" stroke="#3a0f0d" strokeWidth={1.5} />
          <rect x={7} y={10} width={46} height={70} fill="none" stroke="#c59a52" strokeWidth={2} />
          <rect x={12} y={15} width={36} height={60} fill="none" stroke="#3d1d3a" strokeWidth={3} />
          <path d="M30 22l15 23-15 23-15-23z" fill="#c59a52" stroke="#3a0f0d" />
          <circle cx={30} cy={45} r={7} fill="#3d1d3a" stroke="#e3c586" strokeWidth={1.5} />
        </>
      )
    // Vaso de barro visto de cima, com a borda à mostra, e uma moita de folhas redondas dentro.
    case 'vaso':
      return (
        <>
          <circle cx={15} cy={15} r={12.5} fill="#b4643f" stroke="#25170a" strokeWidth={1.4} />
          <circle cx={15} cy={15} r={9.5} fill="#3a2414" stroke="#7d3f26" strokeWidth={1} />
          {MOITA.map(([x, y, r, cor]) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={cor} stroke="#22381a" strokeWidth={0.7} />
          ))}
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
      {COM_BLOCO.includes(o.tipo) && <rect x={3} y={5} width={l * U - 3} height={a * U - 4} rx={U / 3} fill="#000" opacity={0.25} />}
      <g filter={COM_BLOCO.includes(o.tipo) || SEM_SOMBRA.includes(o.tipo) ? undefined : `url(#${id}-sombra)`}>
        <g transform={volta}>
          <Forma tipo={o.tipo} id={id} />
        </g>
      </g>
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
