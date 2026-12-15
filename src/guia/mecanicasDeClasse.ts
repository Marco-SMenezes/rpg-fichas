import { NOME_ATRIBUTO, NOME_PERICIA } from '../regras/dnd5e/dados/atributos'
import { buscarItem } from '../regras/dnd5e/dados/equipamento'
import type { CategoriaArma, CategoriaArmadura, Classe, TipoConjurador } from '../regras/dnd5e/tipos'

const ARMADURA: Record<CategoriaArmadura, string> = {
  leve: 'armaduras leves',
  media: 'armaduras médias',
  pesada: 'armaduras pesadas',
  escudo: 'escudos',
}
const ARMA: Record<CategoriaArma, string> = { simples: 'armas simples', marcial: 'armas marciais' }
const CONJURADOR: Record<TipoConjurador, string> = {
  completo: 'conjurador completo',
  meio: 'meio conjurador',
  terco: 'um terço conjurador',
  pacto: 'Magia de Pacto',
  artifice: 'meio conjurador (conjura desde o 1º nível)',
}

const nomeDoItem = (id: string) => (id.startsWith('qualquer:') ? 'uma arma à escolha' : (buscarItem(id)?.nome ?? id))
const comQuantidade = (i: { itemId: string; quantidade: number }) =>
  i.quantidade > 1 ? `${i.quantidade}× ${nomeDoItem(i.itemId)}` : nomeDoItem(i.itemId)

/** Linhas "rótulo: texto" do que a classe dá no 1º nível: proficiências, perícias, conjuração e equipamento. */
export function mecanicasDeClasse(c: Classe): [string, string][] {
  const linhas: [string, string][] = []
  const prof = [
    ...c.armaduras.map((a) => ARMADURA[a]),
    ...c.armas.categorias.map((a) => ARMA[a]),
    ...c.armas.especificas.map(nomeDoItem),
    ...c.ferramentas,
  ]
  linhas.push(['Proficiências', prof.join(', ') || 'nenhuma de armadura, arma ou ferramenta'])
  linhas.push(['Perícias', `${c.pericias.quantidade} entre ${c.pericias.opcoes.map((p) => NOME_PERICIA[p]).join(', ')}`])
  if (c.conjuracao) {
    const truques = c.magias?.truques
    const extra = truques?.length ? `, ${truques[0]} truque${truques[0] === 1 ? '' : 's'} no 1º nível (${truques[truques.length - 1]} no 20º)` : ''
    linhas.push(['Conjuração', `${CONJURADOR[c.conjuracao.tipo]}, atributo ${NOME_ATRIBUTO[c.conjuracao.atributo]}${extra}`])
  }
  const fixo = c.equipamentoFixo.map(comQuantidade)
  const escolhas = c.equipamentoEscolhas.map((e) => e.opcoes.map((o) => o.rotulo).join(' ou '))
  if (fixo.length || escolhas.length)
    linhas.push(['Equipamento inicial', [...escolhas, ...(fixo.length ? [`sempre: ${fixo.join(', ')}`] : [])].join('; ')])
  return linhas
}
