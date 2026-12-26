/** Os ícones do menu do mapa: as coisas do mapa em desenhos coloridos sobre quadro claro, todos do mesmo tamanho. */
import type { TipoDeObjeto } from '../../../mapas/mapa'

export type DesenhoDoIcone =
  | TipoDeObjeto
  | 'mover'
  | 'sala'
  | 'agua'
  | 'parede'
  | 'porta'
  | 'apagar'
  | 'fundo'
  | `muro-${'cantaria' | 'tijolo' | 'madeira' | 'caverna' | 'sebe'}`
  | 'janela'
  | 'janela-folhas'
  | 'janela-grade'
  | `porta-${'ferro' | 'dupla' | 'grade' | 'secreta'}`

/** O que não é coisa do mapa (mover, apagar, fundo) é um símbolo claro sobre quadro de pedra escura. */
type Simbolo = 'mover' | 'apagar' | 'fundo'
const SIMBOLOS: Record<Simbolo, React.ReactNode> = {
  mover: (
    <path d="M15 3l4 5h-2.800v5.800H22V11l5 4-5 4v-2.800h-5.800V22H19l-4 5-4-5h2.800v-5.800H8V19l-5-4 5-4v2.800h5.800V8H11z" fill="currentColor" />
  ),
  apagar: <path d="M8 8l14 14M22 8L8 22" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" />,
  fundo: (
    <path
      d="M4 5h22v20H4zM6 7v16h18V7zM7 22l6-9 4 5 2-2.500 4 6.500zM17.500 11a2.200 2.200 0 1 0 4.400 0a2.200 2.200 0 1 0-4.400 0z"
      fill="currentColor"
      fillRule="evenodd"
    />
  ),
}
const ehSimbolo = (t: DesenhoDoIcone): t is Simbolo => t in SIMBOLOS

const MADEIRA = '#876447'
const FERRO = '#4e4e53'
const PEDRA = '#87847d'
const OURO = '#ba9b58'

