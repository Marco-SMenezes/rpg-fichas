/**
 * Criar personagem rápido: modelos-base do SRD e sorteio de nome, traços e pequenas variações.
 * Tudo puro: o gerador aleatório entra por parâmetro, para os testes serem repetíveis.
 */
import { ATRIBUTOS_DE_MONSTRO } from '../regras/dnd5e/dados/monstros/busca'
import type { Atributo } from '../regras/dnd5e/tipos'
import type { Monstro, TextoDeMonstro } from '../regras/dnd5e/dados/monstros/tipos'
import { novoId } from '../universal/modelo'
import { TENDENCIAS as TENDENCIAS_DO_JOGO } from './opcoes'
import { papelDe, type PapelDePersonagem } from './papeis'

export type Aleatorio = () => number

/** Modelos-base: personagens do SRD que servem de ponto de partida (id do SRD). */
export const MODELOS: readonly { id: string; classe?: string; grupo: 'Gente comum' | 'Combatentes' | 'Conjuradores' }[] = [
  { id: 'srd-commoner', grupo: 'Gente comum' },
  { id: 'srd-noble', grupo: 'Gente comum' },
  { id: 'srd-spy', classe: 'Ladino', grupo: 'Gente comum' },
  { id: 'srd-guard', grupo: 'Combatentes' },
  { id: 'srd-bandit', grupo: 'Combatentes' },
  { id: 'srd-thug', grupo: 'Combatentes' },
  { id: 'srd-scout', classe: 'Patrulheiro', grupo: 'Combatentes' },
  { id: 'srd-tribal-warrior', grupo: 'Combatentes' },
  { id: 'srd-veteran', classe: 'Guerreiro', grupo: 'Combatentes' },
  { id: 'srd-knight', classe: 'Guerreiro', grupo: 'Combatentes' },
  { id: 'srd-bandit-captain', classe: 'Ladino', grupo: 'Combatentes' },
  { id: 'srd-cultist', grupo: 'Conjuradores' },
  { id: 'srd-acolyte', classe: 'Clérigo', grupo: 'Conjuradores' },
  { id: 'srd-priest', classe: 'Clérigo', grupo: 'Conjuradores' },
  { id: 'srd-mage', classe: 'Mago', grupo: 'Conjuradores' },
  { id: 'srd-druid', classe: 'Druida', grupo: 'Conjuradores' },
]

const escolher = <T>(lista: readonly T[], a: Aleatorio): T => lista[Math.min(lista.length - 1, Math.floor(a() * lista.length))]!

const NOMES = {
  humano: {
    nome: 'Humano',
    subtipo: 'humano',
    idioma: '',
    dados: ['Aldric', 'Brenna', 'Caio', 'Dara', 'Elmo', 'Fenna', 'Gaspar', 'Helga', 'Ivo', 'Jara', 'Lucan', 'Mira', 'Nilo', 'Orla', 'Pedro', 'Rosa'],
    sobrenomes: ['do Vale', 'Ferreiro', 'da Colina', 'Moinho', 'Corvo', 'Rocha', 'da Ponte', 'Tecelão', 'Mata-Ralos', 'do Rio', 'Pardal', 'Cervo'],
  },
  anao: {
    nome: 'Anão',
    subtipo: 'anão',
    idioma: 'Anão',
    dados: ['Borin', 'Dagna', 'Durgan', 'Eldra', 'Gimli', 'Hilda', 'Korgan', 'Magda', 'Orsik', 'Rurik', 'Thora', 'Vondal'],
    sobrenomes: ['Martelo-Rubro', 'Barba-de-Ferro', 'Punho-de-Pedra', 'Escudo-Fundo', 'Forja-Antiga', 'Veio-de-Ouro'],
  },
  elfo: {
    nome: 'Elfo',
    subtipo: 'elfo',
    idioma: 'Élfico',
    dados: ['Aelar', 'Birel', 'Caelynn', 'Erevan', 'Faelar', 'Ilyana', 'Lia', 'Naivara', 'Quillathe', 'Soveliss', 'Thia', 'Varis'],
    sobrenomes: ['Folha-de-Prata', 'Flor-da-Noite', 'Passo-Leve', 'Vento-Alto', 'Orvalho', 'Brilho-de-Lua'],
  },
  halfling: {
    nome: 'Halfling',
    subtipo: 'halfling',
    idioma: 'Halfling',
    dados: ['Alton', 'Bela', 'Cora', 'Eldon', 'Finnan', 'Garret', 'Lidda', 'Merric', 'Nedda', 'Pip', 'Seraphina', 'Wellby'],
    sobrenomes: ['Pé-Ligeiro', 'Boa-Panela', 'Verde-Colina', 'Barril-Cheio', 'Trevo', 'Cantador'],
  },
  orc: {
    nome: 'Orc',
    subtipo: 'orc',
    idioma: 'Orc',
    dados: ['Dench', 'Gell', 'Henk', 'Holg', 'Imsh', 'Krusk', 'Mhurren', 'Ront', 'Shump', 'Thokk', 'Ugarth', 'Yurk'],
    sobrenomes: ['Quebra-Osso', 'Dente-Torto', 'Olho-Vermelho', 'Sangue-Frio', 'Machado-Sujo', 'Crânio-Duro'],
  },
} as const

