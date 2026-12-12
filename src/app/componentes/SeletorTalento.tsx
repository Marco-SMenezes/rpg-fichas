import { useId, useState } from 'react'
import { TALENTOS, TALENTO_POR_ID } from '../../regras/dnd5e/dados/talentos'
import { filtrarPorLivros, siglaDaPagina, type LivroId } from '../../regras/dnd5e/livros'
import { semIdiomasConhecidos } from '../../regras/dnd5e/motor/idiomas'
import type { Talento, TalentoEscolhido } from '../../regras/dnd5e/tipos'
import { useLivrosAtivos } from '../livros'

interface Props {
  valor: TalentoEscolhido | null | undefined
  aoMudar: (t: TalentoEscolhido | null) => void
  /** Motivo para não poder pegar o talento (pré-requisito, já tem), ou null. */
  bloqueio?: (t: Talento) => string | null
  rotulo?: string
  /** Idiomas que o personagem já fala: somem das escolhas de idioma do talento (Linguista). */
  idiomasConhecidos?: readonly string[]
  /** Livros ligados (os da campanha, quando houver). Sem isto, valem os ligados neste aparelho. */
  ativos?: LivroId[]
}

const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/**
 * Escolha de um talento e das opções dele. A lista mostra o que cada talento faz antes da escolha,
 * para quem está começando não escolher no escuro.
 */
export function SeletorTalento({ valor, aoMudar, bloqueio = () => null, rotulo = 'Talento', idiomasConhecidos = [], ativos }: Props) {
  const doAparelho = useLivrosAtivos()
  const livros = ativos ?? doAparelho
  const nomeDoGrupo = useId()
  const [busca, setBusca] = useState('')
  const [trocando, setTrocando] = useState(false)
  const t = valor?.id ? TALENTO_POR_ID[valor.id] : undefined
  const escolhas = valor?.escolhas ?? {}
  const daSerie = (id: string) => id.replace(/\d+$/, '')
  const listaAberta = !t || trocando

  const mudarEscolha = (id: string, v: string) => {
    const novas = { ...escolhas, [id]: v }
    // Trocar a lista de magias apaga as magias escolhidas da lista antiga.
    if (id === 'lista') for (const k of Object.keys(novas)) if (/^(truque|magia|ritual)/.test(k)) delete novas[k]
    aoMudar({ id: valor!.id, escolhas: novas })
  }

  const escolher = (id: string) => {
    if (id !== valor?.id) aoMudar({ id, escolhas: {} })
    setTrocando(false)
    setBusca('')
  }

  const termo = semAcento(busca.trim())
  const visiveis = filtrarPorLivros(TALENTOS, livros, (x) => x.id === valor?.id).filter(
    (x) => !termo || semAcento(`${x.nome} ${x.resumo} ${x.requisito?.texto ?? ''}`).includes(termo),
  )

  return (
    <div className="talento">
      {t && !trocando && (
        <div className="talento__escolhido">
          <span className="rotulo">{rotulo}</span>
          <p>
            <strong>{t.nome}</strong> <span className="suave">({siglaDaPagina(t)})</span>
          </p>
          {t.requisito && <p className="campo__ajuda">Pré-requisito: {t.requisito.texto}</p>}
          <p className="campo__ajuda">
            {t.resumo}
            {bloqueio(t) && <strong> {bloqueio(t)}</strong>}
          </p>
          <div>
            <button type="button" className="botao botao--fantasma" onClick={() => setTrocando(true)}>
              Trocar talento
            </button>
          </div>
        </div>
      )}

      {listaAberta && (
        <>
          <label className="campo">
            <span className="rotulo">Procurar talento</span>
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou efeito…" autoComplete="off" />
          </label>
          <div className="lista-opcoes talento__lista" role="radiogroup" aria-label={rotulo}>
            {visiveis.map((x) => {
              const motivo = bloqueio(x)
              return (
                <label key={x.id} className="opcao">
                  <input
                    type="radio"
                    name={nomeDoGrupo}
                    checked={x.id === valor?.id}
                    disabled={!!motivo && x.id !== valor?.id}
                    onChange={() => escolher(x.id)}
                  />
                  <span className="opcao__texto">
                    <span className="opcao__titulo">{x.nome}</span>
                    {x.requisito && <span className="opcao__detalhe">Pré-requisito: {x.requisito.texto}</span>}
                    <span className="opcao__detalhe">
                      {x.resumo} <span className="suave">({siglaDaPagina(x)})</span>
                    </span>
                    {motivo && <span className="opcao__detalhe opcao__motivo">{motivo}</span>}
                  </span>
                </label>
              )
            })}
            {visiveis.length === 0 && <p className="suave">Nenhum talento com esse nome ou efeito.</p>}
          </div>
          {t && (
            <div>
              <button type="button" className="botao botao--fantasma" onClick={() => setTrocando(false)}>
                Manter {t.nome}
              </button>
            </div>
          )}
        </>
      )}

      {t &&
        (t.escolhas ?? []).map((e) => {
          const usadas = new Set(
            Object.entries(escolhas)
              .filter(([k, v]) => k !== e.id && daSerie(k) === daSerie(e.id) && v)
              .map(([, v]) => v),
          )
          const opcoes = e.idioma ? semIdiomasConhecidos(e.opcoes(escolhas), idiomasConhecidos, escolhas[e.id]) : e.opcoes(escolhas)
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
