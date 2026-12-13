/**
 * Maestria em arma (regras de 2024). Cada arma tem uma propriedade de maestria, que só funciona para quem escolheu a arma
 * (pela característica Maestria em Arma da classe). As oito propriedades são regra básica; qual arma tem qual vem do livro
 * (`maestrias` em `DadosDoLivro`), então sem o livro de 2024 nenhuma arma tem maestria.
 */
export interface PropriedadeDeMaestria {
  id: string
  nome: string
  /** Resumo em palavras próprias. */
  resumo: string
}

export const PROPRIEDADES_DE_MAESTRIA: PropriedadeDeMaestria[] = [
  {
    id: 'afligir',
    nome: 'Afligir',
    resumo: 'Ao acertar e causar dano, você tem vantagem no próximo ataque contra essa criatura até o fim do seu próximo turno.',
  },
  {
    id: 'agil',
    nome: 'Ágil',
    resumo: 'O ataque extra de uma arma Leve passa a fazer parte da ação Atacar, uma vez por turno, sem gastar a ação bônus.',
  },
  {
    id: 'derrubar',
    nome: 'Derrubar',
    resumo: 'Ao acertar, a criatura faz salvaguarda de Constituição (CD 8 + modificador do ataque + proficiência) ou fica Caída.',
  },
  { id: 'drenar', nome: 'Drenar', resumo: 'Ao acertar, a criatura tem desvantagem no próximo ataque dela, antes do início do seu próximo turno.' },
  { id: 'empurrar', nome: 'Empurrar', resumo: 'Ao acertar uma criatura Grande ou menor, você pode empurrá-la até 3 metros para longe.' },
  {
    id: 'garantido',
    nome: 'Garantido',
    resumo: 'Se errar o ataque, a criatura sofre dano igual ao modificador de atributo do ataque, do tipo da arma.',
  },
  {
    id: 'lentidao',
    nome: 'Lentidão',
    resumo: 'Ao acertar e causar dano, o Deslocamento da criatura cai 3 metros até o início do seu próximo turno (não acumula).',
  },
  {
    id: 'trespassar',
    nome: 'Trespassar',
    resumo:
      'Ao acertar corpo a corpo, faz um ataque contra outra criatura a até 1,5 m da primeira, sem somar o modificador ao dano, uma vez por turno.',
  },
]

const PROPRIEDADE_POR_ID = Object.fromEntries(PROPRIEDADES_DE_MAESTRIA.map((p) => [p.id, p]))

/** Id da arma → id da propriedade, preenchido pelos livros que trazem maestrias. */
export const MAESTRIAS: Record<string, string> = {}

export const propriedadeDeMaestria = (id: string): PropriedadeDeMaestria | undefined => PROPRIEDADE_POR_ID[id]

export function maestriaDaArma(armaId: string): PropriedadeDeMaestria | null {
  const id = MAESTRIAS[armaId]
  return (id && PROPRIEDADE_POR_ID[id]) || null
}

/** A propriedade da arma, só se o personagem escolheu essa arma para a maestria. */
export function maestriaEscolhida(
  armaId: string,
  p: { maestriasEscolhidas?: string[]; escolhasDeClasse?: Record<string, string> },
): PropriedadeDeMaestria | null {
  const naClasse = Object.entries(p.escolhasDeClasse ?? {}).some(([k, v]) => k.startsWith('maestria') && v === armaId)
  return naClasse || p.maestriasEscolhidas?.includes(armaId) ? maestriaDaArma(armaId) : null
}