export const ORIGENS_DE_NOME: readonly { id: keyof typeof NOMES; nome: string }[] = (Object.keys(NOMES) as (keyof typeof NOMES)[]).map((id) => ({
  id,
  nome: NOMES[id].nome,
}))

const TENDENCIAS = TENDENCIAS_DO_JOGO.filter((t) => t !== 'sem tendência')

/** Tendência dentro da restrição do modelo ("qualquer tendência", "qualquer tendência não leal"...); tendência fixa fica como está. */
export function sortearTendencia(restricao: string, a: Aleatorio): string {
  if (!/qualquer/i.test(restricao)) return restricao
  const t = restricao.toLowerCase()
  const permitidas = TENDENCIAS.filter(
    (x) =>
      !(/n[ãa]o leal/.test(t) && x.includes('leal')) &&
      !(/n[ãa]o (bom|boa)/.test(t) && x.includes('bom')) &&
      !(/n[ãa]o (mau|má)/.test(t) && x.includes('mau')) &&
      !(/n[ãa]o ca[óo]tic/.test(t) && x.includes('caótico')),
  )
  return escolher(permitidas.length ? permitidas : TENDENCIAS, a)
}

const OUTROS_IDIOMAS = [
  'Anão',
  'Élfico',
  'Gigante',
  'Gnômico',
  'Goblin',
  'Halfling',
  'Orc',
  'Dracônico',
  'Abissal',
  'Celestial',
  'Infernal',
  'Subcomum',
]
const QUANTOS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, três: 3, quatro: 4, cinco: 5 }

/** Troca "um idioma qualquer" e "quaisquer dois idiomas" por idiomas de verdade: Comum, o da origem e o resto sorteado. */
export function sortearIdiomas(texto: string, origem: keyof typeof NOMES, a: Aleatorio): string {
  if (!/qualquer|quaisquer/i.test(texto)) return texto
  const palavra = texto.toLowerCase().match(/\b(um|uma|dois|duas|três|quatro|cinco)\b/)?.[1] ?? 'um'
  const total = QUANTOS[palavra] ?? 1
  const escolhidos = ['Comum']
  const racial = NOMES[origem].idioma
  if (racial) escolhidos.push(racial)
  const resto = OUTROS_IDIOMAS.filter((i) => !escolhidos.includes(i))
  while (escolhidos.length < total && resto.length) escolhidos.push(resto.splice(Math.min(resto.length - 1, Math.floor(a() * resto.length)), 1)[0]!)
  return escolhidos.slice(0, total).join(', ')
}

const CONDICOES = ['amedrontado', 'atordoado', 'cego', 'enfeitiçado', 'envenenado', 'exaustão', 'imobilizado', 'paralisado', 'surdo']

/** Sorteia de uma a três imunidades a condições. */
export function sortearCondicoes(a: Aleatorio): string {
  const resto = [...CONDICOES]
  const total = 1 + Math.floor(a() * 3)
  const escolhidos: string[] = []
  while (escolhidos.length < total && resto.length) escolhidos.push(resto.splice(Math.min(resto.length - 1, Math.floor(a() * resto.length)), 1)[0]!)
  return escolhidos.join(', ')
}

/** Sorteia Comum mais um a três outros idiomas. */
export function sortearIdiomasLivres(a: Aleatorio): string {
  const resto = [...OUTROS_IDIOMAS].filter((i) => i !== 'Comum')
  const total = 1 + Math.floor(a() * 3)
  const escolhidos = ['Comum']
  while (escolhidos.length <= total && resto.length) escolhidos.push(resto.splice(Math.min(resto.length - 1, Math.floor(a() * resto.length)), 1)[0]!)
  return escolhidos.join(', ')
}

