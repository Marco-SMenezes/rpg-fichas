import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { chaoEm, OBJETOS, paredes, type Casa, type Mapa, type Objeto, type TipoDeObjeto } from '../../../mapas/mapa'

/** Lado de uma casa no desenho (unidades do SVG). */
const U = 30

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

function segmento(chave: string) {
  const [x, y, d] = chave.split(',')
  const [a, b] = [Number(x) * U, Number(y) * U]
  return { x1: a, y1: b, x2: d === 'h' ? a + U : a, y2: d === 'h' ? b : b + U }
}

function DesenhoDoObjeto({ o }: { o: Objeto }) {
  const nome = OBJETOS.find((t) => t.tipo === o.tipo)!.nome
  return (
    <g transform={`translate(${o.x * U},${o.y * U})`} className="mapa__objeto">
      <title>{nome}</title>
      {o.tipo === 'pilar' && <circle cx={15} cy={15} r={9} />}
      {o.tipo === 'bau' && (
        <>
          <rect x={5} y={8} width={20} height={15} rx={3} />
          <path d="M5 14h20" />
        </>
      )}
      {o.tipo === 'escada' && <path d="M5 7h20M7 13h16M9 19h12M11 25h8" />}
      {o.tipo === 'mesa' && <rect x={4} y={9} width={22} height={12} rx={2} />}
      {o.tipo === 'armadilha' && <path d="M15 5 26 25H4ZM15 12v6M15 21v1" />}
    </g>
  )
}

/** O desenho de um objeto sozinho, sobre uma casa de piso (para a faixa de objetos). */
export function AmostraDoObjeto({ tipo }: { tipo: TipoDeObjeto }) {
  return (
    <svg className="mapa__amostra" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      <rect className="mapa__piso" width={30} height={30} />
      <DesenhoDoObjeto o={{ x: 0, y: 0, tipo }} />
    </svg>
  )
}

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
        <rect className="mapa__rocha" width={largura} height={altura} />
        {casas.map((c) => {
          const chao = chaoEm(mapa, c)
          if (chao === ' ') return null
          const classe = chao === '?' ? 'mapa__nevoa' : chao === 'a' ? 'mapa__agua' : `mapa__piso${(c.x + c.y) % 2 ? ' mapa__piso--2' : ''}`
          return <rect key={`${c.x},${c.y}`} className={classe} x={c.x * U} y={c.y * U} width={U} height={U} />
        })}
        {destaque.map((c) => (
          <rect key={`d${c.x},${c.y}`} className="mapa__alcance" x={c.x * U} y={c.y * U} width={U} height={U} />
        ))}
        <path
          className="mapa__grade"
          d={[
            ...Array.from({ length: mapa.largura + 1 }, (_, i) => `M${i * U} 0V${altura}`),
            ...Array.from({ length: mapa.altura + 1 }, (_, i) => `M0 ${i * U}H${largura}`),
          ].join('')}
        />
        {paredes(mapa).map((k) => (
          <line key={k} className="mapa__parede" {...segmento(k)} />
        ))}
        {Object.entries(mapa.bordas)
          .filter(([, v]) => v === 'porta')
          .map(([k]) => (
            <line key={k} className="mapa__porta" {...segmento(k)} />
          ))}
        {mapa.objetos.map((o) => (
          <DesenhoDoObjeto key={`${o.x},${o.y}`} o={o} />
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
