import type { CSSProperties } from 'react'

const POR_LINHA = 20

/** Um quadradinho por ponto de vida. Até 20 cabem numa linha só; acima disso, quebra a cada 20. */
export function Quadradinhos({ atual, maximo, baixo }: { atual: number; maximo: number; baixo: boolean }) {
  const total = Math.max(0, Math.floor(maximo))
  return (
    <span
      className={`quadradinhos${baixo ? ' quadradinhos--baixo' : ''}`}
      style={{ '--colunas': Math.max(1, Math.min(total, POR_LINHA)) } as CSSProperties}
      aria-hidden="true"
    >
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < atual ? 'cheio' : undefined} />
      ))}
    </span>
  )
}
