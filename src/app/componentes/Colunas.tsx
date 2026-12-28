import { Children, createContext, useContext, useState, type ReactNode, type SyntheticEvent } from 'react'
import { useTelaLarga } from '../useTelaLarga'

const Abertos = createContext<Set<string>>(new Set())

/**
 * Lista em três colunas na tela larga, cada uma por conta própria: abrir um item só empurra o que está embaixo dele.
 * A ordem continua da esquerda para a direita; no celular é uma coluna só.
 */
export function Colunas({ children }: { children: ReactNode }) {
  const larga = useTelaLarga()
  const [abertos] = useState(() => new Set<string>())
  const itens = Children.toArray(children)
  return (
    <Abertos.Provider value={abertos}>
      <div className="compendio__lista">
        {larga
          ? [0, 1, 2].map((coluna) => (
              <div key={coluna} className="compendio__coluna">
                {itens.filter((_, i) => i % 3 === coluna)}
              </div>
            ))
          : itens}
      </div>
    </Abertos.Provider>
  )
}

/**
 * `open` e `onToggle` de um `<details>` da lista: o item que muda de coluna (favoritar, filtrar) continua como estava.
 * `forcado` é a busca abrindo o que achou, e não é lembrado.
 */
export function useItemAberto(chave: string | undefined, forcado?: boolean) {
  const abertos = useContext(Abertos)
  const [inicial] = useState(() => !!chave && abertos.has(chave))
  return {
    open: forcado || inicial || undefined,
    onToggle: (e: SyntheticEvent<HTMLDetailsElement>) => {
      if (!chave || forcado || e.target !== e.currentTarget) return
      if (e.currentTarget.open) abertos.add(chave)
      else abertos.delete(chave)
    },
  }
}
