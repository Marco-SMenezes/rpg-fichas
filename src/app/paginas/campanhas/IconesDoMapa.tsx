/**
 * Os ícones do menu do mapa. As coisas do mapa usam as mesmas imagens do desenho, no estilo escolhido;
 * só o que não é coisa do mapa (mover, apagar) é símbolo.
 */
import { useArte } from '../../../mapas/definicao'
import { AFINAR, FOLGA_DA_PORTA, grossuraDoMuro, U, type Ombreira } from '../../../mapas/desenho'
import { tamanhoDoObjeto, type TipoDeEstilo, type TipoDeJanela, type TipoDeObjeto, type TipoDeParede, type TipoDePorta } from '../../../mapas/mapa'
import { JanelaDoMapa, PortaDoMapa } from './PortaDoMapa'

const SIMBOLOS = {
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

/** O vão do ícone é o de uma porta no meio de uma parede. */
const PONTA: Ombreira = { folga: FOLGA_DA_PORTA, junto: 'batente' }

/** A porta ou a janela fechada no vão, vista de cima como no mapa, mas engrossada para se ver no quadro pequeno. */
export function IconeDoVao({
  estilo,
  porta,
  janela,
}: { estilo: TipoDeEstilo } & ({ porta: TipoDePorta; janela?: never } | { porta?: never; janela: TipoDeJanela })) {
  // As folhas da janela saem para um lado só: o quadro sobe para elas caberem.
  const lado = porta ? 48 : 46
  return (
    <svg {...quadro(U / 2 - lado / 2, janela === 'folhas' ? -lado * 0.72 : -lado / 2, lado)}>
      <g transform="scale(1,2.2)">
        {porta ? (
          <PortaDoMapa chave="0,0,h" tipo={porta} aberta={false} estilo={estilo} pontas={[PONTA, PONTA]} />
        ) : (
          <JanelaDoMapa chave="0,0,h" tipo={janela} estilo={estilo} grossura={grossuraDoMuro('pedra')} pontas={[PONTA, PONTA]} />
        )}
      </g>
    </svg>
  )
}
