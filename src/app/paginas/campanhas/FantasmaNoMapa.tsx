/** Prévia da peça ainda por pôr, transparente, sobre o mapa: mostra onde ela vai ficar antes do toque. */
import { useEffect, useRef } from 'react'

export function FantasmaNoMapa({
  x,
  y,
  lado,
  largura,
  altura,
  desenhar,
  chave,
  classe,
}: {
  /** O ponto do mapa em que a peça entraria, e o tamanho do quadro dela, nas unidades do mapa. */
  x: number
  y: number
  lado: number
  largura: number
  altura: number
  desenhar: (g: CanvasRenderingContext2D) => void
  /** Com ela, só redesenha quando muda: a posição acompanha o mouse sem custo. */
  chave?: string
  classe?: string
}) {
  const tela = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = tela.current?.getContext('2d')
    if (!g) return
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, lado * 2, lado * 2)
    g.setTransform(2, 0, 0, 2, lado, lado)
    desenhar(g)
  }, [chave ?? desenhar, lado])
  return (
    <canvas
      ref={tela}
      className={classe ? `regiao__fantasma ${classe}` : 'regiao__fantasma'}
      width={lado * 2}
      height={lado * 2}
      style={{ left: `${((x - lado / 2) / largura) * 100}%`, top: `${((y - lado / 2) / altura) * 100}%`, width: `${(lado / largura) * 100}%` }}
      aria-hidden="true"
    />
  )
}
