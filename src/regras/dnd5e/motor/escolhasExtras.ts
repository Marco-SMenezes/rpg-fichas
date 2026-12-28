/**
 * Escolhas que só existem por causa de outra escolha ou de um talento: rituais e arma do pacto do bruxo,
 * o talento das Lições dos Grandes Antigos e o que os talentos do Tasha mandam escolher. Elas aparecem na
 * ficha, em "Faltam escolhas", e ficam em `escolhasDeClasse` junto com as outras.
 */
import { CLASSES, obterAntecedente, obterClasse } from '../dados'
import { ARMAS } from '../dados/equipamento'
import { MAGIAS } from '../dados/magias'
import { TALENTOS } from '../dados/talentos'
import { edicaoDaFicha } from '../edicoes'
import type { EscolhaDeClasse, Personagem, RegrasDeClasse } from '../tipos'
import type { TrocaPermitida } from './progressao'
import { talentosDe } from './talentos'

type Opcoes = EscolhaDeClasse['opcoes']

/** Ids dos dois rituais do Livro das Sombras. */
export const RITUAIS_DO_LIVRO = ['ritualDoLivro1', 'ritualDoLivro2']

const tem = (p: Personagem, valor: string) => Object.values(p.escolhasDeClasse ?? {}).includes(valor)

/** Rituais de 1º nível de qualquer classe; a ficha de 2024 só vê os de 2024, quando o livro os traz. */
function rituais(p: Personagem): Opcoes {
  const todos = MAGIAS.filter((m) => m.nivel === 1 && m.ritual)
  const da2024 = todos.filter((m) => m.id.endsWith('-24'))
  const da2014 = todos.filter((m) => !m.id.endsWith('-24'))
  return (p.edicao === '2024' && da2024.length ? da2024 : da2014).map((m) => ({ id: m.id, nome: m.nome, resumo: m.resumo }))
}

function escolhasDoBruxo(p: Personagem): EscolhaDeClasse[] {
  const lista: EscolhaDeClasse[] = []
  const de2024 = tem(p, 'pacto-tomo')
  if (de2024 || tem(p, 'Livro de Segredos Antigos')) {
    lista.push(
      ...RITUAIS_DO_LIVRO.map((id, i): EscolhaDeClasse => ({
        id,
        nivel: 1,
        rotulo: `Ritual do Livro das Sombras ${i + 1}`,
        pagina: null,
        // O livro de 2024 reaparece a cada descanso, com magias novas, e elas ficam preparadas.
        ...(de2024 ? { troca: 'curto' as const } : {}),
        opcoes: rituais(p).map((o) => (de2024 ? { ...o, regras: { magiasSempre: { 1: [o.id] } } } : o)),
      })),
    )
  }
  if (tem(p, 'pacto-lamina')) {
    lista.push({
      id: 'armaDoPacto',
      nivel: 1,
      rotulo: 'Arma do pacto',
      pagina: null,
      troca: 'curto',
      opcoes: ARMAS.filter((a) => a.alcance === 'corpo').map((a) => ({
        id: a.id,
        nome: a.nome,
        resumo: 'Ataca com Carisma e com proficiência.',
        regras: { armasDinamicas: () => [a.id], atributosNaArma: () => [{ atributo: 'car' as const, armas: [a.id] }] },
      })),
    })
  }
  if (tem(p, 'licoes-grandes-antigos')) {
    lista.push({
      id: 'talentoDasLicoes',
      nivel: 1,
      rotulo: 'Talento das Lições dos Grandes Antigos',
      pagina: null,
      opcoes: TALENTOS.filter((t) => t.categoria === 'origem').map((t) => ({ id: t.id, nome: t.nome, resumo: t.resumo })),
    })
  }
  return lista
}

/** Antecedente de livro antigo em ficha de 2024: um talento de Origem à escolha (LdJ 2024 p. 38). */
function talentoDoAntecedenteAntigo(p: Personagem): EscolhaDeClasse[] {
  if (edicaoDaFicha(p) !== '2024' || obterAntecedente(p.antecedenteId).talento) return []
  const opcoes = TALENTOS.filter((t) => t.categoria === 'origem').map((t) => ({ id: t.id, nome: t.nome, resumo: t.resumo }))
  return opcoes.length ? [{ id: 'talentoDoAntigo', nivel: 1, rotulo: 'Talento de Origem do antecedente', pagina: null, opcoes }] : []
}

