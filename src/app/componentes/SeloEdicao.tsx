import { LIVROS, fonteDe, type LivroId } from '../../regras/dnd5e/livros'
import { useLivrosAtivos } from '../livros'

const NOME = { '2014': 'Regras de 2014 (5e)', '2024': 'Regras de 2024 (5.5)' } as const

/** Houve mistura quando há livros das duas edições ligados. */
export const misturaEdicoes = (ativos: LivroId[]): boolean => {
  const edicoes = new Set(LIVROS.filter((l) => ativos.includes(l.id)).map((l) => l.edicao))
  return edicoes.size > 1
}

/**
 * Selo discreto com a edição do item ("2014" ou "2024"). Só aparece quando livros das duas edições
 * estão ligados, que é quando dois itens podem ter o mesmo nome.
 */
export function SeloEdicao({ item, ativos }: { item: { fonte?: LivroId }; ativos?: LivroId[] }) {
  const doAparelho = useLivrosAtivos()
  if (!misturaEdicoes(ativos ?? doAparelho)) return null
  const edicao = LIVROS.find((l) => l.id === fonteDe(item))?.edicao ?? '2014'
  return (
    <abbr className={`selo-edicao selo-edicao--${edicao}`} title={NOME[edicao]}>
      {edicao}
    </abbr>
  )
}
