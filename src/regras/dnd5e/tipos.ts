import type { Edicao } from './edicoes'
import type { LivroId } from './livros'
/** Tipos do sistema D&D 5e (Livro do Jogador, 2014). */

export type Atributo = 'for' | 'des' | 'con' | 'int' | 'sab' | 'car'

export type PericiaId =
  | 'acrobacia'
  | 'adestrarAnimais'
  | 'arcanismo'
  | 'atletismo'
  | 'atuacao'
  | 'enganacao'
  | 'furtividade'
  | 'historia'
  | 'intimidacao'
  | 'intuicao'
  | 'investigacao'
  | 'medicina'
  | 'natureza'
  | 'percepcao'
  | 'persuasao'
  | 'prestidigitacao'
  | 'religiao'
  | 'sobrevivencia'

export type ValoresAtributos = Record<Atributo, number>

/** Página do Livro do Jogador. `null` quando ainda não foi conferida. */
export type Pagina = number | null

/** Texto curto em palavras próprias + página do livro. Nunca o texto original. */
/** Onde uma habilidade dá vantagem numa rolagem de d20 da própria ficha. */
export interface VantagemDeTraco {
  /** resistencia = salvaguarda; teste = teste de atributo ou de perícia; iniciativa; morte = teste contra a morte. */
  em: 'resistencia' | 'teste' | 'iniciativa' | 'morte'
  /** Atributos em que vale (resistência, teste de atributo e perícias desse atributo). Ausente (sem perícias) = todos. */
  atributos?: Atributo[]
  /** Ids de perícias em que vale (só em `teste`). */
  pericias?: string[]
  /** Quando só vale numa situação, escrita como aparece ao rolar (ex.: "enfeitiçado, amedrontado"). Ausente = sempre vale. */
  contra?: string
  /** Só vale enquanto este estado da ficha está ligado (ex.: a Fúria do bárbaro); com ele ligado, vale sem perguntar. */
  quando?: 'furia'
}

export interface Habilidade {
  id: string
  nome: string
  resumo: string
  pagina: Pagina
  /** Vantagens em d20 que a habilidade dá; a ficha as aplica ao rolar. */
  vantagens?: VantagemDeTraco[]
  /** Livro de onde vem. Ausente = SRD 5.1. */
  fonte?: LivroId
  /** Regra opcional de livro (Caldeirão de Tasha): só aparece com o livro ligado, e o mestre decide se vale. */
  opcional?: boolean
}

export type EscolaDeMagia =
  | 'abjuração'
  | 'adivinhação'
  | 'conjuração'
  | 'encantamento'
  | 'evocação'
  | 'ilusão'
  | 'necromancia'
  | 'transmutação'

/** O que a magia faz em números, para a ficha rolar: ataque, resistência, dano ou cura. */
export type TipoMovimento = 'escalada' | 'natacao' | 'voo'

export interface EfeitoDeMagia {
  /** Pede jogada de ataque de magia. */
  ataque?: boolean
  /** Pede resistência do alvo neste atributo (CD da conjuração). */
  teste?: Atributo
  /** Dano base com o espaço do nível da magia: "8d6", ou "1d4+1" de cada projétil. */
  dano?: string
  tipoDano?: string
  /** Quem passa na resistência sofre metade. */
  metade?: boolean
  /** Cura base (soma o modificador de conjuração com `somaMod`). */
  cura?: string
  /** Soma o modificador do atributo de conjuração ao dano ou à cura. */
  somaMod?: boolean
  /** O modificador entra só na cura, não no dano da mesma magia. */
  somaModNaCura?: boolean
  /** Dado extra a cada `acada` níveis de espaço acima do da magia (ex.: "1d6"). */
  porNivel?: string
  /** De quantos em quantos níveis acima entra o dado extra (padrão 1). */
  acada?: number
  /** Quantos níveis acima o primeiro dado extra entra, quando não é o mesmo que `acada` (Lâmina Sombria: 3º, 5º, 7º = primeiroEm 1, acada 2). */
  primeiroEm?: number
  /** Teto de quantas vezes o `porNivel` entra, quando o aumento para num círculo (Arma Elemental: no máximo 3d4). */
  maxExtras?: number
  /** Dardos ou raios que saem juntos (cada um rola o `dano`). */
  projeteis?: number
  /** Projéteis a mais por nível de espaço acima do da magia. */
  projeteisPorNivel?: number
  /** Truque que cresce nos níveis 5, 11 e 17 do personagem: mais dados no dano, ou mais raios. */
  truque?: 'dados' | 'raios'
  /** Segundo dano da mesma magia (Faca de Gelo: o ataque e a explosão). `rotulo` diz quando vale. */
  segundo?: { dano: string; tipoDano: string; rotulo: string; porNivel?: string; acada?: number; truque?: boolean }
  /** Nome do que a rolagem de dano ou de cura dá, quando não é dano nem cura (Sono: "PV afetados"; Vitalidade Falsa: "PV temporários"). */
  rotuloDano?: string
  rotuloCura?: string
  /** O alvo com esta quantidade de PV ou menos morre; com mais, sofre o dano (Palavra de Poder: Matar). */
  limitePv?: number
}

export interface AtributosDeEspirito {
  for: number
  des: number
  con: number
}

export interface AtaqueDeEspirito {
  nome: string
  so?: string[]
  dado: string
  /** Soma ao dano, além do círculo do espaço (a menos que `semCirculo`). */
  fixo: number
  tipo: string | Record<string, string>
  distancia?: boolean
  /** O círculo do espaço não entra no dano. */
  semCirculo?: boolean
  /** Soma o modificador de atributo de conjuração ao dano. */
  somaMod?: boolean
  /** Bônus de ataque fixo; ausente, vale o ataque de magia do conjurador. */
  bonus?: number
  /** Dados a mais por círculo acima de `acima` (mesma face do `dado`). */
  maisDado?: { acima: number; dado: string }
}