export function sortearNome(origem: keyof typeof NOMES, a: Aleatorio, comSobrenome = true): string {
  const o = NOMES[origem]
  const nome = escolher(o.dados, a)
  return comSobrenome ? `${nome} ${escolher(o.sobrenomes, a)}` : nome
}

const PERSONALIDADE = [
  'Desconfia de estranhos e responde com meias palavras.',
  'Fala demais quando está nervoso.',
  'Faz piada de tudo, até do perigo.',
  'Trata todos com uma cortesia exagerada.',
  'Reclama do preço de qualquer coisa.',
  'Calmo demais para a situação.',
  'Adora fofoca e conhece todo mundo.',
  'Teimoso: nunca admite um erro.',
  'Generoso, mas cobra o favor depois.',
  'Medroso, porém leal a quem o protege.',
  'Curioso: faz perguntas demais.',
  'Orgulhoso do ofício e de nada mais.',
]

const APARENCIA = [
  'Cicatriz comprida no queixo.',
  'Roupas remendadas e muito limpas.',
  'Anel grande demais no dedo.',
  'Cabelo trançado com fitas coloridas.',
  'Falta um dente da frente.',
  'Capa velha com o forro vermelho à mostra.',
  'Mãos sujas de tinta ou graxa.',
  'Olhos de cores diferentes.',
  'Muito alto e meio curvado.',
  'Tatuagem de pássaro no pescoço.',
  'Coxeia da perna esquerda.',
  'Sempre com um lenço no rosto.',
]

const OBJETIVO = [
  'Quer pagar uma dívida antes do inverno.',
  'Procura um parente que sumiu.',
  'Guarda um segredo que valeria ouro.',
  'Sonha em abrir o próprio negócio.',
  'Quer vingança contra um antigo patrão.',
  'Foge de alguém e não diz de quem.',
  'Precisa de um remédio para a família.',
  'Quer sair da cidade e nunca voltar.',
  'Está a serviço de alguém poderoso.',
  'Só quer ficar em paz.',
]

export function sortearTracos(a: Aleatorio): TextoDeMonstro[] {
  return [
    { nome: 'Personalidade', texto: escolher(PERSONALIDADE, a) },
    { nome: 'Aparência', texto: escolher(APARENCIA, a) },
    { nome: 'Objetivo', texto: escolher(OBJETIVO, a) },
  ]
}

export type TipoDeTraco = 'Personalidade' | 'Aparência' | 'Objetivo'
export const TIPOS_DE_TRACO: readonly TipoDeTraco[] = ['Personalidade', 'Aparência', 'Objetivo']

/** Sorteia só um dos três (personalidade, aparência ou objetivo). */
export function sortearTraco(tipo: TipoDeTraco, a: Aleatorio): TextoDeMonstro {
  const lista = tipo === 'Personalidade' ? PERSONALIDADE : tipo === 'Aparência' ? APARENCIA : OBJETIVO
  return { nome: tipo, texto: escolher(lista, a) }
}

/** Troca (ou acrescenta, se não existir) só o traço pedido, no mesmo lugar da lista; os outros ficam como estão. */
export function comTracoSorteado(tracos: TextoDeMonstro[], tipo: TipoDeTraco, a: Aleatorio): TextoDeMonstro[] {
  const novo = sortearTraco(tipo, a)
  return tracos.some((t) => t.nome === tipo) ? tracos.map((t) => (t.nome === tipo ? novo : t)) : [novo, ...tracos]
}

/** Define o texto de um dos três traços (cria se não existe; texto vazio tira o traço da lista). Os outros ficam como estão. */
export function comTextoDoTraco(tracos: TextoDeMonstro[], tipo: TipoDeTraco, texto: string): TextoDeMonstro[] {
  if (!texto.trim()) return tracos.filter((t) => t.nome !== tipo)
  return tracos.some((t) => t.nome === tipo) ? tracos.map((t) => (t.nome === tipo ? { ...t, texto } : t)) : [{ nome: tipo, texto }, ...tracos]
}

/** Atributo à moda de personagem: 4d6, descarta o menor. */
export function rolarAtributo(a: Aleatorio): number {
  const d = Array.from({ length: 4 }, () => Math.floor(a() * 6) + 1).sort((x, y) => x - y)
  return d[1]! + d[2]! + d[3]!
}

export function rolarAtributos(a: Aleatorio): Record<Atributo, number> {
  return Object.fromEntries(ATRIBUTOS_DE_MONSTRO.map((k) => [k, rolarAtributo(a)])) as Record<Atributo, number>
}

