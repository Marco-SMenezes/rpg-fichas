/** Ferramentas (LdJ p. 156). Peso em kg. */
export const FERRAMENTAS_DE_ARTESAO: { nome: string; peso: number }[] = [
  { nome: 'Ferramentas de carpinteiro', peso: 3 },
  { nome: 'Ferramentas de cartógrafo', peso: 3 },
  { nome: 'Ferramentas de costureiro', peso: 2.5 },
  { nome: 'Ferramentas de coureiro', peso: 2.5 },
  { nome: 'Ferramentas de entalhador', peso: 2.5 },
  { nome: 'Ferramentas de ferreiro', peso: 4 },
  { nome: 'Ferramentas de funileiro', peso: 5 },
  { nome: 'Ferramentas de joalheiro', peso: 1 },
  { nome: 'Ferramentas de oleiro', peso: 1.5 },
  { nome: 'Ferramentas de pedreiro', peso: 4 },
  { nome: 'Ferramentas de pintor', peso: 2.5 },
  { nome: 'Ferramentas de sapateiro', peso: 2.5 },
  { nome: 'Ferramentas de vidreiro', peso: 2.5 },
  { nome: 'Suprimentos de alquimista', peso: 4 },
  { nome: 'Suprimentos de cervejeiro', peso: 4.5 },
  { nome: 'Suprimentos de caligrafia', peso: 2.5 },
  { nome: 'Utensílios de cozinheiro', peso: 4 },
]

export const INSTRUMENTOS: { nome: string; peso: number }[] = [
  { nome: 'Alaúde', peso: 1 },
  { nome: 'Flauta', peso: 0.5 },
  { nome: 'Flauta de pã', peso: 1 },
  { nome: 'Gaita de foles', peso: 3 },
  { nome: 'Lira', peso: 1 },
  { nome: 'Oboé', peso: 0.5 },
  { nome: 'Tambor', peso: 1.5 },
  { nome: 'Trombeta', peso: 1 },
  { nome: 'Violino', peso: 3 },
  { nome: 'Xilofone', peso: 5 },
]

export const KITS_DE_JOGO: { nome: string; peso: number }[] = [
  { nome: 'Baralho de cartas', peso: 0 },
  { nome: 'Conjunto de dados', peso: 0 },
  { nome: 'Jogo dos três dragões', peso: 0 },
  { nome: 'Xadrez do dragão', peso: 0.25 },
]

export const PESO_FERRAMENTA: Record<string, number> = Object.fromEntries(
  [...FERRAMENTAS_DE_ARTESAO, ...INSTRUMENTOS, ...KITS_DE_JOGO].map((x) => [x.nome, x.peso]),
)

/**
 * O que cada ferramenta ou kit permite fazer com proficiência (somando o bônus de proficiência nos testes com ela).
 * Resumos em palavras próprias, para quem está começando saber o que escolhe.
 */