/** Ficha de espírito chamado por magia. `{n}` vira o círculo do espaço, `{n/2}` a metade dele e `{cd}` a CD da magia nos textos. */
export interface ModeloDeEspirito {
  nome: string
  /** Círculo mais baixo da magia (a base dos aumentos por círculo). */
  circuloBase: number
  /** O que o conjurador escolhe (ambiente, material, humor…). */
  rotulo: string
  opcoes: string[]
  /** CA: `base` (ou uma por opção) mais o círculo do espaço, a menos que `fixa`. */
  ca: { base: number | Record<string, number>; extra?: Record<string, number>; fixa?: boolean }
  /** Vida: `base` (ou uma por opção) mais `porCirculo` para cada círculo acima de `acima`. */
  pv: { base: number | Record<string, number>; porCirculo: number; acima: number }
  deslocamento: string | Record<string, string>
  sentidos: string
  atributos: AtributosDeEspirito | Record<string, AtributosDeEspirito>
  ataques: AtaqueDeEspirito[]
  /** Várias criaturas por conjuração (Animar Objetos): `limite` é o número ou o modificador de conjuração, mais `porCirculo` por círculo acima de `acima`; `custo` é o que cada opção gasta. */
  varios?: { limite: number | 'mod'; porCirculo?: number; acima?: number; custo: Record<string, number> }
  tracos: { nome: string; texto: string; so?: string[] }[]
}

/** Criaturas do bestiário escolhidas por ND e quantidade ao conjurar. */
export interface RegraDoBestiario {
  /** Tipos do bestiário aceitos (campo `tipo` do monstro). */
  tipos: string[]
  /** Só criaturas cujo subtipo contém este texto (demônios). */
  subtipo?: string
  circuloBase: number
  /** Quantas criaturas de cada ND no círculo base. */
  porQuantidade?: { nd: string; qtd: number }[]
  /** Círculos em que a quantidade dobra, triplica… */
  multiplica?: number[]
  /** Só estas criaturas do bestiário (ids), em vez de todas do tipo (familiares, montarias). */
  ids?: string[]
  /** Criaturas a mais por círculo acima do base (Animar Mortos: 2). */
  maisPorCirculo?: number
  /** Uma criatura só: o ND máximo no círculo base, no seguinte… (o último vale dali em diante). */
  ndPorCirculo?: number[]
}

/** O que a magia chama ao ser conjurada: um espírito com ficha própria ou criaturas do bestiário. */
export interface InvocacaoDeMagia {
  espirito?: ModeloDeEspirito
  bestiario?: RegraDoBestiario
  ficaHostil?: boolean
}

export interface Magia {
  /** Livro de onde vem. Ausente = SRD 5.1. */
  fonte?: LivroId
  id: string
  nome: string
  /** 0 = truque. */
  nivel: number
  escola: string
  ritual: boolean
  concentracao: boolean
  tempo: string
  alcance: string
  componentes: string
  duracao: string
  /** Ids das classes que têm a magia na lista. */
  classes: string[]
  pagina: number
  resumo: string
  /** Números da magia que a ficha rola (ausente: só o texto). */
  efeito?: EfeitoDeMagia
  /** Criatura que a magia chama (ausente: só o texto; as do SRD vêm da tabela do código). */
  invocacao?: InvocacaoDeMagia
}

export type CategoriaArmadura = 'leve' | 'media' | 'pesada' | 'escudo'
export type CategoriaArma = 'simples' | 'marcial'

export interface Arma {
  tipo: 'arma'
  id: string
  nome: string
  categoria: CategoriaArma
  alcance: 'corpo' | 'distancia'
  dano: string
  tipoDano: 'perfurante' | 'cortante' | 'concussao'
  peso: number
  precoPo: number
  propriedades: PropriedadeArma[]
  /** Só existe nesta edição (ausente: nas duas). */
  so?: '2014' | '2024'
  /** Dano usando duas mãos (propriedade versátil). */
  versatil?: string
  /** Distância normal/longa em metros. */
  distancia?: [number, number]
}

/** Arma criada pelo mestre (ou o dano de uma arma do catálogo, editado): vale no lugar dos dados do catálogo. */
export interface ArmaPropria {
  categoria: CategoriaArma
  alcance: 'corpo' | 'distancia'
  dano: string
  tipoDano: 'perfurante' | 'cortante' | 'concussao'
  propriedades: PropriedadeArma[]
  versatil?: string
  distancia?: [number, number]
}

export type PropriedadeArma =
  | 'acuidade'
  | 'leve'
  | 'arremesso'
  | 'municao'
  | 'duasMaos'
  | 'pesada'
  | 'alcance'
  | 'recarga'
  | 'versatil'

export interface Armadura {
  tipo: 'armadura'
  id: string
  nome: string
  categoria: CategoriaArmadura
  caBase: number
  /** Limite do modificador de Destreza: null = sem limite, 0 = não soma. */
  limiteDes: number | null
  forcaMinima: number | null
  desvantagemFurtividade: boolean
  peso: number
  precoPo: number
}

export interface ItemComum {
  tipo: 'item'
  id: string
  nome: string
  peso: number
  precoPo: number
  so?: '2014' | '2024'
}

export type ItemCatalogo = Arma | Armadura | ItemComum

