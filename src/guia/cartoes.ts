/** Cartões de consulta do Guia: as regras rápidas e o equipamento, no mesmo formato dos cartões do Escudo. */
import { cartoesPadrao, type Cartao } from '../escudo/cartoes'
import { cartoesDoLivro } from './equipamento'

const DAS_REGRAS = ['padrao-cds', 'padrao-pericias', 'padrao-acoes', 'padrao-cobertura', 'padrao-luz', 'padrao-descanso', 'padrao-viagem']

/** Regras rápidas de D&D 5e: os mesmos textos dos cartões padrão do Escudo. */
export function cartoesDeRegras(): Cartao[] {
  const todos = cartoesPadrao('dnd5e')
  return DAS_REGRAS.map((id) => todos.find((c) => c.id === id)).filter((c): c is Cartao => !!c)
}

/** O equipamento do livro: moedas, armas, armaduras, equipamento de aventura, ferramentas, montarias, mercadorias, serviços e pacotes. */
export function cartoesDeEquipamento(): Cartao[] {
  return cartoesDoLivro()
}
