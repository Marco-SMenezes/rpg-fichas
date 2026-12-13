import { PACOTES, buscarItem } from '../../../regras/dnd5e/dados/equipamento'

type ItemEscolhido = { itemId: string; quantidade: number }

export function nomeItens(itens: ItemEscolhido[]) {
  return itens
    .map(({ itemId, quantidade }) => {
      const nome = PACOTES[itemId]?.nome ?? buscarItem(itemId)?.nome ?? (itemId.startsWith('qualquer:') ? 'arma à escolha' : itemId)
      return quantidade > 1 ? `${nome} (${quantidade})` : nome
    })
    .join(', ')
}

/**
 * Texto de apoio de uma opção do equipamento inicial: o conteúdo do pacote, se a opção é um pacote.
 * Opção só de moedas não tem itens e não pode derrubar a tela.
 */
export function detalheDaOpcaoDeEquipamento(opcao: { rotulo: string; itens: ItemEscolhido[] }): string | undefined {
  const primeiro = opcao.itens[0]
  const pacote = primeiro ? PACOTES[primeiro.itemId] : undefined
  return pacote ? nomeItens(pacote.itens) : undefined
}
