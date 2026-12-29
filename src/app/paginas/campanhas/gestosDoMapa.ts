/**
 * Zoom e arrasto dentro do mapa, sem mexer no zoom da página. No dedo: dois toques e pinça.
 * No mouse: a rodinha aproxima e afasta, e arrastar (ferramenta Mover, ou o botão do meio) leva o mapa.
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

const MAXIMO = 4
const DOIS_TOQUES = 2.5
/** Menor casa na tela, em pixels, afastando com a rodinha. */
const CASA_MINIMA = 8
/** Intervalo entre os toques, em ms, e folga do dedo, em pixels. */
const PRAZO = 300
const FOLGA = 24

/** Ponto do desenho (fração da largura e da altura) que deve ficar em tal lugar da tela. */
interface Ancora {
  fx: number
  fy: number
  x: number
  y: number
  /** Veio do mouse: o mapa que cabe no quadro também se desloca, para o ponto não sair do lugar. */
  solto?: boolean
}

/**
 * O mouse dentro de um quadro rolável. `zoom` recebe quanto a rodinha pede (acima de 1 aproxima) e
 * responde se mudou algo: no limite, a rodinha volta a rolar a página.
 * Devolve como deslocar o conteúdo: rola o que der e, o que sobrar, empurra o desenho.
 */
export function useMouseNoMapa(
  quadro: RefObject<HTMLDivElement | null>,
  conteudo: RefObject<Element | null>,
  {
    arrasta,
    zoom,
    pegavel,
  }: { arrasta: boolean; zoom: (vezes: number, x: number, y: number) => boolean; pegavel?: (x: number, y: number) => boolean },
) {
  const folga = useRef({ x: 0, y: 0 })
  const pega = useRef<{ x: number; y: number; andou: boolean } | null>(null)
  const agora = useRef({ arrasta, zoom, pegavel })
  agora.current = { arrasta, zoom, pegavel }

  const empurrar = (x: number, y: number) => {
    folga.current = { x, y }
    const el = conteudo.current as HTMLElement | SVGElement | null
    if (el) {
      // Vale na hora: com animações reduzidas o site dá uma transição curtíssima a tudo, e a medida sairia atrasada.
      el.style.transition = 'none'
      el.style.translate = x || y ? `${x}px ${y}px` : ''
    }
    // Fora do lugar, sem barras de rolagem aparecendo no meio do arrasto.
    quadro.current!.style.overflow = x || y ? 'hidden' : ''
  }
  /**
   * Leva o desenho `dx` e `dy` pixels na tela, mesmo que ele caiba inteiro no quadro. O que estava rolado
   * vira empurrão: os dois juntos brigam (o navegador encolhe a rolagem sozinho).
   */
  const deslocar = (dx: number, dy: number) => {
    const q = quadro.current!
    empurrar(folga.current.x - q.scrollLeft + dx, folga.current.y - q.scrollTop + dy)
    q.scrollTo(0, 0)
    // Um pedaço do mapa sempre fica à vista.
    const [r, v] = [conteudo.current!.getBoundingClientRect(), q.getBoundingClientRect()]
    const volta = (inicio: number, fim: number, de: number, ate: number) => Math.max(0, de + 80 - fim) - Math.max(0, inicio - (ate - 80))
    const [x, y] = [volta(r.left, r.right, v.left, v.right), volta(r.top, r.bottom, v.top, v.bottom)]
    if (x || y) empurrar(folga.current.x + x, folga.current.y + y)
  }

  useEffect(() => {
    const q = quadro.current!
    const mover = (e: globalThis.PointerEvent) => {
      const p = pega.current
      if (!p) return
      const [dx, dy] = [e.clientX - p.x, e.clientY - p.y]
      // Um clique com a mão tremida continua sendo clique.
      if (!p.andou && Math.hypot(dx, dy) < 5) return
      pega.current = { x: e.clientX, y: e.clientY, andou: true }
      q.classList.add('mapa__quadro--arrastando')
      deslocar(dx, dy)
    }
    const engolir = (e: Event) => e.stopPropagation()
    const soltar = () => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
      window.removeEventListener('pointercancel', soltar)
      q.classList.remove('mapa__quadro--arrastando')
      // Depois de arrastar, o clique que o navegador dispara não escolhe nem move nada.
      if (pega.current?.andou) {
        q.addEventListener('click', engolir, { capture: true, once: true })
        setTimeout(() => q.removeEventListener('click', engolir, { capture: true }))
      }
      pega.current = null
    }
    const descer = (e: globalThis.PointerEvent) => {
      if (e.pointerType === 'touch' || !(e.button === 1 || (e.button === 0 && agora.current.arrasta))) return
      if (e.button === 0 && agora.current.pegavel?.(e.clientX, e.clientY)) return
      e.preventDefault()
      pega.current = { x: e.clientX, y: e.clientY, andou: false }
      window.addEventListener('pointermove', mover)
      window.addEventListener('pointerup', soltar)
      window.addEventListener('pointercancel', soltar)
    }
    const rodinha = (e: WheelEvent) => {
      // Linhas (Firefox) viram pixels. Shift continua rolando de lado.
      const passo = e.deltaY * (e.deltaMode === 1 ? 33 : 1)
      if (e.shiftKey || !passo) return
      const vezes = Math.exp(-Math.max(-200, Math.min(200, passo)) * (e.ctrlKey ? 0.01 : 0.0018))
      // Ctrl + rodinha nunca aproxima a página em cima do mapa.
      if (agora.current.zoom(vezes, e.clientX, e.clientY) || e.ctrlKey) e.preventDefault()
    }
    q.addEventListener('pointerdown', descer)
    q.addEventListener('wheel', rodinha, { passive: false })
    return () => {
      soltar()
      q.removeEventListener('pointerdown', descer)
      q.removeEventListener('wheel', rodinha)
    }
  }, [])

  return { deslocar, centrar: () => empurrar(0, 0), arrastou: () => !!pega.current?.andou }
}

