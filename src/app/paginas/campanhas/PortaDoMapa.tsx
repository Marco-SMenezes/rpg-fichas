/** A porta vista de cima, encaixada na borda da casa: fechada no vão, aberta girada na dobradiça. */
import { useArte } from '../../../mapas/definicao'
import { Pintavel } from './Pintavel'
import { U, type Ombreira } from '../../../mapas/desenho'
import type { TipoDeEstilo, TipoDeJanela, TipoDePorta } from '../../../mapas/mapa'

/** Puxador de ferro: uma barrinha de cada lado da folha. */
function Puxador({ x }: { x: number }) {
  return <path d={`M${x} -4.200h-3M${x} 4.200h-3`} fill="none" stroke="#2a2a2e" strokeWidth={1.6} strokeLinecap="round" />
}

/** Metade da grossura que se vê de cada folha, pela imagem dela. */
const MEIA_FOLHA: Record<TipoDePorta, number> = { madeira: 3.5, ferro: 3.5, grade: 1.6, secreta: 4.4, dupla: 3.5 }

/** Do centro do batente (ou do poste) até a face em que a folha aberta encosta. */
const FACE = { batente: 1, poste: 4.5 }

/** Onde fica a dobradiça da aba da janela quando a ponta é um poste: já fora dele. */
const FORA_DO_POSTE = 7.5

/** `dentro` diz de que lado do muro fica o piso, nas medidas da borda deitada: 1 embaixo, -1 em cima. */
export function PortaDoMapa({
  chave,
  tipo,
  aberta,
  estilo,
  dentro = 1,
  pontas,
  tinta,
}: {
  /** Filtro que pinta a folha. */
  tinta?: string
  chave: string
  tipo: TipoDePorta
  aberta: boolean
  estilo: TipoDeEstilo
  dentro?: 1 | -1
  pontas: [Ombreira, Ombreira]
}) {
  const arte = useArte()
  const [x, y, d] = chave.split(',')
  const dupla = tipo === 'dupla'
  const comPuxador = tipo !== 'secreta' && tipo !== 'grade'
  const [ini, fim] = pontas
  const [de, ate] = [-ini.folga, U + fim.folga]
  const vao = ate - de - 3
  const w = dupla ? vao / 2 : vao
  // Aberta, a folha fica junto da ombreira, sem sobrar fresta entre as duas.
  const meia = MEIA_FOLHA[tipo]
  const eixo = de + FACE[ini.junto] + meia
  const outroEixo = ate - FACE[fim.junto] - meia
  const folha = (
    <>
      {/* A imagem da folha tem um terço da largura em altura; a grossura fica a mesma em qualquer vão. */}
      <Pintavel estilo={estilo} nome={`porta-${dupla ? 'madeira' : tipo}`} tinta={tinta} y={-5} width={w} height={10} preserveAspectRatio="none" />
      {comPuxador && <Puxador x={w - 0.8} />}
    </>
  )
  // Aberta, a porta gira por inteiro para o lado de dentro, presa na dobradiça junto do batente.
  return (
    <g
      className={`mapa__porta mapa__porta--${aberta ? 'aberta' : 'fechada'}`}
      transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}
    >
      <g transform={aberta ? `scale(1,${dentro})` : undefined}>
        {aberta && !dupla && (
          <path
            d={`M${de + 1.5 + w} 1A${w} ${w} 0 0 1 ${eixo + meia} ${1 + w}`}
            fill="none"
            stroke="#f4ecdd"
            strokeDasharray="3 2.500"
            opacity={0.7}
          />
        )}
        <g transform={aberta ? `translate(${eixo},1) rotate(90)` : `translate(${de + 1.5},0)`}>{folha}</g>
        {dupla && <g transform={aberta ? `translate(${outroEixo},1) rotate(90) scale(1,-1)` : `translate(${ate - 1.5},0) scale(-1,1)`}>{folha}</g>}
      </g>
      {/* Batentes finos, da espessura do muro; onde há parede atravessada, o poste dela faz esse papel. */}
      {[
        [de, ini],
        [ate, fim],
      ].map(
        ([bx, ponta]) =>
          (ponta as Ombreira).junto === 'batente' && (
            <image
              key={bx as number}
              href={arte(estilo, 'poste-pedra')}
              x={(bx as number) - 4}
              y={-19}
              width={8}
              height={38}
              preserveAspectRatio="none"
            />
          ),
      )}
    </g>
  )
}

