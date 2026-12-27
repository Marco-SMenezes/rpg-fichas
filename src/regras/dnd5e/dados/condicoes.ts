import type { Atributo } from '../tipos'
/** Condições (LdJ p. 291–293). Resumos em palavras próprias. */
export interface Condicao {
  id: string
  nome: string
  pagina: number
  resumo: string
  /** A criatura não pode se mover (deslocamento 0). */
  paraDeslocamento?: boolean
  /** Incapacitada: não faz ações nem reações, então não ataca (LdJ p. 292). */
  incapacita?: boolean
  /** Falha sozinha nas resistências destes atributos (não rola). */
  falhaAutomatica?: Atributo[]
  /** Os ataques de quem tem a condição saem com vantagem. */
  vantagemNosAtaques?: boolean
  /** Frase que a ficha mostra nos avisos enquanto a condição está ligada (regra sem número para somar). */
  aviso?: string
  /** Desvantagens em d20 que a condição dá a quem a tem (a ficha as aplica ao rolar). */
  desvantagens?: { em: 'resistencia' | 'teste' | 'iniciativa' | 'ataque'; atributos?: Atributo[]; contra?: string }[]
}

export const CONDICOES: Condicao[] = [
  { id: 'agarrado', nome: 'Agarrado', pagina: 291, paraDeslocamento: true, resumo: 'Deslocamento 0. Acaba se quem agarra fica incapacitado ou se você é afastado dele.' },
  { id: 'amedrontado', nome: 'Amedrontado', pagina: 291, desvantagens: [{ em: 'teste', contra: 'vê a fonte do medo' }, { em: 'ataque', contra: 'vê a fonte do medo' }], resumo: 'Desvantagem em testes e ataques enquanto vê a fonte do medo; não pode se aproximar dela por vontade própria.' },
  { id: 'atordoado', falhaAutomatica: ['for', 'des'], nome: 'Atordoado', pagina: 291, paraDeslocamento: true, incapacita: true, resumo: 'Incapacitado e fala com dificuldade; em 2014 também não se move. Falha em resistências de For e Des; ataques contra você têm vantagem.' },
  { id: 'caido', nome: 'Caído', pagina: 291, desvantagens: [{ em: 'ataque' }], resumo: 'Só rasteja (ou se levanta gastando metade do deslocamento). Desvantagem nos seus ataques; ataques a até 1,5 m contra você têm vantagem, mais longe têm desvantagem.' },
  { id: 'cego', nome: 'Cego', pagina: 291, desvantagens: [{ em: 'ataque' }], resumo: 'Não vê e falha em testes que dependem da visão. Ataques contra você têm vantagem; os seus têm desvantagem.' },
  { id: 'enfeiticado', nome: 'Enfeitiçado', pagina: 292, aviso: 'Enfeitiçado: você não pode atacar nem mirar efeitos nocivos em quem o enfeitiçou, e essa criatura tem vantagem nos testes sociais contra você.', resumo: 'Não ataca nem mira com efeitos nocivos quem o enfeitiçou, e essa criatura tem vantagem em testes sociais com você.' },
  { id: 'envenenado', nome: 'Envenenado', pagina: 292, desvantagens: [{ em: 'teste' }, { em: 'ataque' }], resumo: 'Desvantagem em jogadas de ataque e testes de habilidade.' },
  { id: 'impedido', nome: 'Impedido', pagina: 292, paraDeslocamento: true, desvantagens: [{ em: 'ataque' }, { em: 'resistencia', atributos: ['des'] }], resumo: 'Deslocamento 0. Desvantagem nos seus ataques e em resistências de Des; ataques contra você têm vantagem.' },
  { id: 'incapacitado', nome: 'Incapacitado', pagina: 292, incapacita: true, resumo: 'Não pode fazer ações nem reações.' },
  { id: 'inconsciente', falhaAutomatica: ['for', 'des'], nome: 'Inconsciente', pagina: 292, paraDeslocamento: true, incapacita: true, resumo: 'Incapacitado, larga o que segura e cai. Falha em resistências de For e Des; ataques contra você têm vantagem e, a até 1,5 m, acertos viram críticos.' },
  { id: 'invisivel', vantagemNosAtaques: true, nome: 'Invisível', pagina: 293, resumo: 'Não pode ser visto sem magia ou sentido especial. Seus ataques têm vantagem; ataques contra você têm desvantagem.' },
  { id: 'paralisado', falhaAutomatica: ['for', 'des'], nome: 'Paralisado', pagina: 293, paraDeslocamento: true, incapacita: true, resumo: 'Incapacitado, não se move nem fala. Falha em resistências de For e Des; ataques contra você têm vantagem e, a até 1,5 m, acertos viram críticos.' },
  { id: 'petrificado', falhaAutomatica: ['for', 'des'], nome: 'Petrificado', pagina: 293, paraDeslocamento: true, incapacita: true, resumo: 'Vira pedra: incapacitado, não se move nem fala. Resistência a todo dano e imune a veneno e doença; ataques contra você têm vantagem.' },
  { id: 'surdo', nome: 'Surdo', pagina: 293, resumo: 'Não ouve e falha em testes que dependem da audição.' },
]

export const CONDICAO_POR_ID: Record<string, Condicao> = Object.fromEntries(CONDICOES.map((c) => [c.id, c]))

/** Efeitos acumulados de cada nível de exaustão (LdJ p. 292). */
export const EXAUSTAO: string[] = [
  'Sem exaustão.',
  'Desvantagem em testes de habilidade.',
  'Deslocamento pela metade.',
  'Desvantagem em ataques e testes de resistência.',
  'PV máximo pela metade.',
  'Deslocamento 0.',
  'Morte.',
]

/** O que a exaustão está fazendo neste nível, uma frase por efeito. A de 2024 é uma penalidade que cresce (glossário, "Exaustão"). */
export function linhasDaExaustao(nivel: number, edicao: '2014' | '2024'): string[] {
  if (nivel <= 0) return []
  if (edicao === '2014') return EXAUSTAO.slice(1, nivel + 1)
  return [
    `−${2 * nivel} em todo Teste de d20 (já descontado nos bônus).`,
    `Deslocamento reduzido em ${String(1.5 * nivel).replace('.', ',')} m.`,
    ...(nivel >= 6 ? ['Morte.'] : []),
  ]
}