/** Mecânicas que tanto a raça quanto a sub-raça podem dar. */
export interface TracosMecanicos {
  aumentos: Partial<ValoresAtributos>
  /** +1 em N atributos à escolha (meio-elfo), fora os listados em `excluir`. */
  aumentosEscolha?: {
    quantidade: number
    excluir: Atributo[]
    /**
     * Como os atributos escolhidos valem, por opção (Firbolg de 2022: [[2, 1], [1, 1, 1]]). O primeiro atributo
     * marcado leva o primeiro valor. Ausente = +1 em cada um dos `quantidade` atributos.
     */
    distribuicoes?: number[][]
  }
  pericias: PericiaId[]
  /** Perícias livres à escolha (meio-elfo). */
  periciasEscolha?: number
  /** Restringe a lista da escolha acima (Sentidos Aguçados do elfo de 2024). Ausente = qualquer perícia. */
  periciasEscolhaOpcoes?: PericiaId[]
  armas: string[]
  armaduras?: CategoriaArmadura[]
  ferramentas?: string[]
  escolhaFerramenta?: { rotulo: string; opcoes: string[] }
  idiomasExtras?: number
  /** Idiomas fixos que só esta sub-raça dá (versões do Firbolg), além dos da raça. */
  idiomas?: string[]
  /** PV extras por nível de personagem (anão da colina). */
  pvPorNivel?: number
  resistenciasDano?: string[]
  /** Alcance da visão no escuro em metros. */
  visaoNoEscuro?: number
  /** Atributos que podem servir de atributo de conjuração das magias da espécie. Com vários, a pessoa escolhe na criação. */
  conjuracao?: Atributo[]
  /** Magias que a espécie ou linhagem dá e como se usam (vão para a lista de magias da ficha). */
  magias?: MagiaDeEspecie[]
  /** Usos limitados da espécie ou linhagem (Sopro, Mãos Curativas…), contados na ficha. */
  recursos?: RecursoDeEspecie[]
  /** CA natural da espécie (Loxodon: 12 + Con, sem Des). Vale no lugar da armadura se der mais; escudo soma. */
  caNatural?: { base: number; atributo: Atributo }
  /** Conta como uma categoria de tamanho maior para carga, empurrar, arrastar e erguer (dobra a capacidade). */
  compleicaoPoderosa?: boolean
  /** Arma natural do ataque desarmado (garras do Tabaxi): o dado, somado à Força, e o tipo de dano. */
  desarmado?: { dado: string; tipo: string }
  /** Tamanhos à escolha (Tabaxi de 2022). Sem escolha, vale o da espécie. */
  tamanhos?: ('Pequeno' | 'Médio')[]
  /** Tromba: mostra quanto ela ergue (2,5 kg × Força, a mesma conta de 0,5 kg por libra da carga). */
  tromba?: boolean
  /** Escalada, natação ou voo da espécie (sem `metros`: igual ao deslocamento). */
  movimentos?: { tipo: TipoMovimento; metros?: number }[]
  /** Poderes que se ligam e desligam (voo temporário, forma maior): o que mudam só vale com o poder ligado. */
  poderes?: PoderDaEspecie[]
  tracos: Habilidade[]
}

export interface PoderDaEspecie extends PoderAtivavel {
  /** Nível de personagem em que passa a valer (padrão 1). */
  apartirDe?: number
  movimentos?: { tipo: TipoMovimento; metros?: number }[]
  resistenciasDano?: string[]
  /** Metros somados ao deslocamento de caminhada. */
  deslocamento?: number
  /** Dano extra que o ataque pode levar enquanto o poder está ligado (`{prof}` e outras contas valem na expressão). */
  danoExtra?: { nome: string; expressao: string; detalhe: string }
}

export interface MagiaDeEspecie {
  id: string
  /** truque: à vontade; diaria: uma vez por descanso longo sem espaço. */
  uso: 'truque' | 'diaria'
  /** Atributo fixo ou `conjuracao` (o escolhido entre os da espécie). */
  atributo: Atributo | 'conjuracao'
  /** Nível de personagem em que passa a valer (padrão 1). */
  apartirDe?: number
  /** Recurso de espécie que conta os usos da magia diária. */
  recursoId?: string
  /** Gasto o uso grátis, também se conjura com espaço de magia (Firbolg e Tritão de 2022). */
  comEspaco?: boolean
}

export interface RecursoDeEspecie {
  id: string
  nome: string
  /** Número fixo de usos ou `proficiencia` (usos iguais ao bônus de proficiência). */
  maximo: number | 'proficiencia'
  recarga: 'curto' | 'longo'
  detalhe: string
  pagina: Pagina
  /** Nível de personagem em que passa a valer (padrão 1). */
  apartirDe?: number
}

export interface Raca extends TracosMecanicos {
  /** Livro de onde vem. Ausente = SRD 5.1. */
  fonte?: LivroId
  id: string
  nome: string
  pagina: Pagina
  tamanho: 'Pequeno' | 'Médio'
  deslocamento: number
  /** Armadura pesada não reduz o deslocamento (anão). */
  ignoraForcaArmadura?: boolean
  idiomas: string[]
  /** Escolha que muda mecânicas (ancestral dracônico). */
  ancestrais?: AncestralDraconico[]
  /** Ganha um talento no 1º nível (humano variante; Versátil, em 2024). */
  talento?: boolean
  /** Nome da escolha das subespécies, quando não é "Sub-raça" (Linhagem Élfica, Legado Ínfero…). */
  rotuloDaSubraca?: string
  subracas: Subraca[]
}

export interface Subraca extends TracosMecanicos {
  /** Livro de onde vem. Ausente = SRD 5.1. */
  fonte?: LivroId
  id: string
  nome: string
  pagina: Pagina
  deslocamento?: number
  /** Uma linha para a lista de escolha (linhagens e legados de 2024). */
  resumo?: string
}

export interface AncestralDraconico {
  id: string
  nome: string
  dano: string
  area: string
  teste: Atributo
}

export interface HabilidadeDeClasse extends Habilidade {
  nivel: number
  /** Regra opcional de livro: contas que valem quando a ficha usa esta habilidade. */
  regras?: RegrasDeClasse
  /** Regra opcional de livro: ids de habilidades e de escolhas da classe que ela substitui. */
  substitui?: string[]
  /** Regra opcional de livro: nomes de valores e recursos da classe que somem quando ela está em uso. */
  tira?: string[]
}

export interface OpcaoEquipamento {
  rotulo: string
  /** Moedas de ouro (po) que a opção dá junto com o equipamento; entram na ficha na criação. */
  moedasPo?: number
  /** itemId pode ser um coringa: 'qualquer:simples', 'qualquer:marcial', 'qualquer:marcial-corpo', 'qualquer:simples-corpo'. */
  itens: { itemId: string; quantidade: number }[]
}

export interface EscolhaEquipamento {
  id: string
  opcoes: OpcaoEquipamento[]
}

/** `artifice`: meio conjurador que arredonda para cima e conjura desde o 1º nível (Caldeirão de Tasha). */
export type TipoConjurador = 'completo' | 'meio' | 'terco' | 'pacto' | 'artifice'

/** Contexto que as regras de uma classe usam para calcular recursos e bônus. */
/** O mínimo para regras que só dependem do nível e das escolhas. */
export type ContextoEscolhas = Pick<ContextoClasse, 'nivel' | 'escolhas' | 'ativos'>

