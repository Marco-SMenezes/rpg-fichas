import { memo, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import {
  bordaEntre,
  coresUsadas,
  hexDaCor,
  type Cor,
  casasDoObjeto,
  miudo,
  chaoEm,
  janelaEm,
  muroEm,
  paredes,
  portaEm,
  type Casa,
  type Lado,
  type Mapa,
  type Objeto,
  type Previa,
  type Peca,
} from '../../../mapas/mapa'
import { CASAS_DO_LADRILHO } from '../../../mapas/arte'
import { useArte } from '../../../mapas/definicao'
import { desenharMapa, AFINAR, grossuraDoMuro, ombreiras, U } from '../../../mapas/desenho'
import { useZoomDoMapa } from './gestosDoMapa'
import { JanelaDoMapa, PortaDoMapa } from './PortaDoMapa'
import { GANHO_DA_TINTA, Pintavel } from './Pintavel'
import { DesenhoDoObjeto, encaixe, type ObjetoPosto } from './ObjetoDoMapa'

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
  // O miúdo está onde o mestre o pôs: não encolhe junto do muro.
  if (miudo(o.tipo)) return o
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

/** Do que fica por baixo para o que fica por cima: tapete, móveis, miúdos e a copa da árvore sobre tudo. */
const altura = (tipo: Objeto['tipo']) => (tipo === 'tapete' ? 0 : tipo === 'arvore' ? 3 : miudo(tipo) ? 2 : 1)
/** Fontes de luz: o centro da claridade dentro do objeto e o raio dela. */
const LUZES: Partial<Record<Objeto['tipo'], number>> = { tocha: 46, lareira: 58, vela: 26 }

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
  const tinto = (cor: Cor | undefined) => (cor ? `url(#${id}-tinta-${cor.replace('#', '')})` : undefined)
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
        {coresUsadas(mapa).map((cor) => {
          // A camada de tinta é cinza, com a média do material em 1 / GANHO_DA_TINTA.
          const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hexDaCor(cor).slice(i, i + 2), 16) / 255) * GANHO_DA_TINTA)
          return (
            <filter key={cor} id={`${id}-tinta-${cor.replace('#', '')}`} colorInterpolationFilters="sRGB">
              <feColorMatrix values={`${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0`} />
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
      <path className="mapa__grade mapa__grade--luz" d={p.grade} />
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
          <Pintavel
            estilo={estilo}
            nome={`muro-${t.muro}-${t.variante}`}
            x={-0.75 * U}
            y={-0.75 * U * AFINAR}
            width={1.5 * U}
            height={1.5 * U * AFINAR}
            preserveAspectRatio="none"
            mask={t.cortes.length > 0 ? `url(#${id}-vao-${t.chave})` : undefined}
            tinta={pintura('muro', t.chave)}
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
        <Pintavel
          key={`${q.x},${q.y}`}
          estilo={estilo}
          nome={`poste-${q.muro}`}
          x={q.x - 0.75 * U * AFINAR}
          y={q.y - 0.75 * U * AFINAR}
          width={1.5 * U * AFINAR}
          height={1.5 * U * AFINAR}
          tinta={corDoPoste(q.x / U, q.y / U)}
        />
      ))}
      {objetos.map((o) => (
        <DesenhoDoObjeto key={`${o.tipo}${o.x},${o.y}`} o={o} estilo={estilo} tinta={tinto(o.cor)} />
      ))}
      {objetos.map((o) => {
        const raio = LUZES[o.tipo]
        if (!raio) return null
        const casas = casasDoObjeto(o)
        const fim = miudo(o.tipo) ? o : casas[casas.length - 1]!
        const posto: ObjetoPosto = o
        const cx = ((o.x + fim.x + 1) * U) / 2 + (posto.dx ?? 0)
        const cy = ((o.y + fim.y + 1) * U) / 2 + (posto.dy ?? 0)
        return <circle key={`l${o.x},${o.y}`} cx={cx} cy={cy} r={raio} fill={`url(#${id}-luz)`} />
      })}
    </g>
  )
})