export const TIPOS_DE_DANO = [
  'ácido',
  'contundente',
  'cortante',
  'elétrico',
  'energético',
  'frio',
  'fogo',
  'necrótico',
  'perfurante',
  'psíquico',
  'radiante',
  'trovejante',
  'venenoso',
] as const

/** Sorteia de 1 a `max` tipos de dano diferentes, no texto do bloco ("fogo, frio"). */
export function sortearDanos(a: Aleatorio, max = 2): string {
  const resto: string[] = [...TIPOS_DE_DANO]
  const n = Math.min(max, 1 + Math.floor(a() * max))
  const sorteados: string[] = []
  for (let i = 0; i < n; i++) sorteados.push(resto.splice(Math.min(resto.length - 1, Math.floor(a() * resto.length)), 1)[0]!)
  return sorteados.join(', ')
}

/** Pontos de vida de 85% a 115% e cada atributo de -1 a +1 (entre 1 e 30). O original não muda. */
export function variar(m: Monstro, a: Aleatorio): Monstro {
  const pv = Math.max(1, Math.round(m.pv * (0.85 + 0.3 * a())))
  const atributos = { ...m.atributos }
  for (const k of ATRIBUTOS_DE_MONSTRO) atributos[k] = Math.min(30, Math.max(1, atributos[k] + Math.min(2, Math.floor(a() * 3)) - 1))
  return { ...m, pv, atributos }
}

const ROTULOS_SORTEADOS = ['Personalidade', 'Aparência', 'Objetivo']

/** Troca os traços sorteados (se houver) por novos, mantendo os do modelo. */
export function comTracosSorteados(m: Monstro, a: Aleatorio): Monstro {
  return { ...m, tracos: [...sortearTracos(a), ...m.tracos.filter((t) => !ROTULOS_SORTEADOS.includes(t.nome))] }
}

/** No SRD o mago traz a CA 12 e, na origem, "15 com _armadura arcana_": vira CA 15, origem "armadura arcana". */
export function ajustarCA(m: Monstro): Pick<Monstro, 'ca' | 'caDescricao'> {
  const limpa = m.caDescricao.replace(/_/g, '').trim()
  const achou = limpa.match(/^(\d+)\s+(?:com\s+)?(.+)$/)
  if (achou) return { ca: Number(achou[1]), caDescricao: achou[2]! }
  return { ca: m.ca, caDescricao: limpa }
}

/** Rola os dados de vida ("9d8+18", "2d8", "4d6-4"). Devolve null se o texto não for uma fórmula de dados. */
export function rolarVida(dados: string, a: Aleatorio): number | null {
  const f = dados.replace(/\s/g, '').match(/^(\d+)d(\d+)(?:([+-])(\d+))?$/i)
  if (!f) return null
  const qtd = Number(f[1])
  const lados = Number(f[2])
  if (!qtd || !lados || qtd > 100) return null
  let total = 0
  for (let i = 0; i < qtd; i++) total += Math.min(lados, Math.floor(a() * lados) + 1)
  if (f[3]) total += (f[3] === '-' ? -1 : 1) * Number(f[4])
  return Math.max(1, total)
}

export function criarDeModelo(
  modelo: Monstro,
  papel: PapelDePersonagem,
  origemDoNome: keyof typeof NOMES,
  a: Aleatorio,
  opcoes: { comSobrenome?: boolean; rolarVida?: boolean } = {},
): Monstro {
  const { comSobrenome = true, rolarVida: rolar = false } = opcoes
  const agora = new Date().toISOString()
  const varia = variar(structuredClone(modelo), a)
  const base = comTracosSorteados(rolar ? { ...varia, pv: rolarVida(varia.dadosDeVida, a) ?? varia.pv } : varia, a)
  return {
    ...base,
    id: novoId('monstro'),
    classe: MODELOS.find((x) => x.id === modelo.id)?.classe,
    nome: sortearNome(origemDoNome, a, comSobrenome),
    subtipo: /qualquer/i.test(base.subtipo) ? NOMES[origemDoNome].subtipo : base.subtipo,
    tendencia: sortearTendencia(base.tendencia, a),
    idiomas: sortearIdiomas(base.idiomas, origemDoNome, a),
    ...(({ ca, caDescricao }) => ({
      ca,
      caDescricao: caDescricao || (ca === 10 + Math.floor((modelo.atributos.des - 10) / 2) ? 'sem armadura' : ''),
    }))(ajustarCA(base)),
    origem: 'meu',
    papel: papelDe({ papel }),
    foto: undefined,
    criadoEm: agora,
    atualizadoEm: agora,
  }
}