/** As escolhas do próprio talento vindo de uma escolha (perícia, magias…), guardadas como `licoes.ID` ou `antigo.ID`. */
function escolhasDoTalentoEscolhido(p: Personagem, prefixo: 'licoes' | 'antigo'): EscolhaDeClasse[] {
  const escolhido = p.escolhasDeClasse?.[prefixo === 'licoes' ? 'talentoDasLicoes' : 'talentoDoAntigo']
  const daFicha = talentosDe(p).find((t) => t.talento.id === escolhido && t.origem === (prefixo === 'licoes' ? 'licoes' : 'antecedente'))
  return (daFicha?.talento.escolhas ?? []).map((e) => ({
    id: `${prefixo}.${e.id}`,
    nivel: 1,
    rotulo: `${daFicha!.talento.nome}: ${e.rotulo}`,
    pagina: null,
    ...(e.idioma ? { idioma: true } : {}),
    opcoes: e.opcoes(daFicha!.escolhas),
  }))
}

/** Invocações que o talento Adepto Místico permite: quem não é bruxo só pega as sem pré-requisito (Tasha p. 79). */
function invocacoesDoAdepto(p: Personagem): Opcoes {
  const todas = CLASSES.find((c) => c.id === 'bruxo')?.escolhas?.[0]?.opcoes ?? []
  const bruxo = obterClasse(p.classeId).id === 'bruxo'
  return todas
    .filter((o) => bruxo || (!o.nivelMinimo && !o.exigeEscolha))
    .map((o) => (o.id === 'Influência Enganadora' ? { ...o, regras: { periciasExtras: () => ['enganacao', 'persuasao'] } } : o))
}

/** O número no fim do id junta a escolha à série da classe, então a mesma opção não sai duas vezes. */
function escolhasDosTalentos(p: Personagem): EscolhaDeClasse[] {
  const ids = new Set(talentosDe(p).map((t) => t.talento.id))
  // A página é a do Tasha, e a tela escreve "LdJ" antes do número: fica sem.
  const nova = (id: string, rotulo: string, opcoes: Opcoes): EscolhaDeClasse => ({ id, nivel: 1, rotulo, pagina: null, opcoes })
  return [
    ...(ids.has('tce-iniciado-combate') ? [nova('estiloDeLuta9', 'Estilo de luta do talento', obterClasse('guerreiro').escolhas![0]!.opcoes)] : []),
    ...(ids.has('tce-adepto-mistico') ? [nova('invocacao9', 'Invocação do talento', invocacoesDoAdepto(p))] : []),
    ...(ids.has('tce-adepto-metamagia')
      ? [8, 9].map((n, i) => nova(`metamagia${n}`, `Metamágica do talento ${i + 1}`, obterClasse('feiticeiro').escolhas![0]!.opcoes))
      : []),
  ]
}

/**
 * O que os talentos do Tasha deixam trocar ao subir de nível: a invocação em qualquer nível (p. 79); o estilo de
 * luta e uma das metamágicas só num nível que dá Aumento no Valor de Atributo (p. 80).
 */
export function trocasDosTalentos(p: Personagem, temAumento: boolean): TrocaPermitida[] {
  const escolhas = escolhasDosTalentos(p)
  const troca = (chave: string, prefixo: string, nome: string, vale = true): TrocaPermitida[] => {
    const daSerie = escolhas.filter((e) => e.id.replace(/\d+$/, '') === prefixo)
    const vagas = daSerie.map((e) => e.id).filter((id) => p.escolhasDeClasse?.[id])
    return vale && vagas.length ? [{ chave, prefixo, nome, pagina: null, opcoes: daSerie[0]!.opcoes, vagas }] : []
  }
  return [
    ...troca('talento-estilo', 'estiloDeLuta', 'estilo de luta do talento', temAumento),
    ...troca('talento-invocacao', 'invocacao', 'invocação do talento'),
    ...troca('talento-metamagica', 'metamagia', 'metamágica do talento', temAumento),
  ]
}

export function regrasDasEscolhasExtras(p: Personagem): RegrasDeClasse {
  return {
    escolhas: [
      ...escolhasDoBruxo(p),
      ...talentoDoAntecedenteAntigo(p),
      ...escolhasDoTalentoEscolhido(p, 'licoes'),
      ...escolhasDoTalentoEscolhido(p, 'antigo'),
      ...escolhasDosTalentos(p),
    ],
  }
}
