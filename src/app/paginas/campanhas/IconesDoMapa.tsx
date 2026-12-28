/**
 * Os ícones do menu do mapa. As coisas do mapa usam as mesmas imagens do desenho, no estilo escolhido;
 * a porta é vista de frente, e o que não é coisa do mapa (mover, apagar) é símbolo.
 */
import { useArte } from '../../../mapas/definicao'
import { AFINAR, FOLGA_DA_PORTA, grossuraDoMuro, U, type Ombreira } from '../../../mapas/desenho'
import {
  miudo,
  tamanhoDoObjeto,
  type TipoDeEstilo,
  type TipoDeJanela,
  type TipoDeObjeto,
  type TipoDeParede,
  type TipoDePorta,
} from '../../../mapas/mapa'
import { JanelaDoMapa } from './PortaDoMapa'

const SIMBOLOS = {
  // Uma peça pega, com os cantos marcados.
  ajustar: (
    <>
      <path d="M4 10V4h6M20 4h6v6M26 20v6h-6M10 26H4v-6" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
      <rect x={10} y={10} width={10} height={10} rx={1.5} fill="currentColor" />
    </>
  ),
  mover: (
    <path d="M15 3l4 5h-2.800v5.800H22V11l5 4-5 4v-2.800h-5.800V22H19l-4 5-4-5h2.800v-5.800H8V19l-5-4 5-4v2.800h5.800V8H11z" fill="currentColor" />
  ),
  apagar: <path d="M8 8l14 14M22 8L8 22" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" />,
}

export function Simbolo({ tipo }: { tipo: keyof typeof SIMBOLOS }) {
  return (
    <svg className="mapa__amostra mapa__amostra--simbolo" viewBox="-1 -1 32 32" aria-hidden="true" focusable="false">
      {SIMBOLOS[tipo]}
    </svg>
  )
}

const quadro = (x: number, y: number, lado: number) => ({
  className: 'mapa__amostra',
  viewBox: `${x} ${y} ${lado} ${lado}`,
  'aria-hidden': true,
  focusable: 'false' as const,
})

/** A peça inteira, centrada no quadro. A imagem sobra um quarto de casa de cada lado, para a sombra. */
export function IconeDoObjeto({ estilo, tipo }: { estilo: TipoDeEstilo; tipo: TipoDeObjeto }) {
  const arte = useArte()
  const t = tamanhoDoObjeto(tipo)
  const [l, a] = [t.l * U, t.a * U]
  if (miudo(tipo))
    return (
      <svg {...quadro(U * 0.2, U * 0.2, U * 0.6)}>
        <image href={arte(estilo, tipo)} x={U / 8} y={U / 8} width={U * 0.75} height={U * 0.75} />
      </svg>
    )
  // A tocha é pequena dentro da própria casa: aproximada, para se ver a chama.
  const lado = Math.max(l, a) * (tipo === 'tocha' ? 0.7 : 1.1)
  return (
    <svg {...quadro((l - lado) / 2, (a - lado) / 2, lado)}>
      <image href={arte(estilo, tipo)} x={-U / 4} y={-U / 4} width={l + U / 2} height={a + U / 2} />
    </svg>
  )
}

/** Um trecho do muro, como no mapa; o de cantaria com o pilar. */
export function IconeDoMuro({ estilo, muro }: { estilo: TipoDeEstilo; muro: TipoDeParede }) {
  const arte = useArte()
  const lado = grossuraDoMuro('cantaria') * 2
  return (
    <svg {...quadro(-lado / 2, -lado / 2, lado)}>
      <image
        href={arte(estilo, `muro-${muro}-1`)}
        x={-0.75 * U}
        y={-0.75 * U * AFINAR}
        width={1.5 * U}
        height={1.5 * U * AFINAR}
        preserveAspectRatio="none"
      />
      {muro === 'cantaria' && (
        <image
          href={arte(estilo, 'poste-cantaria')}
          x={-0.75 * U * AFINAR}
          y={-0.75 * U * AFINAR}
          width={1.5 * U * AFINAR}
          height={1.5 * U * AFINAR}
        />
      )}
    </svg>
  )
}

