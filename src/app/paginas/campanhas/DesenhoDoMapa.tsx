import { memo, useId, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { janelaEm, bordaEntre, casasDoObjeto, chaoEm, paredes, portaEm, type Casa, type Lado, type Mapa, type Objeto } from '../../../mapas/mapa'
import { desenharPedra, DESENHO_DO_FUNDO, U } from '../../../mapas/pedra'
import { Camadas } from './Camadas'
import { FOLGA_DA_PORTA, RECUO_DA_JANELA, JanelaDoMapa, PortaDoMapa } from './PortaDoMapa'
import { Degrades, DesenhoDoObjeto, type ObjetoPosto } from './ObjetoDoMapa'

export interface Ficha {
  id: string
  casa: Casa
  nome: string
  /** Foto pequena de quem está na ficha (data URL); sem ela, as iniciais. */
  foto: string | null
  lado: 'jogador' | 'inimigo'
  selecionada: boolean
  naVez: boolean
  morta: boolean
}

/** Ponto do mapa em casas, com fração (2,5 é o meio da terceira casa). */
export interface Ponto extends Casa {
  fx: number
  fy: number
}

const iniciais = (nome: string) => (nome.trim()[0] ?? '?').toUpperCase() + (/\s(\d+)$/.exec(nome)?.[1] ?? '')

/** A tocha encosta no muro ao lado dela, se houver. */
function encostar(o: Objeto, muros: Set<string>): ObjetoPosto {
  if (o.tipo !== 'tocha') return o
  if (muros.has(`${o.x},${o.y},h`)) return { ...o, dy: -10 }
  if (muros.has(`${o.x},${o.y},v`)) return { ...o, dx: -12 }
  if (muros.has(`${o.x + 1},${o.y},v`)) return { ...o, dx: 12 }
  if (muros.has(`${o.x},${o.y + 1},h`)) return { ...o, dy: 10 }
  return o
}

/** Os lados em que a peça faz divisa com um muro, para ela parar na face dele. */
function folgar(o: Objeto, muros: Set<string>, grossura: number): ObjetoPosto {
  if (o.tipo === 'tocha') return encostar(o, muros)
  const casas = casasDoObjeto(o)
  const lado = (nome: Lado) => (casas.some((c) => muros.has(bordaEntre(c, nome))) ? grossura / 2 : 0)
  return { ...o, folga: { cima: lado('norte'), baixo: lado('sul'), esquerda: lado('oeste'), direita: lado('leste') } }
}

/** O lado de um muro onde fica o piso, para a porta abrir para dentro e a janela para fora. */
function ladoDeDentro(mapa: Mapa, chave: string): 1 | -1 {
  const [x, y, d] = chave.split(',')
  const [cx, cy] = [Number(x), Number(y)]
  // Na borda em pé, que é desenhada girada, o "embaixo" é a casa da esquerda.
  const [embaixo, emCima] =
    d === 'h'
      ? [
          { x: cx, y: cy },
          { x: cx, y: cy - 1 },
        ]
      : [
          { x: cx - 1, y: cy },
          { x: cx, y: cy },
        ]
  return chaoEm(mapa, embaixo) === ' ' && chaoEm(mapa, emCima) !== ' ' ? -1 : 1
}

/** Pedra, muros, portas e objetos. Só é redesenhado quando o mapa muda. */
const Cenario = memo(function Cenario({ mapa, id }: { mapa: Mapa; id: string }) {
  const p = desenharPedra(mapa)
  const muros = new Set(paredes(mapa))
  // O tapete é desenhado antes, por baixo do resto.
  const objetos = mapa.objetos
    .map((o) => folgar(o, muros, p.grossuraDoMuro))
    .sort((a, b) => Number(b.tipo === 'tapete') - Number(a.tipo === 'tapete'))
  const fundo = DESENHO_DO_FUNDO[mapa.fundo ?? 'rocha']
  return (
    <g>
      <rect className="mapa__rocha" width={mapa.largura * U} height={mapa.altura * U} fill={fundo.base} />
      {p.rocha.map((d, i) => (
        <path key={i} d={d} fill={fundo.manchas[i]} />
      ))}
      {fundo.traco && <path d={p.detalhes} fill="none" stroke={fundo.traco.cor} strokeWidth={1.2} opacity={0.7} />}
      <Camadas camadas={p.chao} />
      <path d={p.margens} fill="none" stroke="#1f1a14" strokeWidth={3} strokeLinecap="round" opacity={0.7} />
      <path className="mapa__grade" d={p.grade} />
      {p.fora && <path d={p.fora} fill={fundo.base} stroke={fundo.base} strokeWidth={1.5} />}
      {/* Os vãos de portas e janelas são recortados do muro, com folga para os lados. */}
      <mask id={`${id}-vaos`} maskUnits="userSpaceOnUse" x={-U} y={-U} width={(mapa.largura + 2) * U} height={(mapa.altura + 2) * U}>
        <rect x={-U} y={-U} width={(mapa.largura + 2) * U} height={(mapa.altura + 2) * U} fill="#fff" />
        {Object.entries(mapa.bordas)
          .filter(([, v]) => v === 'porta' || v === 'janela')
          .map(([k, v]) => {
            const [x, y, d] = k.split(',')
            // A porta leva o muro inteiro; a janela, mais fina, só o miolo dele.
            const meia = v === 'porta' ? 10 : p.grossuraDoMuro / 2 - RECUO_DA_JANELA
            return (
              <rect
                key={k}
                transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}
                x={-FOLGA_DA_PORTA}
                y={-meia}
                width={U + FOLGA_DA_PORTA * 2}
                height={meia * 2}
                fill="#000"
              />
            )
          })}
      </mask>
      <g mask={`url(#${id}-vaos)`}>
        <path d={p.sombraDoMuro} fill="none" stroke="#000" strokeWidth={6} opacity={0.22} />
        <path d={p.muro} fill="none" stroke="#15110e" strokeWidth={p.grossuraDoMuro} strokeLinecap="square" />
        <Camadas camadas={p.blocos} />
      </g>
      {p.diagonais.map((d) => (
        <g key={d.chave} className="mapa__canto" transform={d.transform}>
          <path d="M-21 0H21" stroke="#15110e" strokeWidth={p.grossuraDoMuro} strokeLinecap="square" />
          <Camadas camadas={d.camadas} />
        </g>
      ))}
      {Object.entries(mapa.bordas)
        .filter(([, v]) => v === 'janela')
        .map(([k]) => (
          <JanelaDoMapa key={k} chave={k} tipo={janelaEm(mapa, k)} dentro={ladoDeDentro(mapa, k)} grossura={p.grossuraDoMuro} />
        ))}
      <Camadas camadas={p.pilares} />
      {Object.entries(mapa.bordas)
        .filter(([, v]) => v === 'porta')
        .map(([k]) => (
          <PortaDoMapa key={k} chave={k} {...portaEm(mapa, k)} dentro={ladoDeDentro(mapa, k)} />
        ))}
      {objetos.map((o) => (
        <DesenhoDoObjeto key={`${o.tipo}${o.x},${o.y}`} o={o} id={id} />
      ))}
      {objetos
        .filter((o) => o.tipo === 'tocha')
        .map((o) => (
          <circle key={`l${o.x},${o.y}`} cx={o.x * U + 15 + (o.dx ?? 0)} cy={o.y * U + 12 + (o.dy ?? 0)} r={46} fill={`url(#${id}-luz)`} />
        ))}
    </g>
  )
})

