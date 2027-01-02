import { useEffect, useRef } from 'react'
import { pintarCeu } from './pintarCeu'

const LADO = 168

/** O quadrinho de Dia e Noite do visual Realista: o sol com halo no céu azul e a lua cheia com relevo entre estrelas. */
export function CeuDaHora({ lua }: { lua: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current?.getContext('2d')
    if (!g) return
    const imagem = g.createImageData(LADO, LADO)
    pintarCeu(imagem.data, LADO, lua)
    g.putImageData(imagem, 0, 0)
  }, [lua])
  return <canvas ref={ref} className="mapa__amostra mapa__ceu" width={LADO} height={LADO} aria-hidden="true" />
}
