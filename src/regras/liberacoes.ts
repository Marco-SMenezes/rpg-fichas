/** Liberações do mestre guardadas na ficha: um saldo por chave. Vale para qualquer sistema. */
export type ComLiberacoes = { liberacoes?: Record<string, number> }

export function temLiberacao(f: ComLiberacoes, chave: string): boolean {
  return (f.liberacoes?.[chave] ?? 0) > 0
}

function comSaldo<T extends ComLiberacoes>(f: T, chave: string, saldo: number): T {
  return { ...f, liberacoes: { ...f.liberacoes, [chave]: Math.max(0, saldo) } }
}

export function somarLiberacao<T extends ComLiberacoes>(f: T, chave: string): T {
  return comSaldo(f, chave, (f.liberacoes?.[chave] ?? 0) + 1)
}

export function gastarLiberacao<T extends ComLiberacoes>(f: T, chave: string): T {
  return comSaldo(f, chave, (f.liberacoes?.[chave] ?? 0) - 1)
}

export function encerrarLiberacao<T extends ComLiberacoes>(f: T, chave: string): T {
  return comSaldo(f, chave, 0)
}
