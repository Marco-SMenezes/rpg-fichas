import type { Antecedente, Classe, Raca, Subclasse, Subraca } from '../tipos'
import { ANTECEDENTES } from './antecedentes'
import { BARBARO } from './barbaro'
import { BARDO } from './bardo'
import { BRUXO } from './bruxo'
import { CLERIGO } from './clerigo'
import { DRUIDA } from './druida'
import { FEITICEIRO } from './feiticeiro'
import { MAGO } from './mago'
import { GUERREIRO } from './guerreiro'
import { LADINO } from './ladino'
import { MONGE } from './monge'
import { PALADINO } from './paladino'
import { PATRULHEIRO } from './patrulheiro'
import { RACAS } from './racas'

export const CLASSES: Classe[] = [BARBARO, BARDO, BRUXO, CLERIGO, DRUIDA, FEITICEIRO, GUERREIRO, LADINO, MAGO, MONGE, PALADINO, PATRULHEIRO]
export { ANTECEDENTES, RACAS }

function achar<T extends { id: string }>(lista: T[], id: string, tipo: string): T {
  const item = lista.find((x) => x.id === id)
  if (!item) throw new Error(`${tipo} desconhecido: ${id}`)
  return item
}

export const obterRaca = (id: string): Raca => achar(RACAS, id, 'Raça')
/**
 * Classe de livro que ainda não baixou (sem internet, ou conta sem o livro): a ficha abre com uma classe vazia
 * em vez de quebrar, e volta ao normal quando o livro carregar.
 */
const classesAusentes = new Map<string, Classe>()
function classeAusente(id: string): Classe {
  const pronta = classesAusentes.get(id)
  if (pronta) return pronta
  const vazia: Classe = {
    id,
    nome: 'Classe de livro (carregando)',
    pagina: null,
    dadoDeVida: 8,
    resistencias: [],
    armaduras: [],
    armas: { categorias: [], especificas: [] },
    ferramentas: [],
    pericias: { quantidade: 0, opcoes: [] },
    equipamentoFixo: [],
    equipamentoEscolhas: [],
    habilidades: [],
    niveisIncremento: [4, 8, 12, 16, 19],
    nivelSubclasse: 3,
    nomeSubclasse: 'Subclasse',
    subclasses: [],
  }
  classesAusentes.set(id, vazia)
  return vazia
}

export const obterClasse = (id: string): Classe => CLASSES.find((c) => c.id === id) ?? classeAusente(id)
export const obterAntecedente = (id: string): Antecedente => achar(ANTECEDENTES, id, 'Antecedente')

export function obterSubraca(raca: Raca, id: string | null): Subraca | null {
  return id ? (raca.subracas.find((s) => s.id === id) ?? null) : null
}

export function obterSubclasse(classe: Classe, id: string | null): Subclasse | null {
  return id ? (classe.subclasses.find((s) => s.id === id) ?? null) : null
}