export interface ContextoClasse {
  nivel: number
  proficiencia: number
  mod: Record<Atributo, number>
  escolhas: Record<string, string>
  /** Poderes ligados na ficha e, com a Fúria ativa, o id `furia`: só então as mecânicas `ativavel` e `quando` valem. */
  ativos?: string[]
}

/** Poder que se liga e desliga na ficha (voo temporário, forma, aura): o que ele muda só vale enquanto está ligado. */
export interface PoderAtivavel {
  id: string
  nome: string
  resumo: string
  /** Poderes com o mesmo grupo se excluem: ligar um desliga os outros. */
  grupo?: string
}

/** Recurso que se gasta e volta no descanso (fúria, chi, surto de ação…). */
export interface Recurso {
  id: string
  nome: string
  /** null = ilimitado. */
  maximo: number | null
  recarga: 'curto' | 'longo'
  detalhe: string
  pagina: Pagina
  /** Usos que voltam num descanso curto mesmo com recarga longa (2024: Fúria, Canalizar Divindade…); `todos` devolve todos. */
  curtoRecupera?: number | 'todos'
  /** Nível de classe em que `curtoRecupera` passa a valer (padrão 1). */
  curtoApartirDe?: number
  /** Usos com que o recurso fica depois do descanso longo, em vez de todos (Surto de Poder: 1). */
  aposDescansoLongo?: number
  /** Num descanso curto sem nenhum uso sobrando, volta um. */
  curtoSeVazio?: boolean
  /** Os descansos não devolvem: o jogador devolve à mão (Desejo Limitado, que leva 1d4 descansos longos). */
  naoRecarrega?: boolean
}

/** Escolha feita ao ganhar um nível (estilo de luta, totem…). */
export interface OpcaoDeEscolha {
  /** Livro de onde vem a opção. Ausente = SRD 5.1. */
  fonte?: LivroId
  id: string
  nome: string
  resumo: string
  /** Nível de classe exigido (disciplinas, invocações). */
  nivelMinimo?: number
  /** Outra escolha exigida, feita no `nivel` indicado (ex.: Pacto da Lâmina no 3º). */
  exigeEscolha?: { id: string; valor: string; nivel: number; nome: string }
  /** Outra opção da mesma série que precisa ter sido escolhida (invocações de 2024 que pedem um pacto). */
  exigeOpcao?: { id: string; nome: string }
  /** Precisa conhecer ao menos uma destas magias (truque de bruxo que cause dano). */
  exigeUmaDasMagias?: { ids: string[]; nome: string }
  /** Magia que precisa conhecer (ex.: rajada mística); vira aviso na ficha. */
  exigeMagia?: string
  /** Contas que a opção muda quando escolhida (estilos de luta de livro). */
  regras?: RegrasDeClasse
}

export interface EscolhaDeClasse {
  id: string
  nivel: number
  rotulo: string
  /** `nivelMinimo`: nível de classe exigido para pegar a opção (disciplinas do monge). */
  opcoes: OpcaoDeEscolha[]
  pagina: Pagina
  /** Escolha de idioma: a tela esconde os idiomas que o personagem já fala. */
  idioma?: boolean
  /** Dá para trocar depois da criação: a cada descanso curto, a cada descanso longo ou a cada vez que a Fúria é ativada. */
  troca?: 'curto' | 'longo' | 'furia'
}

export type EstiloDeLuta = 'arquearia' | 'defesa' | 'duelismo' | 'armasGrandes' | 'protecao' | 'duasArmas'

