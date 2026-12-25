/** Os ícones das ferramentas do mapa: símbolos cheios e claros sobre quadro de pedra escura, todos do mesmo tamanho. */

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
