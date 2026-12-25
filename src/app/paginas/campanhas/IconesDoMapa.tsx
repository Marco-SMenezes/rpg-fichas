/** Os ícones das ferramentas do mapa: símbolos cheios e claros sobre quadro de pedra escura, todos do mesmo tamanho. */
import type { TipoDeObjeto } from '../../../mapas/mapa'

export type DesenhoDoIcone = 'mover' | 'sala' | 'agua' | 'parede' | 'porta' | 'apagar' | 'fundo'

const cheio = (d: string) => <path d={d} fill="currentColor" fillRule="evenodd" />
const traco = (d: string, largura = 2.4) => (
  <path d={d} fill="none" stroke="currentColor" strokeWidth={largura} strokeLinecap="round" strokeLinejoin="round" />
)

const DESENHOS: Record<DesenhoDoIcone, React.ReactNode> = {
  mover: cheio('M15 3l4 5h-2.8v5.8H22V11l5 4-5 4v-2.8h-5.8V22H19l-4 5-4-5h2.8v-5.8H8V19l-5-4 5-4v2.8h5.8V8H11z'),
  sala: cheio('M4 4h22v22H4zM8 8v14h14V8zM10 10h4.5v10H10zM15.5 10H20v4.5h-4.5zM15.5 15.5H20V20h-4.5z'),
  agua: traco('M4 8q3.7-4 7.3 0t7.4 0t7.3 0M4 15q3.7-4 7.3 0t7.4 0t7.3 0M4 22q3.7-4 7.3 0t7.4 0t7.3 0'),
  parede: cheio('M4 6h10v5H4zM15.5 6H26v5H15.5zM4 12.5h4.5v5H4zM10 12.5h10v5H10zM21.5 12.5H26v5h-4.5zM4 19h10v5H4zM15.5 19H26v5H15.5z'),
  porta: (
    <>
      {cheio('M6 26V13a9 9 0 0 1 18 0v13h-2.4V13a6.6 6.6 0 0 0-13.2 0v13z')}
      {cheio('M10 26V13.5q.4-4 4.4-4.8V26zM15.6 8.7q4 .8 4.4 4.8V26h-4.4zM17 18a1 1 0 1 0 2 0a1 1 0 1 0-2 0z')}
    </>
  ),
  apagar: traco('M8 8l14 14M22 8L8 22', 4),
  fundo: (
    <>
      {cheio('M4 5h22v20H4zM6 7v16h18V7z')}
      {cheio('M7 22l6-9 4 5 2-2.5 4 6.5zM17.5 11a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0z')}
    </>
  ),
}

export function IconeDoMapa({ tipo }: { tipo: DesenhoDoIcone }) {
  return (
    <svg className="mapa__amostra mapa__amostra--icone" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      {DESENHOS[tipo]}
    </svg>
  )
}

const MADEIRA = '#9a6233'
const FERRO = '#4a4a52'
const PEDRA = '#8d877c'
const OURO = '#d9a93f'

/** Os objetos vistos de frente ou de lado, que se reconhecem melhor que de cima (no mapa continuam de cima). */
const OBJETOS_DE_FRENTE: Record<TipoDeObjeto, React.ReactNode> = {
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
  mesa: (
    <>
      <path d="M5 16h3.5v11H5zM21.5 16H25v11h-3.5z" fill={MADEIRA} />
      <path d="M2 12.5h26V17H2z" fill={MADEIRA} />
      <path d="M6 6h5v6.5H6z" fill={PEDRA} />
      <path d="M11 7.5q3 0 3 2t-3 2" fill="none" />
      <path d="M19 7h3v5.500h-3z" fill="#efe6cc" />
      <path d="M20.500 2q2 2.500 0 4q-2-1.500 0-4z" fill="#f0a63a" />
    </>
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

export function IconeDoObjeto({ tipo }: { tipo: TipoDeObjeto }) {
  return (
    <svg className="mapa__amostra mapa__amostra--objeto" viewBox="-1 -1 32 32" aria-hidden="true" focusable="false">
      <g stroke="#2a2119" strokeWidth={1.3} strokeLinejoin="round">
        {OBJETOS_DE_FRENTE[tipo]}
      </g>
    </svg>
  )
}
