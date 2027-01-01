/** Prévia da peça ainda por pôr, transparente, sobre o mapa: mostra onde ela vai ficar antes do toque. */
import { useEffect, useRef } from 'react'

export function FantasmaNoMapa({
  x,
  y,
  lado,
  largura,
  altura,
  desenhar,
}: {
  /** O ponto do mapa em que a peça entraria, e o tamanho do quadro dela, nas unidades do mapa. */
  x: number
  y: number
  lado: number
  largura: number
  altura: number
  desenhar: (g: CanvasRenderingContext2D) => void
}) {
  const tela = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = tela.current?.getContext('2d')
    if (!g) return
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, lado * 2, lado * 2)
    g.setTransform(2, 0, 0, 2, lado, lado)
    desenhar(g)
  })
  return (
    <canvas
      ref={tela}
      className="regiao__fantasma"
      width={lado * 2}
      height={lado * 2}
      style={{ left: `${((x - lado / 2) / largura) * 100}%`, top: `${((y - lado / 2) / altura) * 100}%`, width: `${(lado / largura) * 100}%` }}
      aria-hidden="true"
    />
  )
}
