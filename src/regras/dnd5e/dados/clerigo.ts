import type { Classe, Subclasse } from '../tipos'
import { magias as m } from './nomesDeMagias'

/** ND máximo destruído por Destruir Mortos-Vivos (LdJ p. 66). */
export function ndDestruirMortosVivos(nivel: number): string | null {
  if (nivel >= 17) return '4'
  if (nivel >= 14) return '3'
  if (nivel >= 11) return '2'
  if (nivel >= 8) return '1'
  if (nivel >= 5) return '1/2'
  return null
}

const dominio = (
  sub: Omit<Subclasse, 'ferramentas' | 'magiasSempre'> & { magiasDeDominio: [string, string][] },
): Subclasse => {
  const { magiasDeDominio, ...resto } = sub
  return {
    ferramentas: [],
    ...resto,
    magiasSempre: Object.fromEntries(magiasDeDominio.map(([a, b], i) => [[1, 3, 5, 7, 9][i]!, m(a, b)])),
  }
}

/** Clérigo (LdJ p. 63–70). Resumos em palavras próprias. */
export const CLERIGO: Classe = {
  id: 'clerigo',
  nome: 'Clérigo',
  pagina: 63,
  dadoDeVida: 8,
  resistencias: ['sab', 'car'],
  armaduras: ['leve', 'media', 'escudo'],
  armas: { categorias: ['simples'], especificas: [] },
  ferramentas: [],
  pericias: { quantidade: 2, opcoes: ['historia', 'intuicao', 'medicina', 'persuasao', 'religiao'] },
  equipamentoFixo: [
    { itemId: 'escudo', quantidade: 1 },
    { itemId: 'simboloSagrado', quantidade: 1 },
  ],
  equipamentoEscolhas: [
    {
      id: 'arma',
      opcoes: [
        { rotulo: 'Maça', itens: [{ itemId: 'maca', quantidade: 1 }] },
        { rotulo: 'Martelo de guerra (se tiver proficiência)', itens: [{ itemId: 'marteloDeGuerra', quantidade: 1 }] },
      ],
    },
    {
      id: 'armadura',
      opcoes: [
        { rotulo: 'Brunea', itens: [{ itemId: 'brunea', quantidade: 1 }] },
        { rotulo: 'Armadura de couro', itens: [{ itemId: 'couro', quantidade: 1 }] },
        { rotulo: 'Cota de malha (se tiver proficiência)', itens: [{ itemId: 'cotaDeMalha', quantidade: 1 }] },
      ],
    },
    {
      id: 'distancia',
      opcoes: [
        { rotulo: 'Besta leve e 20 virotes', itens: [{ itemId: 'bestaLeve', quantidade: 1 }, { itemId: 'virotes', quantidade: 20 }] },
        { rotulo: 'Qualquer arma simples', itens: [{ itemId: 'qualquer:simples', quantidade: 1 }] },
      ],
    },
    {
      id: 'pacote',
      opcoes: [
        { rotulo: 'Pacote de sacerdote', itens: [{ itemId: 'pacoteSacerdote', quantidade: 1 }] },
        { rotulo: 'Pacote de aventureiro', itens: [{ itemId: 'pacoteAventureiro', quantidade: 1 }] },
      ],
    },
  ],
  habilidades: [
    { nivel: 1, id: 'clerigo-conjuracao', nome: 'Conjuração', pagina: 65, resumo: 'Prepara magias de clérigo (Sabedoria + nível) após descanso longo; conjura rituais preparados. CD = 8 + prof. + Sab.' },
    { nivel: 1, id: 'clerigo-dominio', nome: 'Domínio Divino', pagina: 65, resumo: 'Escolha do domínio, que dá magias sempre preparadas e habilidades no 1º, 2º, 6º, 8º e 17º níveis.' },
    { nivel: 2, id: 'clerigo-canalizar', nome: 'Canalizar Divindade', pagina: 65, resumo: 'Energia divina para efeitos do domínio. Um uso por descanso curto; dois no 6º e três no 18º.' },
    { nivel: 2, id: 'clerigo-expulsar', nome: 'Expulsar Mortos-Vivos', pagina: 66, resumo: 'Mortos-vivos a 9 m que vejam ou ouçam você fazem resistência de Sab ou fogem por 1 minuto.' },
    { nivel: 5, id: 'clerigo-destruir', nome: 'Destruir Mortos-Vivos', pagina: 66, resumo: 'Expulsar destrói na hora mortos-vivos de ND baixo: 1/2 no 5º, 1 no 8º, 2 no 11º, 3 no 14º e 4 no 17º.' },
    { nivel: 10, id: 'clerigo-intervencao', nome: 'Intervenção Divina', pagina: 66, resumo: 'Pede ajuda à divindade: acontece se rolar no d100 até o seu nível. Se der certo, espera 7 dias; se não, até o próximo descanso longo. Automática no 20º.' },
  ],
  niveisIncremento: [4, 8, 12, 16, 19],
  nivelSubclasse: 1,
  nomeSubclasse: 'Domínio Divino',
  conjuracao: { tipo: 'completo', atributo: 'sab' },
  magias: {
    truques: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
    preparadas: ({ nivel, mod }) => Math.max(1, mod.sab + nivel),
  },
  recursos: ({ nivel }) =>
    nivel >= 2
      ? [{ id: 'canalizar', nome: 'Canalizar Divindade', maximo: nivel >= 18 ? 3 : nivel >= 6 ? 2 : 1, recarga: 'curto', detalhe: 'expulsar mortos-vivos ou opção do domínio', pagina: 65 }]
      : [],
  extras: ({ nivel, proficiencia, mod }) => [
    ...(nivel >= 2 ? [{ nome: 'CD do Canalizar Divindade', valor: String(8 + proficiencia + mod.sab) }] : []),
    ...(ndDestruirMortosVivos(nivel) ? [{ nome: 'Destruir mortos-vivos', valor: `ND ${ndDestruirMortosVivos(nivel)} ou menor` }] : []),
    ...(nivel >= 10 ? [{ nome: 'Intervenção divina', valor: nivel >= 20 ? 'automática' : `d100 ≤ ${nivel}` }] : []),
  ],
  subclasses: [
    {
      ...dominio({
        id: 'vida',
        nome: 'Domínio da Vida',
        pagina: 70,
        resumo: 'A energia positiva que sustenta toda a vida.',
        magiasDeDominio: [['bênção', 'curar ferimentos'], ['restauração menor', 'arma espiritual'], ['sinal de esperança', 'revivificar'], ['proteção contra a morte', 'guardião da fé'], ['curar ferimentos em massa', 'reviver os mortos']],
        habilidades: [
          { nivel: 1, id: 'vida-proficiencia', nome: 'Proficiência Adicional', pagina: 70, resumo: 'Armaduras pesadas.' },
          { nivel: 1, id: 'vida-discipulo', nome: 'Discípulo da Vida', pagina: 70, resumo: 'Magias de cura de 1º nível ou mais curam +2 + nível da magia.' },
          { nivel: 2, id: 'vida-preservar', nome: 'Canalizar Divindade: Preservar a Vida', pagina: 70, resumo: 'Distribui cura igual a 5 × nível entre criaturas a 9 m, até metade do PV máximo de cada.' },
          { nivel: 6, id: 'vida-abencoado', nome: 'Curandeiro Abençoado', pagina: 70, resumo: 'Ao curar outra criatura com magia, você cura 2 + nível da magia.' },
          { nivel: 8, id: 'vida-golpe', nome: 'Golpe Divino', pagina: 70, resumo: 'Uma vez por turno, +1d8 radiante ao acertar com arma (2d8 no 14º).' },
          { nivel: 17, id: 'vida-suprema', nome: 'Cura Suprema', pagina: 70, resumo: 'Usa o valor máximo dos dados de cura.' },
        ],
      }),
      armaduras: ['pesada'],
      extras: ({ nivel }) => (nivel >= 2 ? [{ nome: 'Preservar a Vida: cura a distribuir', valor: String(5 * nivel) }] : []),
    },
  ],
}