export function useZoomDoMapa(
  quadro: RefObject<HTMLDivElement | null>,
  desenho: RefObject<SVGSVGElement | null>,
  { doisToques, arrasta, casa, aoPincar, tamanho }: { doisToques: boolean; arrasta: boolean; casa: number; aoPincar: () => void; tamanho: string },
) {
  const [fator, setFator] = useState(1)
  const ancora = useRef<Ancora | null>(null)
  const minimo = Math.min(1, CASA_MINIMA / casa)
  const agora = useRef({ fator, minimo, aoPincar })
  agora.current = { fator, minimo, aoPincar }
  const mouse = useMouseNoMapa(quadro, desenho, {
    arrasta,
    zoom: (vezes, x, y) => {
      const novo = Math.min(MAXIMO, Math.max(agora.current.minimo, agora.current.fator * vezes))
      if (Math.abs(novo - agora.current.fator) < 0.001) return false
      ancora.current = { ...fixar(x, y), solto: true }
      // Várias voltas da rodinha antes de redesenhar somam.
      agora.current.fator = novo
      setFator(novo)
      return true
    },
  })
  const descida = useRef<{ x: number; y: number } | null>(null)
  const anterior = useRef<{ x: number; y: number; t: number } | null>(null)

  const fixar = (x: number, y: number): Ancora => {
    const r = desenho.current!.getBoundingClientRect()
    return { fx: (x - r.left) / r.width, fy: (y - r.top) / r.height, x, y }
  }
  const rolar = () => {
    const a = ancora.current
    if (!a) return
    const r = desenho.current!.getBoundingClientRect()
    const [sobraX, sobraY] = [r.left + a.fx * r.width - a.x, r.top + a.fy * r.height - a.y]
    if (a.solto) mouse.deslocar(-sobraX, -sobraY)
    else {
      quadro.current!.scrollLeft += sobraX
      quadro.current!.scrollTop += sobraY
    }
  }
  useLayoutEffect(rolar, [fator])
  // Mapa de outro tamanho volta a aparecer sem a aproximação dos dedos.
  useEffect(() => {
    ancora.current = null
    mouse.centrar()
    setFator(1)
  }, [tamanho])

  // Os eventos de toque vão direto no elemento: o React não deixa cancelar a rolagem do navegador.
  useEffect(() => {
    const el = quadro.current!
    let pinca: { distancia: number; fator: number; ancora: Ancora } | null = null
    const medir = (e: TouchEvent) => {
      const [a, b] = [e.touches[0]!, e.touches[1]!]
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, distancia: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }
    }
    const comecar = (e: TouchEvent) => {
      if (e.touches.length !== 2) return
      const m = medir(e)
      pinca = { distancia: m.distancia || 1, fator: agora.current.fator, ancora: fixar(m.x, m.y) }
      anterior.current = descida.current = null
      agora.current.aoPincar()
    }
    const mover = (e: TouchEvent) => {
      if (!pinca || e.touches.length < 2) return
      e.preventDefault()
      const m = medir(e)
      const novo = Math.min(MAXIMO, Math.max(Math.min(1, pinca.fator), (pinca.fator * m.distancia) / pinca.distancia))
      // Os dois dedos também arrastam o mapa, mesmo com uma ferramenta de desenho na mão.
      ancora.current = { ...pinca.ancora, x: m.x, y: m.y }
      if (novo === agora.current.fator) rolar()
      else setFator(novo)
    }
    const terminar = (e: TouchEvent) => {
      if (e.touches.length < 2) pinca = null
    }
    el.addEventListener('touchstart', comecar, { passive: true })
    el.addEventListener('touchmove', mover, { passive: false })
    el.addEventListener('touchend', terminar)
    el.addEventListener('touchcancel', terminar)
    return () => {
      el.removeEventListener('touchstart', comecar)
      el.removeEventListener('touchmove', mover)
      el.removeEventListener('touchend', terminar)
      el.removeEventListener('touchcancel', terminar)
    }
  }, [])

  return {
    fator,
    eventos: {
      onPointerDown: (e: PointerEvent) => {
        descida.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null
      },
      onPointerUp: (e: PointerEvent) => {
        const d = descida.current
        descida.current = null
        // Desenhando, dois toques são duas marcas; arrastar o dedo não é toque.
        if (!doisToques || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > FOLGA) return
        const t = e.timeStamp
        const a = anterior.current
        if (a && t - a.t < PRAZO && Math.hypot(e.clientX - a.x, e.clientY - a.y) < FOLGA * 2) {
          anterior.current = null
          ancora.current = fixar(e.clientX, e.clientY)
          if (fator > 1) mouse.centrar()
          setFator(fator > 1 ? 1 : DOIS_TOQUES)
        } else anterior.current = { x: e.clientX, y: e.clientY, t }
      },
    },
  }
}