/** Regras de classe ou subclasse que mexem nas contas da ficha. */
export interface RegrasDeClasse {
  recursos?: (c: ContextoClasse) => Recurso[]
  escolhas?: EscolhaDeClasse[]
  /** Defesa sem armadura: base (10) + Des + atributo (se houver). */
  defesaSemArmadura?: { atributo?: Atributo; base?: number; permiteEscudo: boolean }
  /** Proficiências extras da subclasse (domínios, colégios…). */
  armaduras?: CategoriaArmadura[]
  armasCategorias?: CategoriaArma[]
  /** PV extras por nível de classe (Resiliência Dracônica). */
  pvPorNivel?: number
  /** Metade da proficiência (para baixo) em testes de habilidade sem proficiência (Versatilidade do bardo). */
  meiaProficiencia?: (nivel: number) => boolean
  /** Metade da proficiência nos testes sem proficiência de alguns atributos (Atleta Notável do campeão: For, Des e Con, para cima). */
  meiaProficienciaEm?: (nivel: number) => { atributos: Atributo[]; paraCima: boolean } | null
  /** Truques, magias conhecidas ou preparadas (também em subclasses conjuradoras). */
  magias?: {
    preparadas?: (c: ContextoClasse) => number
    conhecidas?: number[]
    truques?: number[]
    /** Nível de magia que pode escolher além dos espaços (Arcana Mística do bruxo). */
    nivelMaximoExtra?: (nivel: number) => number
    /** Escolas permitidas às magias de 1º círculo ou mais, fora as vagas livres (Cavaleiro e Trapaceiro Arcano). */
    escolas?: string[]
    /** Truque que a subclasse obriga a conhecer (conta nos truques). */
    truqueFixo?: string
  }
  /** Metros extras de deslocamento sem armadura (ou sem armadura pesada). */
  deslocamentoExtra?: (nivel: number) => { metros: number; semArmadura: 'nenhuma' | 'pesada' }
  /** Ataques por ação de Ataque. */
  ataquesPorAcao?: (nivel: number) => number
  /** Ataque desarmado com dado próprio (monge). */
  artesMarciais?: (nivel: number) => string
  /** Menor resultado do d20 que é crítico (Campeão: 19, depois 18). */
  margemCritico?: (nivel: number) => number
  /** Somado às resistências (Aura de Proteção do paladino). */
  bonusResistencias?: (c: ContextoClasse) => number
  /** Ataques que a classe dá sem item (lâmina psíquica, raio solar). */
  ataquesExtras?: (c: ContextoClasse) => AtaqueDeLivro[]
  /** Usa outro atributo com certas armas, se for melhor. */
  atributosNaArma?: (c: { nivel: number; escolhas: Record<string, string> }) => AtributoNaArma[]
  /** Magias dadas por escolha (rituais do Livro de Segredos, invocações). */
  magiasDinamicas?: (c: { nivel: number; escolhas: Record<string, string> }) => string[]
  /** Outras listas de classe de onde dá para preparar. */
  listasDinamicas?: (c: { nivel: number; escolhas: Record<string, string> }) => string[]
  /** Magias a mais que cabem no grimório. */
  grimorioExtra?: (c: ContextoClasse) => number
  /** Truques a mais que entram na lista da ficha, e de quais listas podem vir. */
  truquesExtras?: (c: { nivel: number; escolhas: Record<string, string> }) => TruquesExtras[]
  /** Armas específicas em que ganha proficiência (ids). */
  armasDinamicas?: (c: { nivel: number; escolhas: Record<string, string> }) => string[]
  /** Carga, empurrar e arrastar em dobro (Aspecto da Fera: urso). */
  compleicaoPoderosa?: (c: ContextoClasse) => boolean
  /** Quantos itens podem ficar sintonizados, quando passa dos três de todo mundo. */
  sintonia?: (c: ContextoClasse) => number
  /** Bônus somado a perícias além do atributo e da proficiência (Sabedoria nos testes de Carisma). */
  bonusPericias?: (c: ContextoClasse) => BonusDePericia[]
  /** Ataque desarmado melhorado. */
  desarmado?: (c: ContextoClasse) => Desarmado[]
  /** Aumento de atributo próprio da classe (Campeão Primitivo). */
  aumentosDeClasse?: (nivel: number) => { aumentos: Partial<ValoresAtributos>; maximo: number } | null
  /** Proficiência em resistências ganha em certo nível (Mente de Aço). */
  resistenciasExtras?: { nivel: number; atributo: Atributo }[]
  /** Magias sempre preparadas por nível de classe (domínio, juramento…), por id. Não contam no limite. */
  magiasSempre?: Record<number, string[]>
  /** Magias sempre preparadas que dependem de uma escolha (terreno do druida). */
  magiasPorEscolha?: { escolha: string; porOpcao: Record<string, Record<number, string[]>> }
  /** Magias extras que entram na lista da classe, por nível de magia (patrono do bruxo). */
  listaExpandida?: Record<number, string[]>
  /** Classes cuja lista de magias inteira também vale para este personagem (Alma Favorecida: clérigo). */
  listasDeClasseExtras?: string[]
  /**
   * Segredos Mágicos (bardo): quantas magias podem vir da lista de qualquer classe
   * e quantas dessas são além do limite de magias conhecidas.
   */
  segredosMagicos?: (nivel: number) => { total: number; alemDoLimite: number }
  /**
   * Níveis em que dá para trocar uma opção já escolhida de uma série
   * (manobra, disciplina, invocação) por outra da mesma lista.
   */
  trocas?: { prefixo: string; nome: string; pagina: Pagina; niveis: number[] }[]
  /** Perícias, especializações e idiomas que vêm de escolhas (subclasses, invocações). */
  periciasExtras?: (c: ContextoEscolhas) => PericiaId[]
  especializacoesExtras?: (c: ContextoEscolhas) => PericiaId[]
  idiomasExtras?: (c: ContextoEscolhas) => string[]
  /** Valores extras para mostrar na ficha (dano de fúria, CD do chi…). */
  extras?: (c: ContextoClasse) => { nome: string; valor: string }[]
  /** Somado à iniciativa (Audácia Devassa, Astúcia Tática…). */
  iniciativaExtra?: (c: ContextoClasse) => number
  /** Bônus na CA conforme a armadura vestida (Alma da Forja: +1 com armadura pesada). */
  caExtra?: (c: ContextoClasse, veste: { armadura: CategoriaArmadura | null; escudo: boolean }) => { bonus: number; nome: string }[]
  /** Resistências e imunidades a tipos de dano. */
  resistenciasDanoExtras?: (c: ContextoEscolhas) => string[]
  imunidadesDano?: (c: ContextoEscolhas) => string[]
  /** Visão no escuro: `metros` se não tiver; com `soma`, quem já tem ganha esse tanto a mais. */
  visaoNoEscuroExtra?: (c: ContextoEscolhas) => { metros: number; soma?: number } | null
  /** Poderes que se ligam e desligam (os que valem neste nível e escolhas, ligados ou não). */
  poderesDeLivro?: (c: ContextoEscolhas) => PoderAtivavel[]
  /** Lembretes que aparecem na janela de ataque (efeitos de uma vez por turno que dependem do tipo de dano). */
  dicasDeAtaqueDeLivro?: (c: ContextoClasse) => DicaDeAtaque[]
  /** Proficiências em resistências que dependem de escolhas ou do nível. */
  resistenciasDinamicas?: (c: ContextoEscolhas) => Atributo[]
  ferramentasExtras?: (c: ContextoEscolhas) => string[]
  /** Metros a mais de deslocamento ('qualquer': vale com qualquer armadura). */
  deslocamentosExtras?: (c: ContextoEscolhas) => { metros: number; semArmadura: 'nenhuma' | 'pesada' | 'qualquer' }[]
  /** Dano extra no ataque vindo de mecânica de livro (a ficha oferece na hora de rolar). */
  danosExtrasDeLivro?: (c: ContextoClasse) => DanoExtraDeLivro[]
  /** Escalada, natação ou voo (sem `metros`: igual ao deslocamento). */
  movimentosExtras?: (c: ContextoEscolhas) => { tipo: TipoMovimento; metros?: number }[]
  /** PV máximos a mais (total, já multiplicado pelo nível). */
  pvExtra?: (c: ContextoClasse) => number
}

export interface Subclasse extends RegrasDeClasse {
  /** Livro de onde vem. Ausente = SRD 5.1. */
  fonte?: LivroId
  id: string
  nome: string
  pagina: Pagina
  resumo: string
  ferramentas: string[]
  habilidades: HabilidadeDeClasse[]
  conjuracao?: { tipo: TipoConjurador; atributo: Atributo }
}