/** Quanto a janela passa de cada face do muro. */
const SOBRA_DA_JANELA = 1.5

/** Janela no muro, de três modelos: em arco (vidro de chumbo), com folhas de madeira e com grade em moldura de pedra. */
export function JanelaDoMapa({
  chave,
  estilo,
  tipo = 'arco',
  dentro = 1,
  grossura = 8,
  pontas,
  tinta,
}: {
  tinta?: string
  chave: string
  estilo: TipoDeEstilo
  tipo?: TipoDeJanela
  dentro?: 1 | -1
  grossura?: number
  pontas: [Ombreira, Ombreira]
}) {
  const [x, y, d] = chave.split(',')
  // A janela passa um pouco da grossura do muro: mais fina que ele, quase não se via.
  const meia = grossura / 2 + SOBRA_DA_JANELA
  // A imagem passa 7,5 para os lados onde há folga; numa quina ou ao lado de outro vão, para na divisa.
  const [x0, x1] = [pontas[0].folga ? -7.5 : 0, pontas[1].folga ? U + 7.5 : U]
  const [v0, v1] = [pontas[0].folga ? -4.5 : 1, pontas[1].folga ? U + 4.5 : U - 1]
  const passo = (v1 - v0) / 9
  return (
    <g className="mapa__janela" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}>
      <g transform={`scale(1,${dentro})`}>
        {/* O vidro claro, com a borda escura, marca o vão em cima de qualquer parede. */}
        <rect x={v0} y={-meia} width={v1 - v0} height={meia * 2} fill="#bfe0ee" stroke="#241a12" strokeWidth={1.6} />
        {/* Como a porta, a janela no meio da parede passa da casa para os dois lados. */}
        {tipo !== 'grade' && (
          <>
            {/* Vidro transparente, só com o chumbo e o reflexo, por baixo do caixilho. */}
            <rect x={v0} y={-meia} width={v1 - v0} height={meia * 2} fill="#dcecef" opacity={0.16} />
            <path
              d={Array.from(
                { length: 9 },
                (_, i) => `M${v0 + i * passo} ${-meia + 1}l${passo} ${meia * 2 - 2}m0 ${2 - meia * 2}l${-passo} ${meia * 2 - 2}`,
              ).join('')}
              stroke="#c3d2d6"
              strokeWidth={0.35}
              opacity={0.7}
            />
            <path d={`M-1 ${meia - 1}l5 ${2 - meia * 2}M20 ${meia - 1}l5 ${2 - meia * 2}`} stroke="#f2fafb" strokeWidth={1.2} opacity={0.55} />
          </>
        )}
        <Pintavel
          estilo={estilo}
          nome={tipo === 'grade' ? 'janela-grade' : 'janela'}
          x={x0}
          y={-meia}
          width={x1 - x0}
          height={meia * 2}
          preserveAspectRatio="none"
          tinta={tinta}
        />
        {tipo === 'folhas' &&
          // As folhas saem da face de fora da janela, presas pela dobradiça.
          // Numa quina ou ao lado de outro vão, a aba abre reta para fora: inclinada, atravessaria a parede ou a outra aba.
          [
            pontas[0].folga ? [x0 + 4.5, -122, 1] : [x0 + (pontas[0].junto === 'poste' ? FORA_DO_POSTE : 4.5), -90, 1],
            pontas[1].folga ? [x1 - 4.5, -58, -1] : [x1 - (pontas[1].junto === 'poste' ? FORA_DO_POSTE : 4.5), -90, -1],
          ].map(([px, giro, lado]) => (
            <g key={px} transform={`translate(${px},${-meia}) rotate(${giro}) scale(1,${lado})`}>
              <Pintavel estilo={estilo} nome="folha-de-janela" tinta={tinta} y={-1.8} width={18} height={3.6} preserveAspectRatio="none" />
            </g>
          ))}
      </g>
    </g>
  )
}
