import type { Antecedente } from '../tipos'

/** Antecedentes do Livro do Jogador (cap. 4). Resumos em palavras próprias. */

const livre = (nome: string, peso = 0, quantidade = 1) => ({ nome, quantidade, peso })

export const ANTECEDENTES: Antecedente[] = [
  {
    id: 'acolito',
    nome: 'Acólito',
    pagina: 129,
    pericias: ['intuicao', 'religiao'],
    ferramentas: [],
    idiomasExtras: 2,
    equipamento: [
      { itemId: 'roupasComuns', quantidade: 1 },
      { itemId: 'algibeira', quantidade: 1 },
    ],
    equipamentoLivre: [livre('Símbolo sagrado', 0.5), livre('Livro de preces', 2.5), livre('Vareta de incenso', 0, 5), livre('Vestimentas', 2)],
    moedasPo: 15,
    caracteristica: {
      id: 'acolito-abrigo',
      nome: 'Abrigo dos Fiéis',
      resumo: 'Templos da sua fé o acolhem e ao grupo com cura e cuidado; você tem um vínculo com um templo específico.',
      pagina: 129,
    },
  },
]
