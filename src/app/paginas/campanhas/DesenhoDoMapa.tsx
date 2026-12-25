import { memo, useId, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { chaoEm, paredes, type Casa, type Mapa, type Objeto } from '../../../mapas/mapa'
import { CORES_DA_LAJE, CORES_DO_MURO, desenharPedra, DESENHO_DO_FUNDO, U } from '../../../mapas/pedra'
import { Degrades, DesenhoDoObjeto, type ObjetoPosto } from './ObjetoDoMapa'

export interface Ficha {
  id: string
  casa: Casa
  nome: string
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

/** A porta encaixada na borda: batente de pedra escura, tábuas e ferragens. */
function Porta({ chave, id }: { chave: string; id: string }) {
  const [x, y, d] = chave.split(',')
  return (
    <g className="mapa__porta" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'h' ? ' rotate(-90)' : ''}`}>
      <rect x={-7} y={-4} width={14} height={38} rx={2} fill="#2b241d" />
      <rect x={-4.5} y={0} width={9} height={30} fill={`url(#${id}-madeira)`} stroke="#2a1a0c" />
      <path d="M-1.5 0v30M1.5 0v30" stroke="#3b2410" strokeWidth={0.7} />
      <path d="M-4.5 6h9M-4.5 24h9" stroke="#2f2f33" strokeWidth={2.4} />
      <circle cx={2} cy={15} r={1.6} fill="#d9b45a" />
    </g>
  )
}

/** A tocha encosta no muro ao lado dela, se houver. */
function encostar(o: Objeto, muros: Set<string>): ObjetoPosto {
  if (o.tipo !== 'tocha') return o
  if (muros.has(`${o.x},${o.y},h`)) return { ...o, dy: -10 }
  if (muros.has(`${o.x},${o.y},v`)) return { ...o, dx: -12 }
  if (muros.has(`${o.x + 1},${o.y},v`)) return { ...o, dx: 12 }
  if (muros.has(`${o.x},${o.y + 1},h`)) return { ...o, dy: 10 }
  return o
}

/** Pedra, muros, portas e objetos. Só é redesenhado quando o mapa muda. */
const Cenario = memo(function Cenario({ mapa, id }: { mapa: Mapa; id: string }) {
  const p = desenharPedra(mapa)
  const muros = new Set(paredes(mapa))
  const objetos = mapa.objetos.map((o) => encostar(o, muros))
  const fundo = DESENHO_DO_FUNDO[mapa.fundo ?? 'rocha']
  return (
    <g>
      <rect className="mapa__rocha" width={mapa.largura * U} height={mapa.altura * U} fill={fundo.base} />
      {p.rocha.map((d, i) => (
        <path key={i} d={d} fill={fundo.manchas[i]} />
      ))}
      {fundo.traco && <path d={p.detalhes} fill="none" stroke={fundo.traco.cor} strokeWidth={1.2} opacity={0.7} />}
      <path d={p.rejunte} fill="#4a4339" />
      {p.lajes.map((d, i) => (
        <path key={i} d={d} fill={CORES_DA_LAJE[i]} />
      ))}
      <path d={p.luzes} stroke="#fff" opacity={0.18} />
      <path d={p.sombras} stroke="#000" opacity={0.28} />
      <path d={p.cascalho} fill="#000" opacity={0.25} />
      <path d={p.rachaduras} fill="none" stroke="#3c352c" />
      <path className="mapa__agua" d={p.agua} />
      <path d={p.margens} fill="none" stroke="#2e3b38" strokeWidth={3} strokeLinecap="round" />
      <path d={p.ondas} fill="none" stroke="#bfe6ee" opacity={0.45} />
      <path className="mapa__grade" d={p.grade} />
      <path d={p.sombraDoMuro} fill="none" stroke="#000" strokeWidth={6} opacity={0.22} />
      <path d={p.muro} fill="none" stroke="#15110e" strokeWidth={11} strokeLinecap="square" />
      {p.blocos.map((d, i) => (
        <path key={i} d={d} fill={CORES_DO_MURO[i]} />
      ))}
      <path d={p.brilhoDoMuro} stroke="#fff" opacity={0.22} />
      {Object.entries(mapa.bordas)
        .filter(([, v]) => v === 'porta')
        .map(([k]) => (
          <Porta key={k} chave={k} id={id} />
        ))}
      {objetos.map((o) => (
        <DesenhoDoObjeto key={`${o.x},${o.y}`} o={o} id={id} />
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
            <text x={15} y={19.5} textAnchor="middle">
              {iniciais(f.nome)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