/**
 * Dois dedos num quadro rolável: afastar e juntar pede zoom (como a rodinha), e andar com eles rola.
 * `aoComecar` desfaz o que o primeiro dedo tinha começado.
 */
export function usePinca(
  quadro: RefObject<HTMLDivElement | null>,
  acoes: { aoComecar: () => void; zoom: (vezes: number, x: number, y: number) => void },
) {
  const agora = useRef(acoes)
  agora.current = acoes
  useEffect(() => {
    const q = quadro.current!
    let antes: { x: number; y: number; distancia: number } | null = null
    const medir = (e: TouchEvent) => {
      const [a, b] = [e.touches[0]!, e.touches[1]!]
      return {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        distancia: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
      }
    }
    const comecar = (e: TouchEvent) => {
      if (e.touches.length !== 2) return
      antes = medir(e)
      agora.current.aoComecar()
    }
    const mover = (e: TouchEvent) => {
      if (!antes || e.touches.length < 2) return
      e.preventDefault()
      const m = medir(e)
      q.scrollLeft -= m.x - antes.x
      q.scrollTop -= m.y - antes.y
      agora.current.zoom(m.distancia / antes.distancia, m.x, m.y)
      antes = m
    }
    const terminar = (e: TouchEvent) => {
      if (e.touches.length < 2) antes = null
    }
    q.addEventListener('touchstart', comecar, { passive: true })
    q.addEventListener('touchmove', mover, { passive: false })
    q.addEventListener('touchend', terminar)
    q.addEventListener('touchcancel', terminar)
    return () => {
      q.removeEventListener('touchstart', comecar)
      q.removeEventListener('touchmove', mover)
      q.removeEventListener('touchend', terminar)
      q.removeEventListener('touchcancel', terminar)
    }
  }, [])
}
