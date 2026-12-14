import { Fragment, useMemo } from 'react'
import { lerBlocos, type Alvos, type Trecho } from './formatacao'

function Trechos({ trechos }: { trechos: Trecho[] }) {
  return (
    <>
      {trechos.map((t, i) =>
        t.t === 'texto' ? (
          <Fragment key={i}>{t.v}</Fragment>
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
            <Trechos trechos={t.filhos} />
          </strong>
        ) : (
          <em key={i}>
            <Trechos trechos={t.filhos} />
          </em>
        ),
      )}
    </>
  )
}

/** O texto da anotação com a formatação desenhada. `aoAlternar` liga as caixas de marcar (sem ele, elas só mostram). */
export function Formatado({ texto, alvos, aoAlternar }: { texto: string; alvos?: Alvos; aoAlternar?: (linha: number) => void }) {
  const blocos = useMemo(() => lerBlocos(texto, alvos), [texto, alvos])
  if (!blocos.length) return <p className="suave">Anotação vazia.</p>
  return (
    <div className="formatado">
      {blocos.map((b, i) => {
        if (b.t === 'titulo') {
          const Tag = (['h3', 'h4', 'h5'] as const)[b.nivel - 1] ?? 'h3'
          return (
            <Tag key={i}>
              <Trechos trechos={b.filhos} />
            </Tag>
          )
        }
        if (b.t === 'paragrafo') {
          return (
            <p key={i}>
              <Trechos trechos={b.filhos} />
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
                      <Trechos trechos={it.filhos} />
                    </span>
                  </label>
                ) : (
                  <Trechos trechos={it.filhos} />
                )}
              </li>
            ))}
          </Lista>
        )
      })}
    </div>
  )
}
