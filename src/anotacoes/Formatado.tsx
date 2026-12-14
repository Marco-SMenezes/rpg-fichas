import { Fragment, useMemo } from 'react'
import { lerBlocos, type Alvos, type Trecho } from './formatacao'
import type { Termo } from './termos'

function Trechos({ trechos, aoAbrir }: { trechos: Trecho[]; aoAbrir?: (t: Termo) => void }) {
  return (
    <>
      {trechos.map((t, i) =>
        t.t === 'texto' ? (
          <Fragment key={i}>{t.v}</Fragment>
        ) : t.t === 'termo' ? (
          aoAbrir ? (
            <button key={i} type="button" className="termo" onClick={() => aoAbrir(t.termo)}>
              {t.v}
            </button>
          ) : (
            <Fragment key={i}>{t.v}</Fragment>
          )
        ) : t.t === 'link' ? (
          t.href ? (
            <a key={i} className="mencao" href={t.href}>
              {t.v}
            </a>
          ) : (
            <span key={i} className="mencao mencao--solta" title="Não achei esse nome">
              {t.v}
            </span>
          )
        ) : t.t === 'negrito' ? (
          <strong key={i}>
            <Trechos trechos={t.filhos} aoAbrir={aoAbrir} />
          </strong>
        ) : (
          <em key={i}>
            <Trechos trechos={t.filhos} aoAbrir={aoAbrir} />
          </em>
        ),
      )}
    </>
  )
}

/** O texto da anotação com a formatação desenhada. `aoAlternar` liga as caixas de marcar (sem ele, elas só mostram). */
export function Formatado({
  texto,
  alvos,
  imagens,
  aoAlternar,
  aoAbrirTermo,
  aoAbrirImagem,
}: {
  texto: string
  alvos?: Alvos
  aoAlternar?: (linha: number) => void
  aoAbrirTermo?: (t: Termo) => void
  /** id da imagem → data URL. Sem o mapa, mostra "Carregando". */
  imagens?: Map<string, string>
  aoAbrirImagem?: (url: string, legenda: string) => void
}) {
  const blocos = useMemo(() => lerBlocos(texto, alvos), [texto, alvos])
  if (!blocos.length) return <p className="suave">Anotação vazia.</p>
  return (
    <div className="formatado">
      {blocos.map((b, i) => {
        if (b.t === 'imagem') {
          const url = imagens?.get(b.id)
          return url ? (
            <figure key={i} className="formatado__imagem">
              <button type="button" onClick={() => aoAbrirImagem?.(url, b.legenda)} aria-label={`Ampliar imagem${b.legenda ? `: ${b.legenda}` : ''}`}>
                <img src={url} alt={b.legenda} loading="lazy" />
              </button>
              {b.legenda && <figcaption>{b.legenda}</figcaption>}
            </figure>
          ) : (
            <p key={i} className="suave">
              {imagens ? 'Imagem indisponível.' : 'Carregando imagem…'}
            </p>
          )
        }
        if (b.t === 'titulo') {
          const Tag = (['h3', 'h4', 'h5'] as const)[b.nivel - 1] ?? 'h3'
          return (
            <Tag key={i}>
              <Trechos trechos={b.filhos} aoAbrir={aoAbrirTermo} />
            </Tag>
          )
        }
        if (b.t === 'paragrafo') {
          return (
            <p key={i}>
              <Trechos trechos={b.filhos} aoAbrir={aoAbrirTermo} />
            </p>
          )
        }
        const Lista = b.ordenada ? 'ol' : 'ul'
        return (
          <Lista key={i} className={b.itens.some((x) => x.marcado !== undefined) ? 'formatado__caixas' : undefined}>
            {b.itens.map((it) => (
              <li key={it.linha}>
                {it.marcado !== undefined ? (
                  <label className="opcao">
                    <input type="checkbox" checked={it.marcado} disabled={!aoAlternar} onChange={() => aoAlternar?.(it.linha)} />
                    <span className={it.marcado ? 'formatado__feito' : undefined}>
                      <Trechos trechos={it.filhos} aoAbrir={aoAbrirTermo} />
                    </span>
                  </label>
                ) : (
                  <Trechos trechos={it.filhos} aoAbrir={aoAbrirTermo} />
                )}
              </li>
            ))}
          </Lista>
        )
      })}
    </div>
  )
}
