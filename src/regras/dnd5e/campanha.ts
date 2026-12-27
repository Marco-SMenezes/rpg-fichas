/** O que o D&D 5e oferece à campanha: opções de regra e liberações do mestre. */
import type { RegrasDeCampanha } from '../sistemas'
import { chaveDaEdicao } from './edicoes'
import { LIVROS, chaveDoLivro } from './livros'

export const TROCA_DE_TRUQUES = 'troca-de-truques'
export const LIBERAR_MAGIAS = 'editar-magias'
export const LIBERAR_COPIA = 'copiar-magia'

export const CAMPANHA_DND5E: RegrasDeCampanha = {
  opcoes: [
    { chave: TROCA_DE_TRUQUES, rotulo: 'Trocar um truque ao subir de nível', ajuda: 'Regra opcional: cada subida permite trocar um truque.' },
    {
      chave: chaveDaEdicao('2014'),
      rotulo: 'Aceitar fichas com regras de 2014',
      ajuda: 'Ficha de edição não aceita recebe um aviso e não entra até o mestre mudar. Quem já está na campanha nunca é removido.',
      padrao: true,
      grupoComUma: 'edicoes',
    },
    {
      chave: chaveDaEdicao('2024'),
      rotulo: 'Aceitar fichas com regras de 2024',
      ajuda: 'Desligue uma das duas para a campanha usar só a outra edição.',
      padrao: true,
      grupoComUma: 'edicoes',
    },
    // Um livro só vira opção quando já tem conteúdo no site (`conteudo` em livros.ts).
    ...LIVROS.filter((l) => !l.base && l.conteudo).map((l) => ({
      chave: chaveDoLivro(l.id),
      rotulo: l.nome,
      ajuda: 'Libera as opções deste livro na criação e na evolução das fichas da campanha.',
      ...(l.padrao ? { padrao: true } : {}),
    })),
  ],
  liberacoes: [
    { chave: LIBERAR_MAGIAS, rotulo: 'Liberar editar magias', detalhe: 'Destrava as magias da ficha até o jogador concluir.', valePara: () => true },
    {
      chave: LIBERAR_COPIA,
      rotulo: 'Liberar copiar magia',
      detalhe: 'O mago copia para o grimório uma magia que achou. Vale uma vez.',
      valePara: (f) => f.classe === 'mago' || f.classe === 'mago-24',
    },
  ],
}