/** A peça, porta ou janela ainda por pôr, transparente, sobre o contorno do lugar que ela vai ocupar. */
function Fantasma({ mapa, previa, toque }: { mapa: Mapa; previa: Previa; toque: boolean }) {
  const estilo = mapa.estilo ?? 'pintado'
  let caixa: { x: number; y: number; width: number; height: number }
  let desenho = null
  let cabe: boolean
  if ('peca' in previa) {
    const casas = casasDoObjeto(previa.peca)
    const fim = casas[casas.length - 1]!
    const { x, y } = previa.peca
    caixa = miudo(previa.peca.tipo)
      ? { x: (x + 0.15) * U, y: (y + 0.15) * U, width: 0.7 * U, height: 0.7 * U }
      : { x: x * U, y: y * U, width: (fim.x - x + 1) * U, height: (fim.y - y + 1) * U }
    cabe = previa.cabe
    desenho = <DesenhoDoObjeto o={folgar(previa.peca, new Set(paredes(mapa)), mapa)} estilo={estilo} />
  } else {
    const chave = previa.borda
    const [x, y, d] = chave.split(',')
    const folga = U / 6
    caixa =
      d === 'h'
        ? { x: Number(x) * U, y: Number(y) * U - folga, width: U, height: folga * 2 }
        : { x: Number(x) * U - folga, y: Number(y) * U, width: folga * 2, height: U }
    cabe = !!previa.mapa
    const m = previa.mapa
    if (m) {
      const muros = new Set(paredes(m))
      const comum = { chave, estilo, dentro: ladoDeDentro(m, chave), pontas: ombreiras(m, chave, muros) }
      desenho =
        m.bordas[chave] === 'porta' ? (
          <PortaDoMapa {...comum} {...portaEm(m, chave)} />
        ) : (
          <JanelaDoMapa {...comum} tipo={janelaEm(m, chave)} grossura={grossuraDoMuro(muroEm(m, chave))} />
        )
    }
  }
  return (
    <g className={`mapa__fantasma${cabe ? '' : ' mapa__fantasma--fora'}`} aria-hidden="true">
      {/* No celular o dedo tapa o lugar: a linha e a coluna acesas mostram onde ele está. */}
      {toque && (
        <>
          <rect className="mapa__guia" x={0} y={caixa.y} width={mapa.largura * U} height={caixa.height} />
          <rect className="mapa__guia" x={caixa.x} y={0} width={caixa.width} height={mapa.altura * U} />
        </>
      )}
      <g className="mapa__fantasma-peca">{desenho}</g>
      <rect className="mapa__fantasma-caixa" {...caixa} />
    </g>
  )
}

/** O quadrado, ou a borda, em que o toque vai cair. */
function Destaque({ p, borda }: { p: Ponto; borda?: string }) {
  if (!borda) return <rect className="mapa__destaque" x={p.x * U} y={p.y * U} width={U} height={U} />
  const [x, y, d] = borda.split(',')
  const [x1, y1] = [Number(x) * U, Number(y) * U]
  return <line className="mapa__destaque" x1={x1} y1={y1} x2={d === 'h' ? x1 + U : x1} y2={d === 'h' ? y1 : y1 + U} />
}

/** O contorno em volta da peça pega, onde ela está desenhada. */
function Marca({ peca, mapa }: { peca: Peca; mapa: Mapa }) {
  if ('objeto' in peca) {
    const o = peca.objeto
    // Junto do muro a peça encolhe e se afasta dele: o contorno vai junto.
    const posto = o.tipo === 'arvore' || o.tipo === 'arbusto' ? o : folgar(o, new Set(paredes(mapa)), mapa)
    const { l, a, x, y, ex, ey } = encaixe(posto)
    if (miudo(o.tipo)) return <rect className="mapa__marcada" x={x + 0.15 * U} y={y + 0.15 * U} width={0.7 * U} height={0.7 * U} />
    return <rect className="mapa__marcada" x={x} y={y} width={l * U * ex} height={a * U * ey} />
  }
  const [x, y, d] = peca.chave.split(',')
  const deitada = d === 'h'
  // As pontas do muro e as ombreiras passam um pouco da borda.
  const [ponta, meia] = [U / 4, U / 3]
  return (
    <rect
      className="mapa__marcada"
      x={Number(x) * U - (deitada ? ponta : meia)}
      y={Number(y) * U - (deitada ? meia : ponta)}
      width={deitada ? U + 2 * ponta : 2 * meia}
      height={deitada ? 2 * meia : U + 2 * ponta}
    />
  )
}