export const DESCRICAO_FERRAMENTA: Record<string, string> = {
  'Ferramentas de carpinteiro': 'Construir e consertar coisas de madeira, reforçar portas, montar abrigos e achar o ponto fraco de estruturas de madeira.',
  'Ferramentas de cartógrafo': 'Desenhar mapas precisos, ler mapas difíceis e estimar distâncias e rotas durante a viagem.',
  'Ferramentas de costureiro': 'Fazer e consertar roupas, ajustar trajes e disfarçar ou esconder algo na roupa.',
  'Ferramentas de coureiro': 'Trabalhar couro: fazer e consertar armaduras de couro, bolsas e botas, e avaliar peças de couro.',
  'Ferramentas de entalhador': 'Esculpir madeira: fazer flechas, cabos, pequenos objetos e figuras de madeira.',
  'Ferramentas de ferreiro': 'Forjar e consertar metal: armas, armaduras, ferraduras e peças de ferro.',
  'Ferramentas de funileiro': 'Consertar pequenos objetos e mecanismos e montar engenhocas simples com sucata.',
  'Ferramentas de joalheiro': 'Avaliar e lapidar gemas e joias, e perceber falsificações de pedras preciosas.',
  'Ferramentas de oleiro': 'Fazer potes e peças de barro e entender de onde vem uma cerâmica pelo estilo.',
  'Ferramentas de pedreiro': 'Trabalhar pedra: construir e consertar muros, achar passagens e fraquezas em construções de pedra.',
  'Ferramentas de pintor': 'Pintar quadros e placas, reconhecer obras e autores, e falsificar ou restaurar pinturas.',
  'Ferramentas de sapateiro': 'Fazer e consertar calçados; ajuda a notar rastros e marcas de sapatos.',
  'Ferramentas de vidreiro': 'Moldar vidro: frascos, lentes e garrafas, e avaliar objetos de vidro.',
  'Ferramentas de engenhoqueiro': 'Montar pequenos aparelhos mecânicos, como brinquedos, isqueiros e caixas de música.',
  'Suprimentos de alquimista': 'Fazer ácido, fogo alquímico e outras misturas, e identificar substâncias e poções pelo cheiro e pela cor.',
  'Suprimentos de cervejeiro': 'Fazer cerveja e outras bebidas, purificar água e reconhecer bebidas e venenos misturados nelas.',
  'Suprimentos de caligrafia': 'Escrever com letra bonita, copiar documentos e perceber escrita falsificada.',
  'Utensílios de cozinheiro': 'Cozinhar bem com pouco: refeições que ajudam o grupo a descansar e notar comida estragada ou envenenada.',
  'Ferramentas de ladrão': 'Abrir fechaduras e desarmar armadilhas. Essencial para o ladino e para quem quer entrar onde não foi convidado.',
  'Ferramentas de navegação': 'Achar o caminho no mar e em terra pelas estrelas, traçar rotas e evitar se perder.',
  'Kit de disfarce': 'Mudar a aparência com maquiagem, perucas e roupas, para se passar por outra pessoa ou não ser reconhecido.',
  'Kit de falsificação': 'Copiar documentos, assinaturas e selos oficiais, e perceber quando um documento é falso.',
  'Kit de herbalismo': 'Identificar e colher plantas, e preparar antídotos e poções de cura com elas.',
  'Kit de venenos': 'Preparar e aplicar venenos com segurança e reconhecer quando algo foi envenenado.',
  'Kit de refeição': 'Panela, prato e talheres para comer em viagem (item, não dá proficiência).',
  'Veículos (terrestres)': 'Conduzir carroças, carruagens e trenós, mesmo em terreno difícil ou em perseguição.',
  'Veículos (aquáticos)': 'Pilotar barcos e navios, e entender de navegação, nós e manutenção da embarcação.',
  'Ferramentas de trapaça (à escolha)': 'Dados viciados, cartas marcadas e outros truques para ganhar no jogo sem ninguém notar.',
  'Instrumento musical (à escolha)': 'Tocar um instrumento: animar, distrair ou ganhar dinheiro com apresentações.',
  'Alaúde': 'Instrumento de cordas popular entre bardos; tocar para animar, distrair ou ganhar dinheiro.',
  'Flauta': 'Instrumento de sopro leve; tocar para animar, distrair ou ganhar dinheiro.',
  'Flauta de pã': 'Conjunto de flautas lado a lado, comum entre pastores; tocar para animar, distrair ou ganhar dinheiro.',
  'Gaita de foles': 'Instrumento de sopro alto, que se ouve de longe; bom para chamar atenção ou marcar uma marcha.',
  'Lira': 'Instrumento de cordas pequeno e elegante; tocar para animar, distrair ou ganhar dinheiro.',
  'Oboé': 'Instrumento de sopro de som marcante; tocar para animar, distrair ou ganhar dinheiro.',
  'Tambor': 'Percussão para marcar ritmo, dar sinais a distância ou animar uma festa.',
  'Trombeta': 'Instrumento de sopro forte, usado em sinais, anúncios e batalhas.',
  'Violino': 'Instrumento de cordas tocado com arco; tocar para animar, distrair ou ganhar dinheiro.',
  'Xilofone': 'Percussão de teclas de madeira; tocar para animar, distrair ou ganhar dinheiro.',
  'Baralho de cartas': 'Jogar cartas bem: ganhar apostas, perceber trapaça e puxar conversa em tavernas.',
  'Conjunto de dados': 'Jogar dados bem: ganhar apostas, perceber dados viciados e puxar conversa em tavernas.',
  'Jogo dos três dragões': 'Jogo de cartas e apostas famoso entre nobres e aventureiros; ganhar e perceber trapaça.',
  'Xadrez do dragão': 'Jogo de tabuleiro de estratégia; impressiona nobres e estudiosos e ajuda a ler o raciocínio do oponente.',
}

/** Descrição da ferramenta; nome desconhecido devolve um texto genérico. */
export const descricaoDaFerramenta = (nome: string): string =>
  DESCRICAO_FERRAMENTA[nome] ?? 'Proficiência: soma o bônus de proficiência nos testes com esta ferramenta.'