/** Os objetos vistos de frente ou de lado, que se reconhecem melhor que de cima (no mapa continuam de cima). */
const DESENHOS: Record<Exclude<DesenhoDoIcone, Simbolo>, React.ReactNode> = {
  // Uma sala vista de cima: piso de lajes cercado pelo muro.
  sala: (
    <>
      <path d="M2 2h26v26H2z" fill="#68635c" />
      <path d="M7 7h16v16H7z" fill="#c2bcae" />
      <path d="M15 7v16M7 15h8M15 12h8M2 15h5M23 17h5M11 2v5M20 23v5" fill="none" strokeWidth={0.77} />
    </>
  ),
  agua: (
    <>
      <path d="M2 2h26v26H2z" fill="#517e93" />
      <path d="M4 9q3-4 6 0t6 0t6 0t4-1M4 16q3-4 6 0t6 0t6 0t4-1M4 23q3-4 6 0t6 0t6 0t4-1" fill="none" stroke="#d4eaef" strokeWidth={1.7} />
    </>
  ),
  parede: (
    <g fill={PEDRA}>
      <path d="M2 4h13v7H2zM15 4h13v7H15zM2 11h7v7H2zM9 11h13v7H9zM22 11h6v7h-6zM2 18h13v7H2zM15 18h13v7H15z" />
    </g>
  ),
  porta: (
    <>
      <path d="M3 29V12q0-11 12-11t12 11v17z" fill={PEDRA} />
      <path d="M7 29V13q0-8 8-8t8 8v16z" fill={MADEIRA} />
      <path d="M12 6v23M18 6v23" fill="none" strokeWidth={0.68} />
      <path d="M7 13h10v2.500H7zM7 23h10v2.500H7z" fill={FERRO} />
      {/* Argola de ferro. */}
      <circle cx={19.5} cy={18} r={1.2} fill={FERRO} />
      <circle cx={19.5} cy={21} r={2.6} fill="none" stroke="#cccdd0" strokeWidth={0.84} />
    </>
  ),
  // Muro de pedra entre dois pilares.
  'muro-cantaria': (
    <>
      <path d="M9 10h12v5H9zM9 15h6v5H9zM15 15h6v5h-6z" fill={PEDRA} />
      <path d="M2 5h7v20H2zM21 5h7v20h-7z" fill="#aca9a2" />
      <path d="M2 9h7M21 9h7M2 21h7M21 21h7" fill="none" />
    </>
  ),
  janela: (
    <>
      <path d="M3 29V14C3 7 8 3 15 3s12 4 12 11v15z" fill={PEDRA} />
      <path d="M7 25V14c0-5 3-7 8-7s8 2 8 7v11z" fill="#8aa0a6" />
      <path d="M15 7v18M7 16h16" fill="none" stroke={MADEIRA} strokeWidth={1.7} />
      <path d="M4 25h22v3H4z" fill={PEDRA} />
    </>
  ),
  'janela-folhas': (
    <>
      <path d="M2 5l7 3v16l-7 3zM28 5l-7 3v16l7 3z" fill={MADEIRA} />
      <path d="M9 8h12v16H9z" fill="#8aa0a6" />
      <path d="M15 8v16" fill="none" stroke={MADEIRA} strokeWidth={1.7} />
    </>
  ),
  'janela-grade': (
    <>
      <path d="M3 4h24v24H3z" fill={PEDRA} />
      <path d="M8 9h14v14H8z" fill="#1b1611" />
      <path d="M11.500 9v14M15 9v14M18.500 9v14M8 16h14" fill="none" stroke="#a9abb0" strokeWidth={1.3} />
    </>
  ),
  'muro-tijolo': (
    <g fill="#925446">
      <path d="M2 4h13v7H2zM15 4h13v7H15zM2 11h7v7H2zM9 11h13v7H9zM22 11h6v7h-6zM2 18h13v7H2zM15 18h13v7H15z" />
    </g>
  ),
  // Paliçada de troncos apontados.
  'muro-madeira': (
    <>
      <g fill={MADEIRA}>
        <path d="M2 9l3.200-6 3.300 6v19H2zM8.500 9l3.300-6 3.200 6v19H8.500zM15 9l3.200-6 3.300 6v19H15zM21.500 9l3.300-6 3.200 6v19h-6.500z" />
      </g>
      <path d="M2 13h26v3H2zM2 21h26v3H2z" fill={FERRO} />
    </>
  ),
  'muro-caverna': (
    <g fill="#746a5f">
      <path d="M2 27l1-10 6-5 6 4 1 11z" />
      <path d="M14 27l-1-13 6-9 7 6 2 16z" />
      <path d="M3 14l2-8 6-3 5 6-3 7-5-2z" />
    </g>
  ),
  'muro-sebe': (
    <>
      <path d="M3 27v-9q-2-6 4-7 0-7 8-7t8 7q6 1 4 7v9z" fill="#577c4a" />
      <path d="M8 16l3 2M15 9l2 3M20 17l3-2M13 21l3 2M7 23l2 1M21 23l2-2" fill="none" stroke="#375531" strokeWidth={1.7} />
    </>
  ),
  'porta-ferro': (
    <>
      <path d="M3 29V12q0-11 12-11t12 11v17z" fill={PEDRA} />
      <path d="M7 29V13q0-8 8-8t8 8v16z" fill="#8a8c93" />
      <path d="M9.500 13h0M15 9h0M20.500 13h0M9.500 26h0M15 26h0M20.500 26h0" fill="none" strokeWidth={2.04} strokeLinecap="round" />
      <path d="M7 16h16v3H7z" fill={FERRO} />
      <circle cx={19} cy={22} r={2.2} fill="none" />
    </>
  ),
  'porta-dupla': (
    <>
      <path d="M2 29V12q0-11 13-11t13 11v17z" fill={PEDRA} />
      <path d="M5 29V13q0-8 10-8t10 8v16z" fill={MADEIRA} />
      <path d="M15 5v24" fill="none" strokeWidth={1.08} />
      <path d="M5 13h6v2.500H5zM19 13h6v2.500h-6zM5 23h6v2.500H5zM19 23h6v2.500h-6z" fill={FERRO} />
      <circle cx={12} cy={19} r={1.9} fill="none" stroke="#cccdd0" />
      <circle cx={18} cy={19} r={1.9} fill="none" stroke="#cccdd0" />
    </>
  ),
  'porta-grade': (
    <>
      <path d="M3 29V12q0-11 12-11t12 11v17z" fill={PEDRA} />
      <path d="M7 29V13q0-8 8-8t8 8v16z" fill="#252220" />
      <path d="M10.500 8v21M15 5v24M19.500 8v21M7 14h16M7 21h16" fill="none" stroke="#b2b5bc" strokeWidth={0.96} />
    </>
  ),
  'porta-secreta': (
    <>
      <path d="M2 4h13v7H2zM15 4h13v7H15zM2 11h7v7H2zM9 11h13v7H9zM22 11h6v7h-6zM2 18h13v7H2zM15 18h13v7H15z" fill={PEDRA} />
      <path d="M9 25V11q6-5 12 0v14" fill="none" stroke="#efe5bc" strokeWidth={1.08} strokeDasharray="3 2" />
    </>
  ),
  pilar: (
    <g fill={PEDRA}>
      <path d="M6 3h18v4H6zM6 23h18v4H6z" />
      <path d="M9 7h12v16H9z" />
      <path d="M12.5 8v14M17.5 8v14" fill="none" />
    </g>
  ),
  bau: (
    <>
      <path d="M3 14v-2q0-6 6-6h12q6 0 6 6v2z" fill={MADEIRA} />
      <path d="M3 14h24v11H3z" fill={MADEIRA} />
      <path d="M7 7v18M23 7v18" fill="none" stroke={FERRO} strokeWidth={2.04} />
      <path d="M3 14h24" fill="none" />
      <path d="M12.5 12h5v6h-5z" fill={OURO} />
    </>
  ),
  escada: <path d="M2 27v-6h6.5v-6H15V9h6.5V3H28v24z" fill={PEDRA} />,
  // Mesa de tampo vazio com uma cadeira de cada lado, viradas para ela.
  mesa: (
    <g fill={MADEIRA}>
      <path d="M0.5 6h3v21h-3zM3.5 18h4.5v3H3.5zM5.5 21H8v6H5.5z" />
      <path d="M26.5 6h3v21h-3zM22 18h4.5v3H22zM22 21h2.5v6H22z" />
      <path d="M13.5 15h3v10h-3zM11 24.5h8V27h-8z" />
      <path d="M9 11.500h12v3.500H9z" />
    </g>
  ),
  armadilha: (
    <>
      <path d="M4 22L7.500 6 11 22zM11.500 22L15 3l3.500 19zM19 22l3.500-16L26 22z" fill="#bbbec2" />
      <path d="M2 22h26v5H2z" fill={FERRO} />
    </>
  ),
  cama: (
    <>
      <path d="M3 5h3.500v22H3zM25 14h2.500v13H25z" fill={MADEIRA} />
      <path d="M6.500 18H25v4.500H6.500z" fill={MADEIRA} />
      <path d="M6.500 13.500H25V18H6.500z" fill="#e1d9c4" />
      <path d="M7.500 10h6.500q1 0 1 1.500v2H7.500z" fill="#f0ebda" />
      <path d="M14 12.500h11V18H14z" fill="#8a4f49" />
    </>
  ),
  barril: (
    <>
      <path d="M8 3h14q5 5 5 12t-5 12H8q-5-5-5-12T8 3z" fill={MADEIRA} />
      <path d="M11 3q-3 5-3 12t3 12M19 3q3 5 3 12t-3 12M15 3v24" fill="none" strokeWidth={0.68} />
      <path d="M4.800 7h20.400v3H4.800zM4.800 20h20.400v3H4.800z" fill={FERRO} />
    </>
  ),
  cadeira: (
    <>
      <path d="M7 2h4v27H7z" fill={MADEIRA} />
      <path d="M11 5h11v4H11zM11 11h11v3H11z" fill={MADEIRA} />
      <path d="M11 16h13v4H11zM20 20h4v9h-4z" fill={MADEIRA} />
    </>
  ),
  banqueta: (
    <>
      <path d="M8 13h3l-2 16H6zM19 13h3l2 16h-3zM13.5 13h3v14h-3z" fill={MADEIRA} />
      <path d="M8 21h14v2.500H8z" fill={MADEIRA} />
      <path d="M5 8q10-5 20 0v5H5z" fill="#8a4f49" />
    </>
  ),
  poltrona: (
    <>
      <path d="M7 14V6q8-5 16 0v8z" fill="#8a4f49" />
      <path d="M2 13h6v7h14v-7h6v13H2z" fill="#6e3e39" />
      <path d="M8 16h14v4H8z" fill="#9f5a53" />
      <path d="M4 26h4v3H4zM22 26h4v3h-4z" fill={MADEIRA} />
    </>
  ),
  banco: <path d="M2 13h26v5h-3v10h-4V18H9v10H5V18H2z" fill={MADEIRA} />,
  'mesa-redonda': (
    <>
      <path d="M13 13h4v13h-4zM8 25h14v3H8z" fill={MADEIRA} />
      <ellipse cx={15} cy={11} rx={13} ry={5.5} fill="#9d7957" />
    </>
  ),
  'mesa-comprida': (
    <>
      <path d="M4 12h3v13H4zM23 12h3v13h-3z" fill={MADEIRA} />
      <path d="M1 9h28v4H1z" fill="#9d7957" />
      <path d="M2 21h26v3H2zM6 24h3v4H6zM21 24h3v4h-3z" fill={MADEIRA} />
      <path d="M8 5h4v4H8zM18 5h4v4h-4z" fill={OURO} />
    </>
  ),
  balcao: (
    <>
      <path d="M2 14h26v14H2z" fill={MADEIRA} />
      <path d="M1 10h28v4H1z" fill="#9d7957" />
      <path d="M6 17h7v8H6zM17 17h7v8h-7z" fill="#6e5139" />
      <path d="M7 3h5v7H7z" fill={OURO} />
      <path d="M19 2h3v3q2 1 2 3v2h-7V8q0-2 2-3z" fill="#49654d" />
    </>
  ),
  'balcao-canto': (
    <>
      <path d="M3 3h24v24h-9V12H3z" fill="#9d7957" />
      <path d="M3 12h15v6H3zM18 27h9v2h-9z" fill="#6e5139" />
    </>
  ),
  lareira: (
    <>
      <path d="M2 4h26v5h-2v20H4V9H2z" fill={PEDRA} />
      <path d="M8 29V17q7-7 14 0v12z" fill="#252220" />
      <path d="M10 27l10-3M10 24l10 3" fill="none" stroke="#543b27" strokeWidth={1.7} />
      <path d="M11 24c-1-3 1-3 1-6 2 1 1 3 2 3 0-2 1-3 1-5 2 2 1 4 2 5 0-1 1-1 1-2 2 3 0 7-3 7s-4-1-4-2z" fill="#c8481a" stroke="none" />
      <path d="M13 24c0-2 1-2 1-4 1 1 1 2 1 2 1-1 1-2 1-3 1 2 2 5-1 6z" fill="#f09a2c" stroke="none" />
    </>
  ),
  estante: (
    <>
      <path d="M3 2h24v27H3z" fill={MADEIRA} />
      <path d="M6 5h18v9H6zM6 17h18v9H6z" fill="#3b2b1d" />
      <path d="M7 7h3v7H7zM15 6h3v8h-3zM9 19h3v7H9zM19 18h3v8h-3z" fill="#8a4f49" />
      <path d="M11 6h3v8h-3zM20 8h3v6h-3zM13 20h3v6h-3z" fill="#5c778b" />
    </>
  ),
  tapete: (
    <>
      <path d="M8 2v3M12 2v3M18 2v3M22 2v3M8 25v3M12 25v3M18 25v3M22 25v3" fill="none" />
      <path d="M5 5h20v20H5z" fill="#8a4f49" />
      <path d="M15 8l7 7-7 7-7-7z" fill={OURO} />
    </>
  ),
  arvore: (
    <>
      <path d="M13 18h4v10h-4z" fill={MADEIRA} />
      <path d="M15 2c5 0 7 3 7 5 3 1 5 3 5 6 0 4-4 6-7 5-1 2-3 3-5 3s-4-1-5-3c-3 1-7-1-7-5 0-3 2-5 5-6 0-2 2-5 7-5z" fill="#5f8a46" />
      <path d="M9 12q2-3 5-2M17 8q3 0 4 3M13 17q3 1 5-1" fill="none" />
    </>
  ),
  arbusto: (
    <>
      <path d="M8 26c-4 0-6-3-5-6 1-2 3-3 4-3 0-4 3-6 6-5 1-2 5-2 6 1 3-1 6 1 5 5 3 0 4 3 3 5-1 2-3 3-5 3z" fill="#5f8a46" />
      <path d="M8 20q2-2 4-1M16 16q2 0 3 2M15 23q2 1 4-1" fill="none" />
    </>
  ),
  vaso: (
    <>
      <path d="M15 17q-12-1-12-11 9 0 12 11zM15 17q12-1 12-11-9 0-12 11zM15 17q-6-9 0-15 6 6 0 15z" fill="#577c4a" />
      <path d="M7 17h16l-3 12H10z" fill="#9c6b54" />
    </>
  ),
  tocha: (
    <>
      <path d="M12.500 17h5L16 28h-2z" fill={MADEIRA} />
      <path d="M11 14.500h8V18h-8z" fill={FERRO} />
      <path d="M15 2q8 7.500 3.500 12.500h-7Q7 9.500 15 2z" fill="#c9884d" />
      <path d="M15 7q4 4 1.500 7.500h-3Q11 11 15 7z" fill="#e0c37a" stroke="none" />
    </>
  ),
}

export function IconeDoMapa({ tipo }: { tipo: DesenhoDoIcone }) {
  return (
    <svg className={`mapa__amostra${ehSimbolo(tipo) ? ' mapa__amostra--simbolo' : ''}`} viewBox="-1 -1 32 32" aria-hidden="true" focusable="false">
      {ehSimbolo(tipo) ? (
        SIMBOLOS[tipo]
      ) : (
        <g stroke="#2f2822" strokeWidth={0.78} strokeLinejoin="round">
          {DESENHOS[tipo]}
        </g>
      )}
    </svg>
  )
}
