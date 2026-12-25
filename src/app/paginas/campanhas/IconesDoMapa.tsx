/** Os ícones do menu do mapa: as coisas do mapa em desenhos coloridos sobre quadro claro, todos do mesmo tamanho. */
import type { TipoDeObjeto } from '../../../mapas/mapa'
import type { Camada } from '../../../mapas/pedra'
import { Camadas } from './Camadas'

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
  | `porta-${'ferro' | 'dupla' | 'grade' | 'secreta'}`

/** O que não é coisa do mapa (mover, apagar, fundo) é um símbolo claro sobre quadro de pedra escura. */
type Simbolo = 'mover' | 'apagar' | 'fundo'
const SIMBOLOS: Record<Simbolo, React.ReactNode> = {
  mover: (
    <path d="M15 3l4 5h-2.800v5.800H22V11l5 4-5 4v-2.800h-5.800V22H19l-4 5-4-5h2.800v-5.800H8V19l-5-4 5-4v2.800h5.800V8H11z" fill="currentColor" />
  ),
  apagar: <path d="M8 8l14 14M22 8L8 22" stroke="currentColor" strokeWidth={4} strokeLinecap="round" />,
  fundo: (
    <path
      d="M4 5h22v20H4zM6 7v16h18V7zM7 22l6-9 4 5 2-2.500 4 6.500zM17.500 11a2.200 2.200 0 1 0 4.400 0a2.200 2.200 0 1 0-4.400 0z"
      fill="currentColor"
      fillRule="evenodd"
    />
  ),
}
const ehSimbolo = (t: DesenhoDoIcone): t is Simbolo => t in SIMBOLOS

const MADEIRA = '#9a6233'
const FERRO = '#4a4a52'
const PEDRA = '#8d877c'
const OURO = '#d9a93f'

