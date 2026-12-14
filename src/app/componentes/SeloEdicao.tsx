import { LIVROS, fonteDe, type LivroId } from '../../regras/dnd5e/livros'
import { useLivrosAtivos } from '../livros'

const NOME = { '2014': 'Regras de 2014 (5e)', '2024': 'Regras de 2024 (5.5)' } as const

/** Houve mistura quando há livros das duas edições ligados. */
export const misturaEdicoes = (ativos: LivroId[]): boolean => {
  const edicoes = new Set(LIVROS.filter((l) => ativos.includes(l.id)).map((l) => l.edicao))
  return edicoes.size > 1
}

/** Livros que acrescentam ao Livro do Jogador (complementos): o selo mostra a sigla deles, não o ano. */
const COMPLEMENTOS: LivroId[] = ['xge', 'tce']

/**
 * Selo discreto ao lado do nome. Itens do Livro do Jogador levam o ano ("2014" ou "2024"), só quando livros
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
      {edicao}
    </abbr>
  )
}