/** Só o desenho das salas, sem toque nem fichas: o interior de uma casa visto no mapa da cidade. */
export function PlantaDoMapa({ mapa }: { mapa: Mapa }) {
  const id = useId()
  // Uma beirada em volta das salas, onde passam os muros.
  const sobra = U * 0.8
  return (
    <svg className="mapa__desenho" viewBox={`${sobra} ${sobra} ${mapa.largura * U - 2 * sobra} ${mapa.altura * U - 2 * sobra}`} aria-hidden="true">
      <Cenario mapa={mapa} id={id} />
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
  bordaDoToque,
  mirar,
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
  /** Com a parede na mão: a borda que o toque pegaria. Sem isto, o destaque é o quadrado. */
  bordaDoToque?: (p: Ponto) => string
  /** Com peça, porta ou janela na mão: o que entraria no ponto. Aparece sob o mouse ou o dedo, e só entra ao soltar. */
  mirar?: (p: Ponto) => Previa | null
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
  const [mira, setMira] = useState<{ p: Ponto; toque: boolean } | null>(null)
  const [sobre, setSobre] = useState<Ponto | null>(null)
  // Onde o mouse acabou de pôr algo: ali a prévia só volta depois que ele sair.
  const posto = useRef('')
  const mirado = mira && mirar ? mirar(mira.p) : null
  const soltar = useRef(aoSoltar)
  soltar.current = aoSoltar
  const { fator, eventos } = useZoomDoMapa(quadro, svg, {
    doisToques: !desenhando,
    arrasta: !desenhando,
    casa: zoom,
    tamanho: `${mapa.largura}x${mapa.altura}`,
    aoPincar: () => {
      espera.current = null
      setMira(null)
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
  /** O lugar que o ponto ocupa: a borda, para porta e janela, ou a casa. */
  const lugar = (p: Ponto) => {
    const r = mirar?.(p)
    return r && 'borda' in r ? r.borda : `${p.x},${p.y}`
  }
  const noDesenho = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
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
    <div className={`mapa__quadro${desenhando ? '' : ' mapa__quadro--mao'}`} ref={quadro} {...eventos}>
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
          if (mirar) setMira({ p: ponto(e), toque: e.pointerType === 'touch' })
          else if (e.pointerType === 'touch') espera.current = { p: ponto(e), x: e.clientX, y: e.clientY }
          else aoApontar?.(ponto(e))
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary) return
          // Onde o toque vai cair, nas ferramentas que não têm a peça transparente.
          if (!mirar && desenhando && (e.pointerType !== 'touch' || apertado.current)) setSobre(ponto(e))
          if (mirar) {
            const toque = e.pointerType === 'touch'
            if (toque && !apertado.current) return
            const p = ponto(e)
            if (!apertado.current && lugar(p) === posto.current) return
            posto.current = ''
            // Levar o dedo para fora do mapa desiste.
            setMira(noDesenho(e) ? { p, toque } : null)
            return
          }
          if (!apertado.current) return
          const x = espera.current
          if (x && Math.hypot(e.clientX - x.x, e.clientY - x.y) < 8) return
          marcar()
          aoArrastar?.(ponto(e))
        }}
        onPointerUp={(e) => {
          if (!apertado.current || !e.isPrimary) return
          apertado.current = false
          if (mirar) {
            setMira(null)
            if (!noDesenho(e)) return
            const p = ponto(e)
            posto.current = e.pointerType === 'touch' ? '' : lugar(p)
            aoApontar?.(p)
            return
          }
          if (e.pointerType === 'touch') setSobre(null)
          marcar()
          soltar.current?.()
        }}
        onPointerCancel={() => {
          apertado.current = false
          espera.current = null
          setMira(null)
          setSobre(null)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') setSobre(null)
          if (e.pointerType === 'touch' || apertado.current) return
          posto.current = ''
          setMira(null)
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
        {marcada && <Marca peca={marcada} mapa={mapa} />}
        {sobre && !mirar && desenhando && !previa && <Destaque p={sobre} borda={bordaDoToque?.(sobre)} />}
        {mirado && <Fantasma mapa={mapa} previa={mirado} toque={mira!.toque} />}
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