export interface Classe extends RegrasDeClasse {
  /** Livro de onde vem. Ausente = SRD 5.1. */
  fonte?: LivroId
  id: string
  nome: string
  pagina: Pagina
  dadoDeVida: number
  resistencias: Atributo[]
  armaduras: CategoriaArmadura[]
  armas: { categorias: CategoriaArma[]; especificas: string[] }
  ferramentas: string[]
  pericias: { quantidade: number; opcoes: PericiaId[] }
  equipamentoFixo: { itemId: string; quantidade: number }[]
  equipamentoEscolhas: EscolhaEquipamento[]
  habilidades: HabilidadeDeClasse[]
  niveisIncremento: number[]
  nivelSubclasse: number
  nomeSubclasse: string
  subclasses: Subclasse[]
  /** Níveis em que a classe ganha Especialização e quantas escolhas. */
  especializacao?: { nivel: number; quantidade: number }[]
  /** Proficiências ganhas em níveis altos (ex.: Mente Escorregadia). */
  resistenciasPorNivel?: { nivel: number; atributo: Atributo }[]
  conjuracao?: { tipo: TipoConjurador; atributo: Atributo }
}

export interface Antecedente {
  /** Livro de onde vem. Ausente = SRD 5.1. */
  fonte?: LivroId
  id: string
  nome: string
  pagina: Pagina
  pericias: PericiaId[]
  ferramentas: string[]
  /** Ferramenta à escolha do jogador (ex.: "um tipo de kit de jogo"). */
  escolhaFerramenta?: { rotulo: string; opcoes: string[]; /** a ferramenta escolhida também vem no equipamento */ noEquipamento?: boolean }
  idiomasExtras: number
  equipamento: { itemId: string; quantidade: number }[]
  /** Itens sem entrada no catálogo (peso em kg). */
  equipamentoLivre?: { nome: string; quantidade: number; peso: number }[]
  moedasPo: number
  caracteristica: Habilidade
  /** Livros de 2024: os três atributos do antecedente (+2/+1 ou +1/+1/+1). Ausente = antecedente de 2014, sem aumento. */
  atributos?: Atributo[]
  /** Livros de 2024: id do talento de Origem que o antecedente dá. */
  talento?: string
}

/* ---------- Personagem salvo (só escolhas e estado, nada calculado) ---------- */

export type Especializavel = PericiaId | 'ferramentasDeLadrao'

export type Raridade = 'comum' | 'incomum' | 'raro' | 'muitoRaro' | 'lendario' | 'artefato'

/** Item mágico: dados que o jogador anota na ficha (o catálogo só tem equipamento comum). */
export interface ItemMagico {
  raridade: Raridade
  /** Exige sintonização (limite de 3 por personagem, LdJ p. 136). */
  sintonia: boolean
  sintonizado: boolean
  /** Bônus de +N: ataque e dano da arma, ou CA da armadura e do escudo. */
  bonus: number
}

export interface ItemInventario {
  uid: string
  itemId: string | null
  nome: string
  quantidade: number
  /** Peso unitário em kg. */
  peso: number
  equipado: boolean
  /** Arma na mochila: não aparece nos ataques. Ausente = em uso (fichas antigas). */
  guardado?: boolean
  magico?: ItemMagico
  /** Dano e propriedades próprios da arma; sem isso, vêm do catálogo (pelo `itemId`). */
  arma?: ArmaPropria
  /** Cargas ou usos (varinha, poção, munição especial). */
  cargas?: { atual: number; maximo: number }
  /** Mochila, bolsa ou baú: guarda outros itens. `semPeso` = o conteúdo não pesa (bolsa de carga). */
  /** Ausente = vale o do catálogo (mochila e bolsas, ver `recipienteDe`); `null` = o dono desmarcou. */
  recipiente?: { capacidade: number; semPeso: boolean } | null
  /** uid do recipiente em que o item está guardado. */
  dentroDe?: string
  notas: string
}

export interface Incremento {
  nivel: number
  /** Com talento, guarda o +1 do talento (se houver) para a conta de atributos. */
  aumentos: Partial<ValoresAtributos>
  /** Talento no lugar do incremento (regra opcional, LdJ p. 167). */
  talento?: TalentoEscolhido
}

/** Talento escolhido e as escolhas dele (atributo, perícias, magias…). */
export interface TalentoEscolhido {
  id: string
  escolhas: Record<string, string>
}

/** O que um talento muda nas contas da ficha. */
/** Armas a que um efeito de ataque se aplica: com a propriedade Pesada, à distância ou corpo a corpo. */
export type ArmasDoEfeito = 'pesada' | 'distancia' | 'corpo'

/** Dano extra de livro: pode custar um redutor na jogada de ataque e valer só para certas armas. */
export interface DanoExtraDeLivro {
  id: string
  nome: string
  expressao: string
  detalhe: string
  marcado?: boolean
  /** Soma na jogada de ataque quando o dano extra é usado (−5). */
  ataque?: number
  armas?: ArmasDoEfeito
  /** Só vale em arma com a qual há proficiência. */
  proficiente?: boolean
}

/** Lembrete na janela de ataque; `tipos` limita aos ataques com esse tipo de dano. */
export interface DicaDeAtaque {
  nome: string
  detalhe: string
  tipos?: string[]
  armas?: ArmasDoEfeito
}

export interface EfeitosDeTalento {
  desarmado?: Desarmado[]
  aumentos?: Partial<ValoresAtributos>
  danosExtras?: DanoExtraDeLivro[]
  dicasDeAtaque?: DicaDeAtaque[]
  poderes?: PoderAtivavel[]
  iniciativa?: number
  pvPorNivel?: number
  /** PV máximos a mais, fixos (Dádiva da Fortitude). */
  pvFixo?: number
  deslocamento?: number
  movimentos?: { tipo: TipoMovimento; metros?: number }[]
  /** Soma na Percepção passiva (e Investigação passiva). */
  passivas?: number
  resistencias?: Atributo[]
  pericias?: PericiaId[]
  idiomas?: string[]
  armaduras?: CategoriaArmadura[]
  /** Ids de armas com proficiência. */
  armas?: string[]
  /** Destreza máxima na CA com armadura média (Maestria em Armadura Média). */
  desMaxArmaduraMedia?: number
  recursos?: Recurso[]
  /** Escolhas para mostrar na ficha ("Truques: Luz, Mãos Mágicas"). */
  detalhes?: string[]
  resistenciasDano?: string[]
  especializacoes?: PericiaId[]
  ferramentas?: string[]
  /** CA sem armadura dada pelo talento (ex.: base 13 + Des). */
  defesaSemArmadura?: { base?: number; atributo?: Atributo; permiteEscudo: boolean }
  /** Valores calculados para mostrar na ficha (CD, dano…). */
  extras?: { nome: string; valor: string }[]
}

