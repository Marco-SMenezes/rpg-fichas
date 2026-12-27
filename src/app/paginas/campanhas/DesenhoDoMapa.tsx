import { memo, useId, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import {
  bordaEntre,
  CORES,
  type Cor,
  casasDoObjeto,
  chaoEm,
  janelaEm,
  muroEm,
  paredes,
  portaEm,
  type Casa,
  type Lado,
  type Mapa,
  type Objeto,
  type Peca,
} from '../../../mapas/mapa'
import { CASAS_DO_LADRILHO } from '../../../mapas/arte'
import { useArte } from '../../../mapas/definicao'
import { desenharMapa, AFINAR, grossuraDoMuro, ombreiras, U } from '../../../mapas/desenho'
import { useZoomDoMapa } from './gestosDoMapa'
import { JanelaDoMapa, PortaDoMapa } from './PortaDoMapa'
import { DesenhoDoObjeto, type ObjetoPosto } from './ObjetoDoMapa'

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
  if (muros.has(`${o.x},${o.y},h`)) return { ...o, dy: -8 }
  if (muros.has(`${o.x},${o.y},v`)) return { ...o, dx: -10 }
  if (muros.has(`${o.x + 1},${o.y},v`)) return { ...o, dx: 10 }
  if (muros.has(`${o.x},${o.y + 1},h`)) return { ...o, dy: 8 }
  return o
}

