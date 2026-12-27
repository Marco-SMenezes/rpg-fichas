/** As rolagens de concentração e contra a morte, com o que a ficha soma e impõe. Puro, para testar. */
import { expressaoTeste } from '../../../rolagem/rolagem'
import { comExtrasDeD20 } from './efeitosAtivos'
import type { FichaCalculada } from './ficha'
import { desvantagensPara, modoDeD20, vantagensPara, type AlvoComDesvantagem } from './vantagens'

function rolagem(f: FichaCalculada, bonus: number, alvo: AlvoComDesvantagem, contra?: RegExp) {
  const v = vantagensPara(f.vantagens, alvo)
  const vant = [...v.sempre, ...v.condicionais.filter((x) => contra?.test(x.contra ?? ''))]
  const desv = desvantagensPara(f.desvantagens, alvo).sempre
  const extra = comExtrasDeD20(expressaoTeste(bonus), f.dadosExtras, 'resistencia')
  const origens = [...new Set([...extra.origens, ...vant.map((x) => x.origem), ...desv.map((x) => x.origem)])]
  return { expressao: extra.expressao, sortudo: f.sortudo, modo: modoDeD20('normal', vant.length > 0, desv.length > 0), sufixo: origens.length ? ` (${origens.join(', ')})` : '' }
}

export const rolagemDeConcentracao = (f: FichaCalculada) =>
  rolagem(f, f.resistencias.con.bonus, { em: 'resistencia', atributo: 'con' }, /concentra/i)

export const rolagemContraMorte = (f: FichaCalculada) => rolagem(f, f.testeContraMorte, { em: 'morte' })
