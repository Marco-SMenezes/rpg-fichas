/** Cartões de consulta do Guia: as regras rápidas e o equipamento, no mesmo formato dos cartões do Escudo. */
import { cartoesPadrao, type Cartao } from '../escudo/cartoes'
import { ITENS } from '../regras/dnd5e/dados/equipamento'

const virgula = (n: number) => String(n).replace('.', ',')

const DAS_REGRAS = ['padrao-cds', 'padrao-pericias', 'padrao-acoes', 'padrao-cobertura', 'padrao-luz', 'padrao-descanso', 'padrao-viagem']
const DO_EQUIPAMENTO = ['padrao-armas', 'padrao-armaduras']

/** Regras rápidas de D&D 5e: os mesmos textos dos cartões padrão do Escudo. */
export function cartoesDeRegras(): Cartao[] {
  const todos = cartoesPadrao('dnd5e')
  return DAS_REGRAS.map((id) => todos.find((c) => c.id === id)).filter((c): c is Cartao => !!c)
}

/** Armas, armaduras e itens comuns, com peso e preço. */
export function cartoesDeEquipamento(): Cartao[] {
  const todos = cartoesPadrao('dnd5e')
  const base = DO_EQUIPAMENTO.map((id) => todos.find((c) => c.id === id)).filter((c): c is Cartao => !!c)
  const itens: Cartao = {
    id: 'guia-itens',
    titulo: 'Itens comuns',
    texto: ['Item | Peso | Preço', ...ITENS.map((i) => `${i.nome} | ${virgula(i.peso)} kg | ${virgula(i.precoPo)} po`)].join('\n'),
    oculto: false,
  }
  return [...base, itens]
}