/** Os lados em que a peça faz divisa com um muro, para ela parar na face dele. */
function folgar(o: Objeto, muros: Set<string>, mapa: Mapa): ObjetoPosto {
  if (o.tipo === 'tocha') return encostar(o, muros)
  const casas = casasDoObjeto(o)
  const lado = (nome: Lado) =>
    Math.max(
      0,
      ...casas
        .map((c) => bordaEntre(c, nome))
        .filter((k) => muros.has(k))
        .map((k) => grossuraDoMuro(muroEm(mapa, k)) / 2),
    )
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

/** Do que fica por baixo para o que fica por cima: o tapete sob os móveis e a copa da árvore sobre tudo. */
const altura = (tipo: Objeto['tipo']) => (tipo === 'tapete' ? 0 : tipo === 'arvore' ? 2 : 1)
/** Fontes de luz: o centro da claridade dentro do objeto e o raio dela. */
const LUZES: Partial<Record<Objeto['tipo'], number>> = { tocha: 46, lareira: 58 }

/** Piso, muros, portas e objetos. Só é redesenhado quando o mapa muda. */
const Cenario = memo(function Cenario({ mapa, id }: { mapa: Mapa; id: string }) {
  const arte = useArte()
  const p = desenharMapa(mapa)
  const estilo = mapa.estilo ?? 'pintado'
  const muros = new Set(paredes(mapa))
  const objetos = mapa.objetos
    .map((o) => (o.tipo === 'arvore' || o.tipo === 'arbusto' ? o : folgar(o, muros, mapa)))
    .sort((a, b) => altura(a.tipo) - altura(b.tipo))
  const fundo = mapa.fundo ?? 'rocha'
  const nomes = [...p.chao.map((c) => `chao-${c.material}`), ...(fundo === 'preto' ? [] : [`fundo-${fundo}`])]
  const tinta = fundo === 'preto' ? '#0c0b0b' : `url(#${id}-fundo-${fundo})`
  const lado = CASAS_DO_LADRILHO * U
  const tinto = (cor: Cor | undefined) => (cor ? `url(#${id}-tinta-${cor})` : undefined)
  const pintura = (de: 'porta' | 'janela' | 'muro', chave: string) => tinto(mapa.pinturas?.[`${de}:${chave}`])
  /** O poste pega a cor de um dos muros que chegam nele. */
  const corDoPoste = (x: number, y: number) =>
    [`${x},${y},h`, `${x - 1},${y},h`, `${x},${y},v`, `${x},${y - 1},v`].map((k) => pintura('muro', k)).find(Boolean)
  return (
    <g>
      <defs>
        {nomes.map((nome) => (
          <pattern key={nome} id={`${id}-${nome}`} patternUnits="userSpaceOnUse" width={lado} height={lado}>
            <image href={arte(estilo, nome)} width={lado} height={lado} />
          </pattern>
        ))}
        <radialGradient id={`${id}-luz`}>
          <stop offset="0" stopColor="#ffb347" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
        {/* Pintar: o claro e o escuro do desenho continuam, só a cor muda. */}
        {CORES.map((c) => {
          const [r, g, b] = [1, 3, 5].map((i) => (parseInt(c.hex.slice(i, i + 2), 16) / 255) * 1.6)
          const linha = (v: number) => `${v * 0.2126} ${v * 0.7152} ${v * 0.0722} 0 0`
          return (
            <filter key={c.tipo} id={`${id}-tinta-${c.tipo}`} colorInterpolationFilters="sRGB">
              <feColorMatrix values={`${linha(r!)} ${linha(g!)} ${linha(b!)} 0 0 0 1 0`} />
            </filter>
          )
        })}
      </defs>
      <rect className="mapa__rocha" width={mapa.largura * U} height={mapa.altura * U} fill={tinta} />
      {p.chao.map((c) => (
        <path key={c.material} d={c.d} fill={`url(#${id}-chao-${c.material})`} />
      ))}
      <path d={p.margens} fill="none" stroke="#1f1a14" strokeWidth={3} strokeLinecap="round" opacity={0.7} />
      <path className="mapa__grade" d={p.grade} />
      {p.fora && <path d={p.fora} fill={tinta} />}
      {p.muros.map((t) => (
        <g key={t.chave} className={t.diagonal ? 'mapa__canto' : undefined} transform={t.transform}>
          {/* Onde há porta ou janela, o muro é recortado nas medidas dele, deitado. */}
          {t.cortes.length > 0 && (
            <mask id={`${id}-vao-${t.chave}`} maskUnits="userSpaceOnUse" x={-U} y={-U} width={U * 2} height={U * 2}>
              <rect x={-U} y={-U} width={U * 2} height={U * 2} fill="#fff" />
              {t.cortes.map((c) => (
                <rect key={c.de} x={c.de} y={-c.meia} width={c.ate - c.de} height={c.meia * 2} fill="#000" />
              ))}
            </mask>
          )}
          {/* A imagem do muro cobre uma casa e meia, com o trecho no meio. */}
          <image
            href={arte(estilo, `muro-${t.muro}-${t.variante}`)}
            x={-0.75 * U}
            y={-0.75 * U * AFINAR}
            width={1.5 * U}
            height={1.5 * U * AFINAR}
            preserveAspectRatio="none"
            mask={t.cortes.length > 0 ? `url(#${id}-vao-${t.chave})` : undefined}
            filter={pintura('muro', t.chave)}
          />
        </g>
      ))}
      {Object.entries(mapa.bordas)
        .filter(([, v]) => v === 'janela')
        .map(([k]) => (
          <JanelaDoMapa
            key={k}
            chave={k}
            estilo={estilo}
            tipo={janelaEm(mapa, k)}
            dentro={ladoDeDentro(mapa, k)}
            grossura={grossuraDoMuro(muroEm(mapa, k))}
            pontas={ombreiras(mapa, k, muros)}
            tinta={pintura('janela', k)}
          />
        ))}
      {Object.entries(mapa.bordas)
        .filter(([, v]) => v === 'porta')
        .map(([k]) => (
          <PortaDoMapa
            key={k}
            chave={k}
            {...portaEm(mapa, k)}
            estilo={estilo}
            dentro={ladoDeDentro(mapa, k)}
            pontas={ombreiras(mapa, k, muros)}
            tinta={pintura('porta', k)}
          />
        ))}
      {p.postes.map((q) => (
        <image
          key={`${q.x},${q.y}`}
          href={arte(estilo, `poste-${q.muro}`)}
          x={q.x - 0.75 * U * AFINAR}
          y={q.y - 0.75 * U * AFINAR}
          width={1.5 * U * AFINAR}
          height={1.5 * U * AFINAR}
          filter={corDoPoste(q.x / U, q.y / U)}
        />
      ))}
      {objetos.map((o) => (
        <DesenhoDoObjeto key={`${o.tipo}${o.x},${o.y}`} o={o} estilo={estilo} tinta={tinto(o.cor)} />
      ))}
      {objetos.map((o) => {
        const raio = LUZES[o.tipo]
        if (!raio) return null
        const casas = casasDoObjeto(o)
        const fim = casas[casas.length - 1]!
        const posto: ObjetoPosto = o
        const cx = ((o.x + fim.x + 1) * U) / 2 + (posto.dx ?? 0)
        const cy = ((o.y + fim.y + 1) * U) / 2 + (posto.dy ?? 0)
        return <circle key={`l${o.x},${o.y}`} cx={cx} cy={cy} r={raio} fill={`url(#${id}-luz)`} />
      })}
    </g>
  )
})

/** O contorno em volta da peça pega. */
function Marca({ peca }: { peca: Peca }) {
  if ('objeto' in peca) {
    const casas = casasDoObjeto(peca.objeto)
    const fim = casas[casas.length - 1]!
    const { x, y } = peca.objeto
    return <rect className="mapa__marcada" x={x * U} y={y * U} width={(fim.x - x + 1) * U} height={(fim.y - y + 1) * U} />
  }
  const [x, y, d] = peca.chave.split(',')
  const deitada = d === 'h'
  return (
    <rect
      className="mapa__marcada"
      x={Number(x) * U - (deitada ? 0 : U / 4)}
      y={Number(y) * U - (deitada ? U / 4 : 0)}
      width={deitada ? U : U / 2}
      height={deitada ? U / 2 : U}
    />
  )
}

export function DesenhoDoMapa({
  mapa,
  zoom,
  rotulo,
  desenhando = false,
  destaque = [],
  previa = null,
  marcada = null,
  fichas = [],
  escondidas,
  aoApontar,
  aoArrastar,
  aoSoltar,
  aoCancelar,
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
  /** A peça pega com a ferramenta Ajustar. */
  marcada?: Peca | null
  fichas?: Ficha[]
  /** Só para o mestre: casas que a mesa ainda não vê, sombreadas. */
  escondidas?: string | null
  aoApontar?: (p: Ponto) => void
  aoArrastar?: (p: Ponto) => void
  aoSoltar?: () => void
  /** Um segundo dedo entrou: o que o primeiro começou a arrastar não vale. */
  aoCancelar?: () => void
  aoEscolherFicha?: (id: string) => void
  aoTeclarNaFicha?: (id: string, dx: number, dy: number) => void
}) {
  const svg = useRef<SVGSVGElement>(null)
  const id = useId()
  const apertado = useRef(false)
  const quadro = useRef<HTMLDivElement>(null)
  // No dedo, a marca só entra ao soltar ou arrastar: pode ser o começo de uma pinça.
  const espera = useRef<{ p: Ponto; x: number; y: number } | null>(null)
  const soltar = useRef(aoSoltar)
  soltar.current = aoSoltar
  const { fator, eventos } = useZoomDoMapa(quadro, svg, {
    doisToques: !desenhando,
    tamanho: `${mapa.largura}x${mapa.altura}`,
    aoPincar: () => {
      espera.current = null
      if (!apertado.current) return
      apertado.current = false
      aoCancelar?.()
    },
  })
  const marcar = () => {
    const e = espera.current
    if (!e) return
    espera.current = null
    // Na hora, para quem solta já enxergar o arrasto que acabou de começar.
    flushSync(() => aoApontar?.(e.p))
  }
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
    <div className="mapa__quadro" ref={quadro} {...eventos}>
      <svg
        ref={svg}
        className={`mapa__desenho${desenhando ? ' mapa__desenho--desenhando' : ''}`}
        viewBox={`0 0 ${largura} ${altura}`}
        width={mapa.largura * zoom * fator}
        height={mapa.altura * zoom * fator}
        role="group"
        aria-label={rotulo}
        onPointerDown={(e) => {
          if (!desenhando || e.button !== 0 || !e.isPrimary) return
          apertado.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          if (e.pointerType === 'touch') espera.current = { p: ponto(e), x: e.clientX, y: e.clientY }
          else aoApontar?.(ponto(e))
        }}
        onPointerMove={(e) => {
          if (!apertado.current || !e.isPrimary) return
          const x = espera.current
          if (x && Math.hypot(e.clientX - x.x, e.clientY - x.y) < 8) return
          marcar()
          aoArrastar?.(ponto(e))
        }}
        onPointerUp={() => {
          if (!apertado.current) return
          apertado.current = false
          marcar()
          soltar.current?.()
        }}
        onPointerCancel={() => {
          apertado.current = false
          espera.current = null
        }}
        // Sem desenhar, o toque é um clique comum: arrastar o dedo rola o mapa.
        onClick={(e) => !desenhando && aoApontar?.(ponto(e))}
      >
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
        {marcada && <Marca peca={marcada} />}
        {fichas.map((f) => (
          <g
            key={f.id}
            className={`mapa__ficha mapa__ficha--${f.lado}${f.selecionada ? ' mapa__ficha--selecionada' : ''}${f.naVez ? ' mapa__ficha--vez' : ''}${f.morta ? ' mapa__ficha--morta' : ''}`}
            transform={`translate(${f.casa.x * U},${f.casa.y * U})`}
            // Sem quem escolha a ficha (jogador), ela é só desenho: não recebe foco nem toque.
            role={aoEscolherFicha ? 'button' : 'img'}
            tabIndex={aoEscolherFicha ? 0 : undefined}
            aria-label={`${f.nome}, coluna ${f.casa.x + 1}, linha ${f.casa.y + 1}`}
            aria-pressed={aoEscolherFicha ? f.selecionada : undefined}
            onClick={(e) => {
              e.stopPropagation()
              aoEscolherFicha?.(f.id)
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={aoEscolherFicha ? teclas(f.id) : undefined}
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
