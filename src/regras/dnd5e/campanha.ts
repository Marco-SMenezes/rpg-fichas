/** O que o D&D 5e oferece à campanha: opções de regra e liberações do mestre. */
import type { RegrasDeCampanha } from '../sistemas'
import { LIVROS, chaveDoLivro } from './livros'

export const TROCA_DE_TRUQUES = 'troca-de-truques'
export const LIBERAR_MAGIAS = 'editar-magias'
export const LIBERAR_COPIA = 'copiar-magia'

export const CAMPANHA_DND5E: RegrasDeCampanha = {
  opcoes: [
    { chave: TROCA_DE_TRUQUES, rotulo: 'Trocar um truque ao subir de nível', ajuda: 'Regra opcional: cada subida permite trocar um truque.' },
    // Um livro só vira opção quando já tem conteúdo no site (`conteudo` em livros.ts).
    ...LIVROS.filter((l) => !l.base && l.conteudo).map((l) => ({
      chave: chaveDoLivro(l.id),
      rotulo: l.nome,
      ajuda: 'Libera as opções deste livro na criação e na evolução das fichas da campanha.',
    })),
  ],
  liberacoes: [
    { chave: LIBERAR_MAGIAS, rotulo: 'Liberar editar magias', valePara: () => true },
    { chave: LIBERAR_COPIA, rotulo: 'Liberar cópia', valePara: (f) => f.classe === 'mago' },
  ],
}
