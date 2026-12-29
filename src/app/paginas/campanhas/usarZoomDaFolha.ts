/** Zoom e arrasto de um mapa desenhado numa folha: rodinha, mouse, dois dedos e dois toques. */
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useMouseNoMapa, usePinca } from './gestosDoMapa'

export function useZoomDaFolha(
  quadro: RefObject<HTMLDivElement | null>,
  folha: RefObject<HTMLDivElement | null>,
  zoom: number,
  setZoom: (z: number) => void,
  arrasta: boolean,
  /** Dois dedos no mapa: desfaz o que o primeiro começou. */
  aoPincar: () => void,
  /** Há algo embaixo do ponteiro que se leva com ele: o mouse ali não arrasta o mapa. */
  pegavel?: (x: number, y: number) => boolean,
  maximo = 3,
) {
  // Rodinha e dedos: o ponto embaixo deles continua embaixo deles.
  const ancora = useRef<{ fx: number; fy: number; x: number; y: number; dedo: boolean } | null>(null)
  const zoomDeAgora = useRef(zoom)
  zoomDeAgora.current = zoom
  const aproximar = (vezes: number, x: number, y: number, dedo = false) => {
    const novo = Math.min(maximo, Math.max(1, zoomDeAgora.current * vezes))
    if (Math.abs(novo - zoomDeAgora.current) < 0.001) return false
    const r = folha.current!.getBoundingClientRect()
    ancora.current = { fx: (x - r.left) / r.width, fy: (y - r.top) / r.height, x, y, dedo }
    zoomDeAgora.current = novo
    setZoom(novo)
    return true
  }
  const mouse = useMouseNoMapa(quadro, folha, { arrasta, zoom: aproximar, pegavel })
  // Depois de dois dedos, o que o primeiro soltar não vale.
  const pincou = useRef(false)
  const toque = useRef<{ x: number; y: number; t: number } | null>(null)
  usePinca(quadro, {
    aoComecar: () => {
      pincou.current = true
      toque.current = null
      aoPincar()
    },
    zoom: (vezes, x, y) => aproximar(vezes, x, y, true),
  })
  useLayoutEffect(() => {
    const a = ancora.current
    ancora.current = null
    // Afastado de todo, o mapa volta para o lugar.
    if (zoom === 1) return mouse.centrar()
    if (!a) return
    const r = folha.current!.getBoundingClientRect()
    const [dx, dy] = [a.x - (r.left + a.fx * r.width), a.y - (r.top + a.fy * r.height)]
    if (!a.dedo) mouse.deslocar(dx, dy)
    else {
      quadro.current!.scrollLeft -= dx
      quadro.current!.scrollTop -= dy
    }
  }, [zoom])

  return { mouse, pincou, toque, aproximar }
}
