import { LIVROS, fonteDe, type LivroId } from '../../regras/dnd5e/livros'
import { useLivrosAtivos } from '../livros'

const NOME = { '2014': '5ª edição (livro de 2014)', '2024': 'Edição 5.5 (livro de 2024)' } as const
const SELO = { '2014': 'E5', '2024': 'E5.5' } as const

/** Houve mistura quando há livros das duas edições ligados. */
export const misturaEdicoes = (ativos: LivroId[]): boolean => {
  const edicoes = new Set(LIVROS.filter((l) => ativos.includes(l.id)).map((l) => l.edicao))
  return edicoes.size > 1
}

/** Livros que acrescentam ao Livro do Jogador (complementos): o selo mostra a sigla deles, não o ano. */
const COMPLEMENTOS: LivroId[] = ['xge', 'tce', 'vgm', 'ggr']

/**
 * Selo discreto ao lado do nome. Itens do Livro do Jogador levam a edição ("E5" ou "E5.5"), só quando livros
 * das duas edições estão ligados, que é quando dois itens podem ter o mesmo nome. Itens de complementos
 * (Xanathar, Tasha) levam a sigla do livro, sempre.
 */
export function SeloEdicao({ item, ativos }: { item: { fonte?: LivroId }; ativos?: LivroId[] }) {
  const doAparelho = useLivrosAtivos()
  const livro = LIVROS.find((l) => l.id === fonteDe(item))
  if (livro && COMPLEMENTOS.includes(livro.id)) {
    return (
      <abbr className="selo-edicao" title={livro.nome}>
        {livro.sigla}
      </abbr>
    )
  }
  if (!misturaEdicoes(ativos ?? doAparelho)) return null
  const edicao = livro?.edicao ?? '2014'
  return (
    <abbr className={`selo-edicao selo-edicao--${edicao}`} title={NOME[edicao]}>
      {SELO[edicao]}
    </abbr>
  )
}