/** Os objetos vistos de frente ou de lado, que se reconhecem melhor que de cima (no mapa continuam de cima). */
const DESENHOS: Record<Exclude<DesenhoDoIcone, Simbolo>, React.ReactNode> = {
  // Uma sala vista de cima: piso de lajes cercado pelo muro.
  sala: (
    <>
      <path d="M2 2h26v26H2z" fill="#6b6357" />
      <path d="M7 7h16v16H7z" fill="#cfc6b2" />
      <path d="M15 7v16M7 15h8M15 12h8M2 15h5M23 17h5M11 2v5M20 23v5" fill="none" strokeWidth={0.9} />
    </>
  ),
  agua: (
    <>
      <path d="M2 2h26v26H2z" fill="#3d86a8" />
      <path d="M4 9q3-4 6 0t6 0t6 0t4-1M4 16q3-4 6 0t6 0t6 0t4-1M4 23q3-4 6 0t6 0t6 0t4-1" fill="none" stroke="#e3f6fb" strokeWidth={2} />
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
      <path d="M12 6v23M18 6v23" fill="none" strokeWidth={0.8} />
      <path d="M7 13h10v2.500H7zM7 23h10v2.500H7z" fill={FERRO} />
      {/* Argola de ferro. */}
      <circle cx={19.5} cy={18} r={1.2} fill={FERRO} />
      <circle cx={19.5} cy={21} r={2.6} fill="none" stroke="#d6d8dc" strokeWidth={1.4} />
    </>
  ),
  // Muro de pedra entre dois pilares.
  'muro-cantaria': (
    <>
      <path d="M9 10h12v5H9zM9 15h6v5H9zM15 15h6v5h-6z" fill={PEDRA} />
      <path d="M2 5h7v20H2zM21 5h7v20h-7z" fill="#b5b0a6" />
      <path d="M2 9h7M21 9h7M2 21h7M21 21h7" fill="none" />
    </>
  ),
  janela: (
    <>
      <path d="M3 29V4h24v25z" fill={PEDRA} />
      <path d="M7 8h16v15H7z" fill="#a9d0e3" />
      <path d="M15 8v15M7 15.500h16" fill="none" stroke={MADEIRA} strokeWidth={2} />
      <path d="M5 23h20v3H5z" fill={MADEIRA} />
    </>
  ),
  'muro-tijolo': (
    <g fill="#a9452f">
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
    <g fill="#7a6a58">
      <path d="M2 27l1-10 6-5 6 4 1 11z" />
      <path d="M14 27l-1-13 6-9 7 6 2 16z" />
      <path d="M3 14l2-8 6-3 5 6-3 7-5-2z" />
    </g>
  ),
  'muro-sebe': (
    <>
      <path d="M3 27v-9q-2-6 4-7 0-7 8-7t8 7q6 1 4 7v9z" fill="#4f8a3a" />
      <path d="M8 16l3 2M15 9l2 3M20 17l3-2M13 21l3 2M7 23l2 1M21 23l2-2" fill="none" stroke="#2c5a24" strokeWidth={2} />
    </>
  ),
  'porta-ferro': (
    <>
      <path d="M3 29V12q0-11 12-11t12 11v17z" fill={PEDRA} />
      <path d="M7 29V13q0-8 8-8t8 8v16z" fill="#8b8f99" />
      <path d="M9.500 13h0M15 9h0M20.500 13h0M9.500 26h0M15 26h0M20.500 26h0" fill="none" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M7 16h16v3H7z" fill={FERRO} />
      <circle cx={19} cy={22} r={2.2} fill="none" />
    </>
  ),
  'porta-dupla': (
    <>
      <path d="M2 29V12q0-11 13-11t13 11v17z" fill={PEDRA} />
      <path d="M5 29V13q0-8 10-8t10 8v16z" fill={MADEIRA} />
      <path d="M15 5v24" fill="none" strokeWidth={1.8} />
      <path d="M5 13h6v2.500H5zM19 13h6v2.500h-6zM5 23h6v2.500H5zM19 23h6v2.500h-6z" fill={FERRO} />
      <circle cx={12} cy={19} r={1.9} fill="none" stroke="#d6d8dc" />
      <circle cx={18} cy={19} r={1.9} fill="none" stroke="#d6d8dc" />
    </>
  ),
  'porta-grade': (
    <>
      <path d="M3 29V12q0-11 12-11t12 11v17z" fill={PEDRA} />
      <path d="M7 29V13q0-8 8-8t8 8v16z" fill="#1d1a17" />
      <path d="M10.500 8v21M15 5v24M19.500 8v21M7 14h16M7 21h16" fill="none" stroke="#b9bdc6" strokeWidth={1.6} />
    </>
  ),
  'porta-secreta': (
    <>
      <path d="M2 4h13v7H2zM15 4h13v7H15zM2 11h7v7H2zM9 11h13v7H9zM22 11h6v7h-6zM2 18h13v7H2zM15 18h13v7H15z" fill={PEDRA} />
      <path d="M9 25V11q6-5 12 0v14" fill="none" stroke="#fff3c4" strokeWidth={1.8} strokeDasharray="3 2" />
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
      <path d="M7 7v18M23 7v18" fill="none" stroke={FERRO} strokeWidth={2.4} />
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
      <path d="M4 22L7.500 6 11 22zM11.500 22L15 3l3.500 19zM19 22l3.500-16L26 22z" fill="#c3c7cd" />
      <path d="M2 22h26v5H2z" fill={FERRO} />
    </>
  ),
  cama: (
    <>
      <path d="M3 5h3.500v22H3zM25 14h2.500v13H25z" fill={MADEIRA} />
      <path d="M6.500 18H25v4.500H6.500z" fill={MADEIRA} />
      <path d="M6.500 13.500H25V18H6.500z" fill="#efe6cc" />
      <path d="M7.500 10h6.500q1 0 1 1.500v2H7.500z" fill="#fbf7ea" />
      <path d="M14 12.500h11V18H14z" fill="#9d3f35" />
    </>
  ),
  barril: (
    <>
      <path d="M8 3h14q5 5 5 12t-5 12H8q-5-5-5-12T8 3z" fill={MADEIRA} />
      <path d="M11 3q-3 5-3 12t3 12M19 3q3 5 3 12t-3 12M15 3v24" fill="none" strokeWidth={0.8} />
      <path d="M4.800 7h20.400v3H4.800zM4.800 20h20.400v3H4.800z" fill={FERRO} />
    </>
  ),
  tocha: (
    <>
      <path d="M12.500 17h5L16 28h-2z" fill={MADEIRA} />
      <path d="M11 14.500h8V18h-8z" fill={FERRO} />
      <path d="M15 2q8 7.500 3.500 12.500h-7Q7 9.500 15 2z" fill="#f08a2e" />
      <path d="M15 7q4 4 1.500 7.500h-3Q11 11 15 7z" fill="#ffd56a" stroke="none" />
    </>
  ),
}

/** Um material escolhido, no mesmo quadro dos ícones. */
export function IconeDoMaterial({ camadas }: { camadas: Camada[] }) {
  return (
    <svg className="mapa__amostra" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      <Camadas camadas={camadas} />
    </svg>
  )
}

export function IconeDoMapa({ tipo }: { tipo: DesenhoDoIcone }) {
  return (
    <svg className={`mapa__amostra${ehSimbolo(tipo) ? ' mapa__amostra--simbolo' : ''}`} viewBox="-1 -1 32 32" aria-hidden="true" focusable="false">
      {ehSimbolo(tipo) ? (
        SIMBOLOS[tipo]
      ) : (
        <g stroke="#2a2119" strokeWidth={1.3} strokeLinejoin="round">
          {DESENHOS[tipo]}
        </g>
      )}
    </svg>
  )
}
