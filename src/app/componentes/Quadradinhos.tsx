import type { CSSProperties } from 'react'

const POR_LINHA = 20

/** Verde com a vida alta, amarelo abaixo da metade, vermelho abaixo de um quarto. */
function nivel(atual: number, maximo: number) {
  if (atual < maximo / 4) return ' quadradinhos--critico'
  return atual < maximo / 2 ? ' quadradinhos--baixo' : ''
}

/** Um quadradinho por ponto de vida. Até 20 cabem numa linha só; acima disso, quebra a cada 20. */
export function Quadradinhos({ atual, maximo }: { atual: number; maximo: number }) {
  const total = Math.max(0, Math.floor(maximo))
  return (
    <span
      className={`quadradinhos${nivel(atual, maximo)}`}
      style={{ '--colunas': Math.max(1, Math.min(total, POR_LINHA)) } as CSSProperties}
      aria-hidden="true"
    >
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < atual ? 'cheio' : undefined} />
      ))}
    </span>
  )
}