export function DesenhoDoMapa({
  mapa,
  zoom,
  rotulo,
  desenhando = false,
  destaque = [],
  previa = null,
  fichas = [],
  escondidas,
  aoApontar,
  aoArrastar,
  aoSoltar,
  aoEscolherFicha,
  aoTeclarNaFicha,
}: {
  mapa: Mapa
  /** Pixels por casa na tela. */
  zoom: number
  rotulo: string
  /** Arrastar o dedo desenha em vez de rolar a tela. */
  desenhando?: boolean
  destaque?: Casa[]
  previa?: { a: Casa; b: Casa } | null
  fichas?: Ficha[]
  /** Só para o mestre: casas que a mesa ainda não vê, sombreadas. */
  escondidas?: string | null
  aoApontar?: (p: Ponto) => void
  aoArrastar?: (p: Ponto) => void
  aoSoltar?: () => void
  aoEscolherFicha?: (id: string) => void
  aoTeclarNaFicha?: (id: string, dx: number, dy: number) => void
}) {
  const svg = useRef<SVGSVGElement>(null)
  const id = useId()
  const apertado = useRef(false)
  const largura = mapa.largura * U
  const altura = mapa.altura * U
  const casas = Array.from({ length: mapa.largura * mapa.altura }, (_, i) => ({ x: i % mapa.largura, y: Math.floor(i / mapa.largura) }))

  const ponto = (e: PointerEvent | React.MouseEvent): Ponto => {
    const r = svg.current!.getBoundingClientRect()
    const fx = Math.min(mapa.largura - 0.01, Math.max(0, ((e.clientX - r.left) / r.width) * mapa.largura))
    const fy = Math.min(mapa.altura - 0.01, Math.max(0, ((e.clientY - r.top) / r.height) * mapa.altura))
    return { x: Math.floor(fx), y: Math.floor(fy), fx, fy }
  }
  const teclas = (id: string) => (e: KeyboardEvent) => {
    const passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (passo) {
      e.preventDefault()
      aoTeclarNaFicha?.(id, passo[0]!, passo[1]!)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      aoEscolherFicha?.(id)
    }
  }

  return (
    <div className="mapa__quadro">
      <svg
        ref={svg}
        className={`mapa__desenho${desenhando ? ' mapa__desenho--desenhando' : ''}`}
        viewBox={`0 0 ${largura} ${altura}`}
        width={mapa.largura * zoom}
        height={mapa.altura * zoom}
        role="group"
        aria-label={rotulo}
        onPointerDown={(e) => {
          if (!desenhando || e.button !== 0) return
          apertado.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          aoApontar?.(ponto(e))
        }}
        onPointerMove={(e) => apertado.current && aoArrastar?.(ponto(e))}
        onPointerUp={() => {
          if (!apertado.current) return
          apertado.current = false
          aoSoltar?.()
        }}
        onPointerCancel={() => (apertado.current = false)}
        // Sem desenhar, o toque é um clique comum: arrastar o dedo rola o mapa.
        onClick={(e) => !desenhando && aoApontar?.(ponto(e))}
      >
        <Degrades id={id} />
        <Cenario mapa={mapa} id={id} />
        {casas.map((c) =>
          chaoEm(mapa, c) === '?' ? <rect key={`n${c.x},${c.y}`} className="mapa__nevoa" x={c.x * U} y={c.y * U} width={U} height={U} /> : null,
        )}
        {destaque.map((c) => (
          <rect key={`d${c.x},${c.y}`} className="mapa__alcance" x={c.x * U} y={c.y * U} width={U} height={U} />
        ))}
        {escondidas &&
          casas.map((c) =>
            escondidas[c.y * mapa.largura + c.x] === '1' ? null : (
              <rect key={`e${c.x},${c.y}`} className="mapa__escondida" x={c.x * U} y={c.y * U} width={U} height={U} />
            ),
          )}
        {previa && (
          <rect
            className="mapa__previa"
            x={Math.min(previa.a.x, previa.b.x) * U}
            y={Math.min(previa.a.y, previa.b.y) * U}
            width={(Math.abs(previa.a.x - previa.b.x) + 1) * U}
            height={(Math.abs(previa.a.y - previa.b.y) + 1) * U}
          />
        )}
        {fichas.map((f) => (
          <g
            key={f.id}
            className={`mapa__ficha mapa__ficha--${f.lado}${f.selecionada ? ' mapa__ficha--selecionada' : ''}${f.naVez ? ' mapa__ficha--vez' : ''}${f.morta ? ' mapa__ficha--morta' : ''}`}
            transform={`translate(${f.casa.x * U},${f.casa.y * U})`}
            role="button"
            tabIndex={0}
            aria-label={`${f.nome}, coluna ${f.casa.x + 1}, linha ${f.casa.y + 1}`}
            aria-pressed={f.selecionada}
            onClick={(e) => {
              e.stopPropagation()
              aoEscolherFicha?.(f.id)
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={teclas(f.id)}
          >
            <title>{f.nome}</title>
            <circle cx={15} cy={15} r={12.5} />
            {f.foto ? (
              <>
                <image href={f.foto} x={2.5} y={2.5} width={25} height={25} preserveAspectRatio="xMidYMid slice" className="mapa__foto" />
                {/* O aro volta por cima da foto: a cor diz o lado, e a borda diz a vez e a seleção. */}
                <circle className="mapa__aro" cx={15} cy={15} r={12.5} />
              </>
            ) : (
              <text x={15} y={19.5} textAnchor="middle">
                {iniciais(f.nome)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  )
}
