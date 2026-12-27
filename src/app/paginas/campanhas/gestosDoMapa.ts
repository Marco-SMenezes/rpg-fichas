/** Zoom dentro do mapa: dois toques aproximam e afastam, e a pinça ajusta sem mexer no zoom da página. */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

const MAXIMO = 4
const DOIS_TOQUES = 2.5
/** Intervalo entre os toques, em ms, e folga do dedo, em pixels. */
const PRAZO = 300
const FOLGA = 24

/** Ponto do desenho (fração da largura e da altura) que deve ficar em tal lugar da tela. */
interface Ancora {
  fx: number
  fy: number
  x: number
  y: number
}

export function useZoomDoMapa(
  quadro: RefObject<HTMLDivElement | null>,
  desenho: RefObject<SVGSVGElement | null>,
  { doisToques, aoPincar, tamanho }: { doisToques: boolean; aoPincar: () => void; tamanho: string },
) {
  const [fator, setFator] = useState(1)
  const ancora = useRef<Ancora | null>(null)
  const agora = useRef({ fator, aoPincar })
  agora.current = { fator, aoPincar }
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
    quadro.current!.scrollLeft += r.left + a.fx * r.width - a.x
    quadro.current!.scrollTop += r.top + a.fy * r.height - a.y
  }
  useLayoutEffect(rolar, [fator])
  // Mapa de outro tamanho volta a aparecer sem a aproximação dos dedos.
  useEffect(() => {
    ancora.current = null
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
      const novo = Math.min(MAXIMO, Math.max(1, (pinca.fator * m.distancia) / pinca.distancia))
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
          setFator(fator > 1 ? 1 : DOIS_TOQUES)
        } else anterior.current = { x: e.clientX, y: e.clientY, t }
      },
    },
  }
}