export interface EscolhaDeTalento {
  id: string
  rotulo: string
  /** As opções podem depender de outra escolha do talento (ex.: lista de magias). */
  opcoes: (escolhas: Record<string, string>) => OpcaoDeEscolha[]
  /** Escolha de idioma: a tela esconde os idiomas que o personagem já fala. */
  idioma?: boolean
}

export type CategoriaDeTalento = 'origem' | 'geral' | 'estilo-de-luta' | 'epica'

export interface Talento {
  /** Livro de onde vem. Ausente = SRD 5.1. */
  fonte?: LivroId
  id: string
  nome: string
  pagina: Pagina
  resumo: string
  /** Regras de 2024. Ausente nos talentos de 2014. */
  categoria?: CategoriaDeTalento
  requisito?: {
    texto: string
    /** Nível mínimo do personagem. */
    nivel?: number
    /** Basta um destes atributos com o mínimo. */
    atributos?: Atributo[]
    minimo?: number
    conjurador?: boolean
    armadura?: CategoriaArmadura
    /** Basta ser de uma destas raças ou sub-raças (ids). */
    racas?: string[]
  }
  repetivel?: boolean
  /** Vantagens em d20 que o talento dá (a ficha as aplica ao rolar). */
  vantagens?: VantagemDeTraco[]
  escolhas?: EscolhaDeTalento[]
  /** `ctx` (nível, proficiência e modificadores) só vem no cálculo da ficha; sem ele, contas usam zero. */
  efeitos?: (escolhas: Record<string, string>, ctx?: ContextoClasse) => EfeitosDeTalento
  /** Magias que o talento dá e como se usam (vão para a lista de magias da ficha). */
  magias?: (escolhas: Record<string, string>) => MagiaDoTalento[]
}

export interface MagiaDoTalento {
  id: string
  /** truque: à vontade; diaria: uma vez por descanso longo sem espaço; ritual: só como ritual. */
  uso: 'truque' | 'diaria' | 'ritual'
  /** Atributo de conjuração (o da lista escolhida no talento). */
  atributo: Atributo | null
  /** Recurso que conta o uso diário. */
  recursoId?: string
  /** Gasto o uso grátis, também se conjura com espaço de magia. */
  comEspaco?: boolean
}

/** Efeito temporário ligado (Bênção, Escudo da Fé, aura de um aliado…); `valor` só nos que pedem um número. */
export interface EfeitoAtivo {
  id: string
  valor?: number
}

/** A fera em que o druida está transformado (LdJ p. 73): uma cópia do que importa do bloco dela. */
export interface FormaSelvagemAtiva {
  /** 2024: a fera não tem vida própria (você segue com a sua, mais PV temporários); pv e pvMaximo ficam em 0. */
  edicao?: '2024'
  monstroId: string
  nome: string
  nd: string
  ca: number
  pv: number
  pvMaximo: number
  deslocamento: string
  sentidos: string
  /** Força, Destreza e Constituição da fera; Inteligência, Sabedoria e Carisma ficam os do druida. */
  atributos: Record<'for' | 'des' | 'con', number>
  /** Salvaguardas e perícias do bloco da fera (nome da perícia em português): valem quando são maiores que as do druida. */
  salvaguardas?: Partial<Record<Atributo, number>>
  pericias?: { nome: string; bonus: number }[]
  ataques: { nome: string; bonus: number; dano: string; tipo: string }[]
  tracos: { nome: string; texto: string }[]
}

/** Uma criatura chamada por magia (Invocar Animais, Invocar Elemental…): vida própria, CA e ataques, ao lado da ficha. */
export interface InvocacaoAtiva extends FormaSelvagemAtiva {
  uid: string
  /** Só de magia com concentração: 'avisar' quando ela acaba, 'perdida' depois do ok. */
  concentracao?: 'presa' | 'avisar' | 'perdida'
  /** Sem concentração a criatura não some: fica hostil (Conjurar Elemental e Fada). */
  ficaHostil?: boolean
}

export interface EstadoDeJogo {
  pvAtual: number
  pvTemporario: number
  dadosDeVidaGastos: number
  inspiracao: boolean
  /** Usos gastos de cada recurso de classe, por id. */
  recursosGastos: Record<string, number>
  /** Espaços gastos por nível de magia (índice 0 = 1º nível). */
  espacosGastos: number[]
  /** Testes de resistência contra a morte (LdJ p. 199). */
  morte: { sucessos: number; falhas: number }
  /** Condições ativas, por id (LdJ p. 291). */
  condicoes?: string[]
  /** Nível de exaustão, de 0 a 6 (LdJ p. 292). */
  exaustao?: number
  /** Regra da exaustão escolhida na ficha; sem escolha, vale a da edição dela. */
  regraDaExaustao?: '2014' | '2024'
  /** Magia em que está se concentrando (id), ou texto livre. */
  concentracao?: string | null
  /** Empunhando uma arma corpo a corpo em cada mão (vale para o talento Ambidestro). */
  duasArmas?: boolean
  /** Fúria do bárbaro ligada (vale o dano e as vantagens dela; acaba ao descansar). */
  furia?: boolean
  /** Efeitos temporários ligados; somam sozinhos na CA e nas rolagens e acabam ao descansar. */
  efeitos?: EfeitoAtivo[]
  /** Poderes ligados (ids); o que eles mudam vale enquanto estão ligados e acaba ao descansar. */
  poderes?: string[]
  /** Forma Selvagem ativa; some ao voltar ao normal, ao zerar os PV da fera e ao descansar. */
  forma?: FormaSelvagemAtiva | null
  /** Criaturas chamadas por magia; somem no descanso longo ou ao serem dispensadas. */
  invocacoes?: InvocacaoAtiva[]
  /** Formas conhecidas da Forma Selvagem de 2024 (ids do bestiário). */
  formasConhecidas?: string[]
}

