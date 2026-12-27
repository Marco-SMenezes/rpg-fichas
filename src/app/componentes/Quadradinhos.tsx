import type { CSSProperties } from 'react'

const POR_LINHA = 20

/** Verde com a vida alta, amarelo abaixo da metade, vermelho abaixo de um quarto. */
function nivel(atual: number, maximo: number) {
  if (atual < maximo / 4) return ' quadradinhos--critico'
  return atual < maximo / 2 ? ' quadradinhos--baixo' : ''
}

/** Um quadradinho por ponto de vida, e os temporários em seguida. Até 20 cabem numa linha só; acima disso, quebra a cada 20. */
export function Quadradinhos({ atual, maximo, temporario = 0 }: { atual: number; maximo: number; temporario?: number }) {
  const normais = Math.max(0, Math.floor(maximo))
  const total = normais + Math.max(0, Math.floor(temporario))
  return (
    <span
      className={`quadradinhos${nivel(atual, maximo)}`}
      style={{ '--colunas': Math.max(1, Math.min(total, POR_LINHA)) } as CSSProperties}
      aria-hidden="true"
    >
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i >= normais ? 'temporario' : i < atual ? 'cheio' : undefined} />
      ))}
    </span>
  )
}