/** O vão do ícone é o de uma janela no meio de uma parede. */
const PONTA: Ombreira = { folga: FOLGA_DA_PORTA, junto: 'batente' }

/** A janela fechada no vão, vista de cima como no mapa, mas engrossada para se ver no quadro pequeno. */
export function IconeDaJanela({ estilo, tipo }: { estilo: TipoDeEstilo; tipo: TipoDeJanela }) {
  // As folhas saem para um lado só: o quadro sobe para elas caberem.
  return (
    <svg {...quadro(U / 2 - 23, tipo === 'folhas' ? -33 : -23, 46)}>
      <g transform="scale(1,2.2)">
        <JanelaDoMapa chave="0,0,h" tipo={tipo} estilo={estilo} grossura={grossuraDoMuro('pedra')} pontas={[PONTA, PONTA]} />
      </g>
    </svg>
  )
}

const MADEIRA = '#876447'
const FERRO = '#4e4e53'
const PEDRA = '#87847d'

/** A porta é a exceção: vista de frente, que se reconhece melhor que de cima (no mapa continua de cima). */
const PORTAS_DE_FRENTE: Record<TipoDePorta, React.ReactNode> = {
  madeira: (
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
  ferro: (
    <>
      <path d="M3 29V12q0-11 12-11t12 11v17z" fill={PEDRA} />
      <path d="M7 29V13q0-8 8-8t8 8v16z" fill="#8a8c93" />
      <path d="M9.500 13h0M15 9h0M20.500 13h0M9.500 26h0M15 26h0M20.500 26h0" fill="none" strokeWidth={2.04} strokeLinecap="round" />
      <path d="M7 16h16v3H7z" fill={FERRO} />
      <circle cx={19} cy={22} r={2.2} fill="none" />
    </>
  ),
  dupla: (
    <>
      <path d="M2 29V12q0-11 13-11t13 11v17z" fill={PEDRA} />
      <path d="M5 29V13q0-8 10-8t10 8v16z" fill={MADEIRA} />
      <path d="M15 5v24" fill="none" strokeWidth={1.08} />
      <path d="M5 13h6v2.500H5zM19 13h6v2.500h-6zM5 23h6v2.500H5zM19 23h6v2.500h-6z" fill={FERRO} />
      <circle cx={12} cy={19} r={1.9} fill="none" stroke="#cccdd0" />
      <circle cx={18} cy={19} r={1.9} fill="none" stroke="#cccdd0" />
    </>
  ),
  grade: (
    <>
      <path d="M3 29V12q0-11 12-11t12 11v17z" fill={PEDRA} />
      <path d="M7 29V13q0-8 8-8t8 8v16z" fill="#252220" />
      <path d="M10.500 8v21M15 5v24M19.500 8v21M7 14h16M7 21h16" fill="none" stroke="#b2b5bc" strokeWidth={0.96} />
    </>
  ),
  secreta: (
    <>
      <path d="M2 4h13v7H2zM15 4h13v7H15zM2 11h7v7H2zM9 11h13v7H9zM22 11h6v7h-6zM2 18h13v7H2zM15 18h13v7H15z" fill={PEDRA} />
      <path d="M9 25V11q6-5 12 0v14" fill="none" stroke="#efe5bc" strokeWidth={1.08} strokeDasharray="3 2" />
    </>
  ),
}

export function IconeDaPorta({ tipo }: { tipo: TipoDePorta }) {
  return (
    <svg {...quadro(-1, -1, 32)}>
      <g stroke="#2f2822" strokeWidth={0.78} strokeLinejoin="round">
        {PORTAS_DE_FRENTE[tipo]}
      </g>
    </svg>
  )
}
