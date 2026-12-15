import { NOME_ATRIBUTO, NOME_PERICIA } from '../regras/dnd5e/dados/atributos'
import { buscarItem } from '../regras/dnd5e/dados/equipamento'
import { MAGIA_POR_ID } from '../regras/dnd5e/dados/magias'
import type { Subraca, TracosMecanicos } from '../regras/dnd5e/tipos'

const ARMADURA: Record<string, string> = { leve: 'armaduras leves', media: 'armaduras médias', pesada: 'armaduras pesadas', escudo: 'escudos' }
const metros = (m: number) => `${String(m).replace('.', ',')} m`

/** Linhas "rótulo: texto" com as regras da raça ou sub-raça que não estão escritas nos traços. */
export function mecanicasDeRaca(t: TracosMecanicos & Partial<Pick<Subraca, 'idiomas'>>): [string, string][] {
  const linhas: [string, string][] = []
  const escolha = t.aumentosEscolha
  if (escolha) {
    const exceto = escolha.excluir.length ? `, exceto ${escolha.excluir.map((a) => NOME_ATRIBUTO[a]).join(' e ')}` : ''
    const como = escolha.distribuicoes ? escolha.distribuicoes.map((d) => d.map((v) => `+${v}`).join('/')).join(' ou ') : `+1 em cada um`
    linhas.push(['Atributos à escolha', `${escolha.quantidade === 1 ? 'um atributo' : `${escolha.quantidade} atributos`}${exceto} (${como})`])
  }
  if (t.periciasEscolha)
    linhas.push([
      'Perícias à escolha',
      `${t.periciasEscolha}${t.periciasEscolhaOpcoes ? `, entre ${t.periciasEscolhaOpcoes.map((p) => NOME_PERICIA[p]).join(', ')}` : ''}`,
    ])
  if (t.pericias.length) linhas.push(['Perícias', t.pericias.map((p) => NOME_PERICIA[p]).join(', ')])
  const prof = [
    ...t.armas.map((a) => buscarItem(a)?.nome ?? a),
    ...(t.armaduras ?? []).map((a) => ARMADURA[a] ?? a),
    ...(t.ferramentas ?? []),
    ...(t.escolhaFerramenta ? [t.escolhaFerramenta.rotulo] : []),
  ]
  if (prof.length) linhas.push(['Proficiências', prof.join(', ')])
  if (t.idiomas?.length) linhas.push(['Idiomas', t.idiomas.join(', ') + (t.idiomasExtras ? ` e mais ${t.idiomasExtras} à escolha` : '')])
  if (t.visaoNoEscuro) linhas.push(['Visão no escuro', metros(t.visaoNoEscuro)])
  if (t.resistenciasDano?.length) linhas.push(['Resistências', t.resistenciasDano.join(', ')])
  if (t.pvPorNivel) linhas.push(['PV extras', `${t.pvPorNivel} por nível`])
  if (t.magias?.length)
    linhas.push([
      'Magias',
      t.magias
        .map(
          (m) =>
            `${MAGIA_POR_ID[m.id]?.nome ?? m.id} (${m.uso === 'truque' ? 'à vontade' : '1 vez por descanso longo'}${m.apartirDe && m.apartirDe > 1 ? `, a partir do ${m.apartirDe}º nível` : ''})`,
        )
        .join(', '),
    ])
  if (t.recursos?.length)
    linhas.push([
      'Usos',
      t.recursos
        .map(
          (r) =>
            `${r.nome}: ${r.maximo === 'proficiencia' ? 'bônus de proficiência' : r.maximo}, por descanso ${r.recarga === 'curto' ? 'curto' : 'longo'}`,
        )
        .join('; '),
    ])
  return linhas
}
