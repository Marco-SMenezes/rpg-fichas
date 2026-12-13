/**
 * Livro de teste que faz o papel do `phb14` (Livro do Jogador além do SRD) nos testes.
 * Só tem ids, nomes e números; o texto é inventado. O conteúdo de verdade mora na nuvem (tabela `livros_dados`).
 */
import { registrarLivro, type DadosDoLivro } from '../registroDeLivros'
import type { Magia } from '../tipos'

const m = (id: string, nome: string, nivel: number, escola: string, classes: string[], extra: Partial<Magia> = {}): Magia => ({
  id,
  nome,
  nivel,
  escola,
  ritual: false,
  concentracao: false,
  tempo: '1 ação',
  alcance: '9 metros',
  componentes: 'V, S',
  duracao: 'Instantânea',
  classes,
  pagina: 200,
  resumo: 'Magia de teste.',
  ...extra,
})

const MAGIAS_DE_TESTE: Magia[] = [
  m('amizade', 'Amizade', 0, 'encantamento', ['bardo', 'bruxo', 'feiticeiro', 'mago'], { ritual: false, concentracao: true }),
  m('chicote-de-espinhos', 'Chicote de Espinhos', 0, 'transmutação', ['druida']),
  m('protecao-contra-laminas', 'Proteção contra Lâminas', 0, 'abjuração', ['bardo', 'bruxo', 'feiticeiro', 'mago']),
  m('armadura-de-agathys', 'Armadura de Agathys', 1, 'abjuração', ['bruxo']),
  m('bracos-de-hadar', 'Braços de Hadar', 1, 'conjuração', ['bruxo']),
  m('bruxaria', 'Bruxaria', 1, 'encantamento', ['bruxo'], { ritual: false, concentracao: true }),
  m('destruicao-colerica', 'Destruição Colérica', 1, 'evocação', ['paladino'], { ritual: false, concentracao: true }),
  m('destruicao-lancinante', 'Destruição Lancinante', 1, 'evocação', ['paladino'], { ritual: false, concentracao: true }),
  m('destruicao-trovejante', 'Destruição Trovejante', 1, 'evocação', ['paladino'], { ritual: false, concentracao: true }),
  m('duelo-compelido', 'Duelo Compelido', 1, 'encantamento', ['paladino'], { ritual: false, concentracao: true }),
  m('golpe-constritor', 'Golpe Constritor', 1, 'conjuração', ['patrulheiro'], { ritual: false, concentracao: true }),
  m('orbe-cromatica', 'Orbe Cromática', 1, 'evocação', ['feiticeiro', 'mago']),
  m('raio-adoecente', 'Raio Adoecente', 1, 'necromancia', ['feiticeiro', 'mago']),
  m('raio-de-bruxa', 'Raio de Bruxa', 1, 'evocação', ['bruxo', 'feiticeiro', 'mago'], { ritual: false, concentracao: true }),
  m('saraivada-de-espinhos', 'Saraivada de Espinhos', 1, 'conjuração', ['patrulheiro'], { ritual: false, concentracao: true }),
  m('sussurros-dissonantes', 'Sussurros Dissonantes', 1, 'encantamento', ['bardo']),
  m('cordao-de-flechas', 'Cordão de Flechas', 2, 'transmutação', ['patrulheiro']),
  m('coroa-da-loucura', 'Coroa da Loucura', 2, 'encantamento', ['bardo', 'bruxo', 'feiticeiro', 'mago'], { ritual: false, concentracao: true }),
  m('forca-fantasmagorica', 'Força Fantasmagórica', 2, 'ilusão', ['bardo', 'feiticeiro', 'mago'], { ritual: false, concentracao: true }),
  m('nuvem-de-adagas', 'Nuvem de Adagas', 2, 'conjuração', ['bardo', 'bruxo', 'feiticeiro', 'mago'], { ritual: false, concentracao: true }),
  m('sentido-bestial', 'Sentido Bestial', 2, 'adivinhação', ['druida', 'patrulheiro'], { ritual: true, concentracao: true }),
  m('arma-elemental', 'Arma Elemental', 3, 'transmutação', ['paladino'], { ritual: false, concentracao: true }),
  m('aura-de-vitalidade', 'Aura de Vitalidade', 3, 'evocação', ['paladino'], { ritual: false, concentracao: true }),
  m('conjurar-rajada', 'Conjurar Rajada', 3, 'conjuração', ['patrulheiro']),
  m('destruicao-cegante', 'Destruição Cegante', 3, 'evocação', ['paladino'], { ritual: false, concentracao: true }),
  m('flecha-relampejante', 'Flecha Relampejante', 3, 'transmutação', ['patrulheiro'], { ritual: false, concentracao: true }),
  m('fome-de-hadar', 'Fome de Hadar', 3, 'conjuração', ['bruxo'], { ritual: false, concentracao: true }),
  m('forjar-morte', 'Forjar Morte', 3, 'necromancia', ['bardo', 'clerigo', 'druida', 'mago'], { ritual: true, concentracao: false }),
  m('manto-do-cruzado', 'Manto do Cruzado', 3, 'evocação', ['paladino'], { ritual: false, concentracao: true }),
  m('aura-de-pureza', 'Aura de Pureza', 4, 'abjuração', ['paladino'], { ritual: false, concentracao: true }),
  m('aura-de-vida', 'Aura de Vida', 4, 'abjuração', ['paladino'], { ritual: false, concentracao: true }),
  m('destruicao-estonteante', 'Destruição Estonteante', 4, 'evocação', ['paladino'], { ritual: false, concentracao: true }),
  m('vinha-esmagadora', 'Vinha Esmagadora', 4, 'conjuração', ['druida', 'patrulheiro'], { ritual: false, concentracao: true }),
  m('aljava-veloz', 'Aljava Veloz', 5, 'transmutação', ['patrulheiro'], { ritual: false, concentracao: true }),
  m('conjurar-saraivada', 'Conjurar Saraivada', 5, 'conjuração', ['patrulheiro']),
  m('circulo-de-poder', 'Círculo de Poder', 5, 'abjuração', ['paladino'], { ritual: false, concentracao: true }),
  m('destruicao-banidora', 'Destruição Banidora', 5, 'abjuração', ['paladino'], { ritual: false, concentracao: true }),
  m('onda-destrutiva', 'Onda Destrutiva', 5, 'evocação', ['paladino']),
  m('portal-arcano', 'Portal Arcano', 6, 'conjuração', ['bruxo', 'feiticeiro', 'mago'], { ritual: false, concentracao: true }),
  m('telepatia', 'Telepatia', 8, 'adivinhação', ['mago']),
  m('tsunami', 'Tsunami', 8, 'conjuração', ['druida'], { ritual: false, concentracao: true }),
  m('palavra-de-poder-curar', 'Palavra de Poder Curar', 9, 'evocação', ['bardo']),
]

export const DADOS_PHB14_DE_TESTE: DadosDoLivro = {
  magias: MAGIAS_DE_TESTE,
}

/** Põe o livro de teste junto das regras (como a nuvem faria). */
export const usarLivroDeTeste = () => registrarLivro('phb14', DADOS_PHB14_DE_TESTE)
