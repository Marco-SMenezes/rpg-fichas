import { buscarItem, itemDaEdicao, pacotesDaEdicao } from '../../../regras/dnd5e/dados/equipamento'
import type { Edicao } from '../../../regras/dnd5e/edicoes'

type ItemEscolhido = { itemId: string; quantidade: number }

export function nomeDoItem(itemId: string, edicao: Edicao): string {
  const item = buscarItem(itemId)
  return pacotesDaEdicao(edicao)[itemId]?.nome ?? (item ? itemDaEdicao(item, edicao).nome : itemId.startsWith('qualquer:') ? 'arma à escolha' : itemId)
}

export function nomeItens(itens: ItemEscolhido[], edicao: Edicao = '2014') {
  return itens
    .map(({ itemId, quantidade }) => {
      const nome = nomeDoItem(itemId, edicao)
      return quantidade > 1 ? `${nome} (${quantidade})` : nome
    })
    .join(', ')
}

/**
 * Texto de apoio de uma opção do equipamento inicial: o conteúdo do pacote, se a opção é um pacote.
 * Opção só de moedas não tem itens e não pode derrubar a tela.
 */
export function detalheDaOpcaoDeEquipamento(opcao: { rotulo: string; itens: ItemEscolhido[] }, edicao: Edicao = '2014'): string | undefined {
  const primeiro = opcao.itens[0]
  const pacote = primeiro ? pacotesDaEdicao(edicao)[primeiro.itemId] : undefined
  return pacote ? nomeItens(pacote.itens, edicao) : undefined
}
