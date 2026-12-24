import { useLayoutEffect, useRef } from 'react'
import { semMovimento } from '../movimento'

interface Posicao {
  esquerda: number
  largura: number
}

const DURACAO = 420

/**
 * Barra que desliza por baixo da aba ativa. Vai dentro do `<nav>` (que precisa de `position: relative`), cujas abas marcam a
 * ativa com `aria-current="page"`. `ativa` só avisa que a aba mudou; a posição vem da própria aba, em frações de pixel.
 */
export function BarraDaAba({ ativa }: { ativa: string | null }) {
  const barra = useRef<HTMLSpanElement>(null)
  const anterior = useRef<Posicao | null>(null)

  useLayoutEffect(() => {
    const b = barra.current
    const nav = b?.parentElement
    if (!b || !nav) return
    const medir = (): Posicao | null => {
      const aba = nav.querySelector<HTMLElement>('[aria-current="page"]')
      if (!aba) return null
      const n = nav.getBoundingClientRect()
      const a = aba.getBoundingClientRect()
      return { esquerda: a.left - n.left + nav.scrollLeft, largura: a.width }
    }
    const pôr = (pos: Posicao | null) => {
      b.hidden = !pos
      if (!pos) return
      b.style.left = `${pos.esquerda}px`
      b.style.width = `${pos.largura}px`
    }
    // Aba aberta pelo endereço (ex.: Tesouro no celular) pode estar fora da vista: traz para dentro, sem rolar a página.
    const aba = nav.querySelector<HTMLElement>('[aria-current="page"]')
    if (aba) {
      const n = nav.getBoundingClientRect()
      const a = aba.getBoundingClientRect()
      if (a.left < n.left) nav.scrollLeft -= n.left - a.left
      else if (a.right > n.right) nav.scrollLeft += a.right - n.right
    }
    const agora = medir()
    pôr(agora)
    const antes = anterior.current
    anterior.current = agora
    if (agora && antes && (antes.esquerda !== agora.esquerda || antes.largura !== agora.largura) && !semMovimento()) {
      b.animate([{ transform: `translateX(${antes.esquerda - agora.esquerda}px) scaleX(${antes.largura / agora.largura})` }, { transform: 'none' }], {
        duration: DURACAO,
        easing: 'cubic-bezier(0.3, 0.8, 0.3, 1)',
      })
    }
    // Janela redimensionada: a barra acompanha a aba sem animar.
    const ro = new ResizeObserver(() => {
      const pos = medir()
      anterior.current = pos
      pôr(pos)
    })
    ro.observe(nav)
    return () => ro.disconnect()
  }, [ativa])

  return <span className="abas-ficha__barra" ref={barra} aria-hidden="true" />
}
