import { useState } from 'react'

/** Aba escolhida, lembrada por ficha até fechar a guia: atualizar a página volta para a mesma aba. */
export function useAbaLembrada(chave: string, inicial: string): [string, (aba: string) => void] {
  const nome = `tomo:aba:${chave}`
  const [aba, setAba] = useState(() => {
    try {
      return sessionStorage.getItem(nome) || inicial
    } catch {
      return inicial
    }
  })
  const mudar = (nova: string) => {
    setAba(nova)
    try {
      sessionStorage.setItem(nome, nova)
    } catch {
      // Sem armazenamento: vale só nesta visita.
    }
  }
  return [aba, mudar]
}
