import type { Atributo, PericiaId } from '../tipos'

export const ATRIBUTOS: { id: Atributo; nome: string; abrev: string }[] = [
  { id: 'for', nome: 'Força', abrev: 'FOR' },
  { id: 'des', nome: 'Destreza', abrev: 'DES' },
  { id: 'con', nome: 'Constituição', abrev: 'CON' },
  { id: 'int', nome: 'Inteligência', abrev: 'INT' },
  { id: 'sab', nome: 'Sabedoria', abrev: 'SAB' },
  { id: 'car', nome: 'Carisma', abrev: 'CAR' },
]

export const NOME_ATRIBUTO: Record<Atributo, string> = Object.fromEntries(
  ATRIBUTOS.map((a) => [a.id, a.nome]),
) as Record<Atributo, string>

/** Perícias e o atributo de cada uma (LdJ p. 176–180). */
export const PERICIAS: { id: PericiaId; nome: string; atributo: Atributo }[] = [
  { id: 'acrobacia', nome: 'Acrobacia', atributo: 'des' },
  { id: 'adestrarAnimais', nome: 'Adestrar Animais', atributo: 'sab' },
  { id: 'arcanismo', nome: 'Arcanismo', atributo: 'int' },
  { id: 'atletismo', nome: 'Atletismo', atributo: 'for' },
  { id: 'atuacao', nome: 'Atuação', atributo: 'car' },
  { id: 'enganacao', nome: 'Enganação', atributo: 'car' },
  { id: 'furtividade', nome: 'Furtividade', atributo: 'des' },
  { id: 'historia', nome: 'História', atributo: 'int' },
  { id: 'intimidacao', nome: 'Intimidação', atributo: 'car' },
  { id: 'intuicao', nome: 'Intuição', atributo: 'sab' },
  { id: 'investigacao', nome: 'Investigação', atributo: 'int' },
  { id: 'medicina', nome: 'Medicina', atributo: 'sab' },
  { id: 'natureza', nome: 'Natureza', atributo: 'int' },
  { id: 'percepcao', nome: 'Percepção', atributo: 'sab' },
  { id: 'persuasao', nome: 'Persuasão', atributo: 'car' },
  { id: 'prestidigitacao', nome: 'Prestidigitação', atributo: 'des' },
  { id: 'religiao', nome: 'Religião', atributo: 'int' },
  { id: 'sobrevivencia', nome: 'Sobrevivência', atributo: 'sab' },
]

export const NOME_PERICIA: Record<PericiaId, string> = Object.fromEntries(
  PERICIAS.map((p) => [p.id, p.nome]),
) as Record<PericiaId, string>

/**
 * Para que serve cada perícia, em palavras próprias (para quem está começando escolher sabendo).
 * Os textos evitam citar o nome de outra perícia, para não confundir a busca por nome nas telas.
 */
export const DESCRICAO_PERICIA: Record<PericiaId, string> = {
  acrobacia: 'Equilíbrio, cambalhotas e escapar de agarrões com agilidade; não cair em gelo ou corda bamba.',
  adestrarAnimais: 'Acalmar, guiar e montar animais, e perceber o que um bicho vai fazer.',
  arcanismo: 'Conhecer magia, itens mágicos, símbolos arcanos e criaturas de outros planos.',
  atletismo: 'Escalar, nadar, saltar longe e agarrar ou empurrar alguém na força.',
  atuacao: 'Encantar uma plateia com música, dança, teatro ou histórias.',
  enganacao: 'Mentir de forma convincente, blefar e esconder suas reais intenções.',
  furtividade: 'Andar sem ser visto nem ouvido e se esconder dos inimigos.',
  historia: 'Lembrar fatos de reinos, guerras, lendas, pessoas famosas e povos antigos.',
  intimidacao: 'Assustar ou pressionar alguém com ameaças, presença ou violência.',
  intuicao: 'Saber se alguém está mentindo e adivinhar o que a pessoa sente ou pretende.',
  investigacao: 'Procurar pistas, deduzir o que aconteceu e achar passagens e mecanismos escondidos.',
  medicina: 'Estabilizar um aliado caído, tratar ferimentos e reconhecer doenças.',
  natureza: 'Conhecer plantas, animais, clima e terrenos.',
  percepcao: 'Notar o que está ao redor: ouvir passos, ver emboscadas e coisas fora do lugar.',
  persuasao: 'Convencer com conversa honesta, negociar e fazer amizades.',
  prestidigitacao: 'Mãos rápidas: bater carteiras, esconder objetos e fazer truques com as mãos.',
  religiao: 'Conhecer deuses, cultos, rituais, símbolos sagrados e mortos-vivos.',
  sobrevivencia: 'Seguir rastros, caçar, achar o caminho e evitar perigos da natureza.',
}

/** Compra de pontos: custo de cada valor (LdJ p. 13). */
export const CUSTO_COMPRA_PONTOS: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
}
export const PONTOS_DISPONIVEIS = 27

/** Valores padrão (LdJ p. 13). */
export const VALORES_PADRAO = [15, 14, 13, 12, 10, 8]
