import { useState } from 'react'

/**
 * A vida mudou: pisca verde ao ganhar e azul ao perder. Use `chave` como `key` do número para a animação
 * recomeçar a cada mudança, e `parar` no fim dela para não repetir quando o elemento for remontado.
 */
export function usePiscarVida(total: number) {
  const [visto, setVisto] = useState(total)
  const [piscar, setPiscar] = useState<{ tipo: 'ganho' | 'perda' | null; n: number }>({ tipo: null, n: 0 })
  if (total !== visto) {
    setVisto(total)
    setPiscar({ tipo: total > visto ? 'ganho' : 'perda', n: piscar.n + 1 })
  }
  return {
    chave: piscar.n,
    classe: piscar.tipo ? ` pv__valor--${piscar.tipo}` : '',
    parar: () => setPiscar((p) => ({ ...p, tipo: null })),
  }
}
