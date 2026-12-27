import { ANTECEDENTES, CLASSES, RACAS } from '../dados'
import { MAGIA_POR_ID } from '../dados/magias'
import { ESCOLHAS_RACIAIS_VAZIAS } from './criacao'
import type { Personagem } from '../tipos'

/** Classe de 2014 que mudou de nome em 2024. */
const CLASSE_RENOMEADA: Record<string, string> = { patrulheiro: 'guardiao' }

/**
 * Subclasses de 2014 que o Livro do Jogador 2024 só rebatizou (ids de 2014 → ids de 2024). As que não têm par certo
 * (domínios e escolas que saíram do livro, Rastreador Subterrâneo) ficam de fora e a ficha pede a escolha.
 */
const SUBCLASSE_RENOMEADA: Record<string, string> = {
  furioso: 'berserker-24',
  totemico: 'coracao-selvagem-24',
  corruptor: 'infero-24',
  enganacao: 'trapaca-clerigo-24',
  'cavaleiro-arcano': 'cavaleiro-mistico-24',
  'mestre-de-batalha': 'mestre-batalha-24',
  abjuracao: 'abjurador-24',
  adivinhacao: 'adivinhador-24',
  evocacao: 'evocador-24',
  ilusao: 'ilusionista-24',
  'mao-aberta': 'mao-espalmada-24',
  sombra: 'sombras-24',
  'quatro-elementos': 'elementos-24',
  besta: 'senhor-das-feras-24',
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export interface ConversaoPara2024 {
  personagem: Personagem
  /** O que a pessoa precisa conferir ou escolher de novo na cópia. */
  avisos: string[]
}

/** A classe de 2024 que corresponde à da ficha, quando o livro está carregado. */
export function classeDe2024(classeId: string) {
  const id = classeId.endsWith('-24') ? classeId : `${CLASSE_RENOMEADA[classeId] ?? classeId}-24`
  return CLASSES.find((c) => c.id === id) ?? null
}

/** Dá para converter: ficha de 2014 com a classe de 2024 disponível. */
export const podeConverterPara2024 = (p: Personagem) => p.edicao !== '2024' && classeDe2024(p.classeId) !== null

/**
 * Cópia de uma ficha de 2014 com as regras de 2024: mantém nome, nível, atributos, perícias, inventário e história;
 * troca classe, espécie, antecedente e magias pelas de 2024 quando existem e zera o que muda de forma (escolhas de classe,
 * da espécie e aumentos do antecedente). Não mexe na ficha original.
 */
export function converterPara2024(p: Personagem): ConversaoPara2024 | null {
  const classe = classeDe2024(p.classeId)
  if (!classe || p.edicao === '2024') return null
  const avisos: string[] = []

  const idNovo = (p.subclasseId && SUBCLASSE_RENOMEADA[p.subclasseId]) || `${p.subclasseId}-24`
  const subclasse =
    classe.subclasses.find((s) => s.id === idNovo) ??
    classe.subclasses.find(
      (s) => semAcento(s.nome) === semAcento(CLASSES.find((c) => c.id === p.classeId)?.subclasses.find((x) => x.id === p.subclasseId)?.nome ?? '\0'),
    )
  if (p.subclasseId && p.nivel >= classe.nivelSubclasse && !subclasse)
    avisos.push('Escolha de novo a subclasse: a de 2014 não tem par exato no livro de 2024.')

  // O Tiefling mudou de nome no livro de 2024.
  const raca = RACAS.find((r) => r.id === `${p.racaId === 'tiefling' ? 'tiferino' : p.racaId}-24`)
  if (raca?.subracas.length) avisos.push(`Escolha a ${raca.rotuloDaSubraca?.toLowerCase() ?? 'linhagem'} da espécie.`)
  if (raca?.talento) avisos.push('Escolha o talento de Origem do traço Versátil.')
  if (raca && ['elfo-24', 'gnomo-24', 'tiferino-24'].includes(raca.id)) avisos.push('Escolha o atributo de conjuração da espécie.')

  // A ficha de 2014 pode já ter um antecedente de 2024 (a escolha é por item).
  const antecedenteId = p.antecedenteId.endsWith('-24') ? p.antecedenteId : `${p.antecedenteId}-24`
  const antecedente = ANTECEDENTES.find((a) => a.id === antecedenteId)
  avisos.push(
    antecedente
      ? 'Escolha os aumentos de atributo do antecedente (+2/+1 ou +1/+1/+1).'
      : 'O antecedente não tem versão de 2024: ele continua como está.',
  )
  avisos.push('Refaça as escolhas de classe (estilo de luta, maestrias e afins) e confira os talentos.')

  let semPar = 0
  const magias = p.magias.flatMap((m) => {
    const nova = MAGIA_POR_ID[`${m.id}-24`] ? `${m.id}-24` : MAGIA_POR_ID[m.id]?.fonte === 'phb24' ? m.id : null
    if (!nova) {
      semPar++
      return [{ ...m, id: m.id }]
    }
    return [{ ...m, id: nova }]
  })
  if (semPar) avisos.push(`${semPar} magia(s) não têm versão de 2024 e ficaram como estavam; confira a lista.`)

  const livros = Array.from(new Set([...(p.livros ?? ['srd', 'phb14']), 'phb24' as const]))
  const copia: Personagem = {
    ...structuredClone(p),
    edicao: '2024',
    livros,
    classeId: classe.id,
    subclasseId: subclasse?.id ?? null,
    racaId: raca?.id ?? p.racaId,
    subracaId: raca ? null : p.subracaId,
    antecedenteId: antecedente?.id ?? p.antecedenteId,
    escolhasRaciais: raca ? { ...ESCOLHAS_RACIAIS_VAZIAS } : p.escolhasRaciais,
    aumentosDoAntecedente: undefined,
    talentoDoAntecedente: undefined,
    maestriasEscolhidas: [],
    escolhasDeClasse: {},
    opcionaisEmUso: [],
    magias,
  }
  return { personagem: copia, avisos }
}