export interface EscolhasRaciais {
  aumentos: Atributo[]
  pericias: PericiaId[]
  ferramenta: string
  ancestral: string
  /** Qual distribuição dos aumentos à escolha vale (posição em `aumentosEscolha.distribuicoes`; padrão 0). */
  distribuicao?: number
  /** Atributo de conjuração das magias da espécie (Elfo, Gnomo, Tiferino de 2024). */
  conjuracao?: Atributo
  /** Tamanho escolhido, nas espécies que deixam escolher. */
  tamanho?: 'Pequeno' | 'Médio'
  /** Talento do humano variante. */
  talento?: TalentoEscolhido | null
}

/** Detalhes do personagem (LdJ p. 123–126), todos texto livre. */
export interface Historia {
  idade: string
  genero: string
  altura: string
  peso: string
  olhos: string
  cabelo: string
  pele: string
  aparencia: string
  tendencia: string
  objetivo: string
  passado: string
}

export interface Personalidade {
  tracos: string
  ideais: string
  vinculos: string
  defeitos: string
}

/**
 * Layout da ficha por tela ('estreita' = celular, 'larga' = computador).
 * As chaves 'personalizada:…' guardam a aba Personalizada (o que aparece nela e em que ordem).
 */
export type LayoutsSalvos = Partial<Record<'estreita' | 'larga' | 'personalizada:estreita' | 'personalizada:larga', unknown>>

export interface Personagem {
  versao: 1
  sistema: 'dnd5e'
  /** Livros ligados quando a ficha foi feita. Ausente = SRD mais o Livro do Jogador 2014. */
  livros?: LivroId[]
  /** Edição das regras da ficha. Ausente = 2014. */
  edicao?: Edicao
  id: string
  nome: string
  conceito: string
  jogador: string
  criadoEm: string
  atualizadoEm: string
  racaId: string
  subracaId: string | null
  classeId: string
  subclasseId: string | null
  antecedenteId: string
  nivel: number
  metodoAtributos: 'compra' | 'padrao' | 'rolagem' | 'manual'
  atributosBase: ValoresAtributos
  incrementos: Incremento[]
  /** Escolhas da raça: atributos (+1 cada), perícias, ferramenta e ancestral. */
  escolhasRaciais: EscolhasRaciais
  /** Aumentos do antecedente de 2024 (+2/+1 ou +1/+1/+1 entre os atributos dele). Só vale se a soma e a lista conferem. */
  aumentosDoAntecedente?: Partial<ValoresAtributos>
  /** Escolhas do talento de Origem do antecedente de 2024 (o talento em si vem do antecedente). */
  talentoDoAntecedente?: Record<string, string>
  /** Armas escolhidas para a Maestria em Arma (2024), por id da arma. */
  maestriasEscolhidas?: string[]
  /**
   * Magias do personagem: conhecidas ou no grimório, com a marcação de preparada.
   * `copiada`: entrou no grimório por cópia. `aprendidaNo`: nível do personagem quando a magia entrou.
   */
  magias: { id: string; preparada: boolean; copiada?: boolean; aprendidaNo?: number }[]
  /** Escolhas de classe e subclasse por id (estilo de luta, totem…). */
  escolhasDeClasse: Record<string, string>
  /** Regras opcionais de classe (livros) que a ficha usa, por id da habilidade. */
  opcionaisEmUso?: string[]
  /** Perícias escolhidas na classe (e substitutas por sobreposição). */
  periciasEscolhidas: PericiaId[]
  especializacoes: Especializavel[]
  ferramentasEscolhidas: string[]
  idiomasEscolhidos: string[]
  /** PV ganhos (só o dado, sem Con) em cada nível a partir do 2º. */
  pvPorNivel: number[]
  estado: EstadoDeJogo
  /** Pontos de experiência. Ausente em fichas antigas: vale o piso do nível. */
  xp?: number
  /** O mestre liberou a subida de nível mesmo sem XP suficiente. */
  subidaLiberada?: boolean
  /** Liberações do mestre ainda por usar, por chave (veja `regras/liberacoes.ts`). */
  liberacoes?: Record<string, number>
  /** Ids dos recados de nível já aplicados (só os 50 mais recentes). */
  ajustesDeNivelAplicados?: number[]
  /** Ids das entregas de tesouro já aplicadas (só as 50 mais recentes). */
  entregasDeTesouroAplicadas?: number[]
  /** Ids das liberações do mestre já recebidas. */
  liberacoesAplicadas?: number[]
  /** Foto do personagem (JPEG reduzido em data URL). Opcional. */
  retrato?: string
  /**
   * Organização da ficha (ordem, largura e blocos escondidos) por tipo de tela.
   * O formato é do módulo de layout da interface; aqui fica opaco.
   */
  layout?: LayoutsSalvos
  inventario: ItemInventario[]
  /** O que veio da criação: quantidade por `uid` e as moedas iniciais. Ausente em fichas antigas. */
  daCriacao?: { itens: Record<string, number>; moedas: Personagem['moedas'] }
  /** Regra opcional de carga variante (LdJ p. 176). */
  cargaVariante?: boolean
  moedas: { pc: number; pp: number; pe: number; po: number; pl: number }
  historia: Historia
  personalidade: Personalidade
  anotacoes: string
  /** Texto completo que o próprio usuário digitou para cada habilidade. */
  anotacoesHabilidades: Record<string, string>
}

export interface BonusDePericia {
  pericias: PericiaId[]
  bonus: number
  /** De onde vem, para a conta aberta na ficha. */
  nome: string
}

/** Dado do ataque desarmado; o maior entre as fontes é o que vale. */
export interface Desarmado {
  dado: string
  /** Dado com as duas mãos livres (sem arma e sem escudo). */
  dadoLivre?: string
  /** Permite usar Destreza no lugar de Força. */
  atributo?: 'des'
  /** Só sem armadura e sem escudo. */
  semArmadura?: boolean
}

export interface TruquesExtras {
  quantos: number
  /** Listas de classe de onde podem vir; sem `listas` nem `ids`, de qualquer classe. */
  listas?: string[]
  ids?: string[]
}

export interface AtaqueDeLivro {
  id: string
  nome: string
  dado: string
  tipo: string
  alcance: string
}

export interface AtributoNaArma {
  atributo: Atributo
  /** Ids das armas em que vale; sem a lista, em todas. */
  armas?: string[]
  /** Só em arma mágica. */
  soMagicas?: boolean
}
