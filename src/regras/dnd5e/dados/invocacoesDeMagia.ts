/** Magias do SRD que chamam criaturas do bestiário por ND e quantidade (Conjurar Animais…). Os livros trazem a deles no campo `invocacao` da magia. */
import type { InvocacaoDeMagia, ModeloDeEspirito } from '../tipos'

const TABELA_ND = [
  { nd: '2', qtd: 1 },
  { nd: '1', qtd: 2 },
  { nd: '1/2', qtd: 4 },
  { nd: '1/4', qtd: 8 },
]

const TAMANHOS = ['Miúdo', 'Pequeno', 'Médio', 'Grande', 'Enorme']
const objeto = <T>(valores: T[]): Record<string, T> => Object.fromEntries(TAMANHOS.map((t, i) => [t, valores[i]!]))

/** Animar Objetos (SRD): a ficha do objeto depende do tamanho; o limite é de 10 "objetos" e cada tamanho gasta o seu tanto. */
const OBJETO_ANIMADO: ModeloDeEspirito = {
  nome: 'Objeto animado',
  circuloBase: 5,
  rotulo: 'Tamanho',
  opcoes: TAMANHOS,
  ca: { base: objeto([18, 16, 13, 10, 10]), fixa: true },
  pv: { base: objeto([20, 25, 40, 50, 80]), porCirculo: 0, acima: 0 },
  deslocamento: '9 m (ou voo 9 m, pairar, se não tiver pernas)',
  sentidos: 'Visão às cegas 9 m (cego além disso)',
  atributos: objeto([
    { for: 4, des: 18, con: 10 },
    { for: 6, des: 14, con: 10 },
    { for: 10, des: 12, con: 10 },
    { for: 14, des: 10, con: 10 },
    { for: 18, des: 6, con: 10 },
  ]),
  ataques: [
    { nome: 'Pancada', so: ['Miúdo'], dado: '1d4', fixo: 4, tipo: 'concussão', bonus: 8, semCirculo: true },
    { nome: 'Pancada', so: ['Pequeno'], dado: '1d8', fixo: 2, tipo: 'concussão', bonus: 6, semCirculo: true },
    { nome: 'Pancada', so: ['Médio'], dado: '2d6', fixo: 1, tipo: 'concussão', bonus: 5, semCirculo: true },
    { nome: 'Pancada', so: ['Grande'], dado: '2d10', fixo: 2, tipo: 'concussão', bonus: 6, semCirculo: true },
    { nome: 'Pancada', so: ['Enorme'], dado: '2d12', fixo: 4, tipo: 'concussão', bonus: 8, semCirculo: true },
  ],
  tracos: [],
  varios: { limite: 10, porCirculo: 2, acima: 5, custo: objeto([1, 1, 2, 4, 8]) },
}

const FAMILIARES = [
  'srd-spider',
  'srd-crab',
  'srd-sea-horse',
  'srd-owl',
  'srd-raven',
  'srd-weasel',
  'srd-cat',
  'srd-hawk',
  'srd-lizard',
  'srd-bat',
  'srd-quipper',
  'srd-octopus',
  'srd-rat',
  'srd-frog',
  'srd-poisonous-snake',
]

export const INVOCACOES_DO_SRD: Record<string, InvocacaoDeMagia> = {
  'conjurar-animais': { bestiario: { tipos: ['Besta'], porQuantidade: TABELA_ND, multiplica: [5, 7, 9], circuloBase: 3 } },
  'conjurar-elementais-menores': { bestiario: { tipos: ['Elemental'], porQuantidade: TABELA_ND, multiplica: [6, 8], circuloBase: 4 } },
  'conjurar-seres-da-floresta': { bestiario: { tipos: ['Fada'], porQuantidade: TABELA_ND, multiplica: [6, 8], circuloBase: 4 } },
  'conjurar-elemental': { bestiario: { tipos: ['Elemental'], ndPorCirculo: [5, 6, 7, 8, 9], circuloBase: 5 }, ficaHostil: true },
  'conjurar-fada': { bestiario: { tipos: ['Fada', 'Besta'], ndPorCirculo: [6, 7, 8, 9], circuloBase: 6 }, ficaHostil: true },
  'conjurar-celestial': { bestiario: { tipos: ['Celestial'], ndPorCirculo: [4, 4, 5], circuloBase: 7 } },
  'convocar-familiar': { bestiario: { tipos: ['Besta'], ids: FAMILIARES, porQuantidade: [{ nd: '1/8', qtd: 1 }], circuloBase: 1 } },
  'convocar-montaria': {
    bestiario: {
      tipos: ['Besta'],
      ids: ['srd-warhorse', 'srd-pony', 'srd-camel', 'srd-elk', 'srd-mastiff'],
      porQuantidade: [{ nd: '1/2', qtd: 1 }],
      circuloBase: 2,
    },
  },
  'animar-mortos': {
    bestiario: {
      tipos: ['Morto-vivo'],
      ids: ['srd-skeleton', 'srd-zombie'],
      porQuantidade: [{ nd: '1/4', qtd: 1 }],
      maisPorCirculo: 2,
      circuloBase: 3,
    },
  },
  'animar-objetos': { espirito: OBJETO_ANIMADO },
}
