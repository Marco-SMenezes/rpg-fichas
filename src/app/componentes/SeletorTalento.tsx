import { TALENTOS, TALENTO_POR_ID } from '../../regras/dnd5e/dados/talentos'
import { filtrarPorLivros, siglaDaPagina, type LivroId } from '../../regras/dnd5e/livros'
import { semIdiomasConhecidos } from '../../regras/dnd5e/motor/idiomas'
import type { Atributo, CategoriaDeTalento, Talento, TalentoEscolhido } from '../../regras/dnd5e/tipos'
import { useLivrosAtivos } from '../livros'
import { SeloEdicao } from './SeloEdicao'
import { EscolhaEmPainel } from './EscolhaEmPainel'

interface Props {
  valor: TalentoEscolhido | null | undefined
  aoMudar: (t: TalentoEscolhido | null) => void
  /** Motivo para não poder pegar o talento (pré-requisito, já tem), ou null. */
  bloqueio?: (t: Talento) => string | null
  rotulo?: string
  /** Idiomas que o personagem já fala: somem das escolhas de idioma do talento (Linguista). */
  idiomasConhecidos?: readonly string[]
  /** Salvaguardas que o personagem já tem: o Resiliente de 2024 não as oferece. */
  salvaguardas?: readonly Atributo[]
  /** Livros ligados (os da campanha, quando houver). Sem isto, valem os ligados neste aparelho. */
  ativos?: LivroId[]
  /** Regras de 2024: mostra só os talentos desta categoria (o já escolhido continua à vista). */
  categoria?: CategoriaDeTalento
  /** O talento já vem definido (antecedente de 2024): só as escolhas dele aparecem. */
  fixo?: boolean
}

/**
 * Escolha de um talento e das opções dele. A lista mostra o que cada talento faz antes da escolha,
 * para quem está começando não escolher no escuro.
 */
export function SeletorTalento({
  valor,
  aoMudar,
  bloqueio = () => null,
  rotulo = 'Talento',
  idiomasConhecidos = [],
  salvaguardas = [],
  ativos,
  categoria,
  fixo,
}: Props) {
  const doAparelho = useLivrosAtivos()
  const livros = ativos ?? doAparelho
  const t = valor?.id ? TALENTO_POR_ID[valor.id] : undefined
  const escolhas = valor?.escolhas ?? {}
  const daSerie = (id: string) => id.replace(/\d+$/, '')

  const mudarEscolha = (id: string, v: string) => {
    const novas = { ...escolhas, [id]: v }
    // Trocar a lista de magias apaga as magias escolhidas da lista antiga.
    if (id === 'lista') for (const k of Object.keys(novas)) if (/^(truque|magia|ritual)/.test(k)) delete novas[k]
    aoMudar({ id: valor!.id, escolhas: novas })
  }

  const opcoes = filtrarPorLivros(
    categoria ? TALENTOS.filter((x) => x.categoria === categoria || x.id === valor?.id) : TALENTOS,
    livros,
    (x) => x.id === valor?.id,
  ).map((x) => ({
    id: x.id,
    nome: x.nome,
    selo: <SeloEdicao item={x} ativos={livros} />,
    antes: x.requisito ? `Pré-requisito: ${x.requisito.texto}` : undefined,
    detalhe: (
      <>
        {x.resumo} <span className="suave">({siglaDaPagina(x)})</span>
      </>
    ),
    motivo: bloqueio(x),
    busca: `${x.resumo} ${x.requisito?.texto ?? ''}`,
  }))

  return (
    <div className="talento">
      {t && (
        <div className="talento__escolhido">
          <span className="rotulo">{rotulo}</span>
          <p>
            <strong>{t.nome}</strong>
            <SeloEdicao item={t} ativos={livros} /> <span className="suave">({siglaDaPagina(t)})</span>
          </p>
          {t.requisito && <p className="campo__ajuda">Pré-requisito: {t.requisito.texto}</p>}
          <p className="campo__ajuda">
            {t.resumo}
            {bloqueio(t) && <strong> {bloqueio(t)}</strong>}
          </p>
        </div>
      )}
      {!fixo && (
        <EscolhaEmPainel
          titulo="Escolher talento"
          opcoes={opcoes}
          valor={valor?.id}
          aoEscolher={(id) => aoMudar({ id, escolhas: {} })}
          textoEscolher="Escolher talento"
          textoTrocar="Trocar talento"
          rotuloBusca="Procurar talento"
          mostrarEscolhida={false}
        />
      )}

      {t &&
        (t.escolhas ?? []).map((e) => {
          const usadas = new Set(
            Object.entries(escolhas)
              .filter(([k, v]) => k !== e.id && daSerie(k) === daSerie(e.id) && v)
              .map(([, v]) => v),
          )
          const todas = e.idioma ? semIdiomasConhecidos(e.opcoes(escolhas), idiomasConhecidos, escolhas[e.id]) : e.opcoes(escolhas)
          const doLivro = filtrarPorLivros(todas, livros, (o) => o.id === escolhas[e.id])
          const opcoes = t.id === 'resiliente-24' && e.id === 'atributo' ? doLivro.filter((o) => !salvaguardas.includes(o.id as Atributo)) : doLivro
          const atual = opcoes.find((o) => o.id === escolhas[e.id])
          return (
            <label key={e.id} className="campo">
              <span className="rotulo">{e.rotulo}</span>
              <select value={escolhas[e.id] ?? ''} onChange={(ev) => mudarEscolha(e.id, ev.target.value)}>
                <option value="">Escolha…</option>
                {opcoes.map((o) => (
                  <option key={o.id} value={o.id} disabled={usadas.has(o.id)}>
                    {o.nome}
                  </option>
                ))}
              </select>
              {atual?.resumo && <span className="campo__ajuda">{atual.resumo}</span>}
            </label>
          )
        })}
    </div>
  )
}
