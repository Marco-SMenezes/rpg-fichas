import { useState } from 'react'
import { PACOTES, buscarItem } from '../../../regras/dnd5e/dados/equipamento'
import type { Edicao } from '../../../regras/dnd5e/edicoes'
import { Icone } from '../../componentes/Icone'
import { descricaoDoItem } from '../ficha/blocos/descricaoDoItem'
import { nomeItens } from './equipamento'

/** As linhas que aparecem ao tocar num item; pacote mostra o que traz. */
export function linhasDoItem(id: string, edicao: Edicao): string[] {
  const pacote = PACOTES[id]
  return pacote ? [`Traz ${nomeItens(pacote.itens)}.`] : descricaoDoItem(id, edicao)
}

/** Os itens de uma opção de equipamento: tocar num deles abre tipo, dano, peso e preço. */
export function ItensComDescricao({ itens, edicao }: { itens: { itemId: string; quantidade: number }[]; edicao: Edicao }) {
  const [aberto, setAberto] = useState('')
  return (
    <ul className="busca-item__lista itens-da-opcao">
      {itens.map(({ itemId, quantidade }) => {
        const nome = PACOTES[itemId]?.nome ?? buscarItem(itemId)?.nome ?? itemId
        return (
          <li key={itemId}>
            <button type="button" aria-expanded={aberto === itemId} onClick={() => setAberto(aberto === itemId ? '' : itemId)}>
              {quantidade > 1 ? `${nome} (${quantidade})` : nome}
              <Icone nome="baixo" />
            </button>
            {aberto === itemId && (
              <div className="busca-item__descricao">
                {linhasDoItem(itemId, edicao).map((linha) => (
                  <p key={linha}>{linha}</p>
                ))}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
