import { useEffect, useState } from 'react'

/**
 * A vida mudou: o bloco inteiro pisca vermelho ao perder e verde ao ganhar. O valor vai em `data-pisca` e
 * alterna entre -0 e -1, para a animação recomeçar quando os toques vêm em seguida.
 */
export function usePiscarVida(total: number): string | undefined {
  const [visto, setVisto] = useState(total)
  const [piscar, setPiscar] = useState<{ tipo: 'ganho' | 'perda' | null; n: number }>({ tipo: null, n: 0 })
  if (total !== visto) {
    setVisto(total)
    setPiscar({ tipo: total > visto ? 'ganho' : 'perda', n: piscar.n + 1 })
  }
  useEffect(() => {
    if (!piscar.tipo) return
    const fim = setTimeout(() => setPiscar((p) => ({ ...p, tipo: null })), 900)
    return () => clearTimeout(fim)
  }, [piscar])
  return piscar.tipo ? `${piscar.tipo}-${piscar.n % 2}` : undefined
}
